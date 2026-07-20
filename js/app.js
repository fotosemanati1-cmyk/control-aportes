/* ============================================================
   app.js — Interfaz y eventos
   Conecta la capa de datos (datos.js) con las vistas.
   ============================================================ */
"use strict";

/* ----------------------- ayudantes ----------------------- */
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

/* ----------------------- navegación ----------------------- */
let vistaActual = "inicio";

function irA(vista) {
  vistaActual = vista;
  $$(".vista").forEach(v => v.classList.add("oculta"));
  $("#vista-" + vista).classList.remove("oculta");
  $$(".nav-btn").forEach(b => b.classList.toggle("activo", b.dataset.vista === vista));
  if (vista === "inicio") pintarDashboard();
  if (vista === "registro") { pintarMiniResumen(); setTimeout(() => $("#reg-numero").focus(), 60); }
  if (vista === "captura") pintarCaptura();
  if (vista === "miembros") pintarMiembros();
  if (vista === "reportes") pintarReporte();
  if (vista === "ajustes") pintarAjustes();
  window.scrollTo({ top: 0 });
}

$$(".nav-btn").forEach(b => b.addEventListener("click", () => irA(b.dataset.vista)));
$$("[data-ir]").forEach(b => b.addEventListener("click", () => irA(b.dataset.ir)));

/* ----------------------- tema y cabecera ----------------------- */
function aplicarTema() {
  const cfg = Datos.config;
  document.documentElement.dataset.tema = cfg.tema;
  document.documentElement.style.setProperty("--acento", cfg.color || "#6d28d9");
  $("#btn-tema").textContent = cfg.tema === "oscuro" ? "☀️" : "🌙";
  $("#cab-iglesia").textContent = cfg.iglesia;
  $("#cab-campana").textContent = cfg.campana;
  $("#cab-logo").src = cfg.logo || "iconos/logo-iglesia.png";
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

/* ----------------------- dashboard ----------------------- */
function pintarDashboard() {
  const s = Datos.estadisticas();
  $("#dash-total").textContent = Util.moneda(s.total);
  $("#dash-meta").textContent = Util.moneda(s.meta);
  $("#dash-barra").style.width = s.porcentaje.toFixed(1) + "%";
  $("#dash-porcentaje").textContent = s.porcentaje.toFixed(1) + "%";
  $("#dash-saldo").textContent = s.meta <= 0 ? "Define la meta en Ajustes ⚙️"
    : (s.saldo > 0 ? "Faltan " + Util.moneda(s.saldo) : "🎉 ¡Meta alcanzada!");
  $("#dash-sub-miembros").textContent = Util.moneda(s.subMiembros);
  $("#dash-n-miembros").textContent = s.nMiembros + " personas";
  $("#dash-sub-simp").textContent = Util.moneda(s.subSimpatizantes);
  $("#dash-n-simp").textContent = s.nSimpatizantes + " personas";
  $("#dash-registrados").textContent = s.registrados;
  $("#dash-pendientes").textContent = s.pendientes;
  $("#dash-promedio").textContent = Util.moneda(s.promedio);
  $("#dash-mayor").textContent = s.mayor ? Util.moneda(s.mayor.valor) : "—";
  $("#dash-mayor-nombre").textContent = s.mayor ? s.mayor.nombre : "—";
  $("#dash-menor").textContent = s.menor ? Util.moneda(s.menor.valor) : "—";
  $("#dash-menor-nombre").textContent = s.menor ? s.menor.nombre : "—";
  // pagos
  $("#dash-barra-pago").style.width = s.pctPagado.toFixed(1) + "%";
  $("#dash-pct-pagado").textContent = s.pctPagado.toFixed(1) + "% pagado";
  $("#dash-porcobrar").textContent = "Por cobrar: " + Util.moneda(s.porCobrar);
  $("#dash-pagado").textContent = Util.moneda(s.pagado);
  $("#dash-aldia").textContent = s.alDia + " al día";
  $("#dash-deben-valor").textContent = Util.moneda(s.porCobrar);
  $("#dash-deben-n").textContent = s.deben + " personas";
}

/* ----------------------- registro rápido ----------------------- */
let regPersona = null;
let modoRegistro = "compromiso"; // "compromiso" | "pago"

function cambiarModo(modo) {
  modoRegistro = modo;
  const esPago = modo === "pago";
  $("#modo-compromiso").classList.toggle("activo", !esPago);
  $("#modo-pago").classList.toggle("activo", esPago);
  $("#modo-pago").classList.toggle("modo-pago-activo", esPago);
  $("#reg-valor-etiqueta").textContent = esPago ? "Valor del pago / abono" : "Valor del compromiso";
  $("#reg-guardar").textContent = esPago ? "💰 Registrar pago" : "💾 Guardar compromiso";
  $("#reg-guardar").className = "btn btn-grande btn-bloque " + (esPago ? "btn-exito" : "btn-primario");
  // refrescar la ficha si hay persona seleccionada
  if (regPersona) mostrarInfoRegistro(regPersona, true);
  $("#reg-numero").focus();
}
$("#modo-compromiso").addEventListener("click", () => cambiarModo("compromiso"));
$("#modo-pago").addEventListener("click", () => cambiarModo("pago"));

function pintarMiniResumen() {
  const s = Datos.estadisticas();
  $("#reg-total").textContent = Util.moneda(s.total);
  $("#reg-avance").textContent = s.porcentaje.toFixed(1) + "%";
  $("#reg-pend").textContent = s.pendientes;
}

function mostrarInfoRegistro(m, huboTexto) {
  regPersona = m;
  $("#reg-noexiste").classList.toggle("oculta", !(huboTexto && !m));
  $("#reg-info").classList.toggle("oculta", !m);
  if (!m) return;
  $("#reg-nombre").textContent = m.numero + " · " + m.nombre;
  $("#reg-tipo").textContent = m.tipo === "miembro" ? "Miembro" : "Simpatizante";
  $("#reg-tipo").className = "badge " + (m.tipo === "miembro" ? "badge-acento" : "badge-suave");
  const tiene = Datos.tieneCompromiso(m.id);
  const hayPagos = Datos.pagosDe(m.id).length > 0;
  $("#reg-deshacer-pago").classList.toggle("oculta", !(modoRegistro === "pago" && hayPagos));

  if (modoRegistro === "pago") {
    // ficha de cobro: compromiso, pagado y saldo
    $("#reg-previo").classList.remove("oculta");
    if (tiene) {
      const comp = Datos.compromisos[m.id].valor;
      const pagado = Datos.totalPagado(m.id);
      const saldo = Datos.saldoDe(m.id);
      $("#reg-previo").textContent = saldo <= 0
        ? "✅ Al día — Compromiso: " + Util.moneda(comp) + " · Pagado: " + Util.moneda(pagado)
        : "📋 Compromiso: " + Util.moneda(comp) + " · 💰 Pagado: " + Util.moneda(pagado) +
          " · 🧾 Debe: " + Util.moneda(saldo);
    } else {
      $("#reg-previo").textContent = "⚠️ No tiene compromiso registrado (el pago se aceptará igual)";
    }
  } else {
    $("#reg-previo").classList.toggle("oculta", !tiene);
    if (tiene) {
      $("#reg-previo").textContent = "⚠️ Ya tiene compromiso: " +
        Util.moneda(Datos.compromisos[m.id].valor) + " (se actualizará)";
    }
  }
}

$("#reg-numero").addEventListener("input", () => {
  const m = Datos.porNumero($("#reg-numero").value);
  mostrarInfoRegistro(m, !!$("#reg-numero").value);
});

$("#reg-numero").addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); $("#reg-valor").focus(); }
});

