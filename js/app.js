const $ = s => document.querySelector(s);
const VALORES = FILAS_TABLERO.flat();
let lista = [], ajustes = { porcentaje: "auto", reserva: 0 }, graficos = {};

const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fechaCorta = t => t.split("-").reverse().join("/");
const avisar = (icon, title, text) => Swal.fire({ icon, title, text, confirmButtonColor: "#4361ee" });
const exito = title => Swal.fire({ icon: "success", title, toast: true, position: "top-end", timer: 2000, showConfirmButton: false });
const confirmar = (title, text) => Swal.fire({ icon: "question", title, text, showCancelButton: true, confirmButtonText: "Sí", cancelButtonText: "No", confirmButtonColor: "#4361ee" }).then(r => r.isConfirmed);
const nuevo = datos => ({ id: crypto.randomUUID(), creado: new Date().toISOString(), categoria: null, semana: null, detalle: "", ...datos });

// Ejecuta un cambio y vuelve a leer los datos; muestra cualquier error
async function cambiar(accion, mensaje) {
  try { await accion(); await recargar(); if (mensaje) exito(mensaje); return true; }
  catch (e) { await recargar().catch(() => {}); avisar("error", "No se pudo guardar", e.message); return false; }
}
async function recargar() {
  [lista, ajustes] = await Promise.all([Datos.listar(), Datos.leerAjustes()]);
  pintar();
}

/* ---------- Pantalla ---------- */
function tabla(donde, filas, editable) {
  if (!filas.length) { $(donde).innerHTML = '<p class="nota">Todavía no hay registros.</p>'; return; }
  const nombres = { ahorro: "Aporte semanal", inicial: "Saldo inicial", retiro: "Retiro", omitida: "Semana omitida" };
  $(donde).innerHTML = "<table><thead><tr><th>Fecha</th><th>Detalle</th><th>Monto</th><th></th></tr></thead><tbody>" +
    [...filas].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado)).map(m => `
      <tr><td>${fechaCorta(m.fecha)}</td>
      <td>${esc(nombres[m.tipo] ? nombres[m.tipo] + (m.detalle ? ": " + m.detalle : "") : m.detalle)}${m.categoria ? ` <small>(${esc(m.categoria)})</small>` : ""}</td>
      <td class="num">${soles(m.monto)}</td>
      <td>${editable ? `<button class="mini" title="Editar" data-editar="${esc(m.id)}">✏️</button>` : ""}<button class="mini" title="Borrar" data-borrar="${esc(m.id)}">🗑️</button></td></tr>`).join("") +
    "</tbody></table>";
}

