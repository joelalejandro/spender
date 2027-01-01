# Spender

Cuaderno interactivo de cálculo de ingresos y gastos basado en **nodos reordenables**, construido con **Web Components nativos**, **CSS moderno** y **ES Modules**, sin dependencias externas, sin paso de compilación y sin backend.

Inspirado en la forma natural de hacer cuentas a mano en papel punteado —sumando ingresos, restando gastos y trazando líneas de subtotal a medida que avanzas—, pero con recálculo instantáneo al arrastrar o reordenar cualquier fila.

---

## Características principales

- **6 tipos de nodos arrastrables**:
  - `+ Ingreso`: suma al acumulado.
  - `− Gasto`: resta al acumulado.
  - `0 Neutro`: anotación con importe informativo que no altera el cálculo (`0`).
  - `= Subtotal`: traza una línea de corte y muestra el acumulado hasta ese punto (junto con la variación `Δ` respecto al subtotal anterior al pasar el cursor).
  - `== Balance`: cierre con doble línea; cualquier ingreso o gasto colocado debajo sin un nuevo subtotal queda marcado visualmente como *«Fuera del balance»*.
  - `# Nota`: bloque de texto libre con soporte **Markdown** (encabezados, énfasis, código, citas, enlaces y listas de tareas interactivas `- [ ]` / `- [x]`).
- **Expresiones aritméticas en importes**: admite decimales en formato español o internacional (`5.490,95`, `5490,95`, `5,490.95`), cambio automático de signo al anteponer `+` o `-`, y operaciones en línea (`+`, `-`, `*`, `/`) evaluadas de forma segura en céntimos enteros (sin errores de coma flotante ni `eval()`).
- **Marcado de filas ejecutadas**: cada fila contable incluye una acción de verificación (`✓`) para resaltar movimientos ya pagados o conciliados.
- **Fechas asociadas e indicadores de vencimiento**:
  - Los nodos de movimiento (`Ingreso`, `Gasto` y `Neutro`) permiten asociar una fecha (`(DD/MM/AAAA)`) desde su botón de calendario o haciendo clic en la fecha bajo el concepto, mediante un popover con selector nativo, atajo **Hoy** y **Quitar fecha**.
  - Indicadores visuales automáticos junto al tirador: **círculo vacío** si faltan menos de 3 días (1 o 2 días), **círculo lleno** si es hoy (en el color del tipo de nodo) y **círculo lleno con `!`** + fecha resaltada en rojo si la fecha ya pasó. Al marcar el nodo como completado (`✓`), el círculo se oculta y la fecha se atenúa.
- **Múltiples documentos con separadores pastel**:
  - Pestañas laterales tipo separador de cuaderno en una paleta de 8 colores pastel (`Alt + Clic` sobre una pestaña cambia su color; `Doble clic` edita el título).
  - Soporte para **ocultar pestañas** sin eliminarlas y volver a mostrarlas en cualquier momento desde el menú **Pestañas** (con contador de ocultas y acción *Mostrar todas*).
- **Reordenación fluida y accesible**:
  - Arrastre con puntero/táctil desde el tirador (o desde la paleta lateral hacia una posición exacta), auto-scroll en bordes, animaciones FLIP y preservación de foco con `Element.prototype.moveBefore()`.
  - Reordenación completa por teclado (*Espacio → Flechas → Espacio*) y movimiento rápido con `Alt + ↑/↓` desde cualquier campo de la fila.
- **Modos visuales, temas e impresión**:
  - Aspecto **Cuaderno** (por defecto, limpio sobre hoja punteada) o **Nodos** (tarjetas bordeadas).
  - Tema **Papel** (claro, por defecto) u **Oscuro**, implementado con `light-dark()`.
  - Diseño adaptable (barra de acciones compacta de una sola fila en móvil) y hoja de impresión `@media print` limpia (oculta barra lateral, pestañas y controles de edición).
- **Persistencia local e Importación/Exportación JSON**:
  - Guardado automático en `localStorage` (`spender_state_v1`) con sincronización entre pestañas abiertas.
  - Exportación e importación de archivos `.json` (documento individual o espacio multi-documento, mediante botón o arrastrando el archivo `.json` a la ventana).

