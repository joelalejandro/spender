import { store, isEntryType, summarizeRowLabel } from '../store.js';
import { baseResetSheet, createSheet } from '../shared-styles.js';
import { formatCentsPlain } from '../utils/currency.js';

const supportsMoveBefore = Object.hasOwn(Element.prototype, 'moveBefore');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const styles = createSheet(/* css */ `
  :host {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    background-color: var(--bg-sheet);
    background-image: radial-gradient(circle, var(--dot-color) 1.15px, transparent 1.15px);
    background-size: 20px 20px;
    background-position: 10px 10px;
    padding: clamp(20px, 3.5vw, 40px) clamp(14px, 3vw, 38px) 64px;
  }

  .sheet-header {
    width: min(630px, 100%);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 18px;
    padding: 0 8px;
  }

  .sheet-title-input {
    appearance: none;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-main);
    font-family: var(--font-calc);
    font-size: 1.15rem;
    font-weight: 700;
    letter-spacing: -0.015em;
    padding: 4px 8px;
    margin-left: -8px;
    border-radius: 8px;
    width: min(320px, 65%);
    transition: border-color 140ms ease, background-color 140ms ease;

    &:hover {
      border-color: var(--border-outer);
      background-color: rgba(128, 128, 128, 0.05);
    }

    &:focus {
      outline: none;
      border-color: var(--accent);
      background-color: var(--bg-node);
    }
  }

  .sheet-stats {
    font-size: 0.78rem;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    display: flex;
    align-items: center;
    gap: 10px;
    white-space: nowrap;
  }

  .ledger-list {
    position: relative;
    margin: 0;
    padding: 6px 0;
    width: min(630px, 100%);
    display: flex;
    flex-direction: column;
    gap: 5px;

    &[data-style="notebook"] {
      gap: 2px;
    }

    &[data-drop]::before,
    &[data-drop]::after {
      content: "";
      position: fixed;
      pointer-events: none;
      z-index: 60;
    }

    &[data-drop]::before {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      border: 2.5px solid var(--drop-marker-color);
      background-color: var(--bg-sheet);
      left: calc(var(--drop-x, 0px) - 5px);
      top: calc(var(--drop-y, 0px) - 5px);
      box-shadow: 0 0 0 2px var(--bg-sheet);
    }

    &[data-drop]::after {
      height: 2.5px;
      border-radius: 2px;
      background-color: var(--drop-marker-color);
      left: calc(var(--drop-x, 0px) + 5px);
      top: calc(var(--drop-y, 0px) - 1.25px);
      width: max(0px, calc(var(--drop-w, 0px) - 5px));
      box-shadow: 0 0 8px rgba(37, 99, 235, 0.35);
    }
  }

  @media (forced-colors: active) {
    .ledger-list[data-drop]::before { border-color: Highlight; }
    .ledger-list[data-drop]::after { background-color: Highlight; }
  }

  .empty-state {
    width: min(500px, 100%);
    text-align: center;
    padding: 44px 24px;
    border: 1.5px dashed var(--border-node-strong);
    border-radius: 16px;
    color: var(--text-muted);
    background-color: rgba(128, 128, 128, 0.03);
    margin-top: 16px;

    & p {
      margin: 0 0 6px;
      font-size: 0.95rem;
      font-weight: 500;
      color: var(--text-main);
    }

    & span { font-size: 0.83rem; }
  }

  @media (max-width: 480px) {
    :host { padding: 14px 8px 48px; }
  }

  @media print {
    :host {
      background: #ffffff !important;
      background-image: none !important;
      padding: 8px 0 !important;
    }
    .empty-state { display: none !important; }
    .sheet-title-input::placeholder { color: transparent !important; }
  }
`);

