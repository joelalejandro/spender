import { store, PASTEL_TAB_BGS, getDeepActiveElement } from '../store.js';
import { baseResetSheet, createSheet } from '../shared-styles.js';

const styles = createSheet(/* css */ `
  :host {
    display: block;
    width: 100%;
  }

  .notebook-stage {
    width: 100%;
    display: flex;
    align-items: flex-start;
    justify-content: center;
  }

  .app-frame {
    flex: 0 1 1040px;
    min-width: 0;
    width: 100%;
    background-color: var(--bg-sheet);
    border: 1.5px solid var(--border-outer);
    border-radius: 22px;
    box-shadow: var(--shadow-sheet);
    display: grid;
    grid-template-columns: 230px minmax(0, 1fr);
    overflow: clip;
    align-self: flex-start;
    min-height: min(860px, calc(100dvh - 56px));
    position: relative;
    z-index: 2;

    &::after {
      content: "";
      position: absolute;
      top: 0;
      right: 0;
      bottom: 0;
      width: 4px;
      background-color: var(--active-tab-bg, transparent);
      pointer-events: none;
      z-index: 15;
      transition: background-color 160ms ease;
    }

    &.is-file-dragover {
      outline: 2.5px dashed var(--accent);
      outline-offset: -6px;
    }
  }

  .toast-bar {
    position: fixed;
    bottom: 22px;
    right: 22px;
    z-index: 80;
    background-color: var(--text-main);
    color: var(--bg-sheet);
    padding: 10px 14px;
    border-radius: 12px;
    box-shadow: var(--shadow-lifted);
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 0.85rem;
    font-weight: 500;
    transition: opacity 160ms ease, translate 160ms ease;

    &[data-tone="error"] {
      background-color: var(--red-ink);
      color: #ffffff;
    }
  }

  .toast-undo-btn {
    appearance: none;
    border: 0;
    background-color: var(--accent);
    color: #ffffff;
    font-family: inherit;
    font-size: 0.8rem;
    font-weight: 700;
    padding: 5px 10px;
    border-radius: 7px;
    cursor: pointer;
  }

  @media (max-width: 980px) {
    .notebook-stage {
      flex-direction: column;
      align-items: stretch;
    }

    .app-frame::after {
      top: 0;
      left: 0;
      right: 0;
      bottom: auto;
      width: auto;
      height: 4px;
    }
  }

  @media (max-width: 820px) {
    .app-frame {
      grid-template-columns: 1fr;
      grid-template-rows: auto 1fr;
      border-radius: 0;
      border-left: 0;
      border-right: 0;
      min-height: 100dvh;
      overflow: visible;
    }
  }

  @media print {
    .notebook-stage,
    .app-frame {
      display: block !important;
      width: 100% !important;
      min-height: auto !important;
      border: 0 !important;
      border-radius: 0 !important;
      box-shadow: none !important;
      overflow: visible !important;
      background: #ffffff !important;
    }
    .app-frame::after,
    .toast-bar {
      display: none !important;
    }
  }
`);

