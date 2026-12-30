import { store, PASTEL_TAB_BGS, getDocDisplayName } from '../store.js';
import { baseResetSheet, createSheet } from '../shared-styles.js';

const EYE_OPEN_SVG = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8s2.3-4.5 6.5-4.5S14.5 8 14.5 8s-2.3 4.5-6.5 4.5S1.5 8 1.5 8Z"></path><circle cx="8" cy="8" r="2.1"></circle></svg>`;
const EYE_OFF_SVG = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l12 12"></path><path d="M6.7 6.7a1.9 1.9 0 0 0 2.6 2.6"></path><path d="M4.2 4.3C2.6 5.4 1.5 8 1.5 8s2.3 4.5 6.5 4.5c1.5 0 2.8-.5 3.8-1.2"></path><path d="M13.9 10.2c.4-.7.6-1.5.6-2.2 0 0-2.3-4.5-6.5-4.5-.6 0-1.2.1-1.7.3"></path></svg>`;

const styles = createSheet(/* css */ `
  :host {
    flex: 0 0 150px;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    margin-top: 68px;
    margin-left: -1.5px;
    position: sticky;
    top: 32px;
    z-index: 3;
    user-select: none;
  }

  .doc-tabs-scroll,
  .doc-tabs-list {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    width: 100%;
  }

  /* 8-Color Curated Pastel Stationery Palette */
  :is(.doc-tab-item, .doc-tabs-menu-item)[data-color="0"] { --tab-bg: #cfe7fb; --tab-border: #9bc3e8; --tab-ink: #193855; }
  :is(.doc-tab-item, .doc-tabs-menu-item)[data-color="1"] { --tab-bg: #cbf0d9; --tab-border: #93d6ae; --tab-ink: #153c26; }
  :is(.doc-tab-item, .doc-tabs-menu-item)[data-color="2"] { --tab-bg: #fde0c4; --tab-border: #ebb684; --tab-ink: #4c270a; }
  :is(.doc-tab-item, .doc-tabs-menu-item)[data-color="3"] { --tab-bg: #e0d4fc; --tab-border: #b8a3ee; --tab-ink: #2c1b57; }
  :is(.doc-tab-item, .doc-tabs-menu-item)[data-color="4"] { --tab-bg: #fbd2de; --tab-border: #eca0b7; --tab-ink: #4e1728; }
  :is(.doc-tab-item, .doc-tabs-menu-item)[data-color="5"] { --tab-bg: #fdf0b8; --tab-border: #e5cd70; --tab-ink: #463707; }
  :is(.doc-tab-item, .doc-tabs-menu-item)[data-color="6"] { --tab-bg: #c6eef0; --tab-border: #8dd2d6; --tab-ink: #113b3e; }
  :is(.doc-tab-item, .doc-tabs-menu-item)[data-color="7"] { --tab-bg: #f5d3f0; --tab-border: #dfa2d6; --tab-ink: #451840; }

  .doc-tab-item {
    position: relative;
    display: flex;
    align-items: center;
    width: 136px;
    min-height: 40px;
    background-color: var(--tab-bg);
    border: 1.5px solid var(--tab-border);
    border-left: 1.5px solid var(--border-outer);
    border-radius: 0 12px 12px 0;
    box-shadow: inset 6px 0 7px -5px rgba(0, 0, 0, 0.22), 2px 3px 7px rgba(0, 0, 0, 0.06);
    filter: var(--tab-filter);
    transition: width 150ms ease, box-shadow 150ms ease, filter 150ms ease;

    &[data-active="false"]:hover {
      width: 143px;
      box-shadow: inset 4px 0 6px -4px rgba(0, 0, 0, 0.18), 4px 4px 10px rgba(0, 0, 0, 0.10);
    }

    &[data-active="true"] {
      width: 150px;
      border-left-color: var(--tab-bg);
      box-shadow: 5px 4px 14px rgba(0, 0, 0, 0.12);
      filter: var(--tab-active-filter);
      z-index: 4;

      & .doc-tab-btn { font-weight: 750; }
    }

    &[data-hidable="false"][data-closable="true"] .doc-tab-btn,
    &[data-hidable="true"][data-closable="false"] .doc-tab-btn {
      padding-right: 26px;
    }

    &[data-hidable="false"][data-closable="false"] .doc-tab-btn {
      padding-right: 12px;
    }

    &[data-hidable="false"] .doc-tab-hide { display: none; }
    &[data-closable="false"] .doc-tab-close { display: none; }

    &:is(:hover, :focus-within, [data-active="true"]) :is(.doc-tab-hide, .doc-tab-close) {
      opacity: 0.62;
    }
  }

  .doc-tab-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--tab-ink);
    font-family: var(--font-calc);
    font-size: 0.86rem;
    font-weight: 600;
    text-align: left;
    width: 100%;
    min-height: 38px;
    padding: 8px 46px 8px 12px;
    border-radius: 0 11px 11px 0;
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    line-height: 1.25;
  }

  .doc-tab-item-actions {
    position: absolute;
    right: 4px;
    top: 50%;
    transform: translateY(-50%);
    display: inline-flex;
    align-items: center;
    gap: 1px;
  }

  .doc-tab-hide,
  .doc-tab-close {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--tab-ink);
    width: 20px;
    height: 20px;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.96rem;
    font-weight: 700;
    line-height: 1;
    padding: 0;
    cursor: pointer;
    opacity: 0;
    transition: opacity 120ms ease, background-color 120ms ease;

    &:hover,
    &:focus-visible {
      opacity: 1 !important;
      background-color: rgba(0, 0, 0, 0.11);
    }
  }

  @media (hover: none) {
    .doc-tab-item[data-active="false"] {
      & :is(.doc-tab-hide, .doc-tab-close) { display: none; }
      & .doc-tab-btn { padding-right: 12px; }
    }
    .doc-tab-item[data-active="true"] :is(.doc-tab-hide, .doc-tab-close) { opacity: 0.68; }
  }

  .doc-tab-add {
    appearance: none;
    background-color: var(--bg-sidebar);
    color: var(--text-muted);
    border: 1.5px dashed var(--border-node-strong);
    border-left: 1.5px solid var(--border-outer);
    border-radius: 0 11px 11px 0;
    padding: 7px 12px;
    min-height: 36px;
    width: 118px;
    font-family: var(--font-calc);
    font-size: 0.8rem;
    font-weight: 650;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    transition: width 140ms ease, color 140ms ease, background-color 140ms ease, border-color 140ms ease;

    &:hover {
      width: 126px;
      background-color: var(--bg-node);
      color: var(--text-main);
      border-color: var(--accent);
    }
    &:active { scale: 0.98; }
  }

  /* Native Popover API + CSS Anchor Positioning */
  .doc-tabs-menu-trigger {
    anchor-name: --tabs-menu-btn;
    appearance: none;
    background-color: var(--bg-sidebar);
    color: var(--text-muted);
    border: 1.5px solid var(--border-node-strong);
    border-left: 1.5px solid var(--border-outer);
    border-radius: 0 11px 11px 0;
    padding: 6px 10px 6px 11px;
    min-height: 36px;
    width: 118px;
    font-family: var(--font-calc);
    font-size: 0.79rem;
    font-weight: 650;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    transition: width 140ms ease, color 140ms ease, background-color 140ms ease, border-color 140ms ease;

    & svg { flex-shrink: 0; }

    &[data-has-hidden="true"] {
      width: 126px;
      color: var(--text-main);
      background-color: var(--bg-node);
    }

    &:hover,
    &[aria-expanded="true"] {
      width: 126px;
      background-color: var(--bg-node);
      color: var(--text-main);
      border-color: var(--accent);
    }

    &:active { scale: 0.98; }
  }

  .doc-tabs-menu-label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .hidden-tabs-badge {
    margin-left: auto;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background-color: var(--accent);
    color: #ffffff;
    font-family: var(--font-calc);
    font-size: 0.69rem;
    font-weight: 750;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .doc-tabs-menu-panel {
    position: fixed;
    position-anchor: --tabs-menu-btn;
    inset: auto;
    top: 56px;
    right: 14px;
    top: calc(anchor(bottom) + 8px);
    right: anchor(right);
    position-try-fallbacks: flip-block;
    margin: 0;
    width: 268px;
    max-height: min(420px, calc(100dvh - 120px));
    padding: 10px;
    background-color: var(--bg-node);
    color: var(--text-main);
    border: 1.5px solid var(--border-node-strong);
    border-radius: 14px;
    box-shadow: var(--shadow-lifted);
    transform-origin: top right;

    &:popover-open {
      display: flex;
      flex-direction: column;
      gap: 6px;
      opacity: 1;
      scale: 1;
    }

    transition: opacity 130ms ease, scale 130ms ease, display 130ms allow-discrete, overlay 130ms allow-discrete;
    opacity: 0;
    scale: 0.96;
  }

  @starting-style {
    .doc-tabs-menu-panel:popover-open {
      opacity: 0;
      scale: 0.96;
    }
  }

  .doc-tabs-menu-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 2px 4px 6px;
    border-bottom: 1px solid var(--border-node);
  }

  .doc-tabs-menu-title {
    font-family: var(--font-calc);
    font-size: 0.74rem;
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .doc-tabs-show-all-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--accent);
    font-family: var(--font-calc);
    font-size: 0.75rem;
    font-weight: 700;
    padding: 2px 6px;
    border-radius: 6px;
    cursor: pointer;
    transition: background-color 120ms ease;

    &:hover,
    &:focus-visible {
      background-color: rgba(59, 130, 246, 0.12);
    }
  }

  .doc-tabs-menu-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 3px;
    overflow-y: auto;
    max-height: 330px;
  }

  .doc-tabs-menu-item {
    display: flex;
    align-items: center;
    gap: 4px;
    border-radius: 9px;
    padding: 2px;
    transition: background-color 110ms ease;

    &:hover,
    &[data-active="true"] {
      background-color: var(--bg-sidebar);
    }

    &[data-active="true"] .doc-tabs-menu-select { font-weight: 750; }
    &[data-hidden="true"] .doc-tabs-menu-select { color: var(--text-muted); }
    &[data-hidden="true"] .doc-tabs-menu-swatch { opacity: 0.55; }
    &[data-hidden="true"] .doc-tabs-menu-vis-btn { color: var(--accent); }
  }

  .doc-tabs-menu-select {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--text-main);
    font-family: var(--font-calc);
    font-size: 0.84rem;
    font-weight: 550;
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 7px;
    cursor: pointer;
    text-align: left;
  }

  .doc-tabs-menu-swatch {
    width: 12px;
    height: 12px;
    border-radius: 4px;
    background-color: var(--tab-bg, #cfe7fb);
    border: 1.5px solid var(--tab-border, #9bc3e8);
    flex-shrink: 0;
  }

  .doc-tabs-menu-name {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .doc-tabs-menu-tag {
    font-size: 0.68rem;
    font-weight: 650;
    padding: 1px 6px;
    border-radius: 999px;
    background-color: rgba(120, 120, 128, 0.14);
    color: var(--text-muted);
    flex-shrink: 0;
  }

  .doc-tabs-menu-vis-btn {
    appearance: none;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-muted);
    width: 30px;
    height: 30px;
    border-radius: 7px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    flex-shrink: 0;
    cursor: pointer;
    transition: color 120ms ease, background-color 120ms ease, border-color 120ms ease;

    &:hover:not(:disabled),
    &:focus-visible:not(:disabled) {
      color: var(--text-main);
      background-color: var(--bg-node);
      border-color: var(--border-node-strong);
    }

    &:disabled {
      opacity: 0.32;
      cursor: not-allowed;
    }
  }

  @media (max-width: 980px) {
    :host {
      order: -1;
      position: relative;
      top: auto;
      flex: none;
      width: 100%;
      flex-direction: row;
      align-items: stretch;
      margin: 0 0 -1.5px 0;
      padding: 0 24px;
      gap: 6px;
      overflow: visible;
    }

    .doc-tabs-scroll {
      flex: 1 1 auto;
      min-width: 0;
      flex-direction: row;
      align-items: stretch;
      width: auto;
      gap: 6px;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .doc-tabs-list {
      flex-direction: row;
      align-items: stretch;
      width: auto;
      gap: 6px;
    }

    .doc-tab-item,
    .doc-tab-item[data-active="true"],
    .doc-tab-item[data-active="false"]:hover {
      width: auto;
      min-width: 108px;
      max-width: 184px;
      min-height: 36px;
      border-radius: 11px 11px 0 0;
      border: 1.5px solid var(--tab-border);
      border-bottom: 1.5px solid var(--border-outer);
      box-shadow: inset 0 -5px 6px -4px rgba(0, 0, 0, 0.16);
    }

    .doc-tab-item[data-active="true"] {
      border-bottom-color: var(--tab-bg);
      box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.08);
    }

    .doc-tab-btn {
      border-radius: 10px 10px 0 0;
      min-height: 34px;
      padding: 6px 46px 6px 11px;
    }

    .doc-tab-add,
    .doc-tab-add:hover {
      width: auto;
      min-height: 36px;
      border-radius: 11px 11px 0 0;
      border: 1.5px dashed var(--border-node-strong);
      border-bottom: 1.5px solid var(--border-outer);
      padding: 6px 12px;
      flex-shrink: 0;
    }

    .doc-tabs-menu-trigger,
    .doc-tabs-menu-trigger[data-has-hidden="true"],
    .doc-tabs-menu-trigger:hover,
    .doc-tabs-menu-trigger[aria-expanded="true"] {
      width: auto;
      min-height: 36px;
      border-radius: 11px 11px 0 0;
      border: 1.5px solid var(--border-node-strong);
      border-bottom: 1.5px solid var(--border-outer);
      padding: 6px 10px;
      flex-shrink: 0;
    }

    .doc-tabs-menu-panel {
      width: min(276px, calc(100vw - 20px));
    }
  }

  @media (max-width: 820px) {
    :host {
      padding: 8px 10px 0;
      background-color: var(--bg-app);
    }
    .doc-tabs-menu-label { display: none; }
  }

  @media print {
    :host { display: none !important; }
  }
`);