function grafico(id, config) {
  graficos[id]?.destroy();
  graficos[id] = new Chart($("#" + id), { ...config, options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" } }, ...config.options } });
}
const conPorcentaje = { callbacks: { label: c => { const t = c.dataset.data.reduce((a, b) => a + b, 0); return ` ${c.label}: ${soles(c.raw)} (${(c.raw * 100 / t).toFixed(1)}%)`; } } };
const dona = (id, labels, data, colores) => grafico(id, { type: "doughnut", data: { labels, datasets: [{ data, backgroundColor: colores }] }, options: { plugins: { legend: { position: "bottom" }, tooltip: conPorcentaje } } });

function pintar() {
  const caja = enCaja(lista), disp = disponible(lista), semana = lunesDe(hoy()), r = resumenSemana(lista, semana);
  $("#kDisponible").textContent = $("#rDisp").textContent = soles(disp);
  $("#kCaja").textContent = $("#rCaja").textContent = soles(caja);
  $("#kIngresos").textContent = soles(r.ingresos);
  $("#kGastos").textContent = soles(r.gastos);

  const pct = Math.min(100, Math.max(0, caja * 100 / META));
  $("#barraMeta").style.width = pct + "%";
  $("#textoMeta").textContent = `${pct.toFixed(2)}% — llevas ${soles(caja)} y te faltan ${soles(Math.max(0, META - caja))}`;

  const pendientes = semanasPendientes(lista, ajustes);
  const proximo = calcularAporte(lista, semana, ajustes);
  $("#aviso").textContent = pendientes.length
    ? `📦 Te toca poner ${soles(calcularAporte(lista, pendientes[0], ajustes).monto)} en tu cajita (semana del ${fechaCorta(pendientes[0])}).`
    : !proximo.monto ? "📅 Anota tus ingresos y gastos de esta semana para saber cuánto pondrás el lunes."
    : `📅 El lunes ${fechaCorta(sumarDias(semana, 7))} te tocará aproximadamente ${soles(proximo.monto)} (${proximo.porcentaje}% de lo que te quede esta semana).`;

  $("#pendiente").innerHTML = pendientes.length
    ? pendientes.map(s => { const c = calcularAporte(lista, s, ajustes); return `<p>Semana ${fechaCorta(s)} al ${fechaCorta(c.fin)}: <strong>${soles(c.monto)}</strong> <button class="btn azul" data-aporte="${s}">Revisar y poner</button></p>`; }).join("")
    : "<p>✅ No tienes aportes pendientes.</p>";

  tabla("#tIngresos", lista.filter(m => m.tipo === "ingreso"), true);
  tabla("#tGastos", lista.filter(m => m.tipo === "gasto"), true);
  tabla("#tAhorros", lista.filter(m => ["inicial", "ahorro", "omitida"].includes(m.tipo)));
  tabla("#tRetiros", lista.filter(m => m.tipo === "retiro"));

  const { llenas, marcado } = casillasLlenas(lista, VALORES);
  let n = 0;
  $("#tablero").innerHTML = FILAS_TABLERO.map(f => `<div class="fila">${f.map(v => `<div class="casilla${llenas.has(n++) ? " llena" : ""}">${v}</div>`).join("")}</div>`).join("");
  $("#textoTablero").textContent = `Marcadas ${llenas.size} de ${VALORES.length} casillas (${soles(marcado)}). Márcalas en tu cajita real igual que aquí. Lo que no alcanza para una casilla queda acumulado.`;

  const f = $("#fAjustes");
  f.porcentaje.value = ajustes.porcentaje;
  f.reserva.value = ajustes.reserva;

  const semanas = Array.from({ length: 8 }, (_, i) => sumarDias(semana, (i - 7) * 7));
  const datos = semanas.map(s => resumenSemana(lista, s));
  grafico("gSemanas", { type: "bar", data: { labels: semanas.map(s => fechaCorta(s).slice(0, 5)), datasets: [
    { label: "Ingresos", data: datos.map(d => d.ingresos), backgroundColor: "#0ea5b7" },
    { label: "Gastos", data: datos.map(d => d.gastos), backgroundColor: "#ef6f53" },
    { label: "A la cajita", data: semanas.map(s => suma(lista.filter(m => m.semana === s), "ahorro")), backgroundColor: "#4361ee" }
  ] } });
  dona("gMeta", ["Ahorrado", "Falta"], [Math.max(0, caja), Math.max(0, META - caja)], ["#12a37f", "#e6e9f5"]);
  const cats = {};
  lista.filter(m => m.tipo === "gasto").forEach(m => cats[m.categoria || "Otros"] = (cats[m.categoria || "Otros"] || 0) + m.monto);
  dona("gCategorias", Object.keys(cats), Object.values(cats), ["#ef6f53", "#ffc247", "#4361ee", "#12a37f", "#8b5cf6", "#0ea5b7", "#94a3b8"]);
}

/* ---------- Aporte de los lunes ---------- */
async function aportar(semana) {
  const c = calcularAporte(lista, semana, ajustes);
  const max = Math.floor(Math.min(disponible(lista), META - enCaja(lista)));
  const r = await Swal.fire({
    title: `Te toca poner ${soles(c.monto)}`,
    html: `<p>Semana ${fechaCorta(semana)} al ${fechaCorta(c.fin)}<br>Ganaste ${soles(c.ingresos)} · Gastaste ${soles(c.gastos)}<br>Te quedó <b>${soles(c.neto)}</b></p>
      <p style="margin-top:10px">¿Qué porcentaje quieres guardar?</p>
      <select id="sPct" class="swal2-select">${[20, 30, 40, 50].map(p => `<option value="${p}" ${p === c.porcentaje ? "selected" : ""}>${p}%</option>`).join("")}</select>
      <p>Monto a poner (S/)</p><input id="sMonto" type="number" min="1" step="1" class="swal2-input" value="${c.monto}">`,
    didOpen: () => $("#sPct").onchange = e => $("#sMonto").value = calcularAporte(lista, semana, ajustes, Number(e.target.value)).monto,
    preConfirm: () => {
      const v = Number($("#sMonto").value);
      if (!Number.isInteger(v) || v < 1) return Swal.showValidationMessage("Escribe soles enteros, mínimo S/ 1");
      if (v > max) return Swal.showValidationMessage(`Solo puedes poner hasta ${soles(max)}`);
      return v;
    },
    showCancelButton: true, showDenyButton: true, confirmButtonText: "Ya lo puse ✔", cancelButtonText: "Luego", denyButtonText: "Omitir semana", confirmButtonColor: "#12a37f"
  });
  if (r.isConfirmed) {
    const antes = casillasLlenas(lista, VALORES).llenas;
    if (await cambiar(() => Datos.guardar([nuevo({ tipo: "ahorro", monto: r.value, fecha: hoy(), semana })]))) {
      const marcar = [...casillasLlenas(lista, VALORES).llenas].filter(i => !antes.has(i)).map(i => VALORES[i]);
      avisar("success", "¡Guardado en la cajita!", marcar.length ? "Marca estas casillas: " + marcar.join(", ") : "Se acumula para la siguiente casilla.");
    }
  } else if (r.isDenied && await confirmar("¿Omitir esta semana?", "No se pondrá nada por esa semana.")) {
    await cambiar(() => Datos.guardar([nuevo({ tipo: "omitida", monto: 0, fecha: hoy(), semana })]), "Semana omitida");
  }
}

/* ---------- Ingresos y gastos ---------- */
for (const [id, tipo, texto] of [["#fIngreso", "ingreso", "Ingreso guardado"], ["#fGasto", "gasto", "Gasto guardado"]]) {
  $(id).addEventListener("submit", async e => {
    e.preventDefault();
    const f = e.target, monto = cent(Number(f.monto.value)) / 100, detalle = f.detalle.value.trim();
    if (!(monto > 0) || !detalle) return avisar("warning", "Completa el monto y el detalle");
    if (f.fecha.value > hoy()) return avisar("warning", "La fecha no puede ser futura");
    if (tipo === "gasto" && monto > disponible(lista) &&
        !await confirmar("Gastas más de lo que tienes registrado", `Disponible: ${soles(disponible(lista))}. ¿Guardar de todos modos?`)) return;
    const fila = nuevo({ tipo, monto, fecha: f.fecha.value, detalle, categoria: tipo === "gasto" ? f.categoria.value : null });
    if (await cambiar(() => Datos.guardar([fila]), texto)) { f.reset(); f.fecha.value = hoy(); }
  });
}

async function editar(m) {
  const r = await Swal.fire({
    title: "Editar " + m.tipo,
    html: `<input id="eM" type="number" step="0.01" class="swal2-input" value="${m.monto}">
      <input id="eF" type="date" class="swal2-input" max="${hoy()}" value="${m.fecha}">
      <input id="eD" class="swal2-input" maxlength="120" value="${esc(m.detalle)}">`,
    preConfirm: () => {
      const monto = cent(Number($("#eM").value)) / 100, fecha = $("#eF").value, detalle = $("#eD").value.trim();
      if (!(monto > 0) || !fecha || fecha > hoy() || !detalle) return Swal.showValidationMessage("Revisa monto, fecha y detalle");
      return { ...m, monto, fecha, detalle };
    },
    showCancelButton: true, confirmButtonText: "Guardar", cancelButtonText: "Cancelar"
  });
  if (r.isConfirmed) await cambiar(() => Datos.guardar([r.value]), "Actualizado");
}

/* ---------- Retiros de urgencia ---------- */
$("#fRetiro").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, monto = cent(Number(f.monto.value)) / 100, detalle = f.detalle.value.trim(), categoria = f.categoria.value;
  try { await recargar(); } catch (err) { return avisar("error", "Sin conexión", err.message); }
  const caja = enCaja(lista), disp = Math.max(0, disponible(lista));
  if (!(monto > 0) || !categoria) return avisar("warning", "Completa el monto y el tipo de urgencia");
  if (monto > caja) return avisar("error", "No tienes eso en la caja", `En la cajita solo hay ${soles(caja)}.`);
  if (detalle.length < 20) return avisar("warning", "Explica mejor la urgencia", "Escribe al menos 20 letras.");
  if (disp >= monto) return avisar("error", "No necesitas tocar la cajita", `Tienes ${soles(disp)} disponibles fuera de la caja.`);
  if (disp > 0 && !await confirmar("Primero usa tu disponible", `Solo retira lo que falta: ${soles((cent(monto) - cent(disp)) / 100)}. ¿Retirar esa cantidad?`)) return;
  const final = (cent(monto) - cent(disp)) / 100;
  if (!await confirmar("¿De verdad es una urgencia?", `¿No puede esperar ni conseguirse de otra forma? Tu caja bajará de ${soles(caja)} a ${soles((cent(caja) - cent(final)) / 100)}.`)) return;
  const r = await Swal.fire({
    icon: "warning", title: "Última confirmación", text: `Escribe RETIRAR para sacar ${soles(final)}`, input: "text", showCancelButton: true, cancelButtonText: "Mejor no", confirmButtonColor: "#d7263d",
    inputValidator: v => v.trim().toUpperCase() !== "RETIRAR" && "Escribe RETIRAR"
  });
  if (r.isConfirmed && await cambiar(() => Datos.guardar([nuevo({ tipo: "retiro", monto: final, fecha: hoy(), detalle, categoria })]))) {
    f.reset();
    avisar("info", "Retiro registrado", "Cuando pagues, anótalo en Gastos. Desmarca las casillas según el tablero.");
  }
});

