/* ============================================================
   app.js — Interfaz y eventos (consciente de ACTIVIDADES)
   Tipos: aportes (dinero) · ventas (productos $) · materiales (especie)
   ============================================================ */
"use strict";

const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const E = Util.escaparHTML;

function toast(mensaje, tipo = "") {
  const t = document.createElement("div");
  t.className = "toast " + tipo;
  t.textContent = mensaje;
  $("#toasts").appendChild(t);
  setTimeout(() => { t.style.opacity = "0"; t.style.transition = "opacity .3s"; }, 1800);
  setTimeout(() => t.remove(), 2200);
}

const ICONO_TIPO = { aportes: "💰", ventas: "🧁", materiales: "🧱" };
const NOMBRE_TIPO = { aportes: "Aportes", ventas: "Ventas", materiales: "Materiales" };
function tipoAct() { return Datos.actividadActiva().tipo; }
function esMateriales() { return tipoAct() === "materiales"; }

/** Formatea dinero; en materiales antepone ≈ (valor estimado). */
function money(v) { return (esMateriales() ? "≈ " : "") + Util.moneda(v); }

/* ----------------------- navegación ----------------------- */
let vistaActual = "inicio";

function irA(vista) {
  vistaActual = vista;
  $$(".vista").forEach(v => v.classList.add("oculta"));
  $("#vista-" + vista).classList.remove("oculta");
  $$(".nav-btn").forEach(b => b.classList.toggle("activo", b.dataset.vista === vista));
  if (vista === "inicio") pintarDashboard();
  if (vista === "registro") { prepararRegistro(); pintarMiniResumen(); setTimeout(() => $("#reg-numero").focus(), 60); }
  if (vista === "captura") pintarCaptura();
  if (vista === "miembros") pintarMiembros();
  if (vista === "reportes") pintarReporte();
  if (vista === "ajustes") pintarAjustes();
  window.scrollTo({ top: 0 });
}
$$(".nav-btn").forEach(b => b.addEventListener("click", () => irA(b.dataset.vista)));
$$("[data-ir]").forEach(b => b.addEventListener("click", () => irA(b.dataset.ir)));

/* ----------------------- tema, cabecera, barra de actividad ----------------------- */
function aplicarTema() {
  const cfg = Datos.config;
  document.documentElement.dataset.tema = cfg.tema;
  document.documentElement.style.setProperty("--acento", cfg.color || "#6d28d9");
  $("#btn-tema").textContent = cfg.tema === "oscuro" ? "☀️" : "🌙";
  $("#cab-iglesia").textContent = cfg.iglesia;
  $("#cab-logo").src = cfg.logo || "iconos/logo-iglesia.png";
  pintarBarraActividad();
}

function pintarBarraActividad() {
  const a = Datos.actividadActiva();
  $("#cab-campana").textContent = a.nombre;
  $("#act-nombre-bar").textContent = a.nombre;
  $("#act-ico").textContent = ICONO_TIPO[a.tipo];
  $("#act-tipo-bar").textContent = NOMBRE_TIPO[a.tipo];
}

$("#btn-tema").addEventListener("click", () => {
  Datos.config.tema = Datos.config.tema === "oscuro" ? "claro" : "oscuro";
  Datos.guardar();
  aplicarTema();
});

function tictac() {
  const ahora = new Date();
  $("#cab-reloj").textContent = ahora.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
  $("#dash-hora").textContent = ahora.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  $("#dash-fecha").textContent = ahora.toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}
setInterval(tictac, 1000);

/* ----------------------- actividades ----------------------- */
$("#btn-actividad").addEventListener("click", abrirModalActividades);
$("#btn-abrir-actividades").addEventListener("click", abrirModalActividades);
$("#act-cerrar").addEventListener("click", cerrarModales);

function abrirModalActividades() {
  const cont = $("#lista-actividades");
  cont.innerHTML = Datos.actividades.map(a => {
    const s = a.id === Datos.actividadActiva().id;
    return `<div class="act-item ${s ? "act-actual" : ""}">
      <button class="act-elegir" data-cambiar="${a.id}">
        <span class="act-ico">${ICONO_TIPO[a.tipo]}</span>
        <span><b>${E(a.nombre)}</b><br><span class="texto-suave">${NOMBRE_TIPO[a.tipo]}${s ? " · actual" : ""}</span></span>
      </button>
      <div class="act-acciones">
        <button class="btn-mini" data-renombrar="${a.id}" title="Renombrar">✏️</button>
        <button class="btn-mini" data-borrar-act="${a.id}" title="Borrar">🗑</button>
      </div>
    </div>`;
  }).join("");
  mostrarModal("#modal-actividades");
}

$("#lista-actividades").addEventListener("click", e => {
  const cambiar = e.target.closest("[data-cambiar]");
  const renombrar = e.target.closest("[data-renombrar]");
  const borrar = e.target.closest("[data-borrar-act]");
  if (cambiar) {
    Datos.cambiarActividad(cambiar.dataset.cambiar);
    cerrarModales();
    aplicarTema();
    toast("Actividad: " + Datos.actividadActiva().nombre, "exito");
    irA("inicio");
  } else if (renombrar) {
    abrirFormActividad(renombrar.dataset.renombrar);
  } else if (borrar) {
    confirmarBorrarActividad(borrar.dataset.borrarAct);
  }
});

$("#btn-crear-actividad").addEventListener("click", () => abrirFormActividad(null));

let actEditandoId = null;
function abrirFormActividad(id) {
  actEditandoId = id;
  const a = id ? Datos.actividades.find(x => x.id === id) : null;
  $("#af-titulo").textContent = a ? "Renombrar actividad" : "Nueva actividad";
  $("#af-nombre").value = a ? a.nombre : "";
  $("#af-tipo").value = a ? a.tipo : "aportes";
  $("#af-meta").value = a ? (a.meta || "") : "";
  // el tipo no se cambia al renombrar (para no romper sus datos)
  $("#af-campo-tipo").classList.toggle("oculta", !!a);
  $("#af-error").classList.add("oculta");
  actualizarNotaTipo();
  mostrarModal("#modal-actividad-form");
  setTimeout(() => $("#af-nombre").focus(), 80);
}

function actualizarNotaTipo() {
  const t = $("#af-tipo").value;
  const notas = {
    aportes: "Cada persona promete un monto y luego lo paga.",
    ventas: "Defines productos con precio; registras cuántos encarga cada persona.",
    materiales: "Donaciones en especie: materiales por cantidad. El precio es opcional (valor estimado).",
  };
  $("#af-nota").textContent = notas[t];
  $("#af-meta-lbl").textContent = t === "materiales" ? "Meta de valor estimado (opcional)" : "Meta económica (opcional)";
}
$("#af-tipo").addEventListener("change", actualizarNotaTipo);
$("#af-cancelar").addEventListener("click", () => { abrirModalActividades(); });

$("#af-guardar").addEventListener("click", () => {
  const nombre = $("#af-nombre").value.trim();
  const meta = $("#af-meta").value;
  if (!nombre) { $("#af-error").textContent = "Escribe el nombre."; $("#af-error").classList.remove("oculta"); return; }
  if (actEditandoId) {
    Datos.renombrarActividad(actEditandoId, nombre);
    Datos.setMetaActividad(actEditandoId, meta);
    toast("Actividad actualizada", "exito");
  } else {
    const r = Datos.crearActividad({ nombre, tipo: $("#af-tipo").value, meta });
    if (!r.ok) { $("#af-error").textContent = r.error; $("#af-error").classList.remove("oculta"); return; }
    toast("✅ Actividad creada: " + nombre, "exito");
  }
  cerrarModales();
  aplicarTema();
  irA("inicio");
});