/* --- búsqueda por nombre (alternativa al número) --- */
$("#reg-nombre-buscar").addEventListener("input", () => {
  const texto = $("#reg-nombre-buscar").value.trim().toLowerCase();
  const caja = $("#reg-sugerencias");
  if (!texto) { caja.classList.add("oculta"); caja.innerHTML = ""; return; }
  const resultados = Datos.miembros
    .filter(m => m.nombre.toLowerCase().includes(texto))
    .sort((a, b) => a.nombre.localeCompare(b.nombre))
    .slice(0, 8);
  caja.innerHTML = resultados.length
    ? resultados.map(m => `<div class="sugerencia-item" data-id="${m.id}">
        <span class="sugerencia-nombre">${E(m.nombre)}</span>
        <span class="sugerencia-num">N° ${m.numero}</span>
      </div>`).join("")
    : '<div class="sugerencia-vacio">Sin coincidencias</div>';
  caja.classList.remove("oculta");
});

$("#reg-nombre-buscar").addEventListener("keydown", e => {
  if (e.key === "Enter") {
    e.preventDefault();
    const primero = $("#reg-sugerencias .sugerencia-item");
    if (primero) primero.click();
  }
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
  $("#reg-valor").focus();
});

document.addEventListener("click", e => {
  if (!e.target.closest("#reg-nombre-buscar") && !e.target.closest("#reg-sugerencias")) {
    $("#reg-sugerencias").classList.add("oculta");
  }
});
$("#reg-valor").addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); guardarRegistroRapido(); }
});
$("#reg-guardar").addEventListener("click", guardarRegistroRapido);

function guardarRegistroRapido() {
  if (!regPersona) { toast("Escribe un número válido", "error"); $("#reg-numero").focus(); return; }
  const valor = $("#reg-valor").value;
  if (valor === "" || Number(valor) < 0) { toast("Escribe el valor", "error"); $("#reg-valor").focus(); return; }

  if (modoRegistro === "pago") {
    const r = Datos.registrarPago(regPersona.id, valor);
    if (!r.ok) { toast(r.error, "error"); return; }
    toast("💰 " + regPersona.nombre + " pagó " + Util.moneda(valor) +
      (r.saldo > 0 ? " · debe " + Util.moneda(r.saldo) : " · ✅ al día"), "exito");
  } else {
    const r = Datos.registrarCompromiso(regPersona.id, valor);
    if (!r.ok) { toast(r.error, "error"); return; }
    toast("✅ " + regPersona.nombre + ": " + Util.moneda(valor), "exito");
  }
  // limpiar y volver al número
  $("#reg-numero").value = "";
  $("#reg-valor").value = "";
  $("#reg-nombre-buscar").value = "";
  $("#reg-sugerencias").classList.add("oculta");
  $("#reg-sugerencias").innerHTML = "";
  $("#reg-info").classList.add("oculta");
  $("#reg-noexiste").classList.add("oculta");
  regPersona = null;
  pintarMiniResumen();
  $("#reg-numero").focus();
}