function slugifyFilename(title) {
  const clean = (title || 'calculo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (clean || 'calculo') + '.json';
}

export class SpenderApp extends HTMLElement {
  #ac = null;
  #toastTimer = null;
  #pendingToastUndoFn = null;
  #liveTimer = null;
  #fileDragDepth = 0;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).adoptedStyleSheets = [baseResetSheet, styles];
    this.shadowRoot.innerHTML = `
      <div class="notebook-stage">
        <div class="app-frame" id="app-frame">
          <spender-toolbox id="toolbox"></spender-toolbox>
          <spender-ledger id="ledger"></spender-ledger>
        </div>
        <spender-tabs id="tabs"></spender-tabs>
      </div>

      <p id="live-status" role="status" class="visually-hidden"></p>

      <div class="toast-bar" id="toast-bar" hidden>
        <span id="toast-msg">Fila eliminada</span>
        <button type="button" class="toast-undo-btn" id="toast-undo-btn">Deshacer</button>
      </div>
    `;
  }

  get #frame() { return this.shadowRoot.getElementById('app-frame'); }
  get #ledger() { return this.shadowRoot.getElementById('ledger'); }
  get #toolbox() { return this.shadowRoot.getElementById('toolbox'); }

  connectedCallback() {
    this.#ac = new AbortController();
    const { signal } = this.#ac;

    // Cross-component coordination
    this.shadowRoot.addEventListener('palette-add', (e) => {
      this.#ledger.insertAndFocus(e.detail.type);
    }, { signal });

    this.shadowRoot.addEventListener('palette-drag-move', (e) => {
      this.#ledger.previewExternalDrop(e.detail.clientX, e.detail.clientY);
    }, { signal });

    this.shadowRoot.addEventListener('palette-drag-end', (e) => {
      this.#ledger.commitExternalDrop(e.detail.type, e.detail.cancelled);
    }, { signal });

    this.shadowRoot.addEventListener('ledger-empty-focus', () => {
      this.#toolbox.focusFirstPaletteNode();
    }, { signal });

    this.shadowRoot.addEventListener('doc-create', () => {
      store.addDocument({ title: '', rows: [] });
      this.#ledger.focusTitle();
    }, { signal });

    this.shadowRoot.addEventListener('doc-focus-title', () => {
      this.#ledger.focusTitle();
    }, { signal });

    this.shadowRoot.addEventListener('app-export-json', () => {
      this.#exportToJsonFile();
    }, { signal });

    // Store listeners
    store.addEventListener('change', () => this.#syncFrame(), { signal });
    store.addEventListener('toast', (e) => this.#showToast(e.detail), { signal });
    store.addEventListener('toast-hide', () => this.#hideToast(), { signal });
    store.addEventListener('announce', (e) => this.#announce(e.detail.message, e.detail.delayForRefocus), { signal });

    this.shadowRoot.getElementById('toast-undo-btn').addEventListener('click', () => {
      const fn = this.#pendingToastUndoFn;
      this.#hideToast();
      if (typeof fn === 'function') fn();
      else store.undo();
    }, { signal });

    // Global keyboard shortcuts (Shadow DOM aware via getDeepActiveElement)
    document.addEventListener('keydown', (e) => this.#onGlobalKeyDown(e), { signal });

    // OS JSON File Drag-and-Drop
    const isFileDrag = (e) => Array.from(e.dataTransfer?.types ?? []).includes('Files');

    window.addEventListener('dragenter', (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      this.#fileDragDepth++;
      this.#frame.classList.add('is-file-dragover');
    }, { signal });

    window.addEventListener('dragover', (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    }, { signal });

    window.addEventListener('dragleave', (e) => {
      if (!isFileDrag(e)) return;
      this.#fileDragDepth = Math.max(0, this.#fileDragDepth - 1);
      if (this.#fileDragDepth === 0) this.#frame.classList.remove('is-file-dragover');
    }, { signal });

    window.addEventListener('drop', (e) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      this.#fileDragDepth = 0;
      this.#frame.classList.remove('is-file-dragover');
      const file = e.dataTransfer?.files?.[0];
      if (file) store.importJsonFile(file);
    }, { signal });

    this.#syncFrame();
  }

  disconnectedCallback() {
    this.#ac?.abort();
    clearTimeout(this.#toastTimer);
    clearTimeout(this.#liveTimer);
  }

  #syncFrame() {
    const activeDoc = store.activeDoc;
    const colorIdx = activeDoc ? (activeDoc.colorIndex ?? 0) % PASTEL_TAB_BGS.length : 0;
    this.#frame.dataset.style = store.state.style;
    this.#frame.style.setProperty('--active-tab-bg', PASTEL_TAB_BGS[colorIdx]);
  }

  #onGlobalKeyDown(e) {
    const active = getDeepActiveElement();
    const isEditingText =
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLSelectElement ||
      (active instanceof HTMLElement && active.isContentEditable);

    const mod = e.metaKey || e.ctrlKey;
    if (mod && !e.altKey) {
      if (isEditingText) return;
      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      } else if (key === 'y') {
        e.preventDefault();
        store.redo();
      }
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.repeat) return;
    if (isEditingText || this.#ledger.isInteractionActive) return;

    if (e.key === '+') {
      e.preventDefault();
      this.#ledger.insertAndFocus('income', undefined, true);
    } else if (e.key === '-') {
      e.preventDefault();
      this.#ledger.insertAndFocus('expense', undefined, true);
    } else if (e.key === '0') {
      e.preventDefault();
      this.#ledger.insertAndFocus('neutral', undefined, true);
    } else if (e.key === '=') {
      e.preventDefault();
      this.#ledger.insertAndFocus('subtotal', undefined, false);
    } else if (e.key.toLowerCase() === 'n' || e.key === '#') {
      e.preventDefault();
      this.#ledger.insertAndFocus('note', undefined, true);
    }
  }

  #exportToJsonFile() {
    const active = getDeepActiveElement();
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
      active.blur();
    }
    const payload = store.buildExportPayload();
    const filename = store.docs.length > 1
      ? slugifyFilename('spender-documentos')
      : slugifyFilename(payload.title);
    const blob = new Blob([JSON.stringify(payload, null, 2) + '\n'], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    store.toast(`JSON exportado (${filename})`, { showUndo: false, duration: 3600 });
    store.announce(`Archivo JSON ${filename} exportado`);
  }

  #showToast({ message, showUndo = false, customUndoFn = null, tone = 'default', duration = 5000 }) {
    clearTimeout(this.#toastTimer);
    const bar = this.shadowRoot.getElementById('toast-bar');
    const msg = this.shadowRoot.getElementById('toast-msg');
    const btn = this.shadowRoot.getElementById('toast-undo-btn');

    this.#pendingToastUndoFn = showUndo ? customUndoFn : null;
    msg.textContent = message;
    btn.hidden = !showUndo;
    if (tone === 'error') bar.dataset.tone = 'error';
    else delete bar.dataset.tone;

    bar.hidden = false;
    this.#toastTimer = setTimeout(() => {
      bar.hidden = true;
      this.#pendingToastUndoFn = null;
    }, duration);
  }

  #hideToast() {
    clearTimeout(this.#toastTimer);
    this.#pendingToastUndoFn = null;
    this.shadowRoot.getElementById('toast-bar').hidden = true;
  }

  #announce(message, delayForRefocus = false) {
    clearTimeout(this.#liveTimer);
    const live = this.shadowRoot.getElementById('live-status');
    live.textContent = '';
    this.#liveTimer = setTimeout(() => {
      live.textContent = message;
    }, delayForRefocus ? 480 : 40);
  }
}

customElements.define('spender-app', SpenderApp);