function confirmarBorrarActividad(id) {
  const a = Datos.actividades.find(x => x.id === id);
  if (!a) return;
  if (Datos.actividades.length <= 1) {
    toast("No puedes borrar la única actividad", "error");
    return;
  }
  const nReg = Object.keys(a.compromisos).length + Object.keys(a.pedidos).length;
  confirmar("Borrar actividad “" + a.nombre + "”",
    (nReg ? `Esta actividad tiene ${nReg} registro(s). ` : "") +
    "Se borrará junto con sus productos, pedidos y pagos. La lista de personas NO se toca. ¿Continuar?",
    [
      { texto: "Sí, borrar actividad", clase: "btn-peligro", al: () => {
        Datos.borrarActividad(id);
        toast("Actividad borrada", "exito");
        aplicarTema();
        abrirModalActividades();
        irA("inicio");
      }},
      { texto: "Cancelar", al: abrirModalActividades },
    ]);
}

/* ----------------------- productos (ventas / materiales) ----------------------- */
function pintarProductosAjustes() {
  const t = tipoAct();
  const mostrar = t !== "aportes";
  $("#tarjeta-productos").classList.toggle("oculta", !mostrar);
  if (!mostrar) return;
  $("#prod-titulo").textContent = (t === "ventas" ? "🧁 Productos" : "🧱 Materiales");
  $("#prod-ayuda").textContent = t === "ventas"
    ? "Define los productos con su precio."
    : "Define los materiales y su unidad. El precio es opcional (valor estimado).";
  const prods = Datos.productos();
  $("#lista-productos").innerHTML = prods.length ? prods.map(p => `
    <div class="prod-item">
      <div>
        <b>${E(p.nombre)}</b>
        <span class="texto-suave">${p.precio ? Util.moneda(p.precio) : "sin precio"}${p.unidad ? " · " + E(p.unidad) : ""}</span>
      </div>
      <div class="act-acciones">
        <button class="btn-mini" data-editar-prod="${p.id}">✏️</button>
        <button class="btn-mini" data-borrar-prod="${p.id}">🗑</button>
      </div>
    </div>`).join("") : '<div class="vacio">Aún no hay productos. Toca "Agregar".</div>';
}

$("#btn-agregar-producto").addEventListener("click", () => abrirModalProducto(null));
$("#lista-productos").addEventListener("click", e => {
  const ed = e.target.closest("[data-editar-prod]");
  const bo = e.target.closest("[data-borrar-prod]");
  if (ed) abrirModalProducto(ed.dataset.editarProd);
  if (bo) {
    const p = Datos.productoPorId(bo.dataset.borrarProd);
    confirmar("Borrar “" + p.nombre + "”",
      "Se quitará el producto y sus cantidades en esta actividad. ¿Continuar?",
      [
        { texto: "Sí, borrar", clase: "btn-peligro", al: () => { Datos.eliminarProducto(p.id); pintarProductosAjustes(); toast("Producto borrado"); }},
        { texto: "Cancelar" },
      ]);
  }
});

let prodEditandoId = null;
function abrirModalProducto(id) {
  prodEditandoId = id;
  const p = id ? Datos.productoPorId(id) : null;
  const mat = esMateriales();
  $("#pf-titulo").textContent = (p ? "Editar " : "Nuevo ") + (mat ? "material" : "producto");
  $("#pf-nombre").value = p ? p.nombre : "";
  $("#pf-precio").value = p ? (p.precio || "") : "";
  $("#pf-unidad").value = p ? (p.unidad || "") : "";
  $("#pf-precio-lbl").textContent = mat ? "Precio de referencia (opcional)" : "Precio";
  $("#pf-campo-unidad").classList.toggle("oculta", !mat);
  $("#pf-error").classList.add("oculta");
  mostrarModal("#modal-producto");
  setTimeout(() => $("#pf-nombre").focus(), 80);
}
$("#pf-cancelar").addEventListener("click", cerrarModales);
$("#pf-guardar").addEventListener("click", () => {
  const campos = { nombre: $("#pf-nombre").value, precio: $("#pf-precio").value, unidad: $("#pf-unidad").value };
  const r = prodEditandoId ? Datos.editarProducto(prodEditandoId, campos) : Datos.agregarProducto(campos);
  if (!r.ok) { $("#pf-error").textContent = r.error; $("#pf-error").classList.remove("oculta"); return; }
  cerrarModales();
  pintarProductosAjustes();
  toast(prodEditandoId ? "Producto actualizado" : "Producto agregado", "exito");
});

/* ----------------------- dashboard ----------------------- */
function pintarDashboard() {
  const s = Datos.estadisticas();
  const mat = s.tipo === "materiales";
  $("#dash-total").textContent = money(s.total);
  $("#dash-meta").textContent = money(s.meta);
  $("#dash-barra").style.width = s.porcentaje.toFixed(1) + "%";
  $("#dash-porcentaje").textContent = s.porcentaje.toFixed(1) + "%";
  $("#dash-saldo").textContent = s.meta <= 0 ? "Sin meta definida"
    : (s.saldo > 0 ? "Faltan " + money(s.saldo) : "🎉 ¡Meta alcanzada!");
  $("#dash-sub-miembros").textContent = money(s.subMiembros);
  $("#dash-n-miembros").textContent = s.nMiembros + " personas";
  $("#dash-sub-simp").textContent = money(s.subSimpatizantes);
  $("#dash-n-simp").textContent = s.nSimpatizantes + " personas";
  $("#dash-registrados").textContent = s.registrados;
  $("#dash-pendientes").textContent = s.pendientes;
  $("#dash-promedio").textContent = money(s.promedio);
  $("#dash-mayor").textContent = s.mayor ? money(s.mayor.valor) : "—";
  $("#dash-mayor-nombre").textContent = s.mayor ? s.mayor.nombre : "—";
  $("#dash-menor").textContent = s.menor ? money(s.menor.valor) : "—";
  $("#dash-menor-nombre").textContent = s.menor ? s.menor.nombre : "—";
  // recaudo / entrega
  $("#dash-barra-pago").style.width = s.pctPagado.toFixed(1) + "%";
  $("#dash-pct-pagado").textContent = s.pctPagado.toFixed(1) + (mat ? "% entregado" : "% pagado");
  $("#dash-porcobrar").textContent = (mat ? "Por entregar: " : "Por cobrar: ") + money(s.porCobrar);
  $("#dash-pagado").textContent = money(s.pagado);
  $("#dash-aldia").textContent = s.alDia + (mat ? " entregaron" : " al día");
  $("#dash-deben-valor").textContent = money(s.porCobrar);
  $("#dash-deben-n").textContent = s.deben + " personas";
  // etiquetas que cambian según tipo
  $$("#vista-inicio .etiqueta").forEach(el => {
    if (el.dataset.fijo) return;
  });
  document.querySelector('#dash-total').closest('.progreso-tarjeta')
    .querySelector('.etiqueta').textContent = mat ? "Valor estimado donado" : "Total comprometido";
}

/* ----------------------- registro rápido (type-aware) ----------------------- */
let regPersona = null;
let modoRegistro = "A"; // A = compromiso/pedido · B = pago/entrega

function etiquetasModo() {
  const t = tipoAct();
  if (t === "aportes") return ["📋 Compromiso", "💰 Pago"];
  if (t === "ventas") return ["🧁 Pedido", "💰 Pago"];
  return ["🧱 Compromiso", "📦 Entrega"];
}

function prepararRegistro() {
  const [a, b] = etiquetasModo();
  $("#modo-a").textContent = a;
  $("#modo-b").textContent = b;
  cambiarModo(modoRegistro, true);
}

function cambiarModo(modo, silencioso) {
  modoRegistro = modo;
  const t = tipoAct();
  $("#modo-a").classList.toggle("activo", modo === "A");
  $("#modo-b").classList.toggle("activo", modo === "B");
  $("#modo-b").classList.toggle("modo-pago-activo", modo === "B");

  // ¿qué bloque de captura usar?
  const usaGrid =
    (t === "ventas" && modo === "A") ||
    (t === "materiales"); // materiales usa grid en ambos modos
  $("#reg-valor-bloque").classList.toggle("oculta", usaGrid);
  $("#reg-grid-bloque").classList.toggle("oculta", !usaGrid);

  // textos del botón y etiqueta
  const [ , ] = etiquetasModo();
  if (usaGrid) {
    $("#reg-grid-total-lbl").textContent =
      (t === "materiales" && modo === "B") ? "Valor entregado" : "Total del pedido";
    $("#reg-guardar").textContent =
      t === "ventas" ? "🧁 Guardar pedido"
      : (modo === "A" ? "🧱 Guardar compromiso" : "📦 Guardar entrega");
    $("#reg-guardar").className = "btn btn-grande btn-bloque " + (modo === "B" ? "btn-exito" : "btn-primario");
  } else {
    $("#reg-valor-etiqueta").textContent = modo === "B" ? "Valor del pago / abono" : "Valor del compromiso";
    $("#reg-guardar").textContent = modo === "B" ? "💰 Registrar pago" : "💾 Guardar compromiso";
    $("#reg-guardar").className = "btn btn-grande btn-bloque " + (modo === "B" ? "btn-exito" : "btn-primario");
  }
  if (regPersona) mostrarInfoRegistro(regPersona, true);
  if (!silencioso) $("#reg-numero").focus();
}
$("#modo-a").addEventListener("click", () => cambiarModo("A"));
$("#modo-b").addEventListener("click", () => cambiarModo("B"));