/* --- anular el último pago de la persona seleccionada --- */
$("#reg-deshacer-pago").addEventListener("click", () => {
  if (!regPersona) return;
  const pagos = Datos.pagosDe(regPersona.id);
  if (!pagos.length) return;
  const ultimo = pagos[pagos.length - 1].valor;
  const persona = regPersona;
  confirmar("Anular último pago",
    `Se anulará el último pago de ${persona.nombre} por ${Util.moneda(ultimo)}. ¿Continuar?`,
    [
      { texto: "Sí, anular", clase: "btn-peligro-suave", al: () => {
        const r = Datos.quitarUltimoPago(persona.id);
        if (r.ok) {
          toast("↩ Pago de " + Util.moneda(r.valor) + " anulado", "exito");
          if (regPersona && regPersona.id === persona.id) mostrarInfoRegistro(persona, true);
          pintarMiniResumen();
          pintarDashboard();
        } else toast(r.error, "error");
      }},
      { texto: "Cancelar" },
    ]);
});

/* --- persona nueva sin lista: nombre + aporte en un solo paso --- */
$("#btn-persona-nueva").addEventListener("click", () => {
  const tarjeta = $("#tarjeta-persona-nueva");
  tarjeta.classList.remove("oculta");
  $("#pn-error").classList.add("oculta");
  $("#pn-nombre").value = "";
  $("#pn-valor").value = "";
  $("#pn-tipo").value = "simpatizante";
  tarjeta.scrollIntoView({ behavior: "smooth", block: "center" });
  setTimeout(() => $("#pn-nombre").focus(), 150);
});

$("#pn-cancelar").addEventListener("click", () => $("#tarjeta-persona-nueva").classList.add("oculta"));

$("#pn-nombre").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#pn-valor").focus(); } });
$("#pn-valor").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); guardarPersonaNueva(); } });
$("#pn-guardar").addEventListener("click", guardarPersonaNueva);

function guardarPersonaNueva() {
  const nombre = $("#pn-nombre").value.trim();
  if (!nombre) {
    $("#pn-error").textContent = "Escribe el nombre.";
    $("#pn-error").classList.remove("oculta");
    $("#pn-nombre").focus();
    return;
  }
  const r = Datos.agregarMiembro({ nombre, tipo: $("#pn-tipo").value });
  if (!r.ok) {
    $("#pn-error").textContent = r.error;
    $("#pn-error").classList.remove("oculta");
    return;
  }
  const valor = $("#pn-valor").value;
  if (valor !== "" && Number(valor) >= 0) {
    Datos.registrarCompromiso(r.miembro.id, valor, "Registrado sin lista (nuevo)");
  }
  toast("✅ " + r.miembro.nombre + " agregado (N° " + r.miembro.numero + ")"
    + (valor !== "" ? ": " + Util.moneda(valor) : ""), "exito");
  $("#tarjeta-persona-nueva").classList.add("oculta");
  pintarMiniResumen();
  pintarDashboard();
  $("#reg-numero").focus();
}

/* ----------------------- captura masiva ----------------------- */
function pintarCaptura() {
  const filtro = ($("#cap-buscar").value || "").toLowerCase().trim();
  const s = Datos.estadisticas();
  $("#cap-total").textContent = Util.moneda(s.total);
  $("#cap-avance").textContent = s.porcentaje.toFixed(1) + "%";
  $("#cap-reg").textContent = s.registrados + " / " + (s.registrados + s.pendientes);
  $("#cap-barra").style.width = s.porcentaje.toFixed(1) + "%";

  const cuerpo = $("#cap-cuerpo");
  const lista = Datos.miembros
    .filter(m => !filtro || m.nombre.toLowerCase().includes(filtro) || String(m.numero).includes(filtro))
    .sort((a, b) => a.numero - b.numero);

  cuerpo.innerHTML = lista.map(m => {
    const c = Datos.compromisos[m.id];
    return `<tr data-id="${m.id}" class="${c ? "guardada" : ""}">
      <td class="num">${m.numero}</td>
      <td><div class="nombre-cap">${E(m.nombre)}</div>
          <div class="tipo-cap">${m.tipo === "miembro" ? "Miembro" : "Simpatizante"}</div></td>
      <td class="col-valor"><input type="number" inputmode="numeric" min="0"
            value="${c ? c.valor : ""}" placeholder="—" aria-label="Compromiso de ${E(m.nombre)}"></td>
    </tr>`;
  }).join("");

  cuerpo.querySelectorAll("input").forEach(inp => {
    inp.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        guardarFilaCaptura(inp, true);
      }
    });
    inp.addEventListener("blur", () => guardarFilaCaptura(inp, false));
  });
}

