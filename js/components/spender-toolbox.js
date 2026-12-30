import { store, SCANNED_EXAMPLE } from '../store.js';
import { baseResetSheet, createSheet } from '../shared-styles.js';

const styles = createSheet(/* css */ `
  :host {
    display: flex;
    flex-direction: column;
    gap: 20px;
    background-color: var(--bg-sidebar);
    border-right: 1px solid var(--border-outer);
    padding: 22px 18px;
  }

  .toolbox-sticky {
    position: sticky;
    top: 22px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .brand-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .brand-title {
    margin: 0;
    font-size: 1.05rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: var(--text-main);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .brand-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--green-ink) 50%, var(--red-ink) 50%);
    flex-shrink: 0;
  }

  .toolbox-hint {
    margin: -12px 0 0;
    font-size: 0.78rem;
    line-height: 1.4;
    color: var(--text-muted);
  }

  .palette-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .palette-node {
    appearance: none;
    width: 100%;
    background-color: var(--bg-node);
    color: var(--text-main);
    border: 1.5px solid var(--border-node);
    border-radius: 13px;
    padding: 12px 14px;
    font-family: var(--font-calc);
    font-size: 0.96rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    cursor: grab;
    touch-action: pan-y;
    user-select: none;
    box-shadow: var(--shadow-node);
    transition: transform 140ms ease-out, box-shadow 140ms ease-out, border-color 140ms ease-out, background-color 140ms ease-out;

    &:hover {
      background-color: var(--bg-node-hover);
      border-color: var(--border-node-strong);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.09);
      transform: translateY(-1px);
    }

    &:active { transform: scale(0.98); }

    &[data-node-type="income"] {
      border-color: var(--green-border);
      & .palette-sym { background-color: var(--green-soft); color: var(--green-ink); }
    }
    &[data-node-type="expense"] {
      border-color: var(--red-border);
      & .palette-sym { background-color: var(--red-soft); color: var(--red-ink); }
    }
    &[data-node-type="neutral"] {
      border-color: var(--neutral-border);
      border-style: dashed;
      & .palette-sym { background-color: var(--neutral-soft); color: var(--neutral-ink); }
    }
    &[data-node-type="subtotal"] .palette-sym {
      background-color: rgba(128, 128, 128, 0.14);
      color: var(--text-main);
    }
    &[data-node-type="balance"] {
      border-width: 2px;
      border-color: var(--border-node-strong);
      & .palette-sym {
        background-color: rgba(128, 128, 128, 0.18);
        color: var(--text-main);
        letter-spacing: -0.05em;
      }
    }
    &[data-node-type="note"] {
      border-color: var(--note-border);
      & .palette-sym { background-color: var(--note-bg); color: var(--note-ink); }
    }
  }

  .palette-node-label {
    display: flex;
    align-items: center;
    gap: 9px;
  }

  .palette-sym {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 28px;
    height: 24px;
    padding: 0 6px;
    border-radius: 7px;
    font-weight: 700;
    font-size: 0.88rem;
    font-variant-numeric: tabular-nums;
  }

  .palette-grip {
    color: var(--text-faint);
    font-size: 0.85rem;
    line-height: 1;
  }

  .mobile-actions-cluster {
    display: none;
  }

  .mobile-icon-btn {
    appearance: none;
    width: 36px;
    height: 38px;
    padding: 0;
    border-radius: 10px;
    border: 1.5px solid var(--border-node);
    background-color: var(--bg-node);
    color: var(--text-main);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    box-shadow: var(--shadow-node);
    transition: background-color 130ms ease, border-color 130ms ease, color 130ms ease, scale 120ms ease;

    &:hover:not(:disabled) {
      background-color: var(--bg-node-hover);
      border-color: var(--border-node-strong);
    }
    &:active:not(:disabled) { scale: 0.94; }
    &:disabled {
      opacity: 0.38;
      cursor: not-allowed;
      box-shadow: none;
    }
    &[aria-expanded="true"] {
      border-color: var(--accent);
      color: var(--accent);
      background-color: rgba(37, 99, 235, 0.09);
    }
    & svg {
      width: 17px;
      height: 17px;
      pointer-events: none;
    }
  }

  #mobile-menu-btn {
    anchor-name: --mobile-menu-anchor;
  }

  .mobile-bar-sep {
    width: 1px;
    height: 22px;
    background-color: var(--border-outer);
    margin: 0 2px;
    flex-shrink: 0;
  }

  /* Desktop: inline panel; Mobile: native Popover API + Anchor Positioning */
  .toolbox-footer-controls {
    display: flex;
    flex-direction: column;
    gap: 14px;
    position: static;
    inset: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    overflow: visible;
    width: auto;
  }

  .toolbox-divider {
    height: 1px;
    background-color: var(--border-outer);
    margin: 2px 0;
  }

  .control-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .control-label {
    font-size: 0.72rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-muted);
  }

  .segmented-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 5px;
    background-color: rgba(128, 128, 128, 0.09);
    padding: 4px;
    border-radius: 10px;
  }

  .seg-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--text-muted);
    font-family: inherit;
    font-size: 0.78rem;
    font-weight: 600;
    padding: 6px 8px;
    border-radius: 7px;
    cursor: pointer;
    transition: background-color 140ms ease, color 140ms ease, box-shadow 140ms ease;

    &:hover { color: var(--text-main); }
    &[aria-pressed="true"] {
      background-color: var(--bg-node);
      color: var(--text-main);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
    }
  }

  .utility-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
  }

  .util-btn {
    appearance: none;
    background-color: transparent;
    color: var(--text-muted);
    border: 1px solid var(--border-outer);
    border-radius: 9px;
    padding: 7px 8px;
    font-family: inherit;
    font-size: 0.78rem;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    transition: background-color 130ms ease, color 130ms ease, border-color 130ms ease, scale 120ms ease;

    &:hover:not(:disabled) {
      background-color: var(--bg-node);
      color: var(--text-main);
      border-color: var(--border-node-strong);
    }
    &:active:not(:disabled) { scale: 0.97; }
    &:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
  }

  .shortcuts-note {
    font-size: 0.72rem;
    line-height: 1.45;
    color: var(--text-faint);
    margin: 0;

    & kbd {
      font-family: inherit;
      font-size: 0.69rem;
      padding: 1px 5px;
      border-radius: 4px;
      border: 1px solid var(--border-outer);
      background-color: var(--bg-node);
      color: var(--text-muted);
    }
  }

  @media (max-width: 820px) {
    :host {
      border-right: 0;
      border-bottom: 1px solid var(--border-outer);
      padding: 8px 10px;
      position: sticky;
      top: 0;
      z-index: 65;
    }

    .toolbox-sticky {
      position: relative;
      top: auto;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }

    .brand-header,
    .toolbox-hint,
    .shortcuts-note,
    .toolbox-divider {
      display: none;
    }

    .palette-list {
      flex-direction: row;
      align-items: center;
      gap: 4px;
      flex: 1 1 auto;
      min-width: 0;
    }

    .palette-node {
      flex: 1 1 0;
      max-width: 54px;
      min-width: 33px;
      height: 36px;
      padding: 0;
      border-radius: 10px;
      justify-content: center;

      & .palette-sym {
        background-color: transparent !important;
        min-width: 0;
        height: auto;
        padding: 0;
        font-size: 1.08rem;
        font-weight: 800;
      }

      &[data-node-type="balance"] .palette-sym { font-size: 0.95rem; }
    }

    .palette-node-label { gap: 0; justify-content: center; }
    .palette-text, .palette-grip { display: none; }

    .mobile-actions-cluster {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }

    .mobile-icon-btn { width: 34px; height: 36px; }

    /* Native Popover on mobile */
    .toolbox-footer-controls {
      position: fixed;
      position-anchor: --mobile-menu-anchor;
      inset: auto;
      top: 52px;
      right: 10px;
      top: calc(anchor(bottom) + 10px);
      right: anchor(right);
      width: min(268px, calc(100vw - 20px));
      padding: 14px;
      gap: 12px;
      background-color: var(--bg-node);
      border: 1.5px solid var(--border-node-strong);
      border-radius: 15px;
      box-shadow: var(--shadow-lifted);
      transform-origin: top right;
      transition: opacity 140ms ease, scale 140ms ease, display 140ms allow-discrete, overlay 140ms allow-discrete;
      opacity: 0;
      scale: 0.95;

      &:not(:popover-open) { display: none; }
      &:popover-open {
        display: flex;
        opacity: 1;
        scale: 1;
      }

      & .mobile-hide-in-menu { display: none; }
    }

    @starting-style {
      .toolbox-footer-controls:popover-open {
        opacity: 0;
        scale: 0.95;
      }
    }
  }

  @media (max-width: 360px) {
    :host { padding: 6px; }
    .palette-list, .mobile-actions-cluster { gap: 3px; }
    .palette-node { min-width: 29px; height: 34px; }
    .mobile-icon-btn { width: 30px; height: 34px; }
  }

  @media print {
    :host { display: none !important; }
  }
`);

