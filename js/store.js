import { parseUserAmount } from './utils/currency.js';
import { normalizeIsoDate, formatDateEs, getTodayIsoDate } from './utils/dates.js';

export const STORAGE_KEY = 'spender_state_v1';
export const MAX_HISTORY = 60;

export const PASTEL_TAB_BGS = [
  '#cfe7fb', // 0: Cielo
  '#cbf0d9', // 1: Menta
  '#fde0c4', // 2: Melocotón
  '#e0d4fc', // 3: Lavanda
  '#fbd2de', // 4: Rosa
  '#fdf0b8', // 5: Vainilla
  '#c6eef0', // 6: Agua
  '#f5d3f0', // 7: Malva
];

export const VALID_TYPES = new Set(['income', 'expense', 'neutral', 'subtotal', 'balance', 'note']);
export const isEntryType = (type) => type === 'income' || type === 'expense' || type === 'neutral';

export const SCANNED_EXAMPLE = [
  { type: 'income', label: 'Ingresos', cents: 549095 },
  { type: 'income', label: 'Saldo previo', cents: 36116 },
  { type: 'subtotal', label: '', cents: 0 },
  { type: 'expense', label: 'Vane', cents: 32100 },
  { type: 'expense', label: 'Ami', cents: 37400 },
  { type: 'expense', label: 'Fabri', cents: 32100 },
  { type: 'subtotal', label: '', cents: 0 },
  { type: 'expense', label: 'Super', cents: 25000 },
  { type: 'expense', label: 'Navidad', cents: 50000 },
  { type: 'subtotal', label: '', cents: 0 },
  { type: 'expense', label: 'Descubierto G', cents: 64200 },
  { type: 'expense', label: 'Descubierto J', cents: 48200 },
  { type: 'subtotal', label: '', cents: 0 },
  { type: 'expense', label: 'USD Amex AA', cents: 83900 },
  { type: 'expense', label: 'USD Visa SJ', cents: 27500 },
  { type: 'subtotal', label: '', cents: 0 },
  { type: 'expense', label: 'Adelanto Visa SG', cents: 77300 },
  { type: 'subtotal', label: '', cents: 0 },
  { type: 'expense', label: 'Parcial Visa SJ', cents: 55000 },
  { type: 'expense', label: 'Parcial Amex SJ', cents: 45000 },
  { type: 'balance', label: 'Balance', cents: 0 },
];

export function typeNameEs(type) {
  switch (type) {
    case 'income': return 'Ingreso';
    case 'expense': return 'Gasto';
    case 'neutral': return 'Neutro';
    case 'subtotal': return 'Subtotal';
    case 'balance': return 'Balance';
    case 'note': return 'Nota';
    default: return 'Nodo';
  }
}