function pintarMiniResumen() {
  const s = Datos.estadisticas();
  $("#reg-total").textContent = money(s.total);
  $("#reg-avance").textContent = s.porcentaje.toFixed(1) + "%";
  $("#reg-pend").textContent = s.pendientes;
}

function mostrarInfoRegistro(m, huboTexto) {
  regPersona = m;
  $("#reg-noexiste").classList.toggle("oculta", !(huboTexto && !m));
  $("#reg-info").classList.toggle("oculta", !m);
  if (!m) return;
  const t = tipoAct();
  $("#reg-nombre").textContent = m.numero + " · " + m.nombre;
  $("#reg-tipo").textContent = m.tipo === "miembro" ? "Miembro" : "Simpatizante";
  $("#reg-tipo").className = "badge " + (m.tipo === "miembro" ? "badge-acento" : "badge-suave");

  const hayPagos = Datos.pagosDe(m.id).length > 0;
  $("#reg-deshacer-pago").classList.toggle("oculta", !(modoRegistro === "B" && t !== "materiales" && hayPagos));

  // ficha de estado
  const prev = $("#reg-previo");
  const comp = Datos.valorComprometido(m.id);
  if (t === "materiales") {
    prev.classList.remove("oculta");
    const ped = Datos.pedidoDe(m.id);
    const nItems = Object.keys(ped).length;
    if (!nItems) prev.textContent = "Sin compromiso de materiales aún.";
    else prev.textContent = Datos.materialPendiente(m.id)
      ? "🧱 Comprometió " + nItems + " material(es) · falta entregar"
      : "✅ Entregó todo lo comprometido";
  } else if (modoRegistro === "B") {
    prev.classList.remove("oculta");
    if (Datos.tieneCompromiso(m.id)) {
      const pagado = Datos.totalPagado(m.id), saldo = Datos.saldoDe(m.id);
      prev.textContent = saldo <= 0
        ? "✅ Al día — " + (t === "ventas" ? "Pedido: " : "Compromiso: ") + money(comp) + " · Pagado: " + money(pagado)
        : (t === "ventas" ? "Pedido: " : "Compromiso: ") + money(comp) + " · Pagado: " + money(pagado) + " · Debe: " + money(saldo);
    } else {
      prev.textContent = "⚠️ No tiene " + (t === "ventas" ? "pedido" : "compromiso") + " (el pago se acepta igual)";
    }
  } else {
    // modo A (compromiso aportes, o pedido ventas)
    const tiene = Datos.tieneCompromiso(m.id);
    prev.classList.toggle("oculta", !tiene);
    if (tiene) prev.textContent = t === "ventas"
      ? "🧁 Ya tiene un pedido de " + money(comp) + " (puedes ajustarlo abajo)"
      : "⚠️ Ya tiene compromiso: " + money(comp) + " (se actualizará)";
  }

  // si usa grid, pintarlo
  const usaGrid = !$("#reg-grid-bloque").classList.contains("oculta");
  if (usaGrid) pintarGridRegistro(m);
}

function pintarGridRegistro(m) {
  const prods = Datos.productos();
  const grid = $("#reg-grid");
  const esEntrega = (esMateriales() && modoRegistro === "B");
  $("#reg-grid-vacio").classList.toggle("oculta", prods.length > 0);
  if (!prods.length) { grid.innerHTML = ""; $("#reg-grid-total").textContent = money(0); return; }
  const actual = esEntrega ? Datos.entregasDe(m.id) : Datos.pedidoDe(m.id);
  grid.innerHTML = prods.map(p => {
    const val = actual[p.id] || 0;
    const pedido = Datos.cantidadPedida(m.id, p.id);
    const hint = esEntrega
      ? ("de " + pedido + (p.unidad ? " " + E(p.unidad) : ""))
      : (p.precio ? Util.moneda(p.precio) : "") + (p.unidad ? (p.precio ? " · " : "") + E(p.unidad) : "");
    return `<div class="reg-fila-prod">
      <div class="reg-prod-info"><b>${E(p.nombre)}</b><span class="texto-suave">${hint}</span></div>
      <input class="reg-prod-cant" type="number" inputmode="numeric" min="0" ${esEntrega ? `max="${pedido}"` : ""}
             data-prod="${p.id}" value="${val || ""}" placeholder="0">
    </div>`;
  }).join("");
  grid.querySelectorAll("input").forEach(inp => inp.addEventListener("input", recalcularGrid));
  recalcularGrid();
}

function leerGrid() {
  const mapa = {};
  $$("#reg-grid input").forEach(inp => { mapa[inp.dataset.prod] = Math.max(0, parseInt(inp.value, 10) || 0); });
  return mapa;
}
function recalcularGrid() {
  const mapa = leerGrid();
  let total = 0;
  for (const p of Datos.productos()) total += (mapa[p.id] || 0) * (Number(p.precio) || 0);
  $("#reg-grid-total").textContent = money(total);
}

$("#reg-numero").addEventListener("input", () => {
  const m = Datos.porNumero($("#reg-numero").value);
  mostrarInfoRegistro(m, !!$("#reg-numero").value);
});
$("#reg-numero").addEventListener("keydown", e => {
  if (e.key === "Enter") {
    e.preventDefault();
    const usaGrid = !$("#reg-grid-bloque").classList.contains("oculta");
    if (usaGrid) { const f = $("#reg-grid input"); if (f) f.focus(); }
    else $("#reg-valor").focus();
  }
});
$("#reg-valor").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); guardarRegistro(); } });
$("#reg-guardar").addEventListener("click", guardarRegistro);

/* búsqueda por nombre */
$("#reg-nombre-buscar").addEventListener("input", () => {
  const texto = $("#reg-nombre-buscar").value.trim().toLowerCase();
  const caja = $("#reg-sugerencias");
  if (!texto) { caja.classList.add("oculta"); caja.innerHTML = ""; return; }
  const res = Datos.miembros
    .filter(m => m.nombre.toLowerCase().includes(texto))
    .sort((a, b) => a.nombre.localeCompare(b.nombre)).slice(0, 8);
  caja.innerHTML = res.length
    ? res.map(m => `<div class="sugerencia-item" data-id="${m.id}">
        <span class="sugerencia-nombre">${E(m.nombre)}</span><span class="sugerencia-num">N° ${m.numero}</span></div>`).join("")
    : '<div class="sugerencia-vacio">Sin coincidencias</div>';
  caja.classList.remove("oculta");
});
$("#reg-nombre-buscar").addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); const p = $("#reg-sugerencias .sugerencia-item"); if (p) p.click(); }
});
$("#reg-sugerencias").addEventListener("click", e => {
  const item = e.target.closest(".sugerencia-item");
  if (!item) return;
  const m = Datos.porId(item.dataset.id);
  if (!m) return;
  $("#reg-numero").value = m.numero;
  mostrarInfoRegistro(m, true);
  $("#reg-nombre-buscar").value = "";
  $("#reg-sugerencias").classList.add("oculta");
  $("#reg-sugerencias").innerHTML = "";
  const usaGrid = !$("#reg-grid-bloque").classList.contains("oculta");
  if (usaGrid) { const f = $("#reg-grid input"); if (f) f.focus(); } else $("#reg-valor").focus();
});
document.addEventListener("click", e => {
  if (!e.target.closest("#reg-nombre-buscar") && !e.target.closest("#reg-sugerencias"))
    $("#reg-sugerencias").classList.add("oculta");
});

