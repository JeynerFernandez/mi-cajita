// Guarda en Supabase si está configurado; si no, en este navegador
const usaNube = Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_KEY);
const nube = usaNube ? supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY) : null;
const CLAVE = "mi-cajita-v1";
const AJUSTES_BASE = { porcentaje: "auto", reserva: 0 };

const leerLocal = () => {
  try { return JSON.parse(localStorage.getItem(CLAVE)) || { movimientos: [], ajustes: AJUSTES_BASE }; }
  catch { return { movimientos: [], ajustes: AJUSTES_BASE }; }
};
const escribirLocal = d => localStorage.setItem(CLAVE, JSON.stringify(d));
const revisar = ({ data, error }) => { if (error) throw error; return data; };

const Datos = {
  async listar() {
    if (!nube) return leerLocal().movimientos;
    const todo = [];
    for (let i = 0; ; i += 1000) {
      const parte = revisar(await nube.from("movimientos").select("*").order("creado").order("id").range(i, i + 999));
      todo.push(...parte.map(m => ({ ...m, monto: Number(m.monto) })));
      if (parte.length < 1000) return todo;
    }
  },
  async guardar(filas) {   // crea o actualiza según el id
    if (nube) return revisar(await nube.from("movimientos").upsert(filas));
    const d = leerLocal();
    filas.forEach(f => {
      const i = d.movimientos.findIndex(m => m.id === f.id);
      if (i < 0) d.movimientos.push(f); else d.movimientos[i] = f;
    });
    escribirLocal(d);
  },
  async borrar(id) {
    if (nube) return revisar(await nube.from("movimientos").delete().eq("id", id));
    const d = leerLocal();
    d.movimientos = d.movimientos.filter(m => m.id !== id);
    escribirLocal(d);
  },
  async leerAjustes() {
    if (!nube) return { ...AJUSTES_BASE, ...leerLocal().ajustes };
    const a = revisar(await nube.from("ajustes").select("porcentaje,reserva").maybeSingle());
    return a ? { porcentaje: a.porcentaje, reserva: Number(a.reserva) } : { ...AJUSTES_BASE };
  },
  async guardarAjustes(a) {
    if (nube) return revisar(await nube.from("ajustes").upsert(a, { onConflict: "usuario" }));
    escribirLocal({ ...leerLocal(), ajustes: a });
  }
};