export function summarizeRowLabel(data) {
  const firstLine = (data?.label || '')
    .trim()
    .split('\n')[0]
    .replace(/^[#>*\-\s]+/, '')
    .trim();
  if (!firstLine) return typeNameEs(data?.type);
  return firstLine.length > 32 ? `${firstLine.slice(0, 32)}…` : firstLine;
}

export function getDocDisplayName(doc, idx) {
  const trimmed = (doc?.title || '').trim();
  return trimmed || `Doc ${idx + 1}`;
}

export function getDeepActiveElement(root = document) {
  let el = root.activeElement;
  while (el?.shadowRoot?.activeElement) {
    el = el.shadowRoot.activeElement;
  }
  return el;
}

function makeRow(item) {
  return {
    id: item.id ?? crypto.randomUUID(),
    type: item.type,
    label: typeof item.label === 'string' ? item.label : '',
    cents: Number.isFinite(item.cents) ? Math.max(0, Math.round(item.cents)) : 0,
    highlighted: Boolean(item.highlighted),
    date: isEntryType(item.type) ? normalizeIsoDate(item.date) : null,
  };
}

class SpenderStore extends EventTarget {
  #state = {
    style: 'notebook',
    theme: 'light',
    activeDocId: null,
    docs: [],
  };
  #history = new Map(); // docId -> { undo: [], redo: [] }
  #isHydrating = false;
  #lastTodayIso = getTodayIsoDate();
  #midnightTimer = null;

  constructor() {
    super();
    this.hydrate();
    this.#setupDayRolloverWatch();
    window.addEventListener('pagehide', () => this.persist());
    window.addEventListener('storage', (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      this.hydrate(e.newValue);
      this.#emit('change', { reason: 'storage', animate: false, pulse: false });
      this.#emit('history');
    });
  }

  #setupDayRolloverWatch() {
    const checkRollover = () => {
      const nowIso = getTodayIsoDate();
      if (nowIso !== this.#lastTodayIso) {
        this.#lastTodayIso = nowIso;
        this.#emit('change', { reason: 'day-rollover', animate: false, pulse: false });
      }
      scheduleNextMidnight();
    };

    const scheduleNextMidnight = () => {
      clearTimeout(this.#midnightTimer);
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
      const ms = Math.max(1000, nextMidnight.getTime() - now.getTime());
      this.#midnightTimer = setTimeout(checkRollover, ms);
    };

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkRollover();
    });
    window.addEventListener('focus', checkRollover);
    scheduleNextMidnight();
  }

  get state() { return this.#state; }
  get docs() { return this.#state.docs; }
  get activeDoc() {
    return this.#state.docs.find((d) => d.id === this.#state.activeDocId) ?? this.#state.docs[0] ?? null;
  }
  get visibleDocs() { return this.#state.docs.filter((d) => !d.hidden); }
  get canUndo() { return this.#docHistory().undo.length > 0; }
  get canRedo() { return this.#docHistory().redo.length > 0; }

  #docHistory(docId = this.#state.activeDocId) {
    if (!this.#history.has(docId)) {
      this.#history.set(docId, { undo: [], redo: [] });
    }
    return this.#history.get(docId);
  }

  #emit(type, detail = {}) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  #pickNextPastelColor() {
    const used = new Set(this.#state.docs.map((d) => d.colorIndex));
    for (let c = 0; c < PASTEL_TAB_BGS.length; c++) {
      if (!used.has(c)) return c;
    }
    const lastColor = this.#state.docs.at(-1)?.colorIndex ?? -1;
    return (lastColor + 1) % PASTEL_TAB_BGS.length;
  }

  persist() {
    if (this.#isHydrating) return;
    try {
      const active = this.activeDoc;
      const payload = {
        version: 2,
        style: this.#state.style === 'nodes' ? 'nodes' : 'notebook',
        theme: this.#state.theme,
        activeDocId: active?.id ?? null,
        title: active?.title ?? '',
        rows: active
          ? active.rows.map((r) => ({
              type: r.type,
              label: r.label,
              cents: r.cents,
              highlighted: Boolean(r.highlighted),
              ...(r.date ? { date: r.date } : {}),
            }))
          : [],
        docs: this.#state.docs.map((doc) => ({
          id: doc.id,
          title: doc.title,
          colorIndex: doc.colorIndex,
          hidden: Boolean(doc.hidden),
          rows: doc.rows.map((r) => ({
            type: r.type,
            label: r.label,
            cents: r.cents,
            highlighted: Boolean(r.highlighted),
            ...(r.date ? { date: r.date } : {}),
          })),
        })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  commit(reason = 'update', { animate = false, pulse = false } = {}) {
    this.persist();
    this.#emit('change', { reason, animate, pulse });
  }

  snapshot() {
    const doc = this.activeDoc;
    return doc ? structuredClone({ title: doc.title, rows: doc.rows }) : null;
  }

  pushHistory(snap = this.snapshot()) {
    if (!snap) return;
    const h = this.#docHistory();
    h.undo.push(snap);
    if (h.undo.length > MAX_HISTORY) h.undo.shift();
    h.redo.length = 0;
    this.#emit('history');
  }

  undo() {
    const doc = this.activeDoc;
    const h = this.#docHistory();
    if (!doc || h.undo.length === 0) return false;
    this.hideToast();
    h.redo.push(this.snapshot());
    const prev = h.undo.pop();
    doc.title = prev.title;
    doc.rows = prev.rows;
    this.commit('undo', { animate: true, pulse: true });
    this.#emit('history');
    this.announce('Cambio deshecho');
    return true;
  }

  redo() {
    const doc = this.activeDoc;
    const h = this.#docHistory();
    if (!doc || h.redo.length === 0) return false;
    this.hideToast();
    h.undo.push(this.snapshot());
    const next = h.redo.pop();
    doc.title = next.title;
    doc.rows = next.rows;
    this.commit('redo', { animate: true, pulse: true });
    this.#emit('history');
    this.announce('Cambio rehecho');
    return true;
  }

  /* ---- UI feedback events ---- */
  toast(message, { showUndo = false, customUndoFn = null, tone = 'default', duration = 5000 } = {}) {
    this.#emit('toast', { message, showUndo, customUndoFn, tone, duration });
  }

  hideToast() {
    this.#emit('toast-hide');
  }

  announce(message, delayForRefocus = false) {
    this.#emit('announce', { message, delayForRefocus });
  }

  /* ---- Visual Style & Theme ---- */
  setStyle(style) {
    const normalized = style === 'nodes' ? 'nodes' : 'notebook';
    if (this.#state.style === normalized) return;
    this.#state.style = normalized;
    this.commit('style');
  }

  setTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    this.#state.theme = normalized;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = normalized;
    this.commit('theme');
  }

  /* ---- Row Mutations ---- */
  getRow(id) {
    return this.activeDoc?.rows.find((r) => r.id === id) ?? null;
  }

  setTitle(title, { recordSnap = null } = {}) {
    const doc = this.activeDoc;
    if (!doc) return;
    if (recordSnap && recordSnap.title !== title) {
      this.pushHistory(recordSnap);
    }
    doc.title = title;
    this.persist();
    this.#emit('title-change', { docId: doc.id, title });
  }

  insertRow(type, beforeRowId = undefined) {
    const doc = this.activeDoc;
    if (!doc || !VALID_TYPES.has(type)) return null;
    this.pushHistory();

    const newRow = makeRow({
      type,
      label: type === 'balance' ? 'Balance' : '',
      cents: 0,
      highlighted: false,
    });

    if (beforeRowId === undefined) {
      const last = doc.rows.at(-1);
      if ((isEntryType(type) || type === 'subtotal' || type === 'note') && last?.type === 'balance') {
        doc.rows.splice(doc.rows.length - 1, 0, newRow);
      } else {
        doc.rows.push(newRow);
      }
    } else if (beforeRowId === null) {
      doc.rows.push(newRow);
    } else {
      const idx = doc.rows.findIndex((r) => r.id === beforeRowId);
      if (idx === -1) doc.rows.push(newRow);
      else doc.rows.splice(idx, 0, newRow);
    }

    this.commit('insert', { animate: true, pulse: true });
    this.announce(`${typeNameEs(type)} añadido`);
    return newRow;
  }

  duplicateRow(rowId) {
    const doc = this.activeDoc;
    if (!doc) return null;
    const idx = doc.rows.findIndex((r) => r.id === rowId);
    if (idx === -1) return null;

    this.pushHistory();
    const src = doc.rows[idx];
    const clone = makeRow({ ...src, id: crypto.randomUUID() });
    doc.rows.splice(idx + 1, 0, clone);
    this.commit('duplicate', { animate: true, pulse: true });
    this.announce(`Fila duplicada: ${summarizeRowLabel(clone)}`);
    return clone;
  }

  deleteRow(rowId) {
    const doc = this.activeDoc;
    if (!doc) return null;
    const idx = doc.rows.findIndex((r) => r.id === rowId);
    if (idx === -1) return null;

    this.pushHistory();
    const [removed] = doc.rows.splice(idx, 1);
    const label = summarizeRowLabel(removed);
    this.commit('delete', { animate: true, pulse: true });
    this.toast(`"${label}" eliminada`, { showUndo: true });
    this.announce(`Fila ${label} eliminada`);
    return { removed, index: idx };
  }

  updateRow(rowId, patch, { recordSnap = null, pulse = false, persistOnly = false } = {}) {
    const row = this.getRow(rowId);
    if (!row) return;
    if (recordSnap) this.pushHistory(recordSnap);
    Object.assign(row, patch);
    if (persistOnly) {
      this.persist();
    } else {
      this.commit('row-update', { animate: false, pulse });
    }
  }

  toggleRowHighlight(rowId) {
    const row = this.getRow(rowId);
    if (!row || row.type === 'note') return;
    this.pushHistory();
    row.highlighted = !row.highlighted;
    this.commit('highlight', { animate: false, pulse: false });
    this.announce(`${summarizeRowLabel(row)} ${row.highlighted ? 'marcado como ejecutado' : 'desmarcado'}`);
  }

  setRowDate(rowId, rawDate, { recordHistory = true, recordSnap = null } = {}) {
    const row = this.getRow(rowId);
    if (!row || !isEntryType(row.type)) return;
    const nextDate = normalizeIsoDate(rawDate);
    if (row.date === nextDate && !recordSnap) return;

    if (recordSnap) {
      const prevRow = recordSnap.rows.find((x) => x.id === rowId);
      if (!prevRow || prevRow.date !== nextDate) {
        this.pushHistory(recordSnap);
      }
    } else if (recordHistory) {
      this.pushHistory();
    }

    row.date = nextDate;
    this.commit('row-date', { animate: false, pulse: false });
    const summary = summarizeRowLabel(row);
    this.announce(nextDate ? `Fecha ${formatDateEs(nextDate)} asociada a ${summary}` : `Fecha quitada de ${summary}`);
  }

  cycleRowType(rowId) {
    const row = this.getRow(rowId);
    if (!row || !isEntryType(row.type)) return;
    this.pushHistory();
    row.type = row.type === 'income' ? 'expense' : row.type === 'expense' ? 'neutral' : 'income';
    this.commit('type-cycle', { animate: false, pulse: true });
    this.announce(`Cambiado a ${typeNameEs(row.type)}`);
  }

  reorderRow(rowId, beforeRowId, { recordHistory = true } = {}) {
    const doc = this.activeDoc;
    if (!doc) return false;
    const fromIdx = doc.rows.findIndex((r) => r.id === rowId);
    if (fromIdx === -1) return false;

    const currentNext = doc.rows[fromIdx + 1]?.id ?? null;
    if (beforeRowId === rowId || beforeRowId === currentNext) return false;

    if (recordHistory) this.pushHistory();
    const [item] = doc.rows.splice(fromIdx, 1);
    if (beforeRowId === null) {
      doc.rows.push(item);
    } else {
      const toIdx = doc.rows.findIndex((r) => r.id === beforeRowId);
      if (toIdx === -1) doc.rows.push(item);
      else doc.rows.splice(toIdx, 0, item);
    }

    this.persist();
    this.#emit('change', { reason: 'reorder', animate: false, pulse: true });
    return true;
  }

  loadPreset(presetRows, titleText, recordUndo = true) {
    const doc = this.activeDoc;
    if (!doc) return;
    const hasContent = doc.rows.length > 0 || doc.title.trim() !== '';
    if (recordUndo && hasContent) this.pushHistory();
    doc.title = titleText;
    doc.rows = presetRows.map((item) => makeRow({ ...item, id: crypto.randomUUID() }));
    this.commit('preset', { animate: true, pulse: true });
    if (recordUndo) {
      this.announce(titleText ? `${titleText} cargado` : 'Hoja vaciada');
    }
  }

  /* ---- Multi-Document Tabs ---- */
  switchDocument(docId) {
    const target = this.#state.docs.find((d) => d.id === docId);
    if (!target) return;
    if (docId === this.#state.activeDocId && !target.hidden) return;
    target.hidden = false;
    this.#state.activeDocId = target.id;
    this.commit('doc-switch', { animate: false, pulse: false });
    this.#emit('history');
    const idx = this.#state.docs.indexOf(target);
    this.announce(`Documento activo: ${getDocDisplayName(target, idx)}`);
  }

  cycleDocumentColor(docId) {
    const doc = this.#state.docs.find((d) => d.id === docId);
    if (!doc) return;
    doc.colorIndex = ((doc.colorIndex ?? 0) + 1) % PASTEL_TAB_BGS.length;
    this.commit('doc-color');
  }

  addDocument({ title = '', rows = [], colorIndex = undefined } = {}) {
    const newDoc = {
      id: `doc-${crypto.randomUUID().slice(0, 8)}`,
      title,
      colorIndex: typeof colorIndex === 'number' ? colorIndex : this.#pickNextPastelColor(),
      hidden: false,
      rows: rows.map((r) => makeRow(r)),
    };
    this.#state.docs.push(newDoc);
    this.#state.activeDocId = newDoc.id;
    this.#history.set(newDoc.id, { undo: [], redo: [] });
    this.commit('doc-add', { animate: false, pulse: false });
    this.#emit('history');
    const idx = this.#state.docs.indexOf(newDoc);
    this.announce(`Nueva pestaña creada: ${getDocDisplayName(newDoc, idx)}`);
    return newDoc;
  }

  hideDocument(docId, { showToastPrompt = true } = {}) {
    const visibleBefore = this.visibleDocs;
    if (visibleBefore.length <= 1) return;
    const doc = this.#state.docs.find((d) => d.id === docId);
    if (!doc || doc.hidden) return;

    const idx = this.#state.docs.indexOf(doc);
    const label = getDocDisplayName(doc, idx);
    const wasActive = doc.id === this.#state.activeDocId;
    const vIdx = visibleBefore.indexOf(doc);

    doc.hidden = true;
    if (wasActive) {
      const remaining = this.visibleDocs;
      const fallback = remaining[Math.min(Math.max(0, vIdx), remaining.length - 1)] ?? this.#state.docs[0];
      fallback.hidden = false;
      this.#state.activeDocId = fallback.id;
    }

    this.commit('doc-hide');
    this.#emit('history');
    this.announce(`Pestaña "${label}" ocultada`);

    if (showToastPrompt) {
      this.toast(`Pestaña "${label}" ocultada`, {
        showUndo: true,
        customUndoFn: () => this.unhideDocument(doc.id, wasActive),
      });
    }
  }

  unhideDocument(docId, activate = true) {
    const doc = this.#state.docs.find((d) => d.id === docId);
    if (!doc) return;
    doc.hidden = false;
    const idx = this.#state.docs.indexOf(doc);
    const label = getDocDisplayName(doc, idx);
    if (activate && doc.id !== this.#state.activeDocId) {
      this.switchDocument(doc.id);
    } else {
      this.hideToast();
      this.commit('doc-unhide');
      this.announce(`Pestaña "${label}" visible`);
    }
  }

  showAllHiddenDocuments() {
    let changed = 0;
    for (const doc of this.#state.docs) {
      if (doc.hidden) {
        doc.hidden = false;
        changed++;
      }
    }
    if (!changed) return;
    this.hideToast();
    this.commit('doc-show-all');
    this.announce('Todas las pestañas visibles');
  }

  closeDocument(docId) {
    if (this.#state.docs.length <= 1) return;
    const idx = this.#state.docs.findIndex((d) => d.id === docId);
    if (idx === -1) return;

    const visibleBefore = this.visibleDocs;
    const vIdx = visibleBefore.findIndex((d) => d.id === docId);
    const closedDoc = this.#state.docs[idx];
    const closedHist = this.#history.get(closedDoc.id);
    const closedLabel = getDocDisplayName(closedDoc, idx);
    const wasActive = closedDoc.id === this.#state.activeDocId;

    this.#state.docs.splice(idx, 1);

    let autoUnhidDoc = null;
    if (wasActive) {
      const remaining = this.visibleDocs;
      let fallback;
      if (remaining.length > 0) {
        fallback = remaining[Math.min(Math.max(0, vIdx), remaining.length - 1)];
      } else {
        fallback = this.#state.docs[Math.min(idx, this.#state.docs.length - 1)];
        if (fallback?.hidden) {
          fallback.hidden = false;
          autoUnhidDoc = fallback;
        }
      }
      this.#state.activeDocId = fallback.id;
    }

    this.commit('doc-close');
    this.#emit('history');

    this.toast(`Pestaña "${closedLabel}" cerrada`, {
      showUndo: true,
      customUndoFn: () => {
        if (autoUnhidDoc && autoUnhidDoc !== closedDoc) autoUnhidDoc.hidden = true;
        closedDoc.hidden = false;
        this.#state.docs.splice(Math.min(idx, this.#state.docs.length), 0, closedDoc);
        if (closedHist) this.#history.set(closedDoc.id, closedHist);
        this.#state.activeDocId = closedDoc.id;
        this.commit('doc-restore');
        this.#emit('history');
        this.announce(`Pestaña ${closedLabel} restaurada`);
      },
    });
  }

  /* ---- Arithmetic Engine (pure computation) ---- */
  computeLedger(rows = this.activeDoc?.rows ?? []) {
    const lastBalanceIdx = rows.findLastIndex((r) => r.type === 'balance');
    const hasCheckpointAfter =
      lastBalanceIdx !== -1 && rows.slice(lastBalanceIdx + 1).some((r) => r.type === 'subtotal');

    let runningCents = 0;
    let blockDeltaCents = 0;
    let hasPrevCheckpoint = false;
    let totalIncomeCents = 0;
    let totalExpenseCents = 0;
    let markedFirstAfter = false;

    const computed = rows.map((row, idx) => {
      const isTrailingAfterBalance =
        lastBalanceIdx !== -1 && idx > lastBalanceIdx && !hasCheckpointAfter && isEntryType(row.type);
      const isFirstAfterBalance = isTrailingAfterBalance && !markedFirstAfter;
      if (isFirstAfterBalance) markedFirstAfter = true;

      if (row.type === 'income') {
        runningCents += row.cents;
        blockDeltaCents += row.cents;
        if (!isTrailingAfterBalance) totalIncomeCents += row.cents;
        return { ...row, displayCents: row.cents, isNeg: false, deltaCents: null, isTrailingAfterBalance, isFirstAfterBalance };
      }
      if (row.type === 'expense') {
        runningCents -= row.cents;
        blockDeltaCents -= row.cents;
        if (!isTrailingAfterBalance) totalExpenseCents += row.cents;
        return { ...row, displayCents: row.cents, isNeg: false, deltaCents: null, isTrailingAfterBalance, isFirstAfterBalance };
      }
      if (row.type === 'neutral') {
        return { ...row, displayCents: row.cents, isNeg: false, deltaCents: null, isTrailingAfterBalance, isFirstAfterBalance };
      }
      if (row.type === 'subtotal' || row.type === 'balance') {
        const res = {
          ...row,
          displayCents: runningCents,
          isNeg: runningCents < 0,
          deltaCents: hasPrevCheckpoint ? blockDeltaCents : null,
          isTrailingAfterBalance: false,
          isFirstAfterBalance: false,
        };
        hasPrevCheckpoint = true;
        blockDeltaCents = 0;
        return res;
      }
      return { ...row, displayCents: 0, isNeg: false, deltaCents: null, isTrailingAfterBalance: false, isFirstAfterBalance: false };
    });

    return {
      rows: computed,
      netCents: totalIncomeCents - totalExpenseCents,
      totalIncomeCents,
      totalExpenseCents,
    };
  }

  /* ---- JSON Export & Import ---- */
  buildExportPayload() {
    const serializeRows = (rows) =>
      rows.map((d) => {
        if (d.type === 'note') return { type: 'note', text: d.label };
        if (d.type === 'subtotal' || d.type === 'balance') {
          return { type: d.type, label: d.label, ...(d.highlighted ? { highlighted: true } : {}) };
        }
        return {
          type: d.type,
          label: d.label,
          amount: Number((d.cents / 100).toFixed(2)),
          ...(d.highlighted ? { highlighted: true } : {}),
          ...(d.date ? { date: d.date } : {}),
        };
      });

    const active = this.activeDoc;
    const activeIdx = active ? this.#state.docs.indexOf(active) : 0;
    const activeTitle = active ? getDocDisplayName(active, activeIdx) : 'Cálculo';
    const activeRows = active ? serializeRows(active.rows) : [];

    if (this.#state.docs.length <= 1) {
      return {
        app: 'spender',
        version: 2,
        title: activeTitle,
        colorIndex: active?.colorIndex ?? 0,
        rows: activeRows,
      };
    }

    return {
      app: 'spender',
      version: 2,
      activeDocIndex: Math.max(0, activeIdx),
      title: activeTitle,
      rows: activeRows,
      docs: this.#state.docs.map((doc, idx) => ({
        title: getDocDisplayName(doc, idx),
        colorIndex: doc.colorIndex,
        ...(doc.hidden ? { hidden: true } : {}),
        rows: serializeRows(doc.rows),
      })),
    };
  }

  async importJsonFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const baseName = file.name.replace(/\.json$/i, '') || 'Cálculo importado';
      const imported = this.#parseImportedJson(text, baseName);

      if (imported.kind === 'multi') {
        const prevDocs = structuredClone(this.#state.docs);
        const prevActiveId = this.#state.activeDocId;

        this.#state.docs = imported.docs.map((d) => ({
          id: `doc-${crypto.randomUUID().slice(0, 8)}`,
          title: d.title,
          colorIndex: d.colorIndex,
          hidden: Boolean(d.hidden),
          rows: d.rows,
        }));
        const target = this.#state.docs[imported.activeDocIndex] ?? this.#state.docs[0];
        target.hidden = false;
        this.#state.activeDocId = target.id;
        this.#history.clear();
        this.commit('import-multi');
        this.#emit('history');
        this.announce(`Importados ${this.#state.docs.length} documentos`);
        this.toast(`Importados ${this.#state.docs.length} documentos de "${file.name}"`, {
          showUndo: true,
          customUndoFn: () => {
            this.#state.docs = prevDocs;
            this.#state.activeDocId = prevActiveId;
            this.commit('import-undo');
            this.#emit('history');
            this.announce('Importación deshecha');
          },
        });
      } else {
        const active = this.activeDoc;
        const currentIsEmpty = active && active.rows.length === 0 && active.title.trim() === '';
        if (currentIsEmpty) {
          this.pushHistory();
          if (typeof imported.colorIndex === 'number') active.colorIndex = imported.colorIndex;
          active.title = imported.title;
          active.rows = imported.rows;
          this.commit('import-single', { animate: true, pulse: true });
          this.toast(`Importadas ${imported.rows.length} filas de "${file.name}"`, { showUndo: true });
          this.announce(`JSON importado: ${imported.rows.length} filas`);
        } else {
          const prevActiveId = this.#state.activeDocId;
          const created = this.addDocument({
            title: imported.title,
            rows: imported.rows,
            colorIndex: imported.colorIndex,
          });
          this.toast(`Importado en nueva pestaña "${created.title}"`, {
            showUndo: true,
            customUndoFn: () => {
              this.#state.docs = this.#state.docs.filter((d) => d.id !== created.id);
              this.#state.activeDocId = prevActiveId;
              this.commit('import-undo');
              this.#emit('history');
              this.announce('Importación deshecha');
            },
          });
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo importar el JSON.';
      this.toast(`Error al importar: ${msg}`, { showUndo: false, tone: 'error', duration: 5500 });
      this.announce(`Error al importar JSON: ${msg}`);
    }
  }

  #normalizeImportedType(rawType, rawAmount) {
    if (typeof rawType === 'string') {
      const t = rawType.trim().toLowerCase();
      if (['income', 'ingreso', '+'].includes(t)) return 'income';
      if (['expense', 'gasto', '-', '−'].includes(t)) return 'expense';
      if (['neutral', 'neutro', 'zero', '0'].includes(t)) return 'neutral';
      if (['subtotal', '='].includes(t)) return 'subtotal';
      if (['balance', '=='].includes(t)) return 'balance';
      if (['note', 'nota', 'markdown', 'md', '#'].includes(t)) return 'note';
    }
    if (typeof rawAmount === 'number' && rawAmount < 0) return 'expense';
    return null;
  }

  #normalizeImportedRows(rawRows, prefix = '') {
    return rawRows.map((item, idx) => {
      if (!item || typeof item !== 'object') {
        throw new Error(`La fila ${idx + 1}${prefix} no es un objeto válido.`);
      }
      const type = this.#normalizeImportedType(item.type, item.amount);
      if (!type) throw new Error(`Tipo de nodo desconocido en la fila ${idx + 1}${prefix}.`);

      const rawText = type === 'note' ? (item.text ?? item.markdown ?? item.content ?? item.label) : item.label;
      const label = typeof rawText === 'string' ? rawText : '';
      let cents = 0;

      if (isEntryType(type)) {
        if (typeof item.amount === 'number' && Number.isFinite(item.amount)) {
          cents = Math.round(Math.abs(item.amount) * 100);
        } else if (typeof item.amount === 'string') {
          const p = parseUserAmount(item.amount);
          if (!p.valid) throw new Error(`Importe no válido en la fila ${idx + 1}${prefix}.`);
          cents = p.cents;
        } else if (typeof item.cents === 'number' && Number.isFinite(item.cents)) {
          cents = Math.round(Math.abs(item.cents));
        }
      }

      return makeRow({
        id: crypto.randomUUID(),
        type,
        label,
        cents,
        highlighted: Boolean(item.highlighted),
        date: item.date,
      });
    });
  }

  #parseImportedJson(jsonText, fallbackTitle) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error('El archivo no contiene un JSON válido.');
    }

    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Array.isArray(parsed.docs) && parsed.docs.length > 0) {
      const docs = parsed.docs.map((rawDoc, dIdx) => {
        if (!rawDoc || typeof rawDoc !== 'object' || !Array.isArray(rawDoc.rows)) {
          throw new Error(`El documento ${dIdx + 1} no contiene una lista "rows" válida.`);
        }
        const title = typeof rawDoc.title === 'string' ? rawDoc.title.trim() : `Doc ${dIdx + 1}`;
        const colorIndex = typeof rawDoc.colorIndex === 'number'
          ? ((Math.round(rawDoc.colorIndex) % PASTEL_TAB_BGS.length) + PASTEL_TAB_BGS.length) % PASTEL_TAB_BGS.length
          : dIdx % PASTEL_TAB_BGS.length;
        return {
          title,
          colorIndex,
          hidden: Boolean(rawDoc.hidden),
          rows: this.#normalizeImportedRows(rawDoc.rows, ` (${title || `Doc ${dIdx + 1}`})`),
        };
      });
      const activeDocIndex = typeof parsed.activeDocIndex === 'number'
        ? Math.max(0, Math.min(docs.length - 1, Math.round(parsed.activeDocIndex)))
        : 0;
      return { kind: 'multi', docs, activeDocIndex };
    }

    const rawRows = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray(parsed.rows)
        ? parsed.rows
        : null;
    if (!rawRows) {
      throw new Error('Se esperaba un objeto con "rows", "docs" o una lista de filas.');
    }

    const title = !Array.isArray(parsed) && typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim()
      : fallbackTitle;
    const colorIndex = !Array.isArray(parsed) && typeof parsed.colorIndex === 'number'
      ? ((Math.round(parsed.colorIndex) % PASTEL_TAB_BGS.length) + PASTEL_TAB_BGS.length) % PASTEL_TAB_BGS.length
      : undefined;

    return { kind: 'single', title, colorIndex, rows: this.#normalizeImportedRows(rawRows) };
  }

  /* ---- Hydration (v1 & v2 localStorage compatible) ---- */
  hydrate(rawOverride = null) {
    this.#isHydrating = true;
    try {
      const raw = rawOverride ?? localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored = JSON.parse(raw);
        if (stored && typeof stored === 'object') {
          if (stored.style === 'nodes' || stored.style === 'notebook') {
            this.#state.style = stored.style;
          }
          if (stored.theme === 'dark' || stored.theme === 'light') {
            this.#state.theme = stored.theme;
            const meta = document.querySelector('meta[name="color-scheme"]');
            if (meta) meta.content = stored.theme;
          }

          const sanitizeRows = (arr) =>
            (Array.isArray(arr) ? arr : [])
              .filter((r) => r && typeof r === 'object' && VALID_TYPES.has(r.type))
              .map((r) => makeRow({ ...r, id: r.id ?? crypto.randomUUID() }));

          const nextDocs = [];
          if (Array.isArray(stored.docs) && stored.docs.length > 0) {
            stored.docs.forEach((rawDoc, idx) => {
              if (!rawDoc || typeof rawDoc !== 'object') return;
              const colorIndex = typeof rawDoc.colorIndex === 'number'
                ? ((Math.round(rawDoc.colorIndex) % PASTEL_TAB_BGS.length) + PASTEL_TAB_BGS.length) % PASTEL_TAB_BGS.length
                : idx % PASTEL_TAB_BGS.length;
              nextDocs.push({
                id: typeof rawDoc.id === 'string' && rawDoc.id ? rawDoc.id : `doc-${crypto.randomUUID().slice(0, 8)}`,
                title: typeof rawDoc.title === 'string' ? rawDoc.title : '',
                colorIndex,
                hidden: Boolean(rawDoc.hidden),
                rows: sanitizeRows(rawDoc.rows),
              });
            });
          } else if (Array.isArray(stored.rows) || typeof stored.title === 'string') {
            nextDocs.push({
              id: `doc-${crypto.randomUUID().slice(0, 8)}`,
              title: typeof stored.title === 'string' ? stored.title : '',
              colorIndex: 0,
              hidden: false,
              rows: sanitizeRows(stored.rows),
            });
          }

          if (nextDocs.length > 0) {
            this.#state.docs = nextDocs;
            const target = nextDocs.find((d) => d.id === stored.activeDocId)
              ?? nextDocs.find((d) => !d.hidden)
              ?? nextDocs[0];
            target.hidden = false;
            this.#state.activeDocId = target.id;
            return;
          }
        }
      }
    } catch {
      // Fall back to empty document
    } finally {
      this.#isHydrating = false;
    }

    const emptyDoc = {
      id: `doc-${crypto.randomUUID().slice(0, 8)}`,
      title: '',
      colorIndex: 0,
      hidden: false,
      rows: [],
    };
    this.#state.docs = [emptyDoc];
    this.#state.activeDocId = emptyDoc.id;
  }
}

export const store = new SpenderStore();