function guardarRegistro() {
  if (!regPersona) { toast("Elige una persona", "error"); $("#reg-numero").focus(); return; }
  const t = tipoAct();
  const m = regPersona;
  const usaGrid = !$("#reg-grid-bloque").classList.contains("oculta");

  if (usaGrid) {
    const mapa = leerGrid();
    const totalUnidades = Object.values(mapa).reduce((s, x) => s + x, 0);
    if (esMateriales() && modoRegistro === "B") {
      const r = Datos.setEntregas(m.id, mapa);
      if (!r.ok) { toast(r.error, "error"); return; }
      toast("📦 " + m.nombre + ": entrega registrada", "exito");
    } else {
      if (totalUnidades === 0) { toast("Escribe al menos una cantidad", "error"); return; }
      const r = Datos.setPedido(m.id, mapa);
      if (!r.ok) { toast(r.error, "error"); return; }
      toast("✅ " + m.nombre + ": " + money(r.valor), "exito");
    }
  } else {
    const valor = $("#reg-valor").value;
    if (valor === "" || Number(valor) < 0) { toast("Escribe el valor", "error"); $("#reg-valor").focus(); return; }
    if (modoRegistro === "B") {
      const r = Datos.registrarPago(m.id, valor);
      if (!r.ok) { toast(r.error, "error"); return; }
      toast("💰 " + m.nombre + " pagó " + Util.moneda(valor) + (r.saldo > 0 ? " · debe " + Util.moneda(r.saldo) : " · ✅ al día"), "exito");
    } else {
      const r = Datos.registrarCompromiso(m.id, valor);
      if (!r.ok) { toast(r.error, "error"); return; }
      toast("✅ " + m.nombre + ": " + Util.moneda(valor), "exito");
    }
  }
  // limpiar
  $("#reg-numero").value = "";
  $("#reg-valor").value = "";
  $("#reg-nombre-buscar").value = "";
  $("#reg-sugerencias").classList.add("oculta");
  $("#reg-info").classList.add("oculta");
  $("#reg-grid").innerHTML = "";
  $("#reg-grid-total").textContent = money(0);
  regPersona = null;
  pintarMiniResumen();
  $("#reg-numero").focus();
}

$("#reg-deshacer-pago").addEventListener("click", () => {
  if (!regPersona) return;
  const pagos = Datos.pagosDe(regPersona.id);
  if (!pagos.length) return;
  const persona = regPersona, ultimo = pagos[pagos.length - 1].valor;
  confirmar("Anular último pago",
    `Se anulará el último pago de ${persona.nombre} por ${Util.moneda(ultimo)}. ¿Continuar?`,
    [
      { texto: "Sí, anular", clase: "btn-peligro-suave", al: () => {
        const r = Datos.quitarUltimoPago(persona.id);
        if (r.ok) { toast("↩ Pago de " + Util.moneda(r.valor) + " anulado", "exito"); if (regPersona) mostrarInfoRegistro(persona, true); pintarMiniResumen(); }
        else toast(r.error, "error");
      }},
      { texto: "Cancelar" },
    ]);
});

/* --- persona nueva sin lista --- */
$("#btn-persona-nueva").addEventListener("click", () => {
  const tarjeta = $("#tarjeta-persona-nueva");
  tarjeta.classList.remove("oculta");
  $("#pn-error").classList.add("oculta");
  $("#pn-nombre").value = ""; $("#pn-valor").value = ""; $("#pn-tipo").value = "simpatizante";
  // en ventas/materiales el valor no aplica (se registra con productos luego)
  $("#pn-valor").closest(".campo").classList.toggle("oculta", tipoAct() !== "aportes");
  tarjeta.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => $("#pn-nombre").focus(), 150);
});
$("#pn-cancelar").addEventListener("click", () => $("#tarjeta-persona-nueva").classList.add("oculta"));
$("#pn-nombre").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#pn-valor").focus(); } });
$("#pn-valor").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); guardarPersonaNueva(); } });
$("#pn-guardar").addEventListener("click", guardarPersonaNueva);

function guardarPersonaNueva() {
  const nombre = $("#pn-nombre").value.trim();
  if (!nombre) { $("#pn-error").textContent = "Escribe el nombre."; $("#pn-error").classList.remove("oculta"); $("#pn-nombre").focus(); return; }
  const r = Datos.agregarMiembro({ nombre, tipo: $("#pn-tipo").value });
  if (!r.ok) { $("#pn-error").textContent = r.error; $("#pn-error").classList.remove("oculta"); return; }
  const valor = $("#pn-valor").value;
  if (tipoAct() === "aportes" && valor !== "" && Number(valor) >= 0) {
    Datos.registrarCompromiso(r.miembro.id, valor, "Registrado sin lista (nuevo)");
  }
  toast("✅ " + r.miembro.nombre + " agregado (N° " + r.miembro.numero + ")", "exito");
  $("#tarjeta-persona-nueva").classList.add("oculta");
  // seleccionarlo para seguir registrando
  $("#reg-numero").value = r.miembro.numero;
  mostrarInfoRegistro(r.miembro, true);
  pintarMiniResumen(); pintarDashboard();
}

/* ----------------------- captura masiva (solo aportes) ----------------------- */
function pintarCaptura() {
  const t = tipoAct();
  const soloAportes = t === "aportes";
  $("#cap-cuerpo").closest(".tarjeta").classList.toggle("oculta", !soloAportes);
  if (!soloAportes) {
    if (!$("#cap-aviso-tipo")) {
      const div = document.createElement("div");
      div.id = "cap-aviso-tipo"; div.className = "tarjeta";
      div.innerHTML = '<div class="vacio">La captura masiva es para actividades de <b>Aportes</b>.<br>En Ventas o Materiales usa <b>⚡ Registro</b> para los pedidos.</div>';
      $("#vista-captura").appendChild(div);
    }
    $("#cap-aviso-tipo").classList.remove("oculta");
    return;
  }
  if ($("#cap-aviso-tipo")) $("#cap-aviso-tipo").classList.add("oculta");

  const filtro = ($("#cap-buscar").value || "").toLowerCase().trim();
  const s = Datos.estadisticas();
  actualizarCabeceraCaptura(s);
  const cuerpo = $("#cap-cuerpo");
  const lista = Datos.miembros
    .filter(m => !filtro || m.nombre.toLowerCase().includes(filtro) || String(m.numero).includes(filtro))
    .sort((a, b) => a.numero - b.numero);
  cuerpo.innerHTML = lista.map(m => {
    const tiene = Datos.tieneCompromiso(m.id);
    const val = tiene ? Datos.valorComprometido(m.id) : "";
    return `<tr data-id="${m.id}" class="${tiene ? "guardada" : ""}">
      <td class="num">${m.numero}</td>
      <td><div class="nombre-cap">${E(m.nombre)}</div><div class="tipo-cap">${m.tipo === "miembro" ? "Miembro" : "Simpatizante"}</div></td>
      <td class="col-valor"><input type="number" inputmode="numeric" min="0" value="${val}" placeholder="—"></td>
    </tr>`;
  }).join("");
  cuerpo.querySelectorAll("input").forEach(inp => {
    inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); guardarFilaCaptura(inp, true); } });
    inp.addEventListener("blur", () => guardarFilaCaptura(inp, false));
  });
}
function guardarFilaCaptura(inp, avanzar) {
  const tr = inp.closest("tr");
  const id = tr.dataset.id;
  const valor = inp.value.trim();
  const tenia = Datos.tieneCompromiso(id);
  const valorPrevio = tenia ? String(Datos.valorComprometido(id)) : "";
  if (valor !== "" && valor !== valorPrevio) {
    const r = Datos.registrarCompromiso(id, valor);
    if (!r.ok) { toast(r.error, "error"); return; }
    tr.classList.add("guardada");
    actualizarCabeceraCaptura();
  } else if (valor === "" && tenia && !avanzar) {
    Datos.quitarCompromiso(id, "Borrado en captura masiva");
    tr.classList.remove("guardada");
    actualizarCabeceraCaptura();
  }
  if (avanzar) {
    const filas = $$("#cap-cuerpo tr");
    const sig = filas[filas.indexOf(tr) + 1];
    if (sig) { const i = sig.querySelector("input"); i.focus(); i.select(); sig.scrollIntoView({ block: "center", behavior: "smooth" }); }
    else { inp.blur(); toast("🏁 Fin de la lista", "exito"); }
  }
}
function actualizarCabeceraCaptura(s) {
  s = s || Datos.estadisticas();
  $("#cap-total").textContent = money(s.total);
  $("#cap-avance").textContent = s.porcentaje.toFixed(1) + "%";
  $("#cap-reg").textContent = s.registrados + " / " + (s.registrados + s.pendientes);
  $("#cap-barra").style.width = s.porcentaje.toFixed(1) + "%";
}
$("#cap-buscar").addEventListener("input", pintarCaptura);