---

## Ejecución local

Al utilizar módulos ES nativos (`<script type="module">`), basta con servir la carpeta desde cualquier servidor HTTP estático (no requiere `npm install` ni compilación):

```bash
# Opción 1: Python 3
python3 -m http.server 8080

# Opción 2: Node.js
npx serve .
```

Después abre `http://localhost:8080` en el navegador.

---

## Atajos de teclado

| Atajo | Acción |
| :--- | :--- |
| `+` | Añadir nodo de **Ingreso** |
| `-` | Añadir nodo de **Gasto** |
| `0` | Añadir nodo **Neutro** |
| `=` | Añadir nodo de **Subtotal** |
| `N` o `#` | Añadir nodo de **Nota Markdown** |
| `Alt + ↑` / `Alt + ↓` | Mover la fila actual hacia arriba o abajo |
| `Espacio` / `Intro` *(en tirador `⋮⋮`)* | Agarrar o soltar fila para moverla con `↑` `↓` `Inicio` `Fin` |
| `Intro` *(en concepto)* | Pasar al campo de importe de la misma fila |
| `Shift + Intro` *(en importe)* | Confirmar importe e insertar otra fila del mismo tipo debajo |
| `Ctrl/⌘ + Intro` *(en nota)* | Confirmar edición de la nota Markdown |
| `Ctrl/⌘ + Z` | Deshacer en el documento activo |
| `Ctrl/⌘ + Shift + Z` / `Ctrl/⌘ + Y` | Rehacer en el documento activo |
| `Alt + Clic` *(en pestaña)* | Cambiar el color pastel de la pestaña |
| `Doble clic` *(en pestaña)* | Editar el título del documento |
| `Esc` | Cancelar edición en curso, arrastre o cerrar menús emergentes |

---

## Estructura del proyecto

```text
.
├── index.html                      # Documento raíz e hidratación temprana del tema
├── styles/
│   ├── tokens.css                  # Variables CSS (@layer tokens) con light-dark()
│   └── base.css                    # Reset global (@layer base) y estilos @media print
└── js/
    ├── main.js                     # Punto de entrada: registra los Web Components
    ├── store.js                    # Estado central (EventTarget), cálculo, historial, localStorage y JSON
    ├── shared-styles.js            # Constructable Stylesheets compartidas para Shadow DOM
    ├── components/
    │   ├── spender-app.js          # <spender-app>: layout general, eventos globales, atajos y toasts
    │   ├── spender-toolbox.js      # <spender-toolbox>: paleta de nodos, aspecto, acciones y menú móvil
    │   ├── spender-ledger.js       # <spender-ledger>: hoja punteada, reconciliación DOM y drag & drop
    │   ├── spender-row.js          # <spender-row>: fila contable o nota Markdown
    │   └── spender-tabs.js         # <spender-tabs>: separadores pastel y menú de pestañas ocultas
    └── utils/
        ├── currency.js             # Formato en euros y parser seguro de expresiones aritméticas
        ├── dates.js                # Fechas locales YYYY-MM-DD, formato DD/MM/AAAA y estado de vencimiento
        └── markdown.js             # Renderizador Markdown seguro frente a XSS y checklists
```

---

## Formato JSON

Spender exporta e importa tanto hojas individuales como colecciones de documentos (`version: 2`):

```json
{
  "app": "spender",
  "version": 2,
  "activeDocIndex": 0,
  "docs": [
    {
      "title": "Cálculo mensual",
      "colorIndex": 0,
      "rows": [
        { "type": "income", "label": "Sueldo", "amount": 2500, "date": "2027-01-01" },
        { "type": "expense", "label": "Alquiler", "amount": 850, "date": "2027-01-05", "highlighted": true },
        { "type": "subtotal", "label": "" },
        { "type": "note", "text": "**Pendiente:** revisar recibo de luz\n- [ ] Confirmar cargo" },
        { "type": "balance", "label": "Balance" }
      ]
    },
    {
      "title": "Viaje",
      "colorIndex": 2,
      "hidden": true,
      "rows": []
    }
  ]
}
```