/* ---------- Botones ---------- */
$("#menu").addEventListener("click", e => {
  const v = e.target.dataset.vista;
  if (!v) return;
  document.querySelectorAll(".vista").forEach(s => s.classList.toggle("activa", s.id === v));
  document.querySelectorAll("#menu button").forEach(b => b.classList.toggle("activo", b === e.target));
});

document.querySelector("main").addEventListener("click", async e => {
  const { aporte, editar: idEditar, borrar } = e.target.dataset;
  if (aporte) return aportar(aporte);
  if (idEditar) return editar(lista.find(m => m.id === idEditar));
  if (borrar) {
    const m = lista.find(x => x.id === borrar);
    if (enCaja(lista.filter(x => x.id !== borrar)) < 0) return avisar("error", "No se puede borrar", "La caja quedaría en negativo.");
    if (await confirmar("¿Borrar registro?", `${fechaCorta(m.fecha)} · ${soles(m.monto)}`)) await cambiar(() => Datos.borrar(borrar), "Borrado");
  }
});

$("#bInicial").onclick = async () => {
  if (lista.some(m => m.tipo === "inicial")) return avisar("info", "Ya lo registraste", "Bórralo de los movimientos si quieres cambiarlo.");
  const max = META - enCaja(lista);
  const r = await Swal.fire({ title: "¿Cuánto tenías en la caja?", input: "number", inputAttributes: { min: 1, step: 1 }, showCancelButton: true, cancelButtonText: "Cancelar",
    inputValidator: v => !(Number.isInteger(Number(v)) && v >= 1 && v <= max) && "Escribe soles enteros válidos" });
  if (r.isConfirmed) await cambiar(() => Datos.guardar([nuevo({ tipo: "inicial", monto: Number(r.value), fecha: hoy() })]), "Saldo guardado");
};