/* ----------------------- miembros ----------------------- */
let filtroMiembros = "todos";

function coincideBusqueda(m, texto) {
  if (!texto) return true;
  const t = texto.toLowerCase();
  return String(m.numero).includes(t) || m.nombre.toLowerCase().includes(t) ||
    (m.telefono || "").toLowerCase().includes(t) || m.tipo.includes(t);
}
function pasaFiltro(m) {
  const tiene = Datos.tieneCompromiso(m.id);
  switch (filtroMiembros) {
    case "miembros": return m.tipo === "miembro";
    case "simpatizantes": return m.tipo === "simpatizante";
    case "con": return tiene;
    case "sin": return !tiene;
    case "aldia": return tiene && Datos.cumplio(m.id);
    case "deben": return tiene && !Datos.cumplio(m.id);
    default: return true;
  }
}
function pintarMiembros() {
  const t = tipoAct();
  const texto = ($("#mie-buscar").value || "").trim();
  const lista = Datos.miembros.filter(m => coincideBusqueda(m, texto) && pasaFiltro(m)).sort((a, b) => a.numero - b.numero);
  // ajustar encabezados según tipo
  const ths = $$(".tabla-miembros thead th");
  ths[4].textContent = t === "aportes" ? "Compromiso" : (t === "ventas" ? "Pedido" : "Comprometido");
  ths[5].textContent = t === "materiales" ? "Entregado" : "Pagado";
  ths[6].textContent = t === "materiales" ? "Falta" : "Saldo";

  $("#mie-cuerpo").innerHTML = lista.map(m => {
    const tiene = Datos.tieneCompromiso(m.id);
    const comp = Datos.valorComprometido(m.id);
    const cumplido = tiene && Datos.cumplio(m.id);
    const recaudado = t === "materiales" ? Datos.valorEntregado(m.id) : Datos.totalPagado(m.id);
    let celdaFalta = "—";
    if (tiene) {
      celdaFalta = cumplido
        ? '<span class="badge badge-exito">✅ ' + (t === "materiales" ? "Entregó" : "Al día") + "</span>"
        : `<button class="btn-pago-total" data-cumplir="${m.id}">${t === "materiales" ? "📦 Entregó todo" : "💰 Pagó " + Util.moneda(Datos.saldoDe(m.id))}</button>`;
    }
    return `<tr>
      <td><b>${m.numero}</b></td>
      <td>${E(m.nombre)}</td>
      <td><span class="badge ${m.tipo === "miembro" ? "badge-acento" : "badge-suave"}">${m.tipo === "miembro" ? "Miembro" : "Simp."}</span></td>
      <td>${E(m.telefono) || "—"}</td>
      <td class="derecha">${tiene ? "<b>" + money(comp) + "</b>" : "—"}</td>
      <td class="derecha">${recaudado > 0 ? money(recaudado) : "—"}</td>
      <td>${celdaFalta}</td>
      <td class="acciones">
        <button class="btn-mini" title="Editar" data-accion="editar" data-id="${m.id}">✏️</button>
        <button class="btn-mini" title="Historial" data-accion="historial" data-id="${m.id}">📄</button>
        <button class="btn-mini" title="Eliminar" data-accion="eliminar" data-id="${m.id}">🗑</button>
      </td>
    </tr>`;
  }).join("");
  $("#mie-vacio").classList.toggle("oculta", lista.length > 0);
}
$("#mie-buscar").addEventListener("input", pintarMiembros);
$("#mie-filtros").addEventListener("click", e => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  filtroMiembros = chip.dataset.filtro;
  $$("#mie-filtros .chip").forEach(c => c.classList.toggle("activo", c === chip));
  pintarMiembros();
});
$("#mie-cuerpo").addEventListener("click", e => {
  const cumplir = e.target.closest("button[data-cumplir]");
  if (cumplir) {
    const m = Datos.porId(cumplir.dataset.cumplir);
    if (!m) return;
    const mat = esMateriales();
    const detalle = mat ? "todo lo que comprometió" : "el total de " + Util.moneda(Datos.saldoDe(m.id));
    confirmar(mat ? "Registrar entrega total" : "Registrar pago total",
      `¿${m.nombre} ${mat ? "entregó" : "pagó"} ${detalle}?`,
      [
        { texto: "Aceptar", clase: "btn-exito", al: () => {
          const r = mat ? Datos.entregarTodo(m.id) : Datos.registrarPago(m.id, Datos.saldoDe(m.id), "Pago total desde la lista");
          if (r.ok) { toast((mat ? "📦 " : "💰 ") + m.nombre + " · ✅ completo", "exito"); refrescarTodo(); }
          else toast(r.error, "error");
        }},
        { texto: "Cancelar" },
      ]);
    return;
  }
  const btn = e.target.closest("button[data-accion]");
  if (!btn) return;
  const id = btn.dataset.id;
  if (btn.dataset.accion === "editar") abrirModalMiembro(id);
  if (btn.dataset.accion === "historial") abrirHistorial(id);
  if (btn.dataset.accion === "eliminar") confirmarEliminar(id);
});
$("#btn-agregar-miembro").addEventListener("click", () => abrirModalMiembro(null));

/* ----------------------- modales genéricos ----------------------- */
function mostrarModal(idModal) {
  $("#fondo-modal").classList.remove("oculta");
  $$(".modal").forEach(m => m.classList.add("oculta"));
  $(idModal).classList.remove("oculta");
}
function cerrarModales() {
  $("#fondo-modal").classList.add("oculta");
  $$(".modal").forEach(m => m.classList.add("oculta"));
}
$("#fondo-modal").addEventListener("click", e => { if (e.target === $("#fondo-modal")) cerrarModales(); });

/* ----------------------- modal miembro ----------------------- */
let editandoId = null;
function abrirModalMiembro(id, tipoInicial) {
  editandoId = id;
  const m = id ? Datos.porId(id) : null;
  $("#mm-titulo").textContent = m ? "Editar persona" : (tipoInicial === "simpatizante" ? "Agregar simpatizante" : "Agregar persona");
  $("#mm-numero").value = m ? m.numero : Datos.siguienteNumero();
  $("#mm-nombre").value = m ? m.nombre : "";
  $("#mm-telefono").value = m ? m.telefono : "";
  $("#mm-tipo").value = m ? m.tipo : (tipoInicial || "miembro");
  $("#mm-observaciones").value = m ? m.observaciones : "";
  $("#mm-valor").value = "";
  // valor inicial solo al crear en actividades de aportes
  $("#mm-campo-valor").classList.toggle("oculta", !!m || tipoAct() !== "aportes");
  $$("#modal-miembro .campo-avanzado").forEach(c => c.classList.toggle("oculta", !m));
  $("#mm-error").classList.add("oculta");
  mostrarModal("#modal-miembro");
  setTimeout(() => $("#mm-nombre").focus(), 80);
}
$("#mm-cancelar").addEventListener("click", cerrarModales);
$("#mm-guardar").addEventListener("click", () => {
  const campos = {
    numero: $("#mm-numero").value, nombre: $("#mm-nombre").value,
    telefono: $("#mm-telefono").value, tipo: $("#mm-tipo").value,
    observaciones: $("#mm-observaciones").value,
  };
  const r = editandoId ? Datos.editarMiembro(editandoId, campos) : Datos.agregarMiembro(campos);
  if (!r.ok) { $("#mm-error").textContent = r.error; $("#mm-error").classList.remove("oculta"); return; }
  const valorInicial = $("#mm-valor").value;
  if (!editandoId && tipoAct() === "aportes" && valorInicial !== "" && Number(valorInicial) >= 0) {
    Datos.registrarCompromiso(r.miembro.id, valorInicial, "Registrado al crear");
  }
  cerrarModales();
  toast(editandoId ? "Cambios guardados" : "✅ " + r.miembro.nombre + " agregado (N° " + r.miembro.numero + ")", "exito");
  pintarMiembros(); pintarDashboard(); pintarMiniResumen();
});

