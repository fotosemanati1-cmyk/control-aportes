/* ============================================================
   datos.js — Modelo y persistencia (LocalStorage)
   Soporta múltiples ACTIVIDADES de 3 tipos:
     - "aportes"    : compromiso en dinero + pagos (abonos)
     - "ventas"     : productos con precio y cantidad + pagos
     - "materiales" : materiales con cantidad/unidad + entregas
                      (precio de referencia opcional para valor estimado)
   La lista de personas (miembros) es GLOBAL y se comparte.
   Cada actividad guarda lo suyo: productos, compromisos/pedidos,
   pagos y entregas.
   ============================================================ */
"use strict";

const Datos = (() => {

  const CLAVE = "aportes.iglesia.v1"; // misma clave: los datos viejos se migran solos

  function actividadNueva(id, nombre, tipo) {
    return {
      id,
      nombre: nombre || "Actividad",
      tipo: ["aportes", "ventas", "materiales"].includes(tipo) ? tipo : "aportes",
      meta: 0,
      creada: new Date().toISOString(),
      productos: [],        // {id, nombre, precio, unidad}
      compromisos: {},      // aportes: miembroId -> {valor, fecha}
      pedidos: {},          // ventas/materiales: miembroId -> {productoId: cantidad}
      pagos: {},            // aportes/ventas: miembroId -> [{valor, fecha}]
      entregas: {},         // materiales: miembroId -> {productoId: cantidad}
    };
  }

  /** Estructura por defecto de todos los datos. */
  function porDefecto() {
    const idAct = "a" + Date.now().toString(36);
    return {
      version: 2,
      config: {
        iglesia: "Iglesia Movimiento Misionero Mundial",
        moneda: "$",
        operador: "",
        color: "#6d28d9",
        tema: "claro",
        logo: null,
      },
      miembros: [],
      actividades: [actividadNueva(idAct, "Campaña de Aportes", "aportes")],
      actividadActual: idAct,
      historial: [],
      _secuencia: 1,
    };
  }

  let datos = cargar();

  /* ----------------------- persistencia ----------------------- */

  function cargar() {
    try {
      const crudo = localStorage.getItem(CLAVE);
      if (!crudo) return porDefecto();
      const obj = JSON.parse(crudo);
      const base = porDefecto();
      const d = {
        ...base, ...obj,
        config: { ...base.config, ...(obj.config || {}) },
        miembros: Array.isArray(obj.miembros) ? obj.miembros : [],
        historial: Array.isArray(obj.historial) ? obj.historial : [],
      };
      // migración v1 -> v2: sin actividades, había config.campana/meta + compromisos/pagos sueltos
      if (!Array.isArray(obj.actividades) || obj.actividades.length === 0) {
        const idAct = "a" + Date.now().toString(36);
        const act = actividadNueva(idAct, (obj.config && obj.config.campana) || "Campaña de Aportes", "aportes");
        act.meta = (obj.config && Number(obj.config.meta)) || 0;
        act.compromisos = obj.compromisos || {};
        act.pagos = obj.pagos || {};
        d.actividades = [act];
        d.actividadActual = idAct;
      } else {
        // normalizar actividades existentes (rellenar campos que falten)
        d.actividades = obj.actividades.map(a => ({ ...actividadNueva(a.id, a.nombre, a.tipo), ...a }));
        d.actividadActual = obj.actividadActual && d.actividades.some(a => a.id === obj.actividadActual)
          ? obj.actividadActual : d.actividades[0].id;
      }
      // limpiar campos viejos que ya no van en config
      delete d.config.campana;
      delete d.config.meta;
      delete d.compromisos;
      delete d.pagos;
      if (d.config.iglesia === "Mi Iglesia") d.config.iglesia = base.config.iglesia;
      return d;
    } catch (e) {
      console.error("Error cargando datos, se usa estructura nueva:", e);
      return porDefecto();
    }
  }

  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(datos));
      return true;
    } catch (e) {
      console.error("Error guardando:", e);
      return false;
    }
  }

  function nuevoId() {
    datos._secuencia = (datos._secuencia || 1) + 1;
    return "p" + Date.now().toString(36) + datos._secuencia.toString(36);
  }

  /* ----------------------- actividades ----------------------- */

  function actividadActiva() {
    return datos.actividades.find(a => a.id === datos.actividadActual) || datos.actividades[0];
  }

  function cambiarActividad(id) {
    if (datos.actividades.some(a => a.id === id)) {
      datos.actividadActual = id;
      guardar();
      return { ok: true };
    }
    return { ok: false, error: "Actividad no encontrada." };
  }

  function crearActividad(campos) {
    const nombre = String(campos.nombre || "").trim();
    if (!nombre) return { ok: false, error: "El nombre de la actividad es obligatorio." };
    const tipo = ["aportes", "ventas", "materiales"].includes(campos.tipo) ? campos.tipo : "aportes";
    const act = actividadNueva(nuevoId(), nombre, tipo);
    act.meta = Math.max(0, Number(campos.meta) || 0);
    datos.actividades.push(act);
    datos.actividadActual = act.id;
    guardar();
    return { ok: true, actividad: act };
  }

  function renombrarActividad(id, nombre) {
    const a = datos.actividades.find(x => x.id === id);
    if (!a) return { ok: false, error: "Actividad no encontrada." };
    const n = String(nombre || "").trim();
    if (!n) return { ok: false, error: "El nombre no puede quedar vacío." };
    a.nombre = n;
    guardar();
    return { ok: true };
  }

  function setMetaActividad(id, meta) {
    const a = datos.actividades.find(x => x.id === id);
    if (!a) return { ok: false, error: "Actividad no encontrada." };
    a.meta = Math.max(0, Number(meta) || 0);
    guardar();
    return { ok: true };
  }

  function borrarActividad(id) {
    if (datos.actividades.length <= 1) {
      return { ok: false, error: "No puedes borrar la única actividad. Crea otra primero." };
    }
    const a = datos.actividades.find(x => x.id === id);
    if (!a) return { ok: false, error: "Actividad no encontrada." };
    datos.actividades = datos.actividades.filter(x => x.id !== id);
    datos.historial = datos.historial.filter(h => h.actividadId !== id);
    if (datos.actividadActual === id) datos.actividadActual = datos.actividades[0].id;
    guardar();
    return { ok: true };
  }

  /** Reinicia SOLO la actividad activa: borra sus registros, conserva sus productos. */
  function reiniciarActividad() {
    const a = actividadActiva();
    a.compromisos = {}; a.pedidos = {}; a.pagos = {}; a.entregas = {};
    guardar();
  }

  /* ----------------------- productos ----------------------- */

  function productos() { return actividadActiva().productos; }

  function productoPorId(pid) {
    return actividadActiva().productos.find(p => p.id === pid) || null;
  }

  function agregarProducto(campos) {
    const nombre = String(campos.nombre || "").trim();
    if (!nombre) return { ok: false, error: "El nombre del producto es obligatorio." };
    const precio = Math.max(0, Number(campos.precio) || 0);
    const unidad = String(campos.unidad || "").trim();
    const p = { id: nuevoId(), nombre, precio, unidad };
    actividadActiva().productos.push(p);
    guardar();
    return { ok: true, producto: p };
  }

  function editarProducto(pid, campos) {
    const p = productoPorId(pid);
    if (!p) return { ok: false, error: "Producto no encontrado." };
    const nombre = String(campos.nombre || "").trim();
    if (!nombre) return { ok: false, error: "El nombre del producto es obligatorio." };
    p.nombre = nombre;
    p.precio = Math.max(0, Number(campos.precio) || 0);
    p.unidad = String(campos.unidad || "").trim();
    guardar();
    return { ok: true };
  }

  function eliminarProducto(pid) {
    const a = actividadActiva();
    a.productos = a.productos.filter(p => p.id !== pid);
    for (const mid of Object.keys(a.pedidos)) { delete a.pedidos[mid][pid]; }
    for (const mid of Object.keys(a.entregas)) { delete a.entregas[mid][pid]; }
    guardar();
    return { ok: true };
  }

  /* ----------------------- miembros (global) ----------------------- */

  function normalizarNumero(n) {
    const v = parseInt(n, 10);
    return Number.isFinite(v) && v > 0 ? v : null;
  }
  function siguienteNumero() {
    const usados = datos.miembros.map(m => m.numero);
    return usados.length ? Math.max(...usados) + 1 : 1;
  }
  function porNumero(numero) {
    const n = normalizarNumero(numero);
    if (n === null) return null;
    return datos.miembros.find(m => m.numero === n) || null;
  }
  function porId(id) {
    return datos.miembros.find(m => m.id === id) || null;
  }

  function agregarMiembro(campos) {
    const nombre = String(campos.nombre || "").trim();
    if (!nombre) return { ok: false, error: "El nombre es obligatorio." };
    let numero = normalizarNumero(campos.numero);
    if (numero === null) numero = siguienteNumero();
    if (porNumero(numero)) {
      return { ok: false, error: `El número ${numero} ya está usado por ${porNumero(numero).nombre}.` };
    }
    const miembro = {
      id: nuevoId(), numero, nombre,
      telefono: String(campos.telefono || "").trim(),
      tipo: campos.tipo === "simpatizante" ? "simpatizante" : "miembro",
      observaciones: String(campos.observaciones || "").trim(),
      creado: new Date().toISOString(),
    };
    datos.miembros.push(miembro);
    registrarHistorial(miembro, "alta", null, campos.observaciones || "");
    guardar();
    return { ok: true, miembro };
  }

  function editarMiembro(id, campos) {
    const m = porId(id);
    if (!m) return { ok: false, error: "No existe esa persona." };
    const nombre = String(campos.nombre || "").trim();
    if (!nombre) return { ok: false, error: "El nombre es obligatorio." };
    const numero = normalizarNumero(campos.numero);
    if (numero === null) return { ok: false, error: "Número no válido." };
    const otro = porNumero(numero);
    if (otro && otro.id !== id) {
      return { ok: false, error: `El número ${numero} ya está usado por ${otro.nombre}.` };
    }
    m.numero = numero;
    m.nombre = nombre;
    m.telefono = String(campos.telefono || "").trim();
    m.tipo = campos.tipo === "simpatizante" ? "simpatizante" : "miembro";
    m.observaciones = String(campos.observaciones || "").trim();
    guardar();
    return { ok: true, miembro: m };
  }

  /** Elimina persona de la lista global y de TODAS las actividades. */
  function eliminarMiembro(id, borrarHistorial) {
    const m = porId(id);
    if (!m) return { ok: false, error: "No existe esa persona." };
    datos.miembros = datos.miembros.filter(x => x.id !== id);
    for (const a of datos.actividades) {
      delete a.compromisos[id]; delete a.pedidos[id];
      delete a.pagos[id]; delete a.entregas[id];
    }
    if (borrarHistorial) {
      datos.historial = datos.historial.filter(h => h.miembroId !== id);
    } else {
      registrarHistorial(m, "baja", null, "Persona eliminada (historial conservado)");
    }
    guardar();
    return { ok: true };
  }

  /* ----------------------- pedidos (ventas / materiales) ----------------------- */

  function pedidoDe(id) { return actividadActiva().pedidos[id] || {}; }

  function cantidadPedida(id, pid) { return pedidoDe(id)[pid] || 0; }

  /** Valor del pedido = sum(cantidad * precio) de los productos de la actividad. */
  function valorPedido(id) {
    const a = actividadActiva();
    const ped = a.pedidos[id] || {};
    let total = 0;
    for (const p of a.productos) total += (ped[p.id] || 0) * (Number(p.precio) || 0);
    return total;
  }

  /** Reemplaza el pedido de una persona por el mapa {productoId: cantidad}. */
  function setPedido(id, mapa) {
    const m = porId(id);
    if (!m) return { ok: false, error: "No existe esa persona." };
    const a = actividadActiva();
    const limpio = {};
    let unidades = 0;
    for (const p of a.productos) {
      const q = Math.max(0, Math.floor(Number(mapa[p.id]) || 0));
      if (q > 0) { limpio[p.id] = q; unidades += q; }
    }
    if (unidades > 0) a.pedidos[id] = limpio;
    else delete a.pedidos[id];
    registrarHistorial(m, a.tipo === "materiales" ? "compromiso de materiales" : "pedido",
      valorPedido(id), unidades + " unidad(es)");
    guardar();
    return { ok: true, unidades, valor: valorPedido(id) };
  }

  /* ----------------------- entregas (materiales) ----------------------- */

  function entregasDe(id) { return actividadActiva().entregas[id] || {}; }
  function cantidadEntregada(id, pid) { return entregasDe(id)[pid] || 0; }

  function valorEntregado(id) {
    const a = actividadActiva();
    const ent = a.entregas[id] || {};
    let total = 0;
    for (const p of a.productos) total += (ent[p.id] || 0) * (Number(p.precio) || 0);
    return total;
  }

  /** ¿Le falta entregar algo de lo comprometido? */
  function materialPendiente(id) {
    const ped = pedidoDe(id);
    for (const pid of Object.keys(ped)) {
      if ((cantidadEntregada(id, pid)) < ped[pid]) return true;
    }
    return false;
  }

  /** Fija las cantidades entregadas {productoId: cantidad} (recortando a lo pedido). */
  function setEntregas(id, mapa) {
    const m = porId(id);
    if (!m) return { ok: false, error: "No existe esa persona." };
    const a = actividadActiva();
    const ped = a.pedidos[id] || {};
    const limpio = {};
    let total = 0;
    for (const p of a.productos) {
      let q = Math.max(0, Math.floor(Number(mapa[p.id]) || 0));
      if (ped[p.id]) q = Math.min(q, ped[p.id]); // no más de lo comprometido
      if (q > 0) { limpio[p.id] = q; total += q; }
    }
    if (total > 0) a.entregas[id] = limpio;
    else delete a.entregas[id];
    registrarHistorial(m, "entrega de materiales", valorEntregado(id), total + " unidad(es) entregadas");
    guardar();
    return { ok: true, total };
  }

  /** Marca como entregado TODO lo comprometido por la persona. */
  function entregarTodo(id) {
    const ped = pedidoDe(id);
    return setEntregas(id, { ...ped });
  }

  /* ----------------------- compromisos y pagos (dinero) ----------------------- */

  function comprAct() { return actividadActiva().compromisos; }
  function pagosAct() { return actividadActiva().pagos; }

  function tieneCompromiso(id) {
    const a = actividadActiva();
    if (a.tipo === "aportes") return Object.prototype.hasOwnProperty.call(a.compromisos, id);
    return valorPedido(id) > 0 || Object.prototype.hasOwnProperty.call(a.pedidos, id);
  }

  /** Valor comprometido por la persona en la actividad activa (dinero). */
  function valorComprometido(id) {
    const a = actividadActiva();
    if (a.tipo === "aportes") { const c = a.compromisos[id]; return c ? c.valor : 0; }
    return valorPedido(id);
  }

  function registrarCompromiso(id, valor, observaciones = "") {
    const m = porId(id);
    if (!m) return { ok: false, error: "No existe esa persona." };
    const v = Number(valor);
    if (!Number.isFinite(v) || v < 0) return { ok: false, error: "El valor no es válido (no se permiten negativos)." };
    const a = actividadActiva();
    const previo = a.compromisos[id];
    a.compromisos[id] = { valor: v, fecha: new Date().toISOString() };
    registrarHistorial(m, previo ? "actualización" : "registro", v, observaciones);
    guardar();
    return { ok: true, previo: previo ? previo.valor : null };
  }

  function quitarCompromiso(id, observaciones = "") {
    const m = porId(id);
    const a = actividadActiva();
    if (!m || !a.compromisos[id]) return { ok: false, error: "No hay compromiso que quitar." };
    const previo = a.compromisos[id].valor;
    delete a.compromisos[id];
    registrarHistorial(m, "eliminación de compromiso", previo, observaciones);
    guardar();
    return { ok: true };
  }

  function pagosDe(id) { return pagosAct()[id] || []; }
  function totalPagado(id) { return pagosDe(id).reduce((s, p) => s + p.valor, 0); }

  /** Saldo en dinero = comprometido - pagado (aportes/ventas). */
  function saldoDe(id) {
    return Math.max(0, valorComprometido(id) - totalPagado(id));
  }

  function registrarPago(id, valor, observaciones = "") {
    const m = porId(id);
    if (!m) return { ok: false, error: "No existe esa persona." };
    const v = Number(valor);
    if (!Number.isFinite(v) || v <= 0) return { ok: false, error: "El valor del pago debe ser mayor que cero." };
    const pg = pagosAct();
    if (!pg[id]) pg[id] = [];
    pg[id].push({ valor: v, fecha: new Date().toISOString() });
    registrarHistorial(m, "pago", v, observaciones);
    guardar();
    return { ok: true, pagado: totalPagado(id), saldo: saldoDe(id) };
  }

  function quitarUltimoPago(id, observaciones = "") {
    const m = porId(id);
    const lista = pagosAct()[id];
    if (!m || !lista || !lista.length) return { ok: false, error: "No hay pagos que anular." };
    const ultimo = lista.pop();
    if (!lista.length) delete pagosAct()[id];
    registrarHistorial(m, "anulación de pago", ultimo.valor, observaciones || "Último pago anulado");
    guardar();
    return { ok: true, valor: ultimo.valor };
  }

  /** ¿La persona ya cumplió del todo en la actividad activa? */
  function cumplio(id) {
    const a = actividadActiva();
    if (!tieneCompromiso(id)) return false;
    if (a.tipo === "materiales") return !materialPendiente(id);
    return totalPagado(id) >= valorComprometido(id);
  }

  /* ----------------------- historial ----------------------- */

  function registrarHistorial(miembro, accion, valor, observaciones) {
    const a = actividadActiva();
    datos.historial.push({
      id: nuevoId(),
      fecha: new Date().toISOString(),
      actividadId: a ? a.id : null,
      actividadNombre: a ? a.nombre : "",
      miembroId: miembro.id,
      numero: miembro.numero,
      nombre: miembro.nombre,
      accion,
      valor: valor === null || valor === undefined ? null : Number(valor),
      usuario: datos.config.operador || "—",
      observaciones: String(observaciones || "").trim(),
    });
  }

  /** Historial de una persona (opcionalmente solo de la actividad activa). */
  function historialDe(id, soloActividadActiva = false) {
    const a = actividadActiva();
    return datos.historial
      .filter(h => h.miembroId === id && (!soloActividadActiva || h.actividadId === a.id))
      .slice().reverse();
  }

  /* ----------------------- estadísticas (según tipo) ----------------------- */

  function estadisticas() {
    const a = actividadActiva();
    const personas = datos.miembros;
    const conCompromiso = personas.filter(m => tieneCompromiso(m.id));
    const vals = conCompromiso.map(m => ({ m, v: valorComprometido(m.id) }));
    const suma = l => l.reduce((s, x) => s + x.v, 0);

    const total = suma(vals);
    const meta = Number(a.meta) || 0;
    let mayor = null, menor = null;
    for (const x of vals) {
      if (!mayor || x.v > mayor.v) mayor = x;
      if (!menor || x.v < menor.v) menor = x;
    }

    // recaudado: pagos (aportes/ventas) o valor entregado (materiales)
    let recaudado = 0, alDia = 0, deben = 0;
    for (const x of vals) {
      const rec = a.tipo === "materiales" ? valorEntregado(x.m.id) : totalPagado(x.m.id);
      recaudado += rec;
      if (cumplio(x.m.id)) alDia++; else deben++;
    }

    // resumen de productos (ventas/materiales)
    let resumenProductos = [];
    if (a.tipo !== "aportes") {
      resumenProductos = a.productos.map(p => {
        let cant = 0, ent = 0;
        for (const mid of Object.keys(a.pedidos)) cant += (a.pedidos[mid][p.id] || 0);
        for (const mid of Object.keys(a.entregas)) ent += (a.entregas[mid][p.id] || 0);
        return {
          id: p.id, nombre: p.nombre, precio: p.precio, unidad: p.unidad,
          cantidad: cant, entregado: ent, pendiente: Math.max(0, cant - ent),
          valor: cant * (Number(p.precio) || 0),
        };
      });
    }

    return {
      tipo: a.tipo,
      nombre: a.nombre,
      meta, total,
      subMiembros: suma(vals.filter(x => x.m.tipo === "miembro")),
      subSimpatizantes: suma(vals.filter(x => x.m.tipo === "simpatizante")),
      nMiembros: personas.filter(m => m.tipo === "miembro").length,
      nSimpatizantes: personas.filter(m => m.tipo === "simpatizante").length,
      registrados: conCompromiso.length,
      pendientes: personas.length - conCompromiso.length,
      promedio: conCompromiso.length ? total / conCompromiso.length : 0,
      mayor: mayor ? { valor: mayor.v, nombre: mayor.m.nombre } : null,
      menor: menor ? { valor: menor.v, nombre: menor.m.nombre } : null,
      porcentaje: meta > 0 ? Math.min(100, (total / meta) * 100) : 0,
      saldo: Math.max(0, meta - total),
      // cumplimiento / recaudo
      pagado: recaudado,
      porCobrar: Math.max(0, total - recaudado),
      alDia, deben,
      pctPagado: total > 0 ? Math.min(100, (recaudado / total) * 100) : 0,
      resumenProductos,
    };
  }

  /* ----------------------- limpieza ----------------------- */

  function borrarTodo() { datos = porDefecto(); guardar(); }

  /* ----------------------- respaldos ----------------------- */

  function exportarRespaldo() {
    return JSON.stringify({ app: "control-aportes", version: 2, exportado: new Date().toISOString(), datos }, null, 2);
  }

  function importarRespaldo(texto) {
    try {
      const obj = JSON.parse(texto);
      const d = obj.datos || obj;
      if (!Array.isArray(d.miembros)) return { ok: false, error: "El archivo no es un respaldo válido." };
      // reutilizar cargar() para migrar respaldos viejos también
      localStorage.setItem(CLAVE, JSON.stringify(d));
      datos = cargar();
      guardar();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: "No se pudo leer el archivo: " + e.message };
    }
  }

  /* ----------------------- API pública ----------------------- */
  return {
    get config() { return datos.config; },
    get miembros() { return datos.miembros; },
    get actividades() { return datos.actividades; },
    get historial() { return datos.historial; },
    guardar,
    // actividades
    actividadActiva, cambiarActividad, crearActividad, renombrarActividad,
    setMetaActividad, borrarActividad, reiniciarActividad,
    // productos
    productos, productoPorId, agregarProducto, editarProducto, eliminarProducto,
    // miembros
    siguienteNumero, porNumero, porId,
    agregarMiembro, editarMiembro, eliminarMiembro,
    // pedidos / entregas
    pedidoDe, cantidadPedida, valorPedido, setPedido,
    entregasDe, cantidadEntregada, valorEntregado, materialPendiente, setEntregas, entregarTodo,
    // compromisos / pagos
    tieneCompromiso, valorComprometido, registrarCompromiso, quitarCompromiso,
    pagosDe, totalPagado, saldoDe, registrarPago, quitarUltimoPago, cumplio,
    // varios
    historialDe, estadisticas, borrarTodo,
    exportarRespaldo, importarRespaldo,
  };
})();
