/* ============================================================
   utilidades.js — Formato, importación y exportación
   ============================================================ */
"use strict";

const Util = (() => {

  /* ----------------------- formato ----------------------- */

  function moneda(v) {
    const simbolo = Datos.config.moneda || "$";
    const n = Number(v) || 0;
    return simbolo + n.toLocaleString("es-CO", { maximumFractionDigits: 0 });
  }

  function fechaCorta(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "2-digit" });
  }

  function fechaHora(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleDateString("es-CO", { day: "2-digit", month: "short" }) + " " +
           d.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
  }

  function escaparHTML(t) {
    return String(t ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  /* ----------------------- descargas ----------------------- */

  function descargar(nombre, contenido, tipo) {
    const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  /* ----------------------- CSV ----------------------- */

  function aCSV(filas) {
    return filas.map(f => f.map(c => {
      const t = String(c ?? "");
      return /[",;\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    }).join(";")).join("\r\n");
  }

  function parseCSV(texto) {
    // admite ; o , como separador y comillas
    const sep = (texto.split("\n")[0].match(/;/g) || []).length >=
                (texto.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
    const filas = [];
    let fila = [], celda = "", enComillas = false;
    for (let i = 0; i < texto.length; i++) {
      const ch = texto[i];
      if (enComillas) {
        if (ch === '"') {
          if (texto[i + 1] === '"') { celda += '"'; i++; }
          else enComillas = false;
        } else celda += ch;
      } else if (ch === '"') enComillas = true;
      else if (ch === sep) { fila.push(celda); celda = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && texto[i + 1] === "\n") i++;
        fila.push(celda); celda = "";
        if (fila.some(c => c.trim() !== "")) filas.push(fila);
        fila = [];
      } else celda += ch;
    }
    if (celda !== "" || fila.length) { fila.push(celda); if (fila.some(c => c.trim() !== "")) filas.push(fila); }
    return filas;
  }

  /* ----------------------- Excel ----------------------- */

  const hayXLSX = typeof XLSX !== "undefined";

  function exportarExcel(nombreArchivo, nombreHoja, filas) {
    if (hayXLSX) {
      const ws = XLSX.utils.aoa_to_sheet(filas);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, nombreHoja.slice(0, 31));
      XLSX.writeFile(wb, nombreArchivo + ".xlsx");
    } else {
      descargar(nombreArchivo + ".csv", "﻿" + aCSV(filas), "text/csv;charset=utf-8");
    }
  }

  /**
   * Lee un archivo .xlsx/.xls/.csv y devuelve una matriz de filas (Promise).
   */
  function leerArchivoTabla(archivo) {
    return new Promise((resolver, rechazar) => {
      const esCSV = /\.csv$/i.test(archivo.name);
      const lector = new FileReader();
      lector.onerror = () => rechazar(new Error("No se pudo leer el archivo."));
      if (esCSV || !hayXLSX) {
        lector.onload = () => resolver(parseCSV(String(lector.result)));
        lector.readAsText(archivo, "utf-8");
      } else {
        lector.onload = () => {
          try {
            const wb = XLSX.read(new Uint8Array(lector.result), { type: "array" });
            const hoja = wb.Sheets[wb.SheetNames[0]];
            resolver(XLSX.utils.sheet_to_json(hoja, { header: 1, raw: false, defval: "" }));
          } catch (e) { rechazar(e); }
        };
        lector.readAsArrayBuffer(archivo);
      }
    });
  }

  /* ----------------------- impresión ----------------------- */

  function imprimir(titulo, subtitulo, htmlTabla) {
    const area = document.getElementById("area-impresion");
    const cfg = Datos.config;
    area.innerHTML = `
      <h1>${escaparHTML(cfg.iglesia)}</h1>
      <h2>${escaparHTML(cfg.campana)} — ${escaparHTML(titulo)}${subtitulo ? " · " + escaparHTML(subtitulo) : ""}</h2>
      ${htmlTabla}
      <div class="pie-imp">Generado el ${new Date().toLocaleString("es-CO")} · Control de Aportes</div>`;
    window.print();
  }

  return { moneda, fechaCorta, fechaHora, escaparHTML, descargar, aCSV, parseCSV, exportarExcel, leerArchivoTabla, imprimir };
})();