/* ----------------------- confirmaciones ----------------------- */
function confirmar(titulo, mensaje, botones) {
  $("#mc-titulo").textContent = titulo;
  $("#mc-mensaje").textContent = mensaje;
  const cont = $("#mc-botones");
  cont.innerHTML = "";
  botones.forEach(b => {
    const btn = document.createElement("button");
    btn.className = "btn " + (b.clase || "btn-suave");
    btn.textContent = b.texto;
    btn.addEventListener("click", () => { cerrarModales(); if (b.al) b.al(); });
    cont.appendChild(btn);
  });
  mostrarModal("#modal-confirmar");
}
function confirmarEliminar(id) {
  const m = Datos.porId(id);
  if (!m) return;
  const tiene = Datos.historialDe(id).length > 0;
  if (tiene) {
    confirmar("Eliminar a " + m.nombre, "Esta persona tiene historial. ¿Qué deseas hacer?",
      [
        { texto: "Eliminar y conservar historial", clase: "btn-peligro-suave", al: () => { Datos.eliminarMiembro(id, false); toast("Persona eliminada"); refrescarTodo(); } },
        { texto: "Eliminar persona E historial", clase: "btn-peligro", al: () => { Datos.eliminarMiembro(id, true); toast("Persona e historial eliminados"); refrescarTodo(); } },
        { texto: "Cancelar" },
      ]);
  } else {
    confirmar("Eliminar a " + m.nombre, "¿Seguro que deseas eliminar esta persona?",
      [
        { texto: "Sí, eliminar", clase: "btn-peligro", al: () => { Datos.eliminarMiembro(id, true); toast("Persona eliminada"); refrescarTodo(); } },
        { texto: "Cancelar" },
      ]);
  }
}

/* ----------------------- historial ----------------------- */
function abrirHistorial(id) {
  const m = Datos.porId(id);
  if (!m) return;
  $("#mh-titulo").textContent = "📄 Historial · " + m.nombre;
  const lista = Datos.historialDe(id);
  $("#mh-lista").innerHTML = lista.length ? lista.map(h => `
    <div class="hist-item">
      <b>${h.valor !== null ? Util.moneda(h.valor) : ""}</b> ${E(h.accion)}
      <span class="texto-suave">${Util.fechaHora(h.fecha)} · ${E(h.actividadNombre || "")}${h.observaciones ? " · " + E(h.observaciones) : ""}</span>
    </div>`).join("") : '<div class="vacio">Sin movimientos.</div>';
  mostrarModal("#modal-historial");
}
$("#mh-cerrar").addEventListener("click", cerrarModales);

/* ----------------------- importación ----------------------- */
let importPendientes = [];
$("#btn-importar").addEventListener("click", () => $("#input-importar").click());
$("#input-importar").addEventListener("change", async e => {
  const archivo = e.target.files[0]; e.target.value = "";
  if (!archivo) return;
  let filas;
  try { filas = await Util.leerArchivoTabla(archivo); }
  catch (err) { toast("No se pudo leer el archivo: " + err.message, "error"); return; }
  if (!filas.length) { toast("El archivo está vacío", "error"); return; }
  const enc = filas[0].map(c => String(c).toLowerCase().trim());
  const col = nl => { for (const n of nl) { const i = enc.findIndex(c => c.replace(/[°º.\s]/g, "") === n || c.startsWith(n)); if (i >= 0) return i; } return -1; };
  const iNum = col(["numero", "número", "n", "no", "num"]);
  const iNom = col(["nombre", "nombres"]);
  if (iNom < 0) { toast("No encuentro la columna 'Nombre'", "error"); return; }
  const iTel = col(["telefono", "teléfono", "tel", "celular"]);
  const iObs = col(["observaciones", "observacion", "obs", "notas"]);
  const avisos = [], validos = [];
  const numsVistos = new Set(Datos.miembros.map(m => m.numero));
  filas.slice(1).forEach((f, idx) => {
    const linea = idx + 2;
    const nombre = String(f[iNom] ?? "").trim();
    if (!nombre) { avisos.push(`Fila ${linea}: nombre vacío — se omite.`); return; }
    let numero = iNum >= 0 ? parseInt(String(f[iNum]).replace(/\D/g, ""), 10) : NaN;
    if (!Number.isFinite(numero) || numero <= 0) numero = null;
    if (numero !== null && numsVistos.has(numero)) { avisos.push(`Fila ${linea}: número ${numero} repetido — se le asignará otro.`); numero = null; }
    if (numero !== null) numsVistos.add(numero);
    validos.push({ numero, nombre, telefono: iTel >= 0 ? String(f[iTel] ?? "").trim() : "", observaciones: iObs >= 0 ? String(f[iObs] ?? "").trim() : "", tipo: "miembro" });
  });
  importPendientes = validos;
  $("#mi-resumen").innerHTML = `<p><b>${validos.length}</b> personas listas · <b>${avisos.length}</b> avisos</p>`;
  $("#mi-avisos").innerHTML = avisos.length ? avisos.map(a => `<div class="hist-item">⚠️ ${E(a)}</div>`).join("") : '<div class="hist-item">✅ Sin problemas.</div>';
  mostrarModal("#modal-importar");
});
$("#mi-cancelar").addEventListener("click", () => { importPendientes = []; cerrarModales(); });
$("#mi-confirmar").addEventListener("click", () => {
  let ok = 0, fallos = 0;
  for (const p of importPendientes) { const r = Datos.agregarMiembro(p); if (r.ok) ok++; else fallos++; }
  importPendientes = [];
  cerrarModales();
  toast(`✅ ${ok} importadas` + (fallos ? ` · ${fallos} fallaron` : ""), "exito");
  refrescarTodo();
});

/* ----------------------- reportes ----------------------- */
let repActual = "resumen";
$("#rep-tabs").addEventListener("click", e => {
  const chip = e.target.closest(".chip");
  if (!chip) return;
  repActual = chip.dataset.rep;
  $$("#rep-tabs .chip").forEach(c => c.classList.toggle("activo", c === chip));
  pintarReporte();
});

/** Fila "Total" que suma las columnas indicadas; el texto "Total" va en colEtiqueta. */
function filaTotal(cab, cuerpo, indicesSuma, colEtiqueta = 1) {
  const fila = cab.map(() => "");
  fila[colEtiqueta] = "Total";
  indicesSuma.forEach(idx => {
    fila[idx] = cuerpo.reduce((s, f) => s + (typeof f[idx] === "number" ? f[idx] : 0), 0);
  });
  return fila;
}

/** Arma {filas} con la fila de Total agregada al final, y marca conTotal para el resaltado. */
function conFilaTotal(titulo, cab, cuerpo, indicesSuma, colEtiqueta = 1) {
  const filas = cuerpo.length
    ? [cab, ...cuerpo, filaTotal(cab, cuerpo, indicesSuma, colEtiqueta)]
    : [cab, ...cuerpo];
  return { titulo, filas, conTotal: cuerpo.length > 0 };
}