function guardarFilaCaptura(inp, avanzar) {
  const tr = inp.closest("tr");
  const id = tr.dataset.id;
  const valor = inp.value.trim();
  const tenia = Datos.tieneCompromiso(id);
  const valorPrevio = tenia ? String(Datos.compromisos[id].valor) : "";

  if (valor !== "" && valor !== valorPrevio) {
    const r = Datos.registrarCompromiso(id, valor);
    if (!r.ok) { toast(r.error, "error"); return; }
    tr.classList.add("guardada");
    actualizarCabeceraCaptura();
  } else if (valor === "" && tenia && !avanzar) {
    // borrar valor al salir del campo = quitar compromiso
    Datos.quitarCompromiso(id, "Borrado en captura masiva");
    tr.classList.remove("guardada");
    actualizarCabeceraCaptura();
  }

  if (avanzar) {
    const filas = $$("#cap-cuerpo tr");
    const idx = filas.indexOf(tr);
    const siguiente = filas[idx + 1];
    if (siguiente) {
      const sInp = siguiente.querySelector("input");
      sInp.focus();
      sInp.select();
      siguiente.scrollIntoView({ block: "center", behavior: "smooth" });
    } else {
      inp.blur();
      toast("🏁 Fin de la lista", "exito");
    }
  }
}

function actualizarCabeceraCaptura() {
  const s = Datos.estadisticas();
  $("#cap-total").textContent = Util.moneda(s.total);
  $("#cap-avance").textContent = s.porcentaje.toFixed(1) + "%";
  $("#cap-reg").textContent = s.registrados + " / " + (s.registrados + s.pendientes);
  $("#cap-barra").style.width = s.porcentaje.toFixed(1) + "%";
}

$("#cap-buscar").addEventListener("input", pintarCaptura);

/* ----------------------- miembros: tabla, búsqueda, filtros ----------------------- */
let filtroMiembros = "todos";

function coincideBusqueda(m, texto) {
  if (!texto) return true;
  const t = texto.toLowerCase();
  return String(m.numero).includes(t) ||
    m.nombre.toLowerCase().includes(t) ||
    (m.telefono || "").toLowerCase().includes(t) ||
    m.tipo.includes(t);
}

function pasaFiltro(m) {
  const tiene = Datos.tieneCompromiso(m.id);
  switch (filtroMiembros) {
    case "miembros": return m.tipo === "miembro";
    case "simpatizantes": return m.tipo === "simpatizante";
    case "con": return tiene;
    case "sin": return !tiene;
    case "aldia": return tiene && Datos.saldoDe(m.id) <= 0;
    case "deben": return tiene && Datos.saldoDe(m.id) > 0;
    default: return true;
  }
}

