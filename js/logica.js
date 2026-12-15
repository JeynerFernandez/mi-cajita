// Cálculos puros (sin pantalla ni base de datos)
const META = 20000;
const cent = n => Math.round(n * 100);
const soles = n => "S/ " + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Fechas en formato AAAA-MM-DD, siempre en hora local
const aTexto = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
const aFecha = t => { const [a, m, d] = t.split("-").map(Number); return new Date(a, m - 1, d); };
const sumarDias = (t, n) => { const d = aFecha(t); d.setDate(d.getDate() + n); return aTexto(d); };
const hoy = () => aTexto(new Date());
const lunesDe = t => sumarDias(t, -((aFecha(t).getDay() + 6) % 7));

const suma = (lista, ...tipos) => lista.filter(m => tipos.includes(m.tipo)).reduce((s, m) => s + cent(m.monto), 0) / 100;
const enCaja = l => (cent(suma(l, "inicial", "ahorro")) - cent(suma(l, "retiro"))) / 100;
// El dinero "inicial" ya estaba en la caja, por eso no se resta del disponible
const disponible = l => (cent(suma(l, "ingreso", "retiro")) - cent(suma(l, "gasto", "ahorro"))) / 100;

function resumenSemana(lista, lunes) {
  const fin = sumarDias(lunes, 6);
  const s = lista.filter(m => m.fecha >= lunes && m.fecha <= fin);
  const ingresos = suma(s, "ingreso"), gastos = suma(s, "gasto"), retiros = suma(s, "retiro");
  return { lunes, fin, ingresos, gastos, neto: (cent(ingresos) + cent(retiros) - cent(gastos)) / 100 };
}

// Cuanto menos gastaste respecto a lo que ganaste, más puedes guardar
function porcentajeSugerido(r) {
  const usado = r.ingresos > 0 ? r.gastos / r.ingresos : 1;
  return usado <= 0.20 ? 50 : usado <= 0.35 ? 40 : usado <= 0.50 ? 30 : 20;
}

function calcularAporte(lista, semana, ajustes, pct) {
  const r = resumenSemana(lista, semana);
  const porcentaje = pct || (ajustes.porcentaje === "auto" ? porcentajeSugerido(r) : Number(ajustes.porcentaje));
  const base = Math.max(0, r.neto - (ajustes.reserva || 0));
  const tope = Math.min(disponible(lista), META - enCaja(lista));
  // Soles enteros, como las casillas de la cajita
  const monto = Math.max(0, Math.floor(Math.min(base * porcentaje / 100, tope) + 1e-9));
  return { ...r, porcentaje, base, monto };
}

// Semanas ya terminadas que todavía no tienen aporte (ni fueron omitidas)
function semanasPendientes(lista, ajustes, fechaHoy = hoy()) {
  const fechas = lista.filter(m => m.tipo === "ingreso").map(m => m.fecha).sort();
  if (!fechas.length) return [];
  const hechas = new Set(lista.filter(m => m.semana).map(m => m.semana));
  const res = [];
  for (let s = lunesDe(fechas[0]); s < lunesDe(fechaHoy); s = sumarDias(s, 7))
    if (!hechas.has(s) && calcularAporte(lista, s, ajustes).monto > 0) res.push(s);
  return res;
}

// Elige casillas libres que sumen lo más cercano posible a "monto" sin pasarse
function elegirCasillas(valores, llenas, monto) {
  const tope = Math.floor(monto + 1e-9);
  const desde = new Array(tope + 1).fill(-1);
  const alcanzado = new Array(tope + 1).fill(false);
  alcanzado[0] = true;
  valores.forEach((v, i) => {
    if (llenas.has(i)) return;
    for (let s = tope; s >= v; s--)
      if (!alcanzado[s] && alcanzado[s - v]) { alcanzado[s] = true; desde[s] = i; }
  });
  let s = tope;
  while (!alcanzado[s]) s--;
  const elegidas = [];
  while (s > 0) { elegidas.push(desde[s]); s -= valores[desde[s]]; }
  return elegidas;
}

// Repite la historia de la caja para saber qué casillas están marcadas
function casillasLlenas(lista, valores) {
  const llenas = new Set(), orden = [];
  let saldo = 0, marcado = 0;
  lista.filter(m => ["inicial", "ahorro", "retiro"].includes(m.tipo))
    .sort((a, b) => (a.creado || "").localeCompare(b.creado || ""))
    .forEach(m => {
      saldo += (m.tipo === "retiro" ? -1 : 1) * cent(m.monto);
      while (marcado * 100 > saldo && orden.length) {
        const i = orden.pop(); llenas.delete(i); marcado -= valores[i];
      }
      elegirCasillas(valores, llenas, saldo / 100 - marcado)
        .forEach(i => { llenas.add(i); orden.push(i); marcado += valores[i]; });
    });
  return { llenas, marcado };
}

if (typeof module !== "undefined") module.exports = { cent, sumarDias, lunesDe, enCaja, disponible, calcularAporte, semanasPendientes, elegirCasillas, casillasLlenas };