function datosReporte() {
  const s = Datos.estadisticas();
  const t = tipoAct();
  const activos = Datos.miembros;
  const conValor = m => Datos.tieneCompromiso(m.id) ? Datos.valorComprometido(m.id) : null;
  const rec = m => t === "materiales" ? Datos.valorEntregado(m.id) : Datos.totalPagado(m.id);
  const filaPersona = m => [m.numero, m.nombre, m.tipo === "miembro" ? "Miembro" : "Simpatizante", m.telefono, conValor(m) ?? ""];
  const cab = ["N°", "Nombre", "Tipo", "Teléfono", t === "aportes" ? "Compromiso" : (t === "ventas" ? "Pedido" : "Comprometido")];

  switch (repActual) {
    case "resumen":
      return { titulo: "Resumen general", filas: [
        ["Concepto", "Valor"],
        ["Actividad", s.nombre], ["Tipo", NOMBRE_TIPO[t]],
        ["Meta", s.meta], ["Total comprometido", s.total],
        ["Subtotal miembros", s.subMiembros], ["Subtotal simpatizantes", s.subSimpatizantes],
        ["Personas registradas", s.registrados], ["Personas pendientes", s.pendientes],
        ["Promedio", Math.round(s.promedio)],
        [t === "materiales" ? "Valor entregado" : "Total recaudado", s.pagado],
        [t === "materiales" ? "Por entregar" : "Por cobrar", s.porCobrar],
        [t === "materiales" ? "Entregaron todo" : "Al día", s.alDia],
        ["Faltan", s.deben], ["Avance meta %", s.porcentaje.toFixed(1)],
      ]};
    case "productos": {
      const cabP = t === "materiales"
        ? ["Material", "Unidad", "Comprometido", "Entregado", "Falta", "Valor estimado"]
        : ["Producto", "Precio", "Cantidad", "Valor"];
      const filas = s.resumenProductos.map(p => t === "materiales"
        ? [p.nombre, p.unidad || "—", p.cantidad, p.entregado, p.pendiente, p.valor]
        : [p.nombre, p.precio, p.cantidad, p.valor]);
      return t === "materiales"
        ? conFilaTotal("Materiales", cabP, filas, [2, 3, 4, 5], 0)
        : conFilaTotal("Productos vendidos", cabP, filas, [2, 3], 0);
    }
    case "listado": return conFilaTotal("Listado completo", cab, activos.slice().sort((a, b) => a.numero - b.numero).map(filaPersona), [4]);
    case "pendientes": return { titulo: "Pendientes (sin registrar)", filas: [cab, ...activos.filter(m => conValor(m) === null).sort((a, b) => a.numero - b.numero).map(filaPersona)] };
    case "compromisos": return conFilaTotal("Registrados", cab, activos.filter(m => conValor(m) !== null).sort((a, b) => a.numero - b.numero).map(filaPersona), [4]);
    case "pagos": {
      const cabP = ["N°", "Nombre", t === "ventas" ? "Pedido" : "Comprometido", t === "materiales" ? "Entregado" : "Pagado", t === "materiales" ? "Falta valor" : "Saldo"];
      const con = activos.filter(m => rec(m) > 0).sort((a, b) => a.numero - b.numero);
      const cuerpo = con.map(m => [m.numero, m.nombre, conValor(m) ?? 0, rec(m), Math.max(0, (conValor(m) ?? 0) - rec(m))]);
      return conFilaTotal(t === "materiales" ? "Entregas" : "Pagos", cabP, cuerpo, [2, 3, 4]);
    }
    case "deudores": {
      const cabD = ["N°", "Nombre", "Teléfono", "Comprometido", t === "materiales" ? "Entregado" : "Pagado", "Falta"];
      const deu = activos.filter(m => conValor(m) !== null && !Datos.cumplio(m.id)).sort((a, b) => (Datos.saldoDe(b.id)) - (Datos.saldoDe(a.id)));
      const cuerpo = deu.map(m => [m.numero, m.nombre, m.telefono, conValor(m), rec(m), Math.max(0, (conValor(m) ?? 0) - rec(m))]);
      return conFilaTotal(t === "materiales" ? "Falta por entregar" : "Deudores", cabD, cuerpo, [3, 4, 5]);
    }
    case "simpatizantes": return conFilaTotal("Simpatizantes", cab, activos.filter(m => m.tipo === "simpatizante").sort((a, b) => a.numero - b.numero).map(filaPersona), [4]);
    case "top": {
      const cabT = ["Puesto", "N°", "Nombre", "Valor"];
      const top = activos.filter(m => conValor(m) !== null).sort((a, b) => conValor(b) - conValor(a)).slice(0, 10);
      const cuerpo = top.map((m, i) => [i + 1, m.numero, m.nombre, conValor(m)]);
      return conFilaTotal("Top 10", cabT, cuerpo, [3], 2);
    }
    case "historial":
      return { titulo: "Historial de movimientos", filas: [
        ["Fecha", "Actividad", "N°", "Nombre", "Acción", "Valor"],
        ...Datos.historial.slice().reverse().map(h => [Util.fechaHora(h.fecha), h.actividadNombre || "", h.numero, h.nombre, h.accion, h.valor ?? ""]),
      ]};
  }
}

/** Arma el <table> de un reporte, con formato de dinero y la fila de Total resaltada.
    Se usa tanto en pantalla como al imprimir, para que ambos se vean igual. */
function construirTablaHTML(filas, conTotal) {
  if (filas.length === 1) return '<div class="vacio">Sin datos para este reporte.</div>';
  // en "productos" (materiales) Comprometido/Entregado/Falta son CANTIDADES, no dinero
  const esProductos = repActual === "productos";
  const columnasCantidad = esProductos
    ? ["cantidad", "comprometido", "entregado", "falta", "puesto", "n°"]
    : ["cantidad", "puesto", "n°"];
  const dinero = ["compromiso", "pedido", "comprometido", "total", "valor", "pagado", "entregado",
    "saldo", "falta", "recaudado", "meta", "subtotal", "promedio", "cobrar", "estimado", "por entregar", "precio"];
  const esColDinero = j => dinero.some(p => String(filas[0][j]).toLowerCase().includes(p));
  const esColCantidad = j => columnasCantidad.includes(String(filas[0][j]).toLowerCase());

  const cuerpo = filas.slice(1);
  const filasHTML = cuerpo.map((f, i) => {
    const esFilaTotal = conTotal && i === cuerpo.length - 1;
    const celdas = f.map((c, j) => {
      const num = typeof c === "number";
      const esDinero = num && esColDinero(j) && !esColCantidad(j);
      const cont = esDinero ? money(c) : E(c);
      return `<td class="${num ? "derecha" : ""}">${cont}</td>`;
    }).join("");
    return `<tr class="${esFilaTotal ? "fila-total" : ""}">${celdas}</tr>`;
  }).join("");

  return "<table><thead><tr>" + filas[0].map(c => `<th>${E(c)}</th>`).join("") +
    "</tr></thead><tbody>" + filasHTML + "</tbody></table>";
}

function pintarReporte() {
  // ocultar pestaña Productos si es aportes
  const esAportes = tipoAct() === "aportes";
  $(".rep-solo-productos").classList.toggle("oculta", esAportes);
  if (esAportes && repActual === "productos") { repActual = "resumen"; $$("#rep-tabs .chip").forEach(c => c.classList.toggle("activo", c.dataset.rep === "resumen")); }

  const { filas, conTotal } = datosReporte();
  const s = Datos.estadisticas();
  let html = "";
  if (repActual === "resumen") {
    const mat = s.tipo === "materiales";
    html += `<div class="rep-kpis">
      <div class="rep-kpi"><span class="etiqueta">${mat ? "Valor estimado" : "Total"}</span><b>${money(s.total)}</b></div>
      <div class="rep-kpi"><span class="etiqueta">${mat ? "Entregado" : "Recaudado"}</span><b>${money(s.pagado)}</b></div>
      <div class="rep-kpi"><span class="etiqueta">Registrados</span><b>${s.registrados}</b></div>
      <div class="rep-kpi"><span class="etiqueta">${mat ? "Entregaron" : "Al día"}</span><b>${s.alDia}</b></div>
      <div class="rep-kpi"><span class="etiqueta">Faltan</span><b>${s.deben}</b></div>
      <div class="rep-kpi"><span class="etiqueta">Avance</span><b>${s.porcentaje.toFixed(1)}%</b></div>
    </div><canvas id="rep-canvas" class="rep-grafica" width="640" height="320"></canvas>`;
  }
  html += construirTablaHTML(filas, conTotal);
  $("#rep-contenido").innerHTML = html;
  const c = $("#rep-canvas");
  if (c) dibujarGrafica(c);
}