$("#fAjustes").addEventListener("submit", async e => {
  e.preventDefault();
  const a = { porcentaje: e.target.porcentaje.value, reserva: Math.max(0, Number(e.target.reserva.value) || 0) };
  await cambiar(() => Datos.guardarAjustes(a), "Ajustes guardados");
});

function descargar(nombre, contenido, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(a.href);
}
$("#bCalendario").onclick = () => {
  const inicio = sumarDias(lunesDe(hoy()), 7).replaceAll("-", "");
  descargar("cajita-lunes.ics", ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MiCajita//ES", "BEGIN:VEVENT", "UID:cajita-lunes@micajita",
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART:${inicio}T090000`, "DURATION:PT15M", "RRULE:FREQ=WEEKLY;BYDAY=MO",
    "SUMMARY:Poner dinero en la cajita", "BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:Toca la cajita", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n"), "text/calendar");
};
$("#bExportar").onclick = () => descargar(`cajita-${hoy()}.json`, JSON.stringify({ movimientos: lista, ajustes }, null, 2), "application/json");
$("#bImportar").onclick = () => $("#archivo").click();
$("#archivo").onchange = async e => {
  const archivo = e.target.files[0];
  e.target.value = "";
  if (!archivo) return;
  try {
    const d = JSON.parse(await archivo.text());
    if (!Array.isArray(d.movimientos)) throw new Error();
    const filas = d.movimientos.map(({ id, tipo, monto, fecha, detalle, categoria, semana, creado }) => ({ id, tipo, monto, fecha, detalle, categoria, semana, creado }));
    if (filas.length && await confirmar("¿Restaurar copia?", `Se agregarán o actualizarán ${filas.length} registros.`))
      await cambiar(async () => { await Datos.guardar(filas); await Datos.guardarAjustes(d.ajustes); }, "Copia restaurada");
  } catch { avisar("error", "Ese archivo no es una copia válida"); }
};

/* ---------- Inicio y sesión ---------- */
async function entrar() {
  while (!(await nube.auth.getSession()).data.session) {
    const r = await Swal.fire({
      title: "🐷 Mi Cajita", html: `<input id="lC" type="email" class="swal2-input" placeholder="Correo" autocomplete="username"><input id="lP" type="password" class="swal2-input" placeholder="Contraseña" autocomplete="current-password">`,
      confirmButtonText: "Entrar", allowOutsideClick: false, allowEscapeKey: false, showLoaderOnConfirm: true,
      preConfirm: async () => {
        const { error } = await nube.auth.signInWithPassword({ email: $("#lC").value.trim(), password: $("#lP").value });
        if (error) Swal.showValidationMessage("No se pudo entrar: " + error.message);
      }
    });
  }
}

(async () => {
  try {
    if (nube) await entrar();
    $("#modo").textContent = nube ? "Conectado a tu base de datos: ves lo mismo en tu PC y tu laptop." : "Modo local: los datos están SOLO en este navegador. Configura Supabase (README) para sincronizar.";
    $("#bSalir").hidden = !nube;
    $("#bSalir").onclick = async () => { await nube.auth.signOut(); location.reload(); };
    document.querySelectorAll("#fIngreso [name=fecha], #fGasto [name=fecha]").forEach(i => { i.value = hoy(); i.max = hoy(); });
    await recargar();
    const p = semanasPendientes(lista, ajustes);
    if (p.length) await aportar(p[0]);
    // Al volver a la pestaña, trae lo que hayas cambiado en el otro equipo
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !Swal.isVisible()) recargar().catch(() => {}); });
  } catch (e) { avisar("error", "No se pudo cargar", e.message); }
})();
