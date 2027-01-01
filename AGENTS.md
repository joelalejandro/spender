# AGENTS.md — Guía para Agentes en Spender

Este documento define la arquitectura, convenciones e invariantes técnicos de **Spender**. Léelo antes de modificar componentes, estilos o lógica de estado.

---

## 1. Filosofía y restricciones del proyecto

- **100 % plataforma web nativa (Vanilla)**:
  - **Cero dependencias externas**, **cero bundlers/transpiladores** y **cero backend**. No introduzcas `package.json`, React, Vite, Tailwind ni librerías de terceros; este repositorio usa exclusivamente HTML, CSS moderno y ES Modules nativos con **Web Components (Custom Elements v1 + Shadow DOM)**.
  - Todo archivo añadido o editado debe funcionar directamente al servir la raíz como archivos estáticos (`<script type="module" src="./js/main.js">`).
- **Idioma y formato regional**:
  - Toda la interfaz, mensajes accesibles (`aria-label`, `live-status`), *toasts* y errores visibles para el usuario deben estar en **español (`es`)**.
  - La moneda es **`€`** con coma decimal española (`1234,56 €`, ocultando visualmente `,00` en enteros mediante `.amt-dec.is-zero` para mantener alineación tabular).
- **Política de plataforma web moderna**:
  - Se aprovechan capacidades modernas de CSS y DOM: `@layer`, CSS Nesting nativo, `light-dark()`, Constructable Stylesheets (`new CSSStyleSheet()`), Popover API (`popover="auto"`), CSS Anchor Positioning (`anchor-name` / `position-anchor` con coordenadas fijas de respaldo previas), `field-sizing: content` y `Element.prototype.moveBefore()` con *feature detection*.

---

## 2. Mapa de arquitectura

- [`index.html`](index.html): HTML mínimo con `<meta name="viewport" content="..., interactive-widget=resizes-content">`, `<meta name="color-scheme" content="light">`, script síncrono anti-FOUC que lee `spender_state_v1.theme`, hojas globales y `<spender-app>`.
- [`styles/tokens.css`](styles/tokens.css): `@layer tokens, base, print;` y todas las custom properties en `:root` con `light-dark()`. Las custom properties cruzan hacia todos los Shadow Roots.
- [`styles/base.css`](styles/base.css): estilos de `html`, `body`, `.palette-drag-ghost` (insertado en `document.body` durante arrastres desde la paleta) y overrides de variables en `@media print`.
- [`js/store.js`](js/store.js): singleton `store` (`SpenderStore extends EventTarget`).
  - Única fuente de verdad para `state` (`style`, `theme`, `activeDocId`, `docs`) e historial Undo/Redo por documento (`#history`).
  - Motor puro de cálculo: `computeLedger()` calcula `displayCents`, `deltaCents`, `isNeg`, `isTrailingAfterBalance` e `isFirstAfterBalance` sin tocar el DOM.
  - Persistencia en `localStorage` bajo `STORAGE_KEY = 'spender_state_v1'` (compatible hacia atrás con estados v1 de un solo documento y v2 multi-documento + sincronización `storage` entre pestañas).
  - Serialización e importación JSON (`buildExportPayload()`, `importJsonFile()`).
- [`js/shared-styles.js`](js/shared-styles.js): `baseResetSheet` (incluye `[hidden] { display: none !important; }` y `:focus-visible`) y helper `createSheet(cssText)`.
- [`js/components/`](js/components/):
  - [`spender-app.js`](js/components/spender-app.js): contenedor raíz, coordinación de eventos entre componentes (`palette-add`, `palette-drag-*`, `doc-create`, `doc-focus-title`, `app-export-json`), atajos globales de teclado, *drag & drop* de archivos `.json` desde el SO, región `role="status"` (`#live-status`) y barra de *toast* con acción *Deshacer*.
  - [`spender-toolbox.js`](js/components/spender-toolbox.js): paleta de los 6 tipos de nodos (clic o arrastre con puntero), selectores de aspecto (`Cuaderno` / `Nodos`) y tema (`Papel` / `Oscuro`), deshacer/rehacer, `Ejemplo` / `Nuevo`, exportar/importar JSON. En móvil (`<= 820px`) colapsa en una sola fila de iconos con menú `popover="auto"`.
  - [`spender-ledger.js`](js/components/spender-ledger.js): título de la hoja, estadísticas, reconciliación de `<spender-row>` preservando identidad de nodos, drag & drop vertical con captura de puntero + auto-scroll + animaciones FLIP, y modo accesible *Grab-Move-Drop* por teclado.
  - [`spender-row.js`](js/components/spender-row.js): renderiza una fila de cálculo (`income`, `expense`, `neutral`, `subtotal`, `balance`) o una tarjeta de nota Markdown (`note`). Reconstruye su estructura interna solo cuando cambia entre `'calc'` y `'note'` (`#renderedKind`).
  - [`spender-tabs.js`](js/components/spender-tabs.js): riel derecho de pestañas pastel en escritorio (`> 980px`) y barra superior horizontal en pantallas `<= 980px`, con acciones para ocultar (`Ocultar`) o cerrar (`×`) pestañas y menú `popover="auto"` (**Pestañas**) para mostrar/ocultar documentos.