function dibujarGrafica(canvas) {
  const ctx = canvas.getContext("2d");
  const estilo = getComputedStyle(document.documentElement);
  const acento = estilo.getPropertyValue("--acento").trim() || "#6d28d9";
  const textoCol = estilo.getPropertyValue("--texto-suave").trim() || "#666";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const s = Datos.estadisticas();
  const datosG = [["Comprometido", s.total], [s.tipo === "materiales" ? "Entregado" : "Recaudado", s.pagado], ["Meta", s.meta]];
  const max = Math.max(...datosG.map(d => d[1]), 1);
  const margen = 10, abajo = 46, anchoBarra = (canvas.width - margen * 2) / datosG.length;
  ctx.font = "13px system-ui";
  datosG.forEach(([nombre, valor], i) => {
    const h = (canvas.height - abajo - 24) * (valor / max);
    const x = margen + i * anchoBarra + anchoBarra * 0.12;
    const y = canvas.height - abajo - h;
    ctx.fillStyle = acento; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, anchoBarra * 0.76, h, 6); else ctx.rect(x, y, anchoBarra * 0.76, h);
    ctx.fill();
    ctx.fillStyle = textoCol; ctx.textAlign = "center";
    const cx = x + anchoBarra * 0.38;
    ctx.fillText(money(valor), cx, y - 6);
    ctx.fillText(String(nombre).slice(0, 12), cx, canvas.height - abajo + 18);
  });
}

$("#rep-excel").addEventListener("click", () => { const { titulo, filas } = datosReporte(); Util.exportarExcel(Datos.actividadActiva().nombre + " - " + titulo, titulo, filas); toast("Excel generado", "exito"); });
$("#rep-csv").addEventListener("click", () => { const { titulo, filas } = datosReporte(); Util.descargar(Datos.actividadActiva().nombre + " - " + titulo + ".csv", "﻿" + Util.aCSV(filas), "text/csv;charset=utf-8"); toast("CSV generado", "exito"); });
$("#rep-imprimir").addEventListener("click", () => {
  const { titulo, filas, conTotal } = datosReporte();
  Util.imprimir(Datos.actividadActiva().nombre + " · " + titulo, "", construirTablaHTML(filas, conTotal));
});

/* ----------------------- ajustes ----------------------- */
function pintarAjustes() {
  const cfg = Datos.config;
  const a = Datos.actividadActiva();
  $("#cfg-act-actual").textContent = a.nombre + " (" + NOMBRE_TIPO[a.tipo] + ")";
  $("#cfg-campana").value = a.nombre;
  $("#cfg-meta").value = a.meta || "";
  $("#cfg-meta-lbl").textContent = a.tipo === "materiales" ? "Meta de valor estimado (opcional)" : "Meta económica (opcional)";
  $("#cfg-iglesia").value = cfg.iglesia;
  $("#cfg-moneda").value = cfg.moneda;
  $("#cfg-operador").value = cfg.operador;
  $("#cfg-color").value = cfg.color;
  $("#cfg-logo-previa").classList.toggle("oculta", !cfg.logo);
  if (cfg.logo) $("#cfg-logo-img").src = cfg.logo;
  pintarProductosAjustes();
}
$("#cfg-act-guardar").addEventListener("click", () => {
  const a = Datos.actividadActiva();
  Datos.renombrarActividad(a.id, $("#cfg-campana").value.trim() || a.nombre);
  Datos.setMetaActividad(a.id, $("#cfg-meta").value);
  aplicarTema();
  toast("✅ Actividad guardada", "exito");
  pintarDashboard();
});
$("#cfg-logo").addEventListener("change", e => {
  const archivo = e.target.files[0];
  if (!archivo) return;
  const lector = new FileReader();
  lector.onload = () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); const lado = 128; c.width = lado; c.height = lado;
      const cc = c.getContext("2d"); const min = Math.min(img.width, img.height);
      cc.drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, lado, lado);
      Datos.config.logo = c.toDataURL("image/png"); Datos.guardar(); pintarAjustes(); aplicarTema(); toast("Logo actualizado", "exito");
    };
    img.src = String(lector.result);
  };
  lector.readAsDataURL(archivo);
});
$("#cfg-logo-quitar").addEventListener("click", () => { Datos.config.logo = null; Datos.guardar(); pintarAjustes(); aplicarTema(); });
$("#cfg-guardar").addEventListener("click", () => {
  const cfg = Datos.config;
  cfg.iglesia = $("#cfg-iglesia").value.trim() || "Mi Iglesia";
  cfg.moneda = $("#cfg-moneda").value.trim() || "$";
  cfg.operador = $("#cfg-operador").value.trim();
  cfg.color = $("#cfg-color").value;
  Datos.guardar(); aplicarTema(); toast("✅ Configuración guardada", "exito"); pintarDashboard();
});

/* respaldos */
$("#bk-exportar").addEventListener("click", () => {
  const fecha = new Date().toISOString().slice(0, 10);
  Util.descargar(`Respaldo Aportes ${fecha}.json`, Datos.exportarRespaldo(), "application/json");
  toast("Respaldo exportado", "exito");
});
$("#bk-importar").addEventListener("click", () => $("#bk-archivo").click());
$("#bk-archivo").addEventListener("change", e => {
  const archivo = e.target.files[0]; e.target.value = "";
  if (!archivo) return;
  confirmar("Restaurar respaldo", "Esto reemplazará TODOS los datos actuales. ¿Continuar?",
    [
      { texto: "Sí, restaurar", clase: "btn-peligro", al: () => {
        const lector = new FileReader();
        lector.onload = () => { const r = Datos.importarRespaldo(String(lector.result)); if (r.ok) { toast("✅ Respaldo restaurado", "exito"); aplicarTema(); refrescarTodo(); } else toast(r.error, "error"); };
        lector.readAsText(archivo);
      }},
      { texto: "Cancelar" },
    ]);
});
$("#btn-nueva-campana").addEventListener("click", () => {
  confirmar("Reiniciar esta actividad", "Se borrarán los registros de “" + Datos.actividadActiva().nombre + "” (compromisos, pedidos, pagos y entregas). Se conservan las personas y los productos. ¿Continuar?",
    [
      { texto: "Sí, reiniciar", clase: "btn-peligro-suave", al: () => { Datos.reiniciarActividad(); toast("Actividad reiniciada", "exito"); refrescarTodo(); } },
      { texto: "Cancelar" },
    ]);
});
$("#btn-borrar-todo").addEventListener("click", () => {
  confirmar("⚠️ Borrar TODO", "Se borrarán actividades, personas, historial y configuración. No se puede deshacer. ¿Seguro?",
    [
      { texto: "Sí, borrar todo", clase: "btn-peligro", al: () => { Datos.borrarTodo(); aplicarTema(); refrescarTodo(); irA("inicio"); toast("Datos borrados"); } },
      { texto: "Cancelar" },
    ]);
});

/* ----------------------- refresco global ----------------------- */
function refrescarTodo() {
  pintarBarraActividad();
  pintarDashboard();
  pintarMiniResumen();
  if (vistaActual === "registro") prepararRegistro();
  if (vistaActual === "miembros") pintarMiembros();
  if (vistaActual === "captura") pintarCaptura();
  if (vistaActual === "reportes") pintarReporte();
  if (vistaActual === "ajustes") pintarAjustes();
}

/* ----------------------- arranque ----------------------- */
function iniciar() {
  aplicarTema();
  tictac();
  pintarDashboard();
  pintarMiniResumen();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").then(() => {
      navigator.serviceWorker.ready.then(() => {
        setTimeout(() => {
          caches.keys().then(claves => {
            if (claves.length && !localStorage.getItem("aportes.avisoOffline")) {
              localStorage.setItem("aportes.avisoOffline", "1");
              toast("✅ App guardada: ya funciona SIN internet", "exito");
            }
          });
        }, 2500);
      });
    }).catch(() => {});
  }
}
iniciar();