function pintarMiembros() {
  const texto = ($("#mie-buscar").value || "").trim();
  const lista = Datos.miembros
    .filter(m => coincideBusqueda(m, texto) && pasaFiltro(m))
    .sort((a, b) => a.numero - b.numero);

  $("#mie-cuerpo").innerHTML = lista.map(m => {
    const c = Datos.compromisos[m.id];
    const pagado = Datos.totalPagado(m.id);
    const saldo = Datos.saldoDe(m.id);
    let celdaSaldo = "—";
    if (c) {
      celdaSaldo = saldo <= 0
        ? '<span class="badge badge-exito">✅ Al día</span>'
        : `<button class="btn-pago-total" data-pagar="${m.id}">💰 Pagó ${Util.moneda(saldo)}</button>`;
    }
    return `<tr>
      <td><b>${m.numero}</b></td>
      <td>${E(m.nombre)}</td>
      <td><span class="badge ${m.tipo === "miembro" ? "badge-acento" : "badge-suave"}">${m.tipo === "miembro" ? "Miembro" : "Simp."}</span></td>
      <td>${E(m.telefono) || "—"}</td>
      <td class="derecha">${c ? "<b>" + Util.moneda(c.valor) + "</b>" : "—"}</td>
      <td class="derecha">${pagado > 0 ? Util.moneda(pagado) : "—"}</td>
      <td>${celdaSaldo}</td>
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
  // botón de pago total en la columna Saldo
  const btnPagar = e.target.closest("button[data-pagar]");
  if (btnPagar) {
    const m = Datos.porId(btnPagar.dataset.pagar);
    if (!m) return;
    const saldo = Datos.saldoDe(m.id);
    confirmar("Registrar pago total",
      `¿${m.nombre} pagó el total de ${Util.moneda(saldo)}?`,
      [
        { texto: "Aceptar", clase: "btn-exito", al: () => {
          const r = Datos.registrarPago(m.id, saldo, "Pago total desde la lista");
          if (r.ok) { toast("💰 " + m.nombre + " pagó " + Util.moneda(saldo) + " · ✅ al día", "exito"); refrescarTodo(); }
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
$("#fondo-modal").addEventListener("click", e => {
  if (e.target === $("#fondo-modal")) cerrarModales();
});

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
  $("#mm-campo-valor").classList.toggle("oculta", !!m); // valor solo al crear
  // al AGREGAR se oculta el teléfono; al EDITAR sí se muestra para poder completarlo
  $$("#modal-miembro .campo-avanzado").forEach(c => c.classList.toggle("oculta", !m));
  $("#mm-error").classList.add("oculta");
  mostrarModal("#modal-miembro");
  setTimeout(() => $("#mm-nombre").focus(), 80);
}

$("#mm-cancelar").addEventListener("click", cerrarModales);
$("#mm-guardar").addEventListener("click", () => {
  const campos = {
    numero: $("#mm-numero").value,
    nombre: $("#mm-nombre").value,
    telefono: $("#mm-telefono").value,
    tipo: $("#mm-tipo").value,
    observaciones: $("#mm-observaciones").value,
  };
  const r = editandoId ? Datos.editarMiembro(editandoId, campos) : Datos.agregarMiembro(campos);
  if (!r.ok) {
    $("#mm-error").textContent = r.error;
    $("#mm-error").classList.remove("oculta");
    return;
  }
  // compromiso inicial opcional al crear
  const valorInicial = $("#mm-valor").value;
  if (!editandoId && valorInicial !== "" && Number(valorInicial) >= 0) {
    Datos.registrarCompromiso(r.miembro.id, valorInicial, "Registrado al crear");
  }
  cerrarModales();
  toast(editandoId ? "Cambios guardados" : "✅ " + r.miembro.nombre + " agregado (N° " + r.miembro.numero + ")", "exito");
  pintarMiembros();
  pintarDashboard();
  pintarMiniResumen();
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
  const tiene = Datos.tieneCompromiso(id) || Datos.historialDe(id).length > 0;
  if (tiene) {
    confirmar("Eliminar a " + m.nombre,
      "Esta persona tiene compromisos o historial. ¿Qué deseas hacer?",
      [
        { texto: "Eliminar persona y conservar historial", clase: "btn-peligro-suave",
          al: () => { Datos.eliminarMiembro(id, false); toast("Persona eliminada (historial conservado)"); refrescarTodo(); } },
        { texto: "Eliminar persona E historial", clase: "btn-peligro",
          al: () => { Datos.eliminarMiembro(id, true); toast("Persona e historial eliminados"); refrescarTodo(); } },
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
      <span class="texto-suave">${Util.fechaHora(h.fecha)} · ${E(h.usuario)}${h.observaciones ? " · " + E(h.observaciones) : ""}</span>
    </div>`).join("") :
    '<div class="vacio">Sin movimientos.</div>';
  mostrarModal("#modal-historial");
}
$("#mh-cerrar").addEventListener("click", cerrarModales);

/* ----------------------- importación ----------------------- */
let importPendientes = [];

$("#btn-importar").addEventListener("click", () => $("#input-importar").click());
$("#input-importar").addEventListener("change", async e => {
  const archivo = e.target.files[0];
  e.target.value = "";
  if (!archivo) return;
  let filas;
  try {
    filas = await Util.leerArchivoTabla(archivo);
  } catch (err) {
    toast("No se pudo leer el archivo: " + err.message, "error");
    return;
  }
  if (!filas.length) { toast("El archivo está vacío", "error"); return; }

  // detectar encabezado
  const enc = filas[0].map(c => String(c).toLowerCase().trim());
  const col = nombreLista => {
    for (const n of nombreLista) {
      const i = enc.findIndex(c => c.replace(/[°º.\s]/g, "") === n || c.startsWith(n));
      if (i >= 0) return i;
    }
    return -1;
  };
  const iNum = col(["numero", "número", "n", "no", "num"]);
  const iNom = col(["nombre", "nombres"]);
  if (iNom < 0) { toast("No encuentro la columna 'Nombre' en el archivo", "error"); return; }
  const iTel = col(["telefono", "teléfono", "tel", "celular"]);
  const iObs = col(["observaciones", "observacion", "obs", "notas"]);

  const avisos = [];
  const validos = [];
  const numerosVistos = new Set(Datos.miembros.map(m => m.numero));

  filas.slice(1).forEach((f, idx) => {
    const linea = idx + 2;
    const nombre = String(f[iNom] ?? "").trim();
    if (!nombre) { avisos.push(`Fila ${linea}: nombre vacío — se omite.`); return; }
    let numero = iNum >= 0 ? parseInt(String(f[iNum]).replace(/\D/g, ""), 10) : NaN;
    if (!Number.isFinite(numero) || numero <= 0) numero = null; // se asignará automático
    if (numero !== null && numerosVistos.has(numero)) {
      avisos.push(`Fila ${linea}: número ${numero} repetido (${nombre}) — se le asignará otro.`);
      numero = null;
    }
    if (numero !== null) numerosVistos.add(numero);
    validos.push({
      numero, nombre,
      telefono: iTel >= 0 ? String(f[iTel] ?? "").trim() : "",
      observaciones: iObs >= 0 ? String(f[iObs] ?? "").trim() : "",
      tipo: "miembro",
    });
  });

  importPendientes = validos;
  $("#mi-resumen").innerHTML =
    `<p><b>${validos.length}</b> personas listas para importar · <b>${avisos.length}</b> avisos</p>`;
  $("#mi-avisos").innerHTML = avisos.length ?
    avisos.map(a => `<div class="hist-item">⚠️ ${E(a)}</div>`).join("") :
    '<div class="hist-item">✅ Sin problemas en el archivo.</div>';
  mostrarModal("#modal-importar");
});

$("#mi-cancelar").addEventListener("click", () => { importPendientes = []; cerrarModales(); });
$("#mi-confirmar").addEventListener("click", () => {
  let ok = 0, fallos = 0;
  for (const p of importPendientes) {
    const r = Datos.agregarMiembro(p);
    if (r.ok) ok++; else fallos++;
  }
  importPendientes = [];
  cerrarModales();
  toast(`✅ ${ok} personas importadas` + (fallos ? ` · ${fallos} fallaron` : ""), "exito");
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

/** Devuelve {titulo, filas} del reporte actual para exportar/imprimir. */
function datosReporte() {
  const s = Datos.estadisticas();
  const activos = Datos.miembros;
  const conValor = m => (Datos.compromisos[m.id] ? Datos.compromisos[m.id].valor : null);
  const filaPersona = m => [m.numero, m.nombre, m.tipo === "miembro" ? "Miembro" : "Simpatizante",
    m.telefono,
    conValor(m) ?? "", conValor(m) !== null ? Util.fechaCorta(Datos.compromisos[m.id].fecha) : ""];
  const cab = ["N°", "Nombre", "Tipo", "Teléfono", "Compromiso", "Fecha"];

  switch (repActual) {
    case "resumen":
      return { titulo: "Resumen general", filas: [
        ["Concepto", "Valor"],
        ["Meta", s.meta], ["Total comprometido", s.total],
        ["Subtotal miembros", s.subMiembros], ["Subtotal simpatizantes", s.subSimpatizantes],
        ["Miembros activos", s.nMiembros], ["Simpatizantes", s.nSimpatizantes],
        ["Personas registradas", s.registrados], ["Personas pendientes", s.pendientes],
        ["Promedio por persona", Math.round(s.promedio)],
        ["Mayor compromiso", s.mayor ? s.mayor.valor : 0],
        ["Menor compromiso", s.menor ? s.menor.valor : 0],
        ["Avance %", s.porcentaje.toFixed(1)], ["Saldo para la meta", s.saldo],
        ["Total pagado (recaudado)", s.pagado], ["Por cobrar", s.porCobrar],
        ["Personas al día", s.alDia], ["Personas que deben", s.deben],
        ["% pagado del compromiso", s.pctPagado.toFixed(1)],
      ]};
    case "listado":
      return { titulo: "Listado completo", filas: [cab, ...Datos.miembros.sort((a,b)=>a.numero-b.numero).map(filaPersona)] };
    case "pendientes":
      return { titulo: "Pendientes", filas: [cab, ...activos.filter(m => conValor(m) === null).sort((a,b)=>a.numero-b.numero).map(filaPersona)] };
    case "compromisos":
      return { titulo: "Compromisos registrados", filas: [cab, ...activos.filter(m => conValor(m) !== null).sort((a,b)=>a.numero-b.numero).map(filaPersona)] };
    case "pagos": {
      const cabPago = ["N°", "Nombre", "Compromiso", "Pagado", "Saldo", "Último pago"];
      const conPagos = activos.filter(m => Datos.totalPagado(m.id) > 0)
        .sort((a, b) => a.numero - b.numero);
      return { titulo: "Pagos registrados", filas: [cabPago, ...conPagos.map(m => {
        const pagos = Datos.pagosDe(m.id);
        return [m.numero, m.nombre, conValor(m) ?? 0, Datos.totalPagado(m.id), Datos.saldoDe(m.id),
          Util.fechaCorta(pagos[pagos.length - 1].fecha)];
      })]};
    }
    case "deudores": {
      const cabDeuda = ["N°", "Nombre", "Teléfono", "Compromiso", "Pagado", "Debe"];
      const deudores = activos.filter(m => conValor(m) !== null && Datos.saldoDe(m.id) > 0)
        .sort((a, b) => Datos.saldoDe(b.id) - Datos.saldoDe(a.id));
      return { titulo: "Deudores (falta por pagar)", filas: [cabDeuda, ...deudores.map(m =>
        [m.numero, m.nombre, m.telefono, conValor(m), Datos.totalPagado(m.id), Datos.saldoDe(m.id)])]};
    }
    case "simpatizantes":
      return { titulo: "Simpatizantes", filas: [cab, ...Datos.miembros.filter(m => m.tipo === "simpatizante").sort((a,b)=>a.numero-b.numero).map(filaPersona)] };
    case "top": {
      const top = activos.filter(m => conValor(m) !== null)
        .sort((a, b) => conValor(b) - conValor(a)).slice(0, 10);
      return { titulo: "Top 10 mayores compromisos",
        filas: [["Puesto", "N°", "Nombre", "Tipo", "Compromiso"],
          ...top.map((m, i) => [i + 1, m.numero, m.nombre, m.tipo, conValor(m)])] };
    }
    case "historial":
      return { titulo: "Historial de movimientos", filas: [
        ["Fecha", "N°", "Nombre", "Acción", "Valor", "Usuario", "Observaciones"],
        ...Datos.historial.slice().reverse().map(h =>
          [Util.fechaHora(h.fecha), h.numero, h.nombre, h.accion, h.valor ?? "", h.usuario, h.observaciones]),
      ]};
  }
}

function pintarReporte() {
  const { titulo, filas } = datosReporte();
  const s = Datos.estadisticas();
  let html = "";

  if (repActual === "resumen") {
    html += `<div class="rep-kpis">
      <div class="rep-kpi"><span class="etiqueta">Total</span><b>${Util.moneda(s.total)}</b></div>
      <div class="rep-kpi"><span class="etiqueta">Meta</span><b>${Util.moneda(s.meta)}</b></div>
      <div class="rep-kpi"><span class="etiqueta">Avance</span><b>${s.porcentaje.toFixed(1)}%</b></div>
      <div class="rep-kpi"><span class="etiqueta">Registrados</span><b>${s.registrados}</b></div>
      <div class="rep-kpi"><span class="etiqueta">Pendientes</span><b>${s.pendientes}</b></div>
      <div class="rep-kpi"><span class="etiqueta">Promedio</span><b>${Util.moneda(s.promedio)}</b></div>
    </div>
    <canvas id="rep-canvas" class="rep-grafica" width="640" height="320"></canvas>`;
  }

  const esNumerica = (celda, j, fila0) => typeof celda === "number" ||
    ["compromiso", "total", "valor", "personas", "con compromiso", "puesto", "n°", "pagado", "saldo", "debe"].includes(String(fila0[j]).toLowerCase());
  html += "<table><thead><tr>" +
    filas[0].map(c => `<th>${E(c)}</th>`).join("") + "</tr></thead><tbody>" +
    filas.slice(1).map(f => "<tr>" + f.map((c, j) => {
      const esDinero = ["compromiso", "total", "valor", "mayor compromiso", "menor compromiso", "pagado", "saldo", "debe"].some(p =>
        String(filas[0][j]).toLowerCase().includes(p.split(" ")[0]) && typeof c === "number") ||
        (repActual === "resumen" && typeof c === "number" && /meta|total|subtotal|promedio|mayor|menor|saldo|cobrar/i.test(String(f[0])));
      const cont = esDinero ? Util.moneda(c) : E(c);
      return `<td class="${esNumerica(c, j, filas[0]) ? "derecha" : ""}">${cont}</td>`;
    }).join("") + "</tr>").join("") +
    "</tbody></table>";

  if (filas.length === 1) html += '<div class="vacio">Sin datos para este reporte.</div>';
  $("#rep-contenido").innerHTML = html;

  const canvas = $("#rep-canvas");
  if (canvas) dibujarGrafica(canvas);
}

/** Gráfica de barras sencilla en canvas (sin librerías). */
function dibujarGrafica(canvas) {
  const ctx = canvas.getContext("2d");
  const estilo = getComputedStyle(document.documentElement);
  const acento = estilo.getPropertyValue("--acento").trim() || "#6d28d9";
  const textoCol = estilo.getPropertyValue("--texto-suave").trim() || "#666";
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const s = Datos.estadisticas();
  const datosG = [["Miembros", s.subMiembros], ["Simpatizantes", s.subSimpatizantes], ["Meta", s.meta]];
  if (!datosG.length) return;

  const max = Math.max(...datosG.map(d => d[1]), 1);
  const margen = 10, abajo = 46;
  const anchoBarra = (canvas.width - margen * 2) / datosG.length;
  ctx.font = "13px system-ui";
  datosG.forEach(([nombre, valor], i) => {
    const h = (canvas.height - abajo - 24) * (valor / max);
    const x = margen + i * anchoBarra + anchoBarra * 0.12;
    const y = canvas.height - abajo - h;
    ctx.fillStyle = acento;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, anchoBarra * 0.76, h, 6);
    else ctx.rect(x, y, anchoBarra * 0.76, h);
    ctx.fill();
    ctx.fillStyle = textoCol;
    ctx.textAlign = "center";
    const cx = x + anchoBarra * 0.38;
    ctx.fillText(Util.moneda(valor), cx, y - 6);
    const etiqueta = String(nombre).slice(0, 12);
    ctx.fillText(etiqueta, cx, canvas.height - abajo + 18);
  });
}

/* --- exportaciones de reportes --- */
$("#rep-excel").addEventListener("click", () => {
  const { titulo, filas } = datosReporte();
  Util.exportarExcel("Aportes - " + titulo, titulo, filas);
  toast("Excel generado", "exito");
});
$("#rep-csv").addEventListener("click", () => {
  const { titulo, filas } = datosReporte();
  Util.descargar("Aportes - " + titulo + ".csv", "﻿" + Util.aCSV(filas), "text/csv;charset=utf-8");
  toast("CSV generado", "exito");
});
$("#rep-imprimir").addEventListener("click", () => {
  const { titulo, filas } = datosReporte();
  const tabla = "<table><thead><tr>" + filas[0].map(c => `<th>${E(c)}</th>`).join("") +
    "</tr></thead><tbody>" + filas.slice(1).map(f =>
      "<tr>" + f.map(c => `<td>${E(c)}</td>`).join("") + "</tr>").join("") + "</tbody></table>";
  Util.imprimir(titulo, "", tabla);
});

/* ----------------------- ajustes ----------------------- */
function pintarAjustes() {
  // indicador permanente de estado sin conexión
  if ("caches" in window) {
    caches.keys().then(claves => {
      $("#version-app").textContent = claves.length
        ? "Control de Aportes v1.0 · ✅ GUARDADA: funciona sin internet"
        : "Control de Aportes v1.0 · ⏳ Aún no guardada para uso sin internet";
    }).catch(() => {});
  }
  const cfg = Datos.config;
  $("#cfg-iglesia").value = cfg.iglesia;
  $("#cfg-campana").value = cfg.campana;
  $("#cfg-meta").value = cfg.meta || "";
  $("#cfg-moneda").value = cfg.moneda;
  $("#cfg-operador").value = cfg.operador;
  $("#cfg-color").value = cfg.color;
  $("#cfg-logo-previa").classList.toggle("oculta", !cfg.logo);
  if (cfg.logo) $("#cfg-logo-img").src = cfg.logo;
}

$("#cfg-logo").addEventListener("change", e => {
  const archivo = e.target.files[0];
  if (!archivo) return;
  const lector = new FileReader();
  lector.onload = () => {
    // reducir el logo a 128px para no llenar el almacenamiento
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      const lado = 128;
      c.width = lado; c.height = lado;
      const cctx = c.getContext("2d");
      const min = Math.min(img.width, img.height);
      cctx.drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, lado, lado);
      Datos.config.logo = c.toDataURL("image/png");
      Datos.guardar();
      pintarAjustes();
      aplicarTema();
      toast("Logo actualizado", "exito");
    };
    img.src = String(lector.result);
  };
  lector.readAsDataURL(archivo);
});