export class SpenderToolbox extends HTMLElement {
  #ac = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).adoptedStyleSheets = [baseResetSheet, styles];
    this.shadowRoot.innerHTML = `
      <div class="toolbox-sticky">
        <div class="brand-header">
          <h1 class="brand-title">
            <span class="brand-dot" aria-hidden="true"></span>
            Spender
          </h1>
        </div>
        <p class="toolbox-hint">Arrastra un nodo al cálculo o haz clic para añadirlo. Reordena cualquier fila libremente.</p>

        <div class="palette-list" role="group" aria-label="Añadir nodo al cálculo">
          <button type="button" class="palette-node" data-node-type="income" aria-label="Añadir Ingreso"
            title="Añadir Ingreso (Atajo: tecla +) · O arrastra a una posición">
            <span class="palette-node-label">
              <span class="palette-sym" aria-hidden="true">+</span>
              <span class="palette-text">Ingreso</span>
            </span>
            <span class="palette-grip" aria-hidden="true">⋮⋮</span>
          </button>

          <button type="button" class="palette-node" data-node-type="expense" aria-label="Añadir Gasto"
            title="Añadir Gasto (Atajo: tecla -) · O arrastra a una posición">
            <span class="palette-node-label">
              <span class="palette-sym" aria-hidden="true">−</span>
              <span class="palette-text">Gasto</span>
            </span>
            <span class="palette-grip" aria-hidden="true">⋮⋮</span>
          </button>

          <button type="button" class="palette-node" data-node-type="neutral" aria-label="Añadir Neutro (0)"
            title="Añadir nodo Neutro que no altera el cálculo (Atajo: tecla 0) · O arrastra a una posición">
            <span class="palette-node-label">
              <span class="palette-sym" aria-hidden="true">0</span>
              <span class="palette-text">Neutro</span>
            </span>
            <span class="palette-grip" aria-hidden="true">⋮⋮</span>
          </button>

          <button type="button" class="palette-node" data-node-type="subtotal" aria-label="Añadir Subtotal"
            title="Añadir Subtotal (Atajo: tecla =) · O arrastra a una posición">
            <span class="palette-node-label">
              <span class="palette-sym" aria-hidden="true">=</span>
              <span class="palette-text">Subtotal</span>
            </span>
            <span class="palette-grip" aria-hidden="true">⋮⋮</span>
          </button>

          <button type="button" class="palette-node" data-node-type="balance" aria-label="Añadir Balance"
            title="Clic para añadir Balance o arrastra a una posición">
            <span class="palette-node-label">
              <span class="palette-sym" aria-hidden="true">==</span>
              <span class="palette-text">Balance</span>
            </span>
            <span class="palette-grip" aria-hidden="true">⋮⋮</span>
          </button>

          <button type="button" class="palette-node" data-node-type="note" aria-label="Añadir Nota Markdown"
            title="Añadir Nota con formato Markdown (Atajo: tecla N) · O arrastra a una posición">
            <span class="palette-node-label">
              <span class="palette-sym" aria-hidden="true">#</span>
              <span class="palette-text">Nota</span>
            </span>
            <span class="palette-grip" aria-hidden="true">⋮⋮</span>
          </button>
        </div>

        <div class="mobile-actions-cluster">
          <span class="mobile-bar-sep" aria-hidden="true"></span>
          <button type="button" class="mobile-icon-btn" id="mobile-undo-btn" disabled aria-label="Deshacer" title="Deshacer">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 8h7a4 4 0 1 1 0 8H8" />
              <path d="M8 5L5 8l3 3" />
            </svg>
          </button>
          <button type="button" class="mobile-icon-btn" id="mobile-redo-btn" disabled aria-label="Rehacer" title="Rehacer">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 8H8a4 4 0 1 0 0 8h4" />
              <path d="M12 5l3 3-3 3" />
            </svg>
          </button>
          <button type="button" class="mobile-icon-btn" id="mobile-menu-btn"
            popovertarget="toolbox-footer-controls" aria-label="Más opciones y acciones"
            aria-haspopup="true" aria-expanded="false" aria-controls="toolbox-footer-controls"
            title="Aspecto y acciones">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
              <circle cx="4.5" cy="10" r="1.3" fill="currentColor" stroke="none" />
              <circle cx="10" cy="10" r="1.3" fill="currentColor" stroke="none" />
              <circle cx="15.5" cy="10" r="1.3" fill="currentColor" stroke="none" />
            </svg>
          </button>
        </div>

        <div class="toolbox-divider" aria-hidden="true"></div>

        <div class="toolbox-footer-controls" id="toolbox-footer-controls" popover="auto">
          <div class="control-group">
            <span class="control-label">Aspecto</span>
            <div class="segmented-row" role="group" aria-label="Estilo visual del cálculo">
              <button type="button" class="seg-btn" id="style-nodes-btn" aria-pressed="false">Nodos</button>
              <button type="button" class="seg-btn" id="style-notebook-btn" aria-pressed="true">Cuaderno</button>
            </div>
            <div class="segmented-row" role="group" aria-label="Tema de color">
              <button type="button" class="seg-btn" id="theme-paper-btn" aria-pressed="true">Papel</button>
              <button type="button" class="seg-btn" id="theme-dark-btn" aria-pressed="false">Oscuro</button>
            </div>
          </div>

          <div class="toolbox-divider" aria-hidden="true"></div>

          <div class="control-group">
            <span class="control-label">Acciones</span>
            <div class="utility-grid">
              <button type="button" class="util-btn mobile-hide-in-menu" id="undo-btn" disabled title="Deshacer (Ctrl/Cmd + Z)">↶ Deshacer</button>
              <button type="button" class="util-btn mobile-hide-in-menu" id="redo-btn" disabled title="Rehacer (Ctrl/Cmd + Shift + Z)">↷ Rehacer</button>
              <button type="button" class="util-btn" id="reset-example-btn" title="Cargar el cálculo de ejemplo escaneado">Ejemplo</button>
              <button type="button" class="util-btn" id="clear-btn" title="Empezar un cálculo limpio">Nuevo</button>
            </div>
          </div>

          <div class="control-group">
            <span class="control-label">Datos JSON</span>
            <div class="utility-grid">
              <button type="button" class="util-btn" id="export-json-btn" title="Descargar el cálculo actual como archivo .json">↓ Exportar</button>
              <button type="button" class="util-btn" id="import-json-btn" title="Cargar un cálculo desde un archivo .json (o arrástralo a la ventana)">↑ Importar</button>
            </div>
            <input type="file" id="import-json-input" accept=".json,application/json" hidden>
          </div>
        </div>

        <p class="shortcuts-note">
          Atajos: <kbd>+</kbd> ingreso · <kbd>−</kbd> gasto · <kbd>0</kbd> neutro · <kbd>=</kbd> subtotal ·
          <kbd>N</kbd> nota · <kbd>Alt</kbd>+<kbd>↑</kbd><kbd>↓</kbd> mover · <kbd>Intro</kbd> confirmar.
        </p>
      </div>
    `;
  }

  connectedCallback() {
    if (!this.hasAttribute('role')) {
      this.setAttribute('role', 'complementary');
    }
    if (!this.hasAttribute('aria-label')) {
      this.setAttribute('aria-label', 'Paleta de nodos contables');
    }
    this.#ac = new AbortController();
    const { signal } = this.#ac;
    const sr = this.shadowRoot;
    const popover = sr.getElementById('toolbox-footer-controls');
    const mobileMenuBtn = sr.getElementById('mobile-menu-btn');
    const importInput = sr.getElementById('import-json-input');

    const closeMobilePopover = () => {
      if (popover.matches(':popover-open')) popover.hidePopover();
    };

    popover.addEventListener('toggle', (e) => {
      mobileMenuBtn.setAttribute('aria-expanded', String(e.newState === 'open'));
    }, { signal });

    window.matchMedia('(max-width: 820px)').addEventListener('change', (mq) => {
      if (!mq.matches) closeMobilePopover();
    }, { signal });

    // Palette click + drag-to-insert
    sr.querySelectorAll('.palette-node').forEach((btn) => {
      const nodeType = btn.dataset.nodeType;
      let suppressNextClick = false;

      btn.addEventListener('click', (e) => {
        if (suppressNextClick) {
          suppressNextClick = false;
          e.preventDefault();
          return;
        }
        this.dispatchEvent(new CustomEvent('palette-add', {
          detail: { type: nodeType },
          bubbles: true,
          composed: true,
        }));
      }, { signal });

      btn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        const startX = e.clientX;
        const startY = e.clientY;
        const pointerId = e.pointerId;
        let ghost = null;
        const dragAc = new AbortController();

        const positionGhost = (ev) => {
          if (!ghost) return;
          ghost.style.translate = `${ev.clientX + 12}px ${ev.clientY - 18}px`;
          this.dispatchEvent(new CustomEvent('palette-drag-move', {
            detail: { clientX: ev.clientX, clientY: ev.clientY },
            bubbles: true,
            composed: true,
          }));
        };

        const finish = (cancelled, ev = null) => {
          dragAc.abort();
          if (ghost) {
            ghost.remove();
            ghost = null;
            document.documentElement.classList.remove('is-dragging');
            this.dispatchEvent(new CustomEvent('palette-drag-end', {
              detail: {
                cancelled,
                type: nodeType,
                clientX: ev?.clientX ?? 0,
                clientY: ev?.clientY ?? 0,
              },
              bubbles: true,
              composed: true,
            }));
            setTimeout(() => { suppressNextClick = false; }, 0);
          }
        };

        document.addEventListener('pointermove', (ev) => {
          if (ev.pointerId !== pointerId) return;
          if (!ghost) {
            if (Math.hypot(ev.clientX - startX, ev.clientY - startY) >= 6) {
              suppressNextClick = true;
              document.documentElement.classList.add('is-dragging');
              ghost = document.createElement('div');
              ghost.className = 'palette-drag-ghost';
              ghost.textContent = btn.querySelector('.palette-node-label').textContent.trim().replace(/\s+/g, ' ');
              document.body.append(ghost);
              positionGhost(ev);
            }
          } else {
            positionGhost(ev);
          }
        }, { signal: dragAc.signal });

        document.addEventListener('pointerup', (ev) => {
          if (ev.pointerId === pointerId) finish(false, ev);
        }, { signal: dragAc.signal });

        document.addEventListener('pointercancel', (ev) => {
          if (ev.pointerId === pointerId) finish(true, ev);
        }, { signal: dragAc.signal });

        document.addEventListener('keydown', (ev) => {
          if (ev.key === 'Escape' && ghost) {
            ev.preventDefault();
            finish(true);
          }
        }, { capture: true, signal: dragAc.signal });
      }, { signal });
    });

    // Style & theme controls
    sr.getElementById('style-nodes-btn').addEventListener('click', () => store.setStyle('nodes'), { signal });
    sr.getElementById('style-notebook-btn').addEventListener('click', () => store.setStyle('notebook'), { signal });
    sr.getElementById('theme-paper-btn').addEventListener('click', () => store.setTheme('light'), { signal });
    sr.getElementById('theme-dark-btn').addEventListener('click', () => store.setTheme('dark'), { signal });

    // Undo / Redo
    sr.getElementById('undo-btn').addEventListener('click', () => store.undo(), { signal });
    sr.getElementById('redo-btn').addEventListener('click', () => store.redo(), { signal });
    sr.getElementById('mobile-undo-btn').addEventListener('click', () => store.undo(), { signal });
    sr.getElementById('mobile-redo-btn').addEventListener('click', () => store.redo(), { signal });

    // Presets
    sr.getElementById('reset-example-btn').addEventListener('click', () => {
      closeMobilePopover();
      store.loadPreset(SCANNED_EXAMPLE, 'Cálculo mensual', true);
    }, { signal });

    sr.getElementById('clear-btn').addEventListener('click', () => {
      closeMobilePopover();
      const doc = store.activeDoc;
      if (!doc || (doc.rows.length === 0 && doc.title.trim() === '')) return;
      store.loadPreset([], '', true);
      store.toast('Hoja vaciada', { showUndo: true });
    }, { signal });

    // JSON Export & Import
    sr.getElementById('export-json-btn').addEventListener('click', () => {
      closeMobilePopover();
      this.dispatchEvent(new CustomEvent('app-export-json', { bubbles: true, composed: true }));
    }, { signal });

    sr.getElementById('import-json-btn').addEventListener('click', () => {
      closeMobilePopover();
      importInput.value = '';
      importInput.click();
    }, { signal });

    importInput.addEventListener('change', () => {
      const file = importInput.files?.[0];
      if (file) store.importJsonFile(file);
      importInput.value = '';
    }, { signal });

    store.addEventListener('change', () => this.syncControls(), { signal });
    store.addEventListener('history', () => this.syncHistory(), { signal });

    this.syncControls();
    this.syncHistory();
  }

  disconnectedCallback() {
    this.#ac?.abort();
  }

  focusFirstPaletteNode() {
    this.shadowRoot.querySelector('.palette-node')?.focus({ preventScroll: true });
  }

  syncControls() {
    const sr = this.shadowRoot;
    const isNodes = store.state.style === 'nodes';
    sr.getElementById('style-nodes-btn').setAttribute('aria-pressed', String(isNodes));
    sr.getElementById('style-notebook-btn').setAttribute('aria-pressed', String(!isNodes));

    const isDark = store.state.theme === 'dark';
    sr.getElementById('theme-paper-btn').setAttribute('aria-pressed', String(!isDark));
    sr.getElementById('theme-dark-btn').setAttribute('aria-pressed', String(isDark));
  }

  syncHistory() {
    const sr = this.shadowRoot;
    const noUndo = !store.canUndo;
    const noRedo = !store.canRedo;
    sr.getElementById('undo-btn').disabled = noUndo;
    sr.getElementById('redo-btn').disabled = noRedo;
    sr.getElementById('mobile-undo-btn').disabled = noUndo;
    sr.getElementById('mobile-redo-btn').disabled = noRedo;
  }
}

customElements.define('spender-toolbox', SpenderToolbox);