- [`js/utils/currency.js`](js/utils/currency.js): formateo en céntimos y `parseUserAmount()` (parser aritmético `+ - * /` de dos pasadas sin `eval()`).
- [`js/utils/dates.js`](js/utils/dates.js): normalización local `YYYY-MM-DD` (acepta también `DD/MM/YYYY`), formateo `DD/MM/AAAA` y cálculo de estado temporal sin desfase por UTC ni cambios de horario de verano (`computeDateStatus()`).
- [`js/utils/markdown.js`](js/utils/markdown.js): `renderMarkdownSafe()` (escapado HTML estricto + lista blanca de protocolos en enlaces) y `toggleMarkdownTaskAt()` para casillas `- [ ]`.

---

## 3. Invariantes críticos y errores a evitar

### 3.1 Reglas estrictas de Custom Elements v1
- **NUNCA modifiques atributos, clases, `dataset`, `style` ni hijos Light DOM sobre `this` dentro de `constructor()`**.
  - Si un `constructor()` llama a `this.setAttribute(...)`, cualquier llamada a `document.createElement('spender-...')` lanzará `NotSupportedError: Failed to execute 'createElement' on 'Document': The result must not have attributes` y devolverá un `HTMLUnknownElement` sin métodos del prototipo.
  - En `constructor()` solo llama a `super()`, `this.attachShadow({ mode: 'open' })`, asigna `adoptedStyleSheets` e inicializa `this.shadowRoot.innerHTML` si es estático.
  - Aplica atributos del host (`role`, `aria-label`, etc.) dentro de `connectedCallback()`, comprobando antes `!this.hasAttribute(...)`.
- **Limpieza de listeners**: usa un `AbortController` (`this.#ac = new AbortController()`) en `connectedCallback()` y abórtalo en `disconnectedCallback()` para evitar fugas o listeners duplicados al reconectar nodos.

### 3.2 Shadow DOM: foco, eventos y estilos
- **Foco activo profundo**: `document.activeElement` se detiene en el host `<spender-app>`. Usa siempre `getDeepActiveElement()` (exportado desde `js/store.js`) para saber si el usuario está escribiendo en un `<input>` o `<textarea>` antes de disparar atajos globales o hacer `.blur()`.
- **Eventos entre componentes**: todo `CustomEvent` emitido desde un componente hijo que deba ser escuchado fuera de su Shadow Root debe incluir `{ bubbles: true, composed: true }`.
- **Hojas adoptadas**: incluye siempre `[baseResetSheet, styles]` en `this.shadowRoot.adoptedStyleSheets` para garantizar `box-sizing: border-box`, `:focus-visible` y `[hidden] { display: none !important; }`.
- **Prohibido `:host(:has(...))`**: en CSS Scoping, `:has()` dentro de `:host(...)` es sintaxis inválida (y además `:has()` en `:host` no atraviesa el Shadow Tree); incluirlo en una lista de selectores separada por comas invalida y descarta toda la regla CSS. Usa una clase en el host (p. ej. `:host(.is-date-open)`) o selectores de hermanos dentro del Shadow DOM.

### 3.3 `Element.prototype.moveBefore()` y FLIP
- Antes de invocar `container.moveBefore(item, referenceNode)`, comprueba siempre `supportsMoveBefore && item.isConnected && container.isConnected`. Llamar a `moveBefore()` sobre un elemento recién creado y aún no conectado lanza `HierarchyRequestError` (usa `.before()` / `.append()` en ese caso).

### 3.4 Aritmética exacta en céntimos
- Todos los importes en `store` se guardan y calculan como **enteros en céntimos** (`cents >= 0`, el signo depende de `row.type`: `'income'`, `'expense'`, `'neutral'`). Solo se convierten a decimales en el borde de exportación/importación JSON (`Number((cents / 100).toFixed(2))` / `Math.round(Math.abs(amount) * 100)`).