export class SpenderLedger extends HTMLElement {
  #ac = null;
  #activeDrag = null;
  #kbGrab = null;
  #externalDropDest = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).adoptedStyleSheets = [baseResetSheet, styles];
    this.shadowRoot.innerHTML = `
      <div class="sheet-header">
        <input type="text" class="sheet-title-input" id="sheet-title" value=""
          aria-label="Título de la hoja de cálculo" placeholder="Título del cálculo…">
        <div class="sheet-stats" id="sheet-stats" aria-live="off"></div>
      </div>

      <div class="ledger-list" id="ledger-list" role="list" aria-label="Filas del cálculo"></div>

      <div class="empty-state" id="empty-state">
        <p>La hoja está vacía</p>
        <span>Arrastra un nodo aquí, haz clic a la izquierda o pulsa <strong>+</strong>, <strong>−</strong>,
          <strong>0</strong>, <strong>=</strong> o <strong>N</strong>.</span>
      </div>
    `;
  }

  get isInteractionActive() {
    return Boolean(this.#activeDrag || this.#kbGrab);
  }

  get #listEl() { return this.shadowRoot.getElementById('ledger-list'); }
  get #titleInput() { return this.shadowRoot.getElementById('sheet-title'); }

  connectedCallback() {
    this.#ac = new AbortController();
    const { signal } = this.#ac;

    this.#bindTitleInput(signal);

    this.shadowRoot.addEventListener('row-drag-start', (e) => {
      const { rowId, pointerId, clientY, handle } = e.detail;
      const rowEl = this.#findRowEl(rowId);
      if (rowEl) this.#beginPointerDrag(pointerId, clientY, rowEl, handle);
    }, { signal });

    this.shadowRoot.addEventListener('row-handle-keydown', (e) => {
      const { rowId, originalEvent, handle } = e.detail;
      const rowEl = this.#findRowEl(rowId);
      if (rowEl) this.#onHandleKeyDown(originalEvent, rowEl, handle);
    }, { signal });

    this.shadowRoot.addEventListener('row-handle-blur', (e) => {
      const { rowId } = e.detail;
      const rowEl = this.#findRowEl(rowId);
      if (rowEl) this.#onHandleBlur(rowEl);
    }, { signal });

    this.shadowRoot.addEventListener('row-step-move', (e) => {
      const { rowId, dir, focusTarget } = e.detail;
      const rowEl = this.#findRowEl(rowId);
      if (rowEl) this.#moveRowByStep(rowEl, dir, focusTarget);
    }, { signal });

    this.shadowRoot.addEventListener('row-duplicate', (e) => {
      const oldRects = this.#captureRowRects();
      const clone = store.duplicateRow(e.detail.rowId);
      if (clone) {
        this.#animateFLIP(oldRects);
        this.#findRowEl(clone.id)?.focusPrimaryInput();
      }
    }, { signal });

    this.shadowRoot.addEventListener('row-delete', (e) => {
      const rowEl = this.#findRowEl(e.detail.rowId);
      const nextFocusTarget =
        rowEl?.nextElementSibling?.dragHandle ??
        rowEl?.previousElementSibling?.dragHandle ??
        null;
      const oldRects = this.#captureRowRects();
      const res = store.deleteRow(e.detail.rowId);
      if (res) {
        this.#animateFLIP(oldRects);
        if (nextFocusTarget) nextFocusTarget.focus({ preventScroll: true });
        else this.dispatchEvent(new CustomEvent('ledger-empty-focus', { bubbles: true, composed: true }));
      }
    }, { signal });

    this.shadowRoot.addEventListener('row-insert-after', (e) => {
      const rowEl = this.#findRowEl(e.detail.rowId);
      const nextRowId = rowEl?.nextElementSibling?.rowId ?? null;
      this.insertAndFocus(e.detail.type, nextRowId);
    }, { signal });

    store.addEventListener('change', (e) => {
      const { animate = false, pulse = false, reason } = e.detail ?? {};
      if (reason === 'doc-switch' && this.#kbGrab) this.#cancelKeyboardGrab(false);
      const oldRects = animate ? this.#captureRowRects() : null;
      this.render({ pulse });
      if (animate && oldRects) this.#animateFLIP(oldRects);
    }, { signal });

    this.render({ pulse: false });
  }

  disconnectedCallback() {
    this.#ac?.abort();
  }

  focusTitle() {
    const inp = this.#titleInput;
    inp.focus();
    inp.select();
  }

  insertAndFocus(type, beforeRowId = undefined, focusInput = (isEntryType(type) || type === 'note')) {
    const oldRects = this.#captureRowRects();
    const newRow = store.insertRow(type, beforeRowId);
    if (!newRow) return null;

    this.#animateFLIP(oldRects);
    const rowEl = this.#findRowEl(newRow.id);
    if (rowEl) {
      if (!prefersReducedMotion.matches) {
        rowEl.animate(
          [
            { opacity: 0, translate: '0 -8px', scale: '0.98' },
            { opacity: 1, translate: '0 0', scale: '1' },
          ],
          { duration: 190, easing: 'ease-out' }
        );
      }
      rowEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (focusInput) rowEl.focusPrimaryInput();
    }
    return newRow;
  }

  /* ---- External Palette Drag Integration ---- */
  previewExternalDrop(clientX, clientY) {
    const rect = this.getBoundingClientRect();
    const overCanvas =
      clientX >= rect.left - 24 &&
      clientX <= rect.right + 24 &&
      clientY >= rect.top - 24 &&
      clientY <= rect.bottom + 24;

    if (overCanvas) {
      this.#externalDropDest = this.#computeDropDestination(clientY, null);
      this.#renderDropMarker(this.#externalDropDest);
    } else {
      this.#externalDropDest = null;
      this.#clearDropMarker();
    }
  }

  commitExternalDrop(type, cancelled) {
    const dest = this.#externalDropDest;
    this.#externalDropDest = null;
    this.#clearDropMarker();
    if (!cancelled && dest) {
      const beforeId = dest.referenceNode ? dest.referenceNode.rowId : null;
      this.insertAndFocus(type, beforeId);
    }
  }

  /* ---- Rendering (Identity-Preserving Reconciliation + moveBefore) ---- */
  render({ pulse = false } = {}) {
    const doc = store.activeDoc;
    const list = this.#listEl;
    const style = store.state.style;
    list.dataset.style = style;

    if (doc && this.shadowRoot.activeElement !== this.#titleInput) {
      this.#titleInput.value = doc.title;
    }

    const { rows, netCents } = store.computeLedger();
    this.shadowRoot.getElementById('empty-state').hidden = rows.length > 0;

    const existing = new Map();
    for (const el of Array.from(list.children)) {
      existing.set(el.rowId, el);
    }

    const orderedEls = rows.map((row) => {
      let el = existing.get(row.id);
      if (el) {
        existing.delete(row.id);
      } else {
        el = document.createElement('spender-row');
      }
      el.update(row, { pulse, style });
      return el;
    });

    for (const stale of existing.values()) stale.remove();
    for (const el of orderedEls) {
      this.#moveNodeInContainer(list, el, null);
    }

    const statsEl = this.shadowRoot.getElementById('sheet-stats');
    statsEl.textContent = rows.length === 0
      ? '0 nodos'
      : `${rows.length} ${rows.length === 1 ? 'fila' : 'filas'} · Neto: ${formatCentsPlain(netCents, netCents % 100 !== 0)}`;
  }

  #bindTitleInput(signal) {
    const input = this.#titleInput;
    let snapBeforeFocus = null;

    input.addEventListener('focus', () => {
      snapBeforeFocus = store.snapshot();
    }, { signal });

    input.addEventListener('input', () => {
      store.setTitle(input.value);
    }, { signal });

    input.addEventListener('blur', () => {
      store.setTitle(input.value, { recordSnap: snapBeforeFocus });
      snapBeforeFocus = null;
    }, { signal });

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        input.blur();
      } else if (e.key === 'Escape') {
        if (snapBeforeFocus) {
          input.value = snapBeforeFocus.title;
          store.setTitle(snapBeforeFocus.title);
        }
        snapBeforeFocus = null;
        input.blur();
      }
    }, { signal });
  }

  #findRowEl(rowId) {
    return Array.from(this.#listEl.children).find((el) => el.rowId === rowId) ?? null;
  }

  #moveNodeInContainer(container, item, referenceNode) {
    if (referenceNode === item || (item.nextElementSibling === referenceNode && item.parentElement === container)) {
      return false;
    }
    if (supportsMoveBefore && item.isConnected && container.isConnected) {
      container.moveBefore(item, referenceNode);
    } else if (referenceNode) {
      referenceNode.before(item);
    } else {
      container.append(item);
    }
    return true;
  }

  #captureRowRects() {
    const rects = new Map();
    for (const el of this.#listEl.children) {
      el.getAnimations().forEach((a) => a.finish());
      rects.set(el, el.getBoundingClientRect());
    }
    return rects;
  }

  #animateFLIP(oldRects) {
    if (prefersReducedMotion.matches) return;
    for (const el of this.#listEl.children) {
      const prev = oldRects.get(el);
      if (!prev) continue;
      const next = el.getBoundingClientRect();
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], {
        duration: 210,
        easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)',
      });
    }
  }

  /* ---- Pointer Drag-and-Drop ---- */
  #computeDropDestination(clientY, draggedItem = null) {
    const list = this.#listEl;
    const children = Array.from(list.children);
    const listRect = list.getBoundingClientRect();

    if (children.length === 0) {
      return {
        referenceNode: null,
        isNoOp: false,
        markerX: listRect.left,
        markerY: listRect.top + 8,
        markerW: listRect.width,
      };
    }

    const clampedY = Math.max(listRect.top, Math.min(listRect.bottom, clientY));
    const localY = clampedY - listRect.top - list.clientTop + list.scrollTop;

    let referenceNode = null;
    let refIndex = children.length;

    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (localY < child.offsetTop + child.offsetHeight / 2) {
        referenceNode = child;
        refIndex = i;
        break;
      }
    }

    const isNoOp =
      draggedItem !== null &&
      (referenceNode === draggedItem || draggedItem.nextElementSibling === referenceNode);

    const getUntranslatedRect = (el) => {
      const r = el.getBoundingClientRect();
      if (el === draggedItem && this.#activeDrag?.currentDy) {
        return { top: r.top - this.#activeDrag.currentDy, bottom: r.bottom - this.#activeDrag.currentDy };
      }
      return r;
    };

    let markerY;
    if (refIndex === 0) {
      markerY = getUntranslatedRect(children[0]).top - 4;
    } else if (refIndex >= children.length) {
      markerY = getUntranslatedRect(children.at(-1)).bottom + 4;
    } else {
      markerY = (getUntranslatedRect(children[refIndex - 1]).bottom + getUntranslatedRect(children[refIndex]).top) / 2;
    }

    return {
      referenceNode,
      isNoOp,
      markerX: listRect.left + 6,
      markerY,
      markerW: listRect.width - 12,
    };
  }

  #renderDropMarker(dest) {
    const list = this.#listEl;
    if (!dest || dest.isNoOp) {
      this.#clearDropMarker();
      return;
    }
    list.setAttribute('data-drop', '');
    list.style.setProperty('--drop-x', `${dest.markerX}px`);
    list.style.setProperty('--drop-y', `${dest.markerY}px`);
    list.style.setProperty('--drop-w', `${dest.markerW}px`);
  }

  #clearDropMarker() {
    const list = this.#listEl;
    list.removeAttribute('data-drop');
    list.style.removeProperty('--drop-x');
    list.style.removeProperty('--drop-y');
    list.style.removeProperty('--drop-w');
  }

  #beginPointerDrag(pointerId, startClientY, rowEl, handle) {
    if (this.#activeDrag) return;
    if (this.#kbGrab) this.#cancelKeyboardGrab(false);

    rowEl.getAnimations().forEach((a) => a.finish());
    try { handle.setPointerCapture(pointerId); } catch {}

    const startScrollY = window.scrollY;
    document.documentElement.classList.add('is-dragging');
    rowEl.classList.add('is-lifted');

    const token = Symbol('drag');
    rowEl._dragToken = token;
    const dragAc = new AbortController();

    this.#activeDrag = {
      token,
      pointerId,
      rowEl,
      handle,
      startClientY,
      lastClientY: startClientY,
      startScrollY,
      currentDy: 0,
      destination: this.#computeDropDestination(startClientY, rowEl),
      rafId: null,
      lastFrameTime: performance.now(),
    };

    const updatePosition = () => {
      if (!this.#activeDrag) return;
      const dy = (this.#activeDrag.lastClientY - this.#activeDrag.startClientY) + (window.scrollY - this.#activeDrag.startScrollY);
      this.#activeDrag.currentDy = dy;
      rowEl.style.translate = `0 ${dy}px`;
      this.#activeDrag.destination = this.#computeDropDestination(this.#activeDrag.lastClientY, rowEl);
      this.#renderDropMarker(this.#activeDrag.destination);
    };

    const autoScrollLoop = (now) => {
      if (!this.#activeDrag) return;
      const dt = Math.min(0.05, (now - this.#activeDrag.lastFrameTime) / 1000);
      this.#activeDrag.lastFrameTime = now;

      const vh = window.innerHeight;
      const zone = Math.min(96, vh / 3);
      const y = this.#activeDrag.lastClientY;
      let speed = 0;

      if (y < zone) speed = -520 * Math.min(1.6, (zone - y) / zone);
      else if (y > vh - zone) speed = 520 * Math.min(1.6, (y - (vh - zone)) / zone);

      if (speed !== 0) {
        const prev = window.scrollY;
        window.scrollBy(0, speed * dt);
        if (window.scrollY !== prev) updatePosition();
      }
      this.#activeDrag.rafId = requestAnimationFrame(autoScrollLoop);
    };
    this.#activeDrag.rafId = requestAnimationFrame(autoScrollLoop);

    const finishDrag = (cancelled) => {
      if (!this.#activeDrag || this.#activeDrag.token !== token) return;
      if (this.#activeDrag.rafId) cancelAnimationFrame(this.#activeDrag.rafId);
      dragAc.abort();

      if (handle.hasPointerCapture(pointerId)) {
        try { handle.releasePointerCapture(pointerId); } catch {}
      }

      document.documentElement.classList.remove('is-dragging');
      this.#clearDropMarker();

      const releasedRect = rowEl.getBoundingClientRect();
      const dest = this.#activeDrag.destination;
      this.#activeDrag = null;
      rowEl.style.translate = '';

      if (cancelled || !dest || dest.isNoOp) {
        const dy = releasedRect.top - rowEl.getBoundingClientRect().top;
        if (!prefersReducedMotion.matches && Math.abs(dy) > 0.5) {
          rowEl.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 180, easing: 'ease-out' })
            .finished.finally(() => { if (rowEl._dragToken === token) rowEl.classList.remove('is-lifted'); });
        } else {
          rowEl.classList.remove('is-lifted');
        }
        if (cancelled) store.announce('Reordenación cancelada');
        return;
      }

      const oldRects = this.#captureRowRects();
      oldRects.set(rowEl, releasedRect);
      const beforeId = dest.referenceNode ? dest.referenceNode.rowId : null;
      store.reorderRow(rowEl.rowId, beforeId, { recordHistory: true });
      rowEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });

      if (!prefersReducedMotion.matches) {
        this.#animateFLIP(oldRects);
        setTimeout(() => { if (rowEl._dragToken === token) rowEl.classList.remove('is-lifted'); }, 220);
      } else {
        rowEl.classList.remove('is-lifted');
      }

      const idx = Array.from(this.#listEl.children).indexOf(rowEl) + 1;
      const total = this.#listEl.children.length;
      store.announce(`${summarizeRowLabel(rowEl.rowData)} movido a la fila ${idx} de ${total}`);
    };

    document.addEventListener('pointermove', (ev) => {
      if (this.#activeDrag && ev.pointerId === pointerId) {
        this.#activeDrag.lastClientY = ev.clientY;
        updatePosition();
      }
    }, { signal: dragAc.signal });

    document.addEventListener('pointerup', (ev) => {
      if (ev.pointerId === pointerId) finishDrag(false);
    }, { signal: dragAc.signal });

    document.addEventListener('pointercancel', (ev) => {
      if (ev.pointerId === pointerId) finishDrag(true);
    }, { signal: dragAc.signal });

    handle.addEventListener('lostpointercapture', () => {
      if (this.#activeDrag?.pointerId === pointerId && !handle.hasPointerCapture(pointerId)) {
        finishDrag(false);
      }
    }, { signal: dragAc.signal });

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && this.#activeDrag) {
        ev.preventDefault();
        finishDrag(true);
      }
    }, { capture: true, signal: dragAc.signal });
  }

  /* ---- Keyboard Grab-Move-Drop ---- */
  #onHandleKeyDown(e, rowEl, handle) {
    const isGrabbed = this.#kbGrab?.rowEl === rowEl;

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!isGrabbed) {
        if (this.#kbGrab) this.#commitKeyboardGrab();
        this.#kbGrab = {
          rowEl,
          handle,
          originalNextId: rowEl.nextElementSibling?.rowId ?? null,
          startSnapshot: store.snapshot(),
          moved: false,
          isMovingFocus: false,
        };
        handle.setAttribute('aria-pressed', 'true');
        rowEl.classList.add('is-kb-grabbed');
        rowEl.setKbHintText('↑↓ mover · Espacio soltar · Esc cancelar');
        store.announce(`${summarizeRowLabel(rowEl.rowData)} seleccionado. Usa flechas arriba o abajo para mover, Espacio para soltar, Escape para cancelar.`);
      } else {
        this.#commitKeyboardGrab();
      }
      return;
    }

    if (!isGrabbed) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      this.#cancelKeyboardGrab(true);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const dir = e.key === 'ArrowUp' ? -1 : 1;
      const target = dir < 0 ? rowEl.previousElementSibling : rowEl.nextElementSibling?.nextElementSibling ?? null;
      if ((dir < 0 && rowEl.previousElementSibling) || (dir > 0 && rowEl.nextElementSibling)) {
        this.#moveRowToReference(rowEl, target, handle, false);
        this.#kbGrab.moved = true;
      }
    } else if (e.key === 'Home' && rowEl !== this.#listEl.firstElementChild) {
      e.preventDefault();
      this.#moveRowToReference(rowEl, this.#listEl.firstElementChild, handle, false);
      this.#kbGrab.moved = true;
    } else if (e.key === 'End' && rowEl !== this.#listEl.lastElementChild) {
      e.preventDefault();
      this.#moveRowToReference(rowEl, null, handle, false);
      this.#kbGrab.moved = true;
    }
  }

  #onHandleBlur(rowEl) {
    if (!this.#kbGrab || this.#kbGrab.rowEl !== rowEl || this.#kbGrab.isMovingFocus) return;
    this.#commitKeyboardGrab();
  }

  #commitKeyboardGrab() {
    if (!this.#kbGrab) return;
    const { rowEl, handle, startSnapshot, moved } = this.#kbGrab;
    this.#kbGrab = null;
    handle.setAttribute('aria-pressed', 'false');
    rowEl.classList.remove('is-kb-grabbed');
    rowEl.setKbHintText('Espacio para mover');

    if (moved) {
      store.pushHistory(startSnapshot);
      const idx = Array.from(this.#listEl.children).indexOf(rowEl) + 1;
      store.announce(`${summarizeRowLabel(rowEl.rowData)} soltado en fila ${idx} de ${this.#listEl.children.length}`);
    }
  }

  #cancelKeyboardGrab(announce = true) {
    if (!this.#kbGrab) return;
    const { rowEl, handle, originalNextId, moved } = this.#kbGrab;
    this.#kbGrab.isMovingFocus = true;
    const oldRects = this.#captureRowRects();

    if (moved) {
      store.reorderRow(rowEl.rowId, originalNextId, { recordHistory: false });
      rowEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      this.#animateFLIP(oldRects);
    }

    handle.setAttribute('aria-pressed', 'false');
    rowEl.classList.remove('is-kb-grabbed');
    rowEl.setKbHintText('Espacio para mover');
    this.#kbGrab = null;
    handle.focus({ preventScroll: true });
    if (announce) store.announce('Reordenación cancelada', !supportsMoveBefore);
  }

  #moveRowByStep(rowEl, dir, focusTarget) {
    if (dir < 0 && !rowEl.previousElementSibling) return;
    if (dir > 0 && !rowEl.nextElementSibling) return;
    const target = dir < 0 ? rowEl.previousElementSibling : rowEl.nextElementSibling.nextElementSibling;
    this.#moveRowToReference(rowEl, target, focusTarget, true);
  }

  #moveRowToReference(rowEl, referenceNode, focusTarget, recordHistory) {
    if (this.#kbGrab) this.#kbGrab.isMovingFocus = true;
    const oldRects = this.#captureRowRects();
    const beforeId = referenceNode ? referenceNode.rowId : null;

    store.reorderRow(rowEl.rowId, beforeId, { recordHistory });
    rowEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });

    if (focusTarget instanceof HTMLElement) {
      focusTarget.focus({ preventScroll: true });
    }
    if (this.#kbGrab) this.#kbGrab.isMovingFocus = false;

    this.#animateFLIP(oldRects);
    const idx = Array.from(this.#listEl.children).indexOf(rowEl) + 1;
    store.announce(`${summarizeRowLabel(rowEl.rowData)}, fila ${idx} de ${this.#listEl.children.length}`, !supportsMoveBefore);
  }
}

customElements.define('spender-ledger', SpenderLedger);
