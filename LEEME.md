# ⛪ Control de Aportes (Iglesia)

📖 **¿Primera vez usándola?** Abre **`Manual de Uso.pdf`** (en esta misma carpeta): es una
guía simple, con capturas de pantalla reales, paso a paso, pensada para personas que nunca
han usado la aplicación.

Aplicación web profesional para **registrar y controlar compromisos de aportes**
durante reuniones de iglesia. Rápida, sin internet, y con todos los cálculos automáticos.

## ▶️ Cómo abrirla en el PC
Doble clic en **`Abrir Control de Aportes.bat`**
(se abre en tu navegador en `http://localhost:8765`; deja la ventana negra abierta mientras la uses).

## 📱 Cómo usarla en el celular (misma red WiFi)
1. Abre la app en el PC con el `.bat`.
2. En el celular, entra a `http://IP-DE-TU-PC:8765` (ej: `http://192.168.1.100:8765`).
3. En el menú del navegador elige **"Agregar a pantalla de inicio"** → queda instalada
   como app (PWA) y funciona **sin internet** después de la primera carga.

⚠️ Los datos se guardan **en el dispositivo donde se usan** (LocalStorage). Usa los
**respaldos** para pasar datos de un equipo a otro.

## 🧭 Módulos
| Pestaña | Qué hace |
|---|---|
| 📂 **Actividades** | Barra arriba para cambiar de actividad. Puedes crear varias de 3 tipos: **Aportes** 💰 (dinero prometido y pagado), **Ventas** 🧁 (productos con precio y cantidad) y **Materiales** 🧱 (donaciones en especie con cantidad/unidad y valor estimado opcional). Crear/renombrar/borrar desde Ajustes. La lista de personas se comparte entre todas. |
| 🏠 **Inicio** | Dashboard: meta, total, subtotales (miembros/simpatizantes), registrados, pendientes, promedio, mayor/menor, % de avance, barra, fecha/hora. Se adapta al tipo de actividad. |
| ⚡ **Registro** | Dos modos: **📋 Compromiso** (lo que la persona promete) y **💰 Pago** (lo que va entregando; acepta abonos parciales y muestra compromiso/pagado/saldo). Busca por número o nombre. Botón para anular el último pago. |
| 📝 **Captura** | **Modo captura masiva**: tabla con toda la lista; escribes valores y Enter pasa al siguiente. Totales en vivo. Ideal para 50-100+ personas. |
| 👥 **Miembros** | Administración completa: agregar, editar, eliminar (con confirmación y opción de conservar historial), búsqueda en vivo, filtros e **importar Excel/CSV**. |
| 📈 **Reportes** | Resumen, listado, pendientes, compromisos, simpatizantes, Top 10, historial. Con gráficas. Exporta **Excel, CSV, Imprimir/PDF**. |
| ⚙️ **Ajustes** | Iglesia, campaña, meta, moneda, operador, color, logo, modo claro/oscuro, **respaldos** y zona delicada. |

## 📥 Importar tu lista desde Excel
Columnas reconocidas (la primera fila debe ser el encabezado):
`Número | Nombre | Teléfono | Observaciones`
- Solo **Nombre** es obligatoria.
- Números repetidos o vacíos: se avisa y se asigna número automático.

## 🛡️ Seguridad de datos
- **Guardado automático** tras cada cambio.
- No permite números duplicados, valores negativos ni nombres vacíos.
- Eliminar siempre pide **confirmación** (y decide si conservar el historial).
- El **historial nunca se pierde** al actualizar compromisos: todo movimiento queda registrado con fecha, hora, valor y operador.
- Haz un **respaldo** (Ajustes → Exportar respaldo) después de cada reunión.

## 🔄 Campaña nueva
Ajustes → "Iniciar campaña nueva": borra los compromisos (quedan en el historial)
y conserva toda la lista de miembros.

## 🏗️ Arquitectura (para futuros módulos)
- `index.html` — interfaz (vistas y modales)
- `css/estilos.css` — presentación (temas claro/oscuro con variables)
- `js/datos.js` — modelo y persistencia (API pública `Datos`)
- `js/utilidades.js` — formato, CSV/Excel, impresión (API `Util`)
- `js/app.js` — lógica de interfaz y eventos
- `sw.js` + `manifest.webmanifest` — PWA / funcionamiento sin internet
- `vendor/xlsx.full.min.js` — librería local para Excel (sin internet)

Preparada para crecer: pagos reales, recibos, usuarios, varias campañas y
sincronización pueden añadirse sobre la capa `Datos` sin tocar la interfaz.

---
*Hecho con Claude Code · 2026-07-19 · v1.0*