$("#cfg-logo-quitar").addEventListener("click", () => {
  Datos.config.logo = null;
  Datos.guardar();
  pintarAjustes();
  aplicarTema();
});

$("#cfg-guardar").addEventListener("click", () => {
  const cfg = Datos.config;
  cfg.iglesia = $("#cfg-iglesia").value.trim() || "Mi Iglesia";
  cfg.campana = $("#cfg-campana").value.trim() || "Campaña";
  cfg.meta = Math.max(0, Number($("#cfg-meta").value) || 0);
  cfg.moneda = $("#cfg-moneda").value.trim() || "$";
  cfg.operador = $("#cfg-operador").value.trim();
  cfg.color = $("#cfg-color").value;
  Datos.guardar();
  aplicarTema();
  toast("✅ Configuración guardada", "exito");
  pintarDashboard();
});

/* --- respaldos --- */
$("#bk-exportar").addEventListener("click", () => {
  const fecha = new Date().toISOString().slice(0, 10);
  Util.descargar(`Respaldo Aportes ${fecha}.json`, Datos.exportarRespaldo(), "application/json");
  toast("Respaldo exportado", "exito");
});
$("#bk-importar").addEventListener("click", () => $("#bk-archivo").click());
$("#bk-archivo").addEventListener("change", e => {
  const archivo = e.target.files[0];
  e.target.value = "";
  if (!archivo) return;
  confirmar("Restaurar respaldo",
    "Esto reemplazará TODOS los datos actuales por los del archivo. ¿Continuar?",
    [
      { texto: "Sí, restaurar", clase: "btn-peligro", al: () => {
        const lector = new FileReader();
        lector.onload = () => {
          const r = Datos.importarRespaldo(String(lector.result));
          if (r.ok) { toast("✅ Respaldo restaurado", "exito"); aplicarTema(); refrescarTodo(); }
          else toast(r.error, "error");
        };
        lector.readAsText(archivo);
      }},
      { texto: "Cancelar" },
    ]);
});