### 3.5 Invariantes de pestañas visibles y ocultas
- Siempre debe existir **al menos 1 pestaña visible** (`store.visibleDocs.length >= 1`). Cuando `visibleDocs.length <= 1`, deshabilita/oculta la acción de ocultar en la última pestaña visible.
- **El documento activo nunca puede estar oculto** (`store.activeDoc.hidden === false`):
  - Al cambiar a un documento oculto (`switchDocument` / `unhideDocument`), márcalo `hidden = false`.
  - Al ocultar o cerrar el documento activo, selecciona inmediatamente la pestaña visible contigua (y si al cerrar la última visible solo quedaban ocultas, desoculta automáticamente la pestaña de respaldo).
  - La navegación con flechas (`ArrowUp/Down/Left/Right`, `Home`, `End`) en `role="tablist"` debe iterar únicamente sobre `store.visibleDocs`.

### 3.6 Compatibilidad de `localStorage` (`spender_state_v1`) y JSON
- **Nunca rompas datos existentes del usuario** en `spender_state_v1`. Cualquier propiedad nueva en filas o documentos (como `highlighted` o `hidden`) debe tener un valor por defecto seguro en `store.hydrate()` y `#parseImportedJson()`, y preservarse en `store.persist()`, `store.snapshot()` y `store.buildExportPayload()`.
- Por defecto en una instalación limpia (sin `localStorage`): aspecto `Cuaderno` (`style: 'notebook'`), tema `Papel` (`theme: 'light'`) y hoja vacía (`rows: []`). La acción **Nuevo** vacía la hoja actual sin insertar filas de relleno.

### 3.7 Layout responsivo, Popovers e Impresión
- **Breakpoints clave**:
  - `> 980px`: layout horizontal (`.notebook-stage` en fila) con `<spender-tabs>` sticky a la derecha.
  - `<= 980px`: `<spender-tabs>` pasa arriba en fila (`order: -1; position: relative; top: auto; padding: 0 24px;` — imprescindible `top: auto` para no heredar `top: 32px` del modo sticky de escritorio y respetar el `border-radius: 22px` de `.app-frame`). `.doc-tabs-scroll` gestiona `overflow-x: auto` mientras el botón **Pestañas** queda fuera del contenedor con scroll para no recortarse.
  - `<= 820px`: `<spender-toolbox>` se convierte en una barra superior sticky de **una sola fila** con botones de icono y menú desplegable `popover="auto"`.
- **CSS Anchor Positioning**: al posicionar un `[popover]` fijo con `top: calc(anchor(bottom) + ...); right: anchor(right);`, declara siempre justo encima valores fijos de respaldo (`top: 52px; right: 10px;`) para navegadores sin soporte de `anchor()`.
- **`@media print`**: cualquier control interactivo nuevo (botones de fila, insignias, menús o barras auxiliares) debe ocultarse en `@media print` para que la impresión muestre únicamente el título y las filas limpias del cálculo.

### 3.8 Seguridad en Markdown
- Nunca inyectes texto del usuario en `innerHTML` sin pasar por `escapeHtml()` / `renderMarkdownSafe()`. Los enlaces en Markdown solo pueden aceptar esquemas validados por `sanitizeLinkUrl()` (`http://`, `https://`, `mailto:`, `#`, `/`).

### 3.9 Fechas asociadas en nodos de movimiento
- Solo los nodos de movimiento (`isEntryType(type)`: `income`, `expense`, `neutral`) admiten propiedad `date` (`'YYYY-MM-DD'` o `null`). Nunca reordenes filas automáticamente por fecha; se respeta el orden manual y `duplicateRow()` copia la fecha.
- Reglas visuales respecto a la fecha local de hoy (`computeDateStatus`):
  - Si `highlighted === true` (completado): ocultar el círculo de estado y atenuar `(DD/MM/AAAA)`.
  - Si `diffDays < 0` (vencido): círculo lleno rojo con `!` y texto `(DD/MM/AAAA)` en rojo para cualquier tipo de movimiento.
  - Si `diffDays === 0` (hoy): círculo lleno en el color del tipo de nodo (`income` verde, `expense` rojo/coral, `neutral` gris).
  - Si `0 < diffDays < 3` (1 o 2 días): círculo vacío con borde en el color del tipo de nodo.
  - En `@media print`: mostrar `(DD/MM/AAAA)` bajo el concepto y ocultar `.date-status-badge` y `.date-popover`.