export class SpenderTabs extends HTMLElement {
  #ac = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).adoptedStyleSheets = [baseResetSheet, styles];
    this.shadowRoot.innerHTML = `
      <div class="doc-tabs-scroll">
        <div class="doc-tabs-list" role="tablist" aria-orientation="vertical" aria-label="Documentos"></div>
        <button type="button" class="doc-tab-add" title="Crear nuevo documento (nueva pestaña)">
          <span aria-hidden="true">+</span>
          <span>Nuevo doc</span>
        </button>
      </div>

      <button type="button" class="doc-tabs-menu-trigger" popovertarget="doc-tabs-popover"
        aria-haspopup="true" aria-expanded="false" aria-controls="doc-tabs-popover"
        title="Menú de pestañas (mostrar u ocultar documentos)">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.65"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="2" y="2.5" width="9" height="9.5" rx="1.8"></rect>
          <path d="M11 5.2h1.7a1.8 1.8 0 0 1 1.8 1.8v5.2a1.8 1.8 0 0 1-1.8 1.8H6.5a1.8 1.8 0 0 1-1.8-1.8"></path>
        </svg>
        <span class="doc-tabs-menu-label">Pestañas</span>
        <span class="hidden-tabs-badge" hidden>0</span>
      </button>

      <div id="doc-tabs-popover" class="doc-tabs-menu-panel" popover="auto" role="region" aria-label="Menú de pestañas">
        <div class="doc-tabs-menu-header">
          <span class="doc-tabs-menu-title">Pestañas</span>
          <button type="button" class="doc-tabs-show-all-btn" hidden>Mostrar todas</button>
        </div>
        <ul class="doc-tabs-menu-list"></ul>
      </div>
    `;
  }

  connectedCallback() {
    if (!this.hasAttribute('role')) {
      this.setAttribute('role', 'navigation');
    }
    if (!this.hasAttribute('aria-label')) {
      this.setAttribute('aria-label', 'Separadores de documentos');
    }
    this.#ac = new AbortController();
    const { signal } = this.#ac;

    const popover = this.shadowRoot.getElementById('doc-tabs-popover');
    const menuBtn = this.shadowRoot.querySelector('.doc-tabs-menu-trigger');
    const tabsList = this.shadowRoot.querySelector('.doc-tabs-list');

    popover.addEventListener('toggle', (e) => {
      menuBtn.setAttribute('aria-expanded', String(e.newState === 'open'));
      if (e.newState === 'open') this.#renderTabsMenu();
    }, { signal });

    this.shadowRoot.querySelector('.doc-tab-add').addEventListener('click', () => {
      if (popover.matches(':popover-open')) popover.hidePopover();
      this.dispatchEvent(new CustomEvent('doc-create', { bubbles: true, composed: true }));
    }, { signal });

    this.shadowRoot.querySelector('.doc-tabs-show-all-btn').addEventListener('click', () => {
      store.showAllHiddenDocuments();
    }, { signal });

    store.addEventListener('change', () => this.render(), { signal });
    store.addEventListener('title-change', () => this.#syncActiveTabLabel(), { signal });

    const horizontalMq = window.matchMedia('(max-width: 980px)');
    const syncOrientation = () => {
      tabsList.setAttribute('aria-orientation', horizontalMq.matches ? 'horizontal' : 'vertical');
    };
    horizontalMq.addEventListener('change', syncOrientation, { signal });
    syncOrientation();

    this.render();
  }

  disconnectedCallback() {
    this.#ac?.abort();
  }

  render() {
    const tabsList = this.shadowRoot.querySelector('.doc-tabs-list');
    const docs = store.docs;
    const activeDocId = store.state.activeDocId;
    const visibleDocs = store.visibleDocs;
    const closable = docs.length > 1;
    const hidable = visibleDocs.length > 1;

    const items = visibleDocs.map((doc, vIdx) => {
      const idx = docs.indexOf(doc);
      const isActive = doc.id === activeDocId;
      const displayName = getDocDisplayName(doc, idx);
      const colorIdx = ((doc.colorIndex ?? idx) % PASTEL_TAB_BGS.length + PASTEL_TAB_BGS.length) % PASTEL_TAB_BGS.length;

      const item = document.createElement('div');
      item.className = 'doc-tab-item';
      item.dataset.docId = doc.id;
      item.dataset.color = String(colorIdx);
      item.dataset.active = String(isActive);
      item.dataset.hidable = String(hidable);
      item.dataset.closable = String(closable);

      const tabBtn = document.createElement('button');
      tabBtn.type = 'button';
      tabBtn.className = 'doc-tab-btn';
      tabBtn.setAttribute('role', 'tab');
      tabBtn.setAttribute('aria-selected', String(isActive));
      tabBtn.tabIndex = isActive ? 0 : -1;
      tabBtn.textContent = displayName;
      tabBtn.title = `${displayName} · Doble clic para renombrar · Alt+Clic cambia color pastel`;

      tabBtn.addEventListener('click', (e) => {
        if (e.altKey) {
          e.preventDefault();
          store.cycleDocumentColor(doc.id);
          return;
        }
        store.switchDocument(doc.id);
      });

      tabBtn.addEventListener('dblclick', () => {
        store.switchDocument(doc.id);
        this.dispatchEvent(new CustomEvent('doc-focus-title', { bubbles: true, composed: true }));
      });

      tabBtn.addEventListener('keydown', (e) => {
        const keys = ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'];
        if (!keys.includes(e.key)) return;
        e.preventDefault();
        const currentVisible = store.visibleDocs;
        if (!currentVisible.length) return;
        let targetIdx = vIdx;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') targetIdx = (vIdx + 1) % currentVisible.length;
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') targetIdx = (vIdx - 1 + currentVisible.length) % currentVisible.length;
        else if (e.key === 'Home') targetIdx = 0;
        else if (e.key === 'End') targetIdx = currentVisible.length - 1;

        const nextDoc = currentVisible[targetIdx];
        if (nextDoc) {
          store.switchDocument(nextDoc.id);
          requestAnimationFrame(() => {
            this.shadowRoot.querySelector(`.doc-tab-item[data-doc-id="${nextDoc.id}"] .doc-tab-btn`)?.focus();
          });
        }
      });

      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'doc-tab-item-actions';

      const hideBtn = document.createElement('button');
      hideBtn.type = 'button';
      hideBtn.className = 'doc-tab-hide';
      hideBtn.innerHTML = EYE_OFF_SVG;
      hideBtn.title = `Ocultar "${displayName}"`;
      hideBtn.setAttribute('aria-label', `Ocultar pestaña ${displayName}`);
      hideBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        store.hideDocument(doc.id);
      });

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'doc-tab-close';
      closeBtn.textContent = '×';
      closeBtn.title = `Cerrar "${displayName}"`;
      closeBtn.setAttribute('aria-label', `Cerrar documento ${displayName}`);
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        store.closeDocument(doc.id);
      });

      actionsWrap.append(hideBtn, closeBtn);
      item.append(tabBtn, actionsWrap);
      return item;
    });

    tabsList.replaceChildren(...items);
    this.#updateMenuTriggerBadge();
    if (this.shadowRoot.getElementById('doc-tabs-popover').matches(':popover-open')) {
      this.#renderTabsMenu();
    }
  }

  #syncActiveTabLabel() {
    const activeDoc = store.activeDoc;
    if (!activeDoc) return;
    const idx = store.docs.indexOf(activeDoc);
    const displayName = getDocDisplayName(activeDoc, idx);
    const item = this.shadowRoot.querySelector(`.doc-tab-item[data-doc-id="${activeDoc.id}"]`);
    if (item) {
      const tabBtn = item.querySelector('.doc-tab-btn');
      const hideBtn = item.querySelector('.doc-tab-hide');
      const closeBtn = item.querySelector('.doc-tab-close');
      if (tabBtn) {
        tabBtn.textContent = displayName;
        tabBtn.title = `${displayName} · Doble clic para renombrar · Alt+Clic cambia color pastel`;
      }
      if (hideBtn) {
        hideBtn.title = `Ocultar "${displayName}"`;
        hideBtn.setAttribute('aria-label', `Ocultar pestaña ${displayName}`);
      }
      if (closeBtn) {
        closeBtn.title = `Cerrar "${displayName}"`;
        closeBtn.setAttribute('aria-label', `Cerrar documento ${displayName}`);
      }
    }
    const menuName = this.shadowRoot.querySelector(`.doc-tabs-menu-item[data-doc-id="${activeDoc.id}"] .doc-tabs-menu-name`);
    if (menuName) menuName.textContent = displayName;
  }

  #updateMenuTriggerBadge() {
    const hiddenCount = store.docs.filter((d) => d.hidden).length;
    const badge = this.shadowRoot.querySelector('.hidden-tabs-badge');
    const menuBtn = this.shadowRoot.querySelector('.doc-tabs-menu-trigger');
    if (hiddenCount > 0) {
      badge.textContent = String(hiddenCount);
      badge.hidden = false;
      menuBtn.dataset.hasHidden = 'true';
      menuBtn.title = `Menú de pestañas (${hiddenCount} ${hiddenCount === 1 ? 'oculta' : 'ocultas'})`;
    } else {
      badge.hidden = true;
      delete menuBtn.dataset.hasHidden;
      menuBtn.title = 'Menú de pestañas (mostrar u ocultar documentos)';
    }
  }

  #renderTabsMenu() {
    this.#updateMenuTriggerBadge();
    const popover = this.shadowRoot.getElementById('doc-tabs-popover');
    const list = this.shadowRoot.querySelector('.doc-tabs-menu-list');
    const titleEl = this.shadowRoot.querySelector('.doc-tabs-menu-title');
    const showAllBtn = this.shadowRoot.querySelector('.doc-tabs-show-all-btn');

    const docs = store.docs;
    const visibleDocs = store.visibleDocs;
    const hiddenCount = docs.length - visibleDocs.length;
    const canHideMore = visibleDocs.length > 1;

    titleEl.textContent = hiddenCount > 0
      ? `Pestañas · ${hiddenCount} ${hiddenCount === 1 ? 'oculta' : 'ocultas'}`
      : `Pestañas (${docs.length})`;
    showAllBtn.hidden = hiddenCount === 0;

    const nodes = docs.map((doc, idx) => {
      const isActive = doc.id === store.state.activeDocId;
      const isHidden = Boolean(doc.hidden);
      const displayName = getDocDisplayName(doc, idx);
      const colorIdx = ((doc.colorIndex ?? idx) % PASTEL_TAB_BGS.length + PASTEL_TAB_BGS.length) % PASTEL_TAB_BGS.length;

      const li = document.createElement('li');
      li.className = 'doc-tabs-menu-item';
      li.dataset.docId = doc.id;
      li.dataset.color = String(colorIdx);
      li.dataset.active = String(isActive);
      li.dataset.hidden = String(isHidden);

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'doc-tabs-menu-select';
      selectBtn.title = isHidden ? `Mostrar y abrir "${displayName}"` : `Ir a "${displayName}"`;

      const swatch = document.createElement('span');
      swatch.className = 'doc-tabs-menu-swatch';
      swatch.setAttribute('aria-hidden', 'true');

      const nameSpan = document.createElement('span');
      nameSpan.className = 'doc-tabs-menu-name';
      nameSpan.textContent = displayName;

      selectBtn.append(swatch, nameSpan);
      if (isHidden) {
        const tag = document.createElement('span');
        tag.className = 'doc-tabs-menu-tag';
        tag.textContent = 'Oculta';
        selectBtn.append(tag);
      }

      selectBtn.addEventListener('click', () => {
        if (isHidden) store.unhideDocument(doc.id, true);
        else store.switchDocument(doc.id);
        if (popover.matches(':popover-open')) popover.hidePopover();
      });

      const visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = 'doc-tabs-menu-vis-btn';
      if (isHidden) {
        visBtn.innerHTML = EYE_OPEN_SVG;
        visBtn.title = `Mostrar pestaña "${displayName}"`;
        visBtn.setAttribute('aria-label', `Mostrar pestaña ${displayName}`);
        visBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          store.unhideDocument(doc.id, false);
        });
      } else {
        visBtn.innerHTML = EYE_OFF_SVG;
        if (!canHideMore) {
          visBtn.disabled = true;
          visBtn.title = 'Debe quedar al menos una pestaña visible';
          visBtn.setAttribute('aria-label', 'Debe quedar al menos una pestaña visible');
        } else {
          visBtn.title = `Ocultar pestaña "${displayName}"`;
          visBtn.setAttribute('aria-label', `Ocultar pestaña ${displayName}`);
          visBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            store.hideDocument(doc.id, { showToastPrompt: false });
          });
        }
      }

      li.append(selectBtn, visBtn);
      return li;
    });

    list.replaceChildren(...nodes);
  }
}

customElements.define('spender-tabs', SpenderTabs);