/* --- zona delicada --- */
$("#btn-nueva-campana").addEventListener("click", () => {
  confirmar("Iniciar campaña nueva",
    "Se borrarán los compromisos actuales (quedan en el historial) y se conservará la lista de miembros. ¿Continuar?",
    [
      { texto: "Sí, iniciar campaña nueva", clase: "btn-peligro-suave", al: () => {
        Datos.nuevaCampana(); toast("Campaña reiniciada", "exito"); refrescarTodo();
      }},
      { texto: "Cancelar" },
    ]);
});
$("#btn-borrar-todo").addEventListener("click", () => {
  confirmar("⚠️ Borrar TODO",
    "Se borrarán miembros, compromisos, historial y configuración. Esta acción no se puede deshacer. ¿Seguro?",
    [
      { texto: "Sí, borrar todo definitivamente", clase: "btn-peligro", al: () => {
        Datos.borrarTodo(); aplicarTema(); refrescarTodo(); toast("Datos borrados");
      }},
      { texto: "Cancelar" },
    ]);
});

/* ----------------------- refresco global ----------------------- */
function refrescarTodo() {
  pintarDashboard();
  pintarMiniResumen();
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
  // PWA: el service worker solo funciona bajo http(s)
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").then(() => {
      // avisar cuando la app ya quedó guardada para uso sin internet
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
