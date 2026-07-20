/* ============================================================
   datos.js — Modelo y persistencia (LocalStorage)
   Capa de datos independiente de la interfaz.
   ============================================================ */
"use strict";

const Datos = (() => {

  const CLAVE = "aportes.iglesia.v1";

  /** Estructura por defecto de todos los datos. */
  function porDefecto() {
    return {
      version: 1,
      config: {
        iglesia: "Iglesia Movimiento Misionero Mundial",
        campana: "Campaña de Aportes",
        meta: 0,
        moneda: "$",
        operador: "",
        color: "#6d28d9",
        tema: "claro",
        logo: null,          // dataURL
      },
      miembros: [],          // {id, numero, nombre, telefono, grupo, ministerio, tipo, estado, observaciones, creado}
      compromisos: {},       // id -> {valor, fecha}
      pagos: {},             // id -> [ {valor, fecha}, ... ]  (abonos)
      historial: [],         // {id, fecha, miembroId, numero, nombre, accion, valor, usuario, observaciones}
      _secuencia: 1,         // para ids internos
    };
  }

  let datos = cargar();

  /* ----------------------- persistencia ----------------------- */

  function cargar() {
    try {
      const crudo = localStorage.getItem(CLAVE);
      if (!crudo) return porDefecto();
      const obj = JSON.parse(crudo);
      // fusionar con estructura por defecto (tolerante a versiones)
      const base = porDefecto();
      const resultado = {
        ...base, ...obj,
        config: { ...base.config, ...(obj.config || {}) },
        miembros: Array.isArray(obj.miembros) ? obj.miembros : [],
        compromisos: obj.compromisos || {},
        pagos: obj.pagos || {},
        historial: Array.isArray(obj.historial) ? obj.historial : [],
      };
      // migración: nombre genérico antiguo -> nombre real de la iglesia
      if (resultado.config.iglesia === "Mi Iglesia") {
        resultado.config.iglesia = base.config.iglesia;
      }
      return resultado;
    } catch (e) {
      console.error("Error cargando datos, se usa estructura nueva:", e);
      return porDefecto();
    }
  }

  /** Guardado automático tras cada cambio. */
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

  /* ----------------------- miembros ----------------------- */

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

  /**
   * Valida y agrega una persona. Devuelve {ok, error, miembro}.
   */
  function agregarMiembro(campos) {
    const nombre = String(campos.nombre || "").trim();
    if (!nombre) return { ok: false, error: "El nombre es obligatorio." };

    let numero = normalizarNumero(campos.numero);
    if (numero === null) numero = siguienteNumero();
    if (porNumero(numero)) {
      return { ok: false, error: `El número ${numero} ya está usado por ${porNumero(numero).nombre}.` };
    }

    const miembro = {
      id: nuevoId(),
      numero,
      nombre,
      telefono: String(campos.telefono || "").trim(),
      grupo: String(campos.grupo || "").trim(),
      ministerio: String(campos.ministerio || "").trim(),
      tipo: campos.tipo === "simpatizante" ? "simpatizante" : "miembro",
      estado: campos.estado === "inactivo" ? "inactivo" : "activo",
      observaciones: String(campos.observaciones || "").trim(),
      creado: new Date().toISOString(),
    };
    datos.miembros.push(miembro);
    registrarHistorial(miembro, "alta", null, campos.observaciones || "");
    guardar();
    return { ok: true, miembro };
  }

  /**
   * Edita datos de una persona (nunca toca su historial).
   */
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
    m.grupo = String(campos.grupo || "").trim();
    m.ministerio = String(campos.ministerio || "").trim();
    m.tipo = campos.tipo === "simpatizante" ? "simpatizante" : "miembro";
    m.estado = campos.estado === "inactivo" ? "inactivo" : "activo";
    m.observaciones = String(campos.observaciones || "").trim();
    guardar();
    return { ok: true, miembro: m };
  }

  /**
   * Elimina una persona. Si borrarHistorial=false, su historial se conserva.
   */
  function eliminarMiembro(id, borrarHistorial) {
    const m = porId(id);
    if (!m) return { ok: false, error: "No existe esa persona." };
    datos.miembros = datos.miembros.filter(x => x.id !== id);
    delete datos.compromisos[id];
    delete datos.pagos[id];
    if (borrarHistorial) {
      datos.historial = datos.historial.filter(h => h.miembroId !== id);
    } else {
      registrarHistorial(m, "baja", null, "Persona eliminada (historial conservado)");
    }
    guardar();
    return { ok: true };
  }

  function tieneCompromiso(id) {
    return Object.prototype.hasOwnProperty.call(datos.compromisos, id);
  }

  /* ----------------------- compromisos ----------------------- */

  /**
   * Registra o actualiza el compromiso de una persona.
   */
  function registrarCompromiso(id, valor, observaciones = "") {
    const m = porId(id);
    if (!m) return { ok: false, error: "No existe esa persona." };
    const v = Number(valor);
    if (!Number.isFinite(v) || v < 0) return { ok: false, error: "El valor no es válido (no se permiten negativos)." };

    const previo = datos.compromisos[id];
    datos.compromisos[id] = { valor: v, fecha: new Date().toISOString() };
    registrarHistorial(m, previo ? "actualización" : "registro", v, observaciones);
    guardar();
    return { ok: true, previo: previo ? previo.valor : null };
  }

  function quitarCompromiso(id, observaciones = "") {
    const m = porId(id);
    if (!m || !tieneCompromiso(id)) return { ok: false, error: "No hay compromiso que quitar." };
    const previo = datos.compromisos[id].valor;
    delete datos.compromisos[id];
    registrarHistorial(m, "eliminación de compromiso", previo, observaciones);
    guardar();
    return { ok: true };
  }

  /* ----------------------- pagos (abonos) ----------------------- */

  function pagosDe(id) {
    return datos.pagos[id] || [];
  }

  function totalPagado(id) {
    return pagosDe(id).reduce((a, p) => a + p.valor, 0);
  }

  /** Saldo pendiente = compromiso - pagado (nunca negativo). */
  function saldoDe(id) {
    const c = datos.compromisos[id];
    return Math.max(0, (c ? c.valor : 0) - totalPagado(id));
  }

  /** Registra un pago o abono. */
  function registrarPago(id, valor, observaciones = "") {
    const m = porId(id);
    if (!m) return { ok: false, error: "No existe esa persona." };
    const v = Number(valor);
    if (!Number.isFinite(v) || v <= 0) return { ok: false, error: "El valor del pago debe ser mayor que cero." };
    if (!datos.pagos[id]) datos.pagos[id] = [];
    datos.pagos[id].push({ valor: v, fecha: new Date().toISOString() });
    registrarHistorial(m, "pago", v, observaciones);
    guardar();
    return { ok: true, pagado: totalPagado(id), saldo: saldoDe(id) };
  }

  /** Anula el último pago de una persona (para corregir errores). */
  function quitarUltimoPago(id, observaciones = "") {
    const m = porId(id);
    const lista = datos.pagos[id];
    if (!m || !lista || !lista.length) return { ok: false, error: "No hay pagos que anular." };
    const ultimo = lista.pop();
    if (!lista.length) delete datos.pagos[id];
    registrarHistorial(m, "anulación de pago", ultimo.valor, observaciones || "Último pago anulado");
    guardar();
    return { ok: true, valor: ultimo.valor };
  }

  /* ----------------------- historial ----------------------- */

  function registrarHistorial(miembro, accion, valor, observaciones) {
    datos.historial.push({
      id: nuevoId(),
      fecha: new Date().toISOString(),
      miembroId: miembro.id,
      numero: miembro.numero,
      nombre: miembro.nombre,
      accion,
      valor: valor === null || valor === undefined ? null : Number(valor),
      usuario: datos.config.operador || "—",
      observaciones: String(observaciones || "").trim(),
    });
  }

  function historialDe(id) {
    return datos.historial.filter(h => h.miembroId === id).slice().reverse();
  }

  /* ----------------------- estadísticas ----------------------- */

  /**
   * Calcula TODAS las cifras del tablero en una pasada.
   */
  function estadisticas() {
    const activos = datos.miembros.filter(m => m.estado === "activo");
    const conCompromiso = activos.filter(m => tieneCompromiso(m.id));
    const valores = conCompromiso.map(m => ({ m, v: datos.compromisos[m.id].valor }));

    const suma = lista => lista.reduce((a, x) => a + x.v, 0);
    const deMiembros = valores.filter(x => x.m.tipo === "miembro");
    const deSimp = valores.filter(x => x.m.tipo === "simpatizante");

    const total = suma(valores);
    const meta = Number(datos.config.meta) || 0;
    let mayor = null, menor = null;
    for (const x of valores) {
      if (!mayor || x.v > mayor.v) mayor = x;
      if (!menor || x.v < menor.v) menor = x;
    }

    // cifras de pagos
    let pagado = 0, alDia = 0, deben = 0;
    for (const x of valores) {
      const p = totalPagado(x.m.id);
      pagado += p;
      if (p >= x.v) alDia++; else deben++;
    }

    return {
      meta,
      total,
      subMiembros: suma(deMiembros),
      subSimpatizantes: suma(deSimp),
      nMiembros: activos.filter(m => m.tipo === "miembro").length,
      nSimpatizantes: activos.filter(m => m.tipo === "simpatizante").length,
      registrados: conCompromiso.length,
      pendientes: activos.length - conCompromiso.length,
      promedio: conCompromiso.length ? total / conCompromiso.length : 0,
      mayor: mayor ? { valor: mayor.v, nombre: mayor.m.nombre } : null,
      menor: menor ? { valor: menor.v, nombre: menor.m.nombre } : null,
      porcentaje: meta > 0 ? Math.min(100, (total / meta) * 100) : 0,
      saldo: Math.max(0, meta - total),
      // pagos
      pagado,
      porCobrar: Math.max(0, total - pagado),
      alDia,
      deben,
      pctPagado: total > 0 ? Math.min(100, (pagado / total) * 100) : 0,
    };
  }

  /* ----------------------- campañas / limpieza ----------------------- */

  /** Inicia campaña nueva: borra compromisos, conserva miembros e historial. */
  function nuevaCampana() {
    for (const id of Object.keys(datos.compromisos)) {
      const m = porId(id);
      if (m) registrarHistorial(m, "cierre de campaña", datos.compromisos[id].valor,
        `Campaña "${datos.config.campana}" cerrada`);
    }
    datos.compromisos = {};
    datos.pagos = {};
    guardar();
  }

  function borrarTodo() {
    datos = porDefecto();
    guardar();
  }

  /* ----------------------- respaldos ----------------------- */

  function exportarRespaldo() {
    return JSON.stringify({ app: "control-aportes", exportado: new Date().toISOString(), datos }, null, 2);
  }

  function importarRespaldo(texto) {
    try {
      const obj = JSON.parse(texto);
      const d = obj.datos || obj; // acepta respaldo o el objeto crudo
      if (!Array.isArray(d.miembros)) return { ok: false, error: "El archivo no es un respaldo válido." };
      const base = porDefecto();
      datos = {
        ...base, ...d,
        config: { ...base.config, ...(d.config || {}) },
        compromisos: d.compromisos || {},
        pagos: d.pagos || {},
        historial: Array.isArray(d.historial) ? d.historial : [],
      };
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
    get compromisos() { return datos.compromisos; },
    get historial() { return datos.historial; },
    guardar,
    siguienteNumero, porNumero, porId,
    agregarMiembro, editarMiembro, eliminarMiembro,
    tieneCompromiso, registrarCompromiso, quitarCompromiso,
    pagosDe, totalPagado, saldoDe, registrarPago, quitarUltimoPago,
    historialDe, estadisticas,
    nuevaCampana, borrarTodo,
    exportarRespaldo, importarRespaldo,
  };
})();
