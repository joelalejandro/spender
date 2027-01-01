import { store, isEntryType, typeNameEs, summarizeRowLabel } from '../store.js';
import { baseResetSheet, createSheet } from '../shared-styles.js';
import { splitCentsParts, formatCentsPlain, formatCentsForInput, parseUserAmount } from '../utils/currency.js';
import { renderMarkdownSafe, toggleMarkdownTaskAt } from '../utils/markdown.js';
import { computeDateStatus, getTodayIsoDate, normalizeIsoDate, formatDateEs } from '../utils/dates.js';

const EXCLAMATION_SVG = `<svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true"><path d="M6.35 2.25L5.9 6.75" stroke="#ffffff" stroke-width="1.85" stroke-linecap="round"/><circle cx="5.78" cy="9.45" r="0.98" fill="#ffffff"/></svg>`;

const styles = createSheet(/* css */ `
  :host {
    position: relative;
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr) var(--calc-col-width) 114px;
    align-items: center;
    gap: 10px;
    padding: 2px 4px;
    border-radius: 14px;
    scroll-margin: 18px;
    transition: opacity 150ms ease;

    &:last-child {
      margin-bottom: 16px;
    }

    &:hover {
      background-color: rgba(128, 128, 128, 0.04);
    }

    &.is-handle-focused {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
      background-color: rgba(37, 99, 235, 0.05);
    }
  }

  :host(.is-lifted),
  :host(.is-kb-grabbed) {
    z-index: 40;
    background-color: var(--bg-sheet);
    box-shadow: var(--shadow-lifted);
    scale: 1.015;
  }

  :host(.is-lifted) {
    pointer-events: none;
  }

  :host(.is-first-after-balance) {
    margin-top: 22px;

    &::before {
      content: "Fuera del balance";
      position: absolute;
      top: -17px;
      right: 124px;
      width: var(--calc-col-width);
      text-align: center;
      font-size: 0.68rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--text-muted);
      pointer-events: none;
    }
  }

  :host(.is-after-balance) {
    opacity: 0.72;

    & .node-box {
      border-style: dashed;
    }

    &:hover,
    &:focus-within {
      opacity: 0.96;
    }
  }

  /* Highlight & Date urgency theme tokens per node type */
  :host([data-type="income"]) {
    --hl-bg: var(--green-soft);
    --hl-ink: var(--green-ink);
    --hl-border: var(--green-border);
    --date-badge-tone: var(--date-alert-green);
  }
  :host([data-type="expense"]) {
    --hl-bg: var(--red-soft);
    --hl-ink: var(--red-ink);
    --hl-border: var(--red-border);
    --date-badge-tone: var(--date-alert-red);
  }
  :host([data-type="neutral"]) {
    --hl-bg: var(--neutral-soft);
    --hl-ink: var(--neutral-ink);
    --hl-border: var(--neutral-border);
    --date-badge-tone: var(--date-alert-neutral);
  }
  :host([data-type="subtotal"]),
  :host([data-type="balance"]) {
    --hl-bg: var(--green-soft);
    --hl-ink: var(--green-ink);
    --hl-border: var(--green-border);
  }
  :host([data-type="subtotal"][data-negative="true"]),
  :host([data-type="balance"][data-negative="true"]) {
    --hl-bg: var(--red-soft);
    --hl-ink: var(--red-ink);
    --hl-border: var(--red-border);
  }

  :host(.is-highlighted) {
    background-color: var(--hl-bg);
    box-shadow: inset 3.5px 0 0 var(--hl-ink);

    &:hover {
      background-color: var(--hl-bg);
      filter: brightness(0.985);
    }

    & .row-actions {
      opacity: 1;

      & .row-action-btn:not(.highlight-btn) {
        opacity: 0;
      }
    }

    &:is(:hover, :focus-within) .row-actions .row-action-btn:not(.highlight-btn) {
      opacity: 1;
    }
  }

  :host(.is-highlighted.is-date-open) .row-actions .row-action-btn:not(.highlight-btn) {
    opacity: 1;
  }

  /* Drag handle */
  .drag-handle {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--text-faint);
    width: 28px;
    height: 34px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: grab;
    touch-action: none;
    user-select: none;
    padding: 0;
    opacity: 0.6;
    transition: opacity 130ms ease, background-color 130ms ease, color 130ms ease;

    &:is(:hover, :focus-visible),
    &[aria-pressed="true"] {
      opacity: 1;
      color: var(--text-main);
      background-color: rgba(128, 128, 128, 0.12);
    }

    &:focus-visible {
      outline: none;
    }

    &[aria-pressed="true"] {
      background-color: var(--accent);
      color: #ffffff;
    }

    & svg {
      width: 15px;
      height: 15px;
      pointer-events: none;
    }
  }

  :host(:hover) .drag-handle {
    opacity: 1;
    color: var(--text-main);
    background-color: rgba(128, 128, 128, 0.12);
  }

  .kb-hint {
    display: none;
    position: absolute;
    left: 36px;
    top: -22px;
    background-color: var(--text-main);
    color: var(--bg-sheet);
    font-size: 0.7rem;
    font-weight: 600;
    padding: 2px 8px;
    border-radius: 6px;
    white-space: nowrap;
    pointer-events: none;
    z-index: 45;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  }

  .drag-handle:focus-visible + .kb-hint,
  :host(.is-kb-grabbed) .kb-hint {
    display: block;
  }

  /* Concept cell, status circle & associated date subtitle */
  .concept-cell {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-width: 0;
    gap: 8px;
  }

  .date-status-badge {
    appearance: none;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    padding: 0;
    border: 0;
    background: transparent;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    cursor: pointer;
    transition: scale 130ms ease, filter 130ms ease;

    &:hover {
      scale: 1.08;
    }

    &[data-badge="soon"] {
      border: 1.75px solid var(--date-badge-tone, var(--date-alert-red));
      background-color: transparent;
    }

    &[data-badge="today"] {
      background-color: var(--date-badge-tone, var(--date-alert-red));
    }

    &[data-badge="overdue"] {
      background-color: var(--date-alert-red);
      color: #ffffff;
    }
  }

  .concept-stack {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    flex: 1 1 auto;
    min-width: 0;

    &:has(.concept-date-btn:not([hidden])) .concept-input {
      padding-bottom: 2px;
    }
  }

  .concept-input {
    appearance: none;
    width: 100%;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-label);
    font-family: var(--font-calc);
    font-size: 1.02rem;
    font-weight: 500;
    text-align: right;
    padding: 6px 10px;
    border-radius: 9px;
    transition: border-color 130ms ease, background-color 130ms ease, color 130ms ease;
    text-overflow: ellipsis;

    &::placeholder {
      color: var(--text-faint);
      opacity: 0.65;
    }

    &:hover {
      border-color: var(--border-outer);
      background-color: rgba(128, 128, 128, 0.045);
    }

    &:focus {
      outline: none;
      border-color: var(--accent);
      background-color: var(--bg-node);
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.13);
    }
  }

  .concept-date-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--text-label);
    font-family: var(--font-calc);
    font-size: 0.72rem;
    font-weight: 520;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
    padding: 1px 10px 3px 6px;
    margin-top: -1px;
    border-radius: 5px;
    cursor: pointer;
    white-space: nowrap;
    transition: color 120ms ease, opacity 120ms ease, background-color 120ms ease;

    &:hover {
      background-color: rgba(128, 128, 128, 0.09);
    }

    &[data-status="overdue"] {
      color: var(--date-alert-red-ink);
      font-weight: 600;
    }

    &[data-status="completed"] {
      color: var(--text-muted);
      opacity: 0.56;
      font-weight: 500;
    }
  }

  /* Only entry nodes (income, expense, neutral) support associated dates */
  :host([data-type="subtotal"]) :is(.date-btn, .date-status-badge, .concept-date-btn, .date-popover),
  :host([data-type="balance"]) :is(.date-btn, .date-status-badge, .concept-date-btn, .date-popover),
  :host([data-type="note"]) :is(.date-btn, .date-status-badge, .concept-date-btn, .date-popover) {
    display: none !important;
  }

  :host([data-type="subtotal"]) .concept-input::placeholder {
    opacity: 0;
    transition: opacity 130ms ease;
  }

  :host([data-type="subtotal"]:is(:hover, :focus-within)) .concept-input::placeholder {
    opacity: 0.6;
  }

  :host([data-type="balance"]) .concept-input {
    font-weight: 700;
    color: var(--text-main);
  }

  /* Calculation column */
  .node-col {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
  }

  .tally-rule {
    display: none;
    width: 100%;
    pointer-events: none;
  }

  :host([data-type="subtotal"]) {
    margin-top: 5px;
    margin-bottom: 4px;

    & .tally-rule {
      display: block;
      height: 2px;
      background-color: var(--rule-line);
      border-radius: 2px;
      margin-bottom: 5px;
    }

    & .node-box {
      background-color: var(--bg-subtotal);
      border-color: var(--green-border);
    }
  }

  :host([data-type="subtotal"][data-negative="true"]) .node-box {
    background-color: var(--bg-subtotal-neg);
    border-color: var(--red-border);
  }

  :host([data-type="balance"]) {
    margin-top: 8px;
    margin-bottom: 6px;

    & .tally-rule {
      display: block;
      height: 6px;
      border-top: 2px solid var(--rule-line);
      border-bottom: 2px solid var(--rule-line);
      margin-bottom: 6px;
    }

    & .node-box {
      background-color: var(--bg-balance);
      border: 2px solid var(--green-border);
      min-height: 44px;
      padding-right: 13.5px;
    }
  }

  :host([data-type="balance"][data-negative="true"]) .node-box {
    background-color: var(--bg-balance-neg);
    border-color: var(--red-border);
  }

  .node-box {
    position: relative;
    display: grid;
    grid-template-columns: 32px minmax(0, 1fr);
    align-items: center;
    min-height: 40px;
    padding: 3px 14px 3px 8px;
    border-radius: 12px;
    background-color: var(--bg-node);
    border: 1.5px solid var(--border-node);
    box-shadow: var(--shadow-node);
    font-family: var(--font-calc);
    font-variant-numeric: tabular-nums;
    transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
  }

  :host([data-type="income"]) .node-box { border-color: var(--green-border); }
  :host([data-type="expense"]) .node-box { border-color: var(--red-border); }
  :host([data-type="neutral"]) .node-box {
    border-color: var(--neutral-border);
    border-style: dashed;
  }

  :host(:is([data-type="income"], [data-type="expense"], [data-type="neutral"])) .node-box:focus-within {
    border-color: var(--accent);
    border-style: solid;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
  }

  /* Modo Cuaderno */
  :host([data-style="notebook"]) {
    & .node-box {
      background-color: transparent;
      border-color: transparent;
      box-shadow: none;
      border-radius: 8px;
      min-height: 36px;
      padding-top: 2px;
      padding-bottom: 2px;
    }

    & .op-btn {
      background-color: transparent;
      font-size: 1.15rem;

      &:hover {
        background-color: rgba(128, 128, 128, 0.14);
      }
    }

    & .note-card {
      background-color: var(--note-bg);
      border-top-color: transparent;
      border-right-color: transparent;
      border-bottom-color: transparent;
      border-radius: 4px 10px 10px 4px;
    }
  }

  :host([data-style="notebook"][data-type="balance"]) .node-box {
    border-width: 1.5px;
    padding-right: 14px;
    background-color: var(--bg-balance);
  }

  :host([data-style="notebook"][data-type="balance"][data-negative="true"]) .node-box {
    background-color: var(--bg-balance-neg);
  }

  :host([data-style="notebook"]:is([data-type="income"], [data-type="expense"], [data-type="neutral"])) .node-box:focus-within {
    background-color: var(--bg-node);
    border-color: var(--accent);
  }

  /* Operator */
  .op-btn,
  .op-static {
    width: 30px;
    height: 28px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-calc);
    font-weight: 700;
    font-size: 1.04rem;
    line-height: 1;
    user-select: none;
  }

  .op-btn {
    appearance: none;
    border: 0;
    cursor: pointer;
    transition: background-color 130ms ease, scale 120ms ease;

    &:active { scale: 0.92; }
  }

  :host([data-type="income"]) .op-btn {
    background-color: var(--green-soft);
    color: var(--green-ink);
    &:hover { background-color: rgba(22, 124, 60, 0.22); }
  }
  :host([data-type="expense"]) .op-btn {
    background-color: var(--red-soft);
    color: var(--red-ink);
    &:hover { background-color: rgba(190, 18, 60, 0.20); }
  }
  :host([data-type="neutral"]) .op-btn {
    background-color: var(--neutral-soft);
    color: var(--neutral-ink);
    &:hover { background-color: rgba(100, 116, 139, 0.24); }
  }

  .op-static {
    color: var(--text-muted);
    font-size: 0.92rem;
  }

  :host([data-type="balance"]) .op-static {
    font-size: 0.88rem;
    letter-spacing: -0.06em;
    color: var(--text-main);
  }

  /* Amount cell */
  .amount-cell {
    position: relative;
    display: flex;
    align-items: baseline;
    justify-content: flex-end;
    min-width: 0;
    height: 34px;
    padding-left: 4px;
  }

  .amount-stage {
    position: relative;
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: flex-end;

    &:has(.amount-input:focus) .amount-display {
      opacity: 0;
    }
  }

  .amount-display {
    display: inline-flex;
    align-items: baseline;
    justify-content: flex-end;
    max-width: 100%;
    overflow: hidden;
    font-size: 1.12rem;
    font-weight: 650;
    letter-spacing: 0.01em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    pointer-events: none;
  }

  :host([data-type="income"]) :is(.amount-display, .amt-cur) { color: var(--green-ink); }
  :host([data-type="expense"]) :is(.amount-display, .amt-cur) { color: var(--red-ink); }
  :host([data-type="neutral"]) :is(.amount-display, .amt-cur) { color: var(--neutral-ink); }
  :host(:is([data-type="subtotal"], [data-type="balance"])) :is(.amount-display, .amt-cur) {
    color: var(--green-ink);
    pointer-events: auto;
  }
  :host(:is([data-type="subtotal"], [data-type="balance"])[data-negative="true"]) :is(.amount-display, .amt-cur) {
    color: var(--red-ink);
  }
  :host([data-type="balance"]) :is(.amount-display, .amt-cur) {
    font-weight: 800;
  }

  .amt-sign { margin-right: 3px; }
  .amt-int { text-align: right; }
  .amt-dec.is-zero {
    visibility: hidden;
    user-select: none;
  }
  .amt-cur {
    align-self: center;
    margin-left: 6px;
    font-size: 1.12rem;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    opacity: 0.92;
    flex-shrink: 0;
    user-select: none;
  }

  .delta-pill {
    position: absolute;
    right: 8px;
    bottom: calc(100% + 3px);
    z-index: 10;
    font-size: 0.68rem;
    font-weight: 600;
    color: var(--text-muted);
    background-color: var(--bg-sheet);
    border: 1px solid var(--border-node-strong);
    padding: 1px 7px;
    border-radius: 6px;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
    opacity: 0;
    pointer-events: none;
    transition: opacity 130ms ease;
    white-space: nowrap;
  }

  :host(:is([data-type="subtotal"], [data-type="balance"]):is(:hover, :focus-within)) .delta-pill {
    opacity: 1;
  }

  .amount-input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    appearance: none;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: transparent;
    caret-color: var(--text-main);
    font-family: var(--font-calc);
    font-size: 1.12rem;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    text-align: right;
    padding: 0 2px;
    cursor: text;

    &:not(:focus)::placeholder { color: transparent; }
    &:focus::placeholder { color: var(--text-faint); opacity: 0.6; }
    &::selection { background-color: rgba(37, 99, 235, 0.22); }
    &:focus {
      outline: none;
      background-color: var(--bg-node);
      color: var(--text-main);
    }
  }

  @keyframes total-pulse {
    0% { filter: brightness(1); }
    35% { scale: 1.03; }
    100% { scale: 1; }
  }

  @media (prefers-reduced-motion: no-preference) {
    .node-box.did-change {
      animation: total-pulse 260ms ease-out;
    }
  }

  /* Markdown Note Node (with native field-sizing: content) */
  :host([data-type="note"]) {
    align-items: flex-start;
    margin-top: 4px;
    margin-bottom: 4px;

    & .drag-handle,
    & .row-actions {
      margin-top: 4px;
    }
  }

  .note-card {
    grid-column: 2 / 4;
    position: relative;
    width: 100%;
    min-width: 0;
    background-color: var(--note-bg);
    border: 1.5px solid var(--note-border);
    border-left: 3.5px solid var(--note-accent);
    border-radius: 10px 12px 12px 10px;
    padding: 9px 14px;
    transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;

    &[data-editing="true"] {
      background-color: var(--bg-node) !important;
      border-color: var(--accent) !important;
      border-left-color: var(--accent) !important;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);

      & .note-preview { display: none; }
      & .note-textarea { display: block; }
      & .note-edit-hint { display: block; }
    }
  }

  .note-preview {
    font-family: var(--font-sans);
    font-size: 0.91rem;
    line-height: 1.52;
    color: var(--text-main);
    cursor: text;
    word-break: break-word;
    overflow-wrap: anywhere;

    & > :first-child { margin-top: 0; }
    & > :last-child { margin-bottom: 0; }
    & .md-p { margin: 0 0 6px; }
    & .md-h1, & .md-h2, & .md-h3, & .md-h4 {
      font-family: var(--font-calc);
      font-weight: 750;
      line-height: 1.28;
      margin: 8px 0 4px;
      color: var(--text-main);
    }
    & .md-h1 { font-size: 1.08rem; }
    & .md-h2 { font-size: 1.0rem; }
    & .md-h3 { font-size: 0.94rem; }
    & .md-h4 { font-size: 0.89rem; color: var(--text-label); }
    & .md-ul, & .md-ol {
      margin: 4px 0 6px;
      padding-left: 20px;
      & li { margin: 2px 0; }
    }
    & .md-ul:has(> .md-task-item) {
      list-style: none;
      padding-left: 2px;
    }
    & .md-task-item { list-style: none; }
    & .md-task-label {
      display: inline-flex;
      align-items: baseline;
      gap: 7px;
      cursor: pointer;
    }
    & .md-task-cb {
      cursor: pointer;
      transform: translateY(1.5px);
      &:checked + span {
        text-decoration: line-through;
        color: var(--text-muted);
      }
    }
    & .md-quote {
      margin: 6px 0;
      padding: 2px 0 2px 10px;
      border-left: 2.5px solid var(--border-node-strong);
      color: var(--text-muted);
    }
    & .md-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.83em;
      background-color: rgba(128, 128, 128, 0.14);
      padding: 1px 5px;
      border-radius: 5px;
    }
    & .md-pre {
      margin: 6px 0;
      padding: 8px 10px;
      border-radius: 8px;
      background-color: rgba(128, 128, 128, 0.12);
      overflow-x: auto;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.81rem;
      line-height: 1.45;
    }
    & .md-hr {
      border: 0;
      border-top: 1px solid var(--border-node-strong);
      margin: 8px 0;
    }
    & .md-link {
      color: var(--accent);
      text-decoration: underline;
      text-underline-offset: 2px;
      cursor: pointer;
    }
  }

  .note-placeholder {
    color: var(--text-muted);
    font-style: italic;
    opacity: 0.8;
  }

  .note-textarea {
    display: none;
    field-sizing: content;
    width: 100%;
    min-height: 56px;
    resize: vertical;
    appearance: none;
    border: 0;
    padding: 0;
    margin: 0;
    background: transparent;
    color: var(--text-main);
    font-family: var(--font-sans);
    font-size: 0.91rem;
    line-height: 1.5;

    &:focus { outline: none; }
    &::placeholder { color: var(--text-faint); }
  }

  .note-edit-hint {
    display: none;
    margin-top: 6px;
    padding-top: 5px;
    border-top: 1px dashed var(--border-outer);
    font-size: 0.69rem;
    color: var(--text-muted);
    text-align: right;
    user-select: none;
  }

  /* Row Quick Actions */
  .row-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 2px;
    opacity: 0;
    transition: opacity 130ms ease;
  }

  :host(:hover) .row-actions,
  :host(:focus-within) .row-actions,
  :host(.is-date-open) .row-actions {
    opacity: 1;
  }

  @media (hover: none) {
    .row-actions { opacity: 1; }
  }

  .row-action-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--text-faint);
    width: 27px;
    height: 28px;
    border-radius: 7px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 0;
    transition: background-color 120ms ease, color 120ms ease, scale 120ms ease;

    &:hover {
      background-color: rgba(128, 128, 128, 0.14);
      color: var(--text-main);
    }

    &.delete-btn:hover {
      background-color: var(--red-soft);
      color: var(--red-ink);
    }

    &.highlight-btn[aria-pressed="true"] {
      color: var(--hl-ink);
      background-color: var(--hl-btn-active-bg);
    }

    &.date-btn[aria-expanded="true"] {
      color: var(--accent);
      background-color: rgba(37, 99, 235, 0.12);
    }

    &.date-btn[data-has-date="true"]:not([aria-expanded="true"]) {
      color: var(--text-muted);
    }

    &:active { scale: 0.92; }

    & svg {
      width: 14px;
      height: 14px;
      pointer-events: none;
    }
  }

  /* Associated Date Popover */
  .date-popover {
    position: fixed;
    inset: auto;
    margin: 0;
    width: 232px;
    padding: 10px;
    background-color: var(--bg-node);
    color: var(--text-main);
    border: 1.5px solid var(--border-node-strong);
    border-radius: 13px;
    box-shadow: var(--shadow-lifted);
    font-family: var(--font-sans);

    &:popover-open {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
  }

  .date-pop-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .date-pop-title {
    font-family: var(--font-calc);
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: var(--text-muted);
  }

  .date-pop-today-btn {
    appearance: none;
    border: 1px solid var(--border-outer);
    background-color: var(--bg-sidebar);
    color: var(--text-main);
    font-family: var(--font-calc);
    font-size: 0.73rem;
    font-weight: 650;
    padding: 2px 8px;
    border-radius: 6px;
    cursor: pointer;
    transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;

    &:hover {
      border-color: var(--accent);
      color: var(--accent);
      background-color: var(--bg-node);
    }
  }

  .date-pop-input {
    appearance: none;
    width: 100%;
    padding: 6px 8px;
    border-radius: 8px;
    border: 1.5px solid var(--border-node);
    background-color: var(--bg-sheet);
    color: var(--text-main);
    font-family: var(--font-calc);
    font-size: 0.86rem;
    font-variant-numeric: tabular-nums;

    &:focus {
      outline: none;
      border-color: var(--accent);
      background-color: var(--bg-node);
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
    }
  }

  .date-pop-clear-btn {
    appearance: none;
    border: 0;
    background-color: transparent;
    color: var(--red-ink);
    font-family: var(--font-calc);
    font-size: 0.76rem;
    font-weight: 650;
    padding: 5px 8px;
    border-radius: 7px;
    cursor: pointer;
    text-align: center;
    transition: background-color 120ms ease;

    &:hover {
      background-color: var(--red-soft);
    }
  }

  @media (max-width: 820px) {
    :host {
      grid-template-columns: 24px minmax(0, 1fr) var(--calc-col-width) 82px;
      gap: 6px;
    }
    :host(.is-first-after-balance)::before { right: 88px; }
    .dup-btn { display: none; }
    .amount-display, .amount-input, .amt-cur { font-size: 0.96rem; }
  }

  @media (max-width: 480px) {
    :host {
      grid-template-columns: 22px minmax(0, 1fr) var(--calc-col-width) 74px;
      gap: 4px;
      padding: 2px;
    }
    :host(.is-first-after-balance)::before { right: 78px; }
    .row-actions { gap: 1px; }
    .row-action-btn { width: 24px; height: 26px; }
    .date-status-badge { width: 16px; height: 16px; }
    .concept-cell { gap: 5px; }
    .node-box {
      grid-template-columns: 24px minmax(0, 1fr);
      padding: 3px 9px 3px 5px;
    }
    :host([data-type="balance"]) .node-box { padding-right: 8.5px; }
    .op-btn, .op-static { width: 22px; height: 22px; font-size: 0.86rem; }
    .amount-display, .amount-input, .amt-cur { font-size: 0.88rem; }
    .amt-cur { margin-left: 4px; }
    .concept-input { font-size: 0.86rem; padding: 5px 4px; }
    .concept-date-btn { font-size: 0.67rem; padding: 1px 4px 2px; }
  }

  @media print {
    :host {
      grid-template-columns: minmax(0, 1fr) var(--calc-col-width) !important;
      gap: 12px !important;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    :host(:last-child) { margin-bottom: 0 !important; }
    :host(.is-first-after-balance)::before { right: 4px !important; }
    .drag-handle, .kb-hint, .row-actions, .delta-pill, .note-edit-hint, .date-status-badge, .date-popover {
      display: none !important;
    }
    .concept-date-btn {
      color: var(--text-muted) !important;
      opacity: 1 !important;
      font-weight: 500 !important;
      padding-right: 10px !important;
    }
    .node-box, .tally-rule, .op-btn {
      box-shadow: none !important;
      print-color-adjust: exact;
    }
    :host([data-type="subtotal"]) .tally-rule {
      height: 0 !important;
      background: transparent !important;
      border-top: 2px solid var(--rule-line) !important;
    }
    :host([data-type="note"]) .note-card {
      grid-column: 1 / -1 !important;
      print-color-adjust: exact;
    }
    .note-card[data-empty="true"] { display: none !important; }
    .concept-input::placeholder, .amount-input::placeholder { color: transparent !important; }
    :host(.is-highlighted) { print-color-adjust: exact; }
  }
`);

function placeholderForType(type) {
  switch (type) {
    case 'income': return 'Concepto ingreso…';
    case 'expense': return 'Concepto gasto…';
    case 'neutral': return 'Concepto neutro…';
    case 'subtotal': return 'Subtotal…';
    case 'balance': return 'Balance';
    default: return 'Concepto…';
  }
}

function operatorMetaForType(type) {
  switch (type) {
    case 'income':
      return { symbol: '+', title: 'Ingreso (+). Clic para cambiar a Gasto (−)' };
    case 'expense':
      return { symbol: '−', title: 'Gasto (−). Clic para cambiar a Neutro (0)' };
    case 'neutral':
      return { symbol: '0', title: 'Neutro (0, no altera el cálculo). Clic para cambiar a Ingreso (+)' };
    default:
      return null;
  }
}

export class SpenderRow extends HTMLElement {
  #data = null;
  #lastComputedCents = undefined;
  #renderedKind = null; // 'note' | 'calc'
  #ac = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' }).adoptedStyleSheets = [baseResetSheet, styles];
  }

  get rowId() { return this.#data?.id ?? this.dataset.id; }
  get rowData() { return this.#data; }
  get dragHandle() { return this.shadowRoot.querySelector('.drag-handle'); }

  connectedCallback() {
    if (!this.hasAttribute('role')) {
      this.setAttribute('role', 'listitem');
    }
    this.#ac = new AbortController();
    const { signal } = this.#ac;

    // Reveal full row smoothly when keyboard focus lands inside
    this.shadowRoot.addEventListener('focusin', (e) => {
      if (e.target instanceof Element && e.target.matches(':focus-visible') && this.getAnimations().length === 0) {
        this.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }, { signal });

    // Alt + ArrowUp / ArrowDown moves row from any focused control inside it
    this.shadowRoot.addEventListener('keydown', (e) => {
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        this.dispatchEvent(new CustomEvent('row-step-move', {
          detail: { rowId: this.rowId, dir: e.key === 'ArrowUp' ? -1 : 1, focusTarget: this.shadowRoot.activeElement },
          bubbles: true,
          composed: true,
        }));
      }
    }, { signal });

    // Optional desktop mouse drag from non-interactive chrome
    this.shadowRoot.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (e.target instanceof Element && e.target.closest('button, input, textarea, a, label, .note-preview, .date-popover')) return;
      this.#startDeferredMouseDrag(e);
    }, { signal });

    if (this.#data) this.update(this.#data, { pulse: false });
  }

  disconnectedCallback() {
    this.#ac?.abort();
  }

  setKbHintText(text) {
    const hint = this.shadowRoot.querySelector('.kb-hint');
    if (hint) hint.textContent = text;
  }

  focusPrimaryInput() {
    if (!this.#data) return;
    if (this.#data.type === 'note') {
      this.enterNoteEditMode();
    } else {
      const inp = this.shadowRoot.querySelector('.concept-input');
      if (inp) {
        inp.focus({ preventScroll: true });
        inp.select();
      }
    }
  }

  enterNoteEditMode() {
    const noteCard = this.shadowRoot.querySelector('.note-card');
    const textarea = this.shadowRoot.querySelector('.note-textarea');
    if (!noteCard || !textarea || !this.#data) return;
    noteCard.dataset.editing = 'true';
    textarea.value = this.#data.label;
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }

  update(computedRow, { pulse = false, style = store.state.style } = {}) {
    const prevType = this.#data?.type;
    this.#data = computedRow;
    this.dataset.id = computedRow.id;
    this.dataset.type = computedRow.type;
    this.dataset.style = style;

    const kind = computedRow.type === 'note' ? 'note' : 'calc';
    let builtFresh = false;
    if (this.#renderedKind !== kind) {
      this.#buildStructure(kind);
      builtFresh = true;
    }

    this.classList.toggle('is-after-balance', Boolean(computedRow.isTrailingAfterBalance));
    this.classList.toggle('is-first-after-balance', Boolean(computedRow.isFirstAfterBalance));

    const isHighlighted = kind === 'calc' && Boolean(computedRow.highlighted);
    this.classList.toggle('is-highlighted', isHighlighted);
    const hlBtn = this.shadowRoot.querySelector('.highlight-btn');
    if (hlBtn) {
      hlBtn.setAttribute('aria-pressed', String(isHighlighted));
      hlBtn.title = isHighlighted ? 'Quitar resaltado' : 'Marcar como ejecutado / resaltado';
    }

    this.#updateHandleAriaLabel();

    if (kind === 'note') {
      const textarea = this.shadowRoot.querySelector('.note-textarea');
      if (textarea && this.shadowRoot.activeElement !== textarea) {
        textarea.value = computedRow.label;
        this.#renderNotePreview();
      }
      return;
    }

    // Calculation row sync
    const conceptInput = this.shadowRoot.querySelector('.concept-input');
    if (this.shadowRoot.activeElement !== conceptInput) {
      conceptInput.value = computedRow.label;
    }
    conceptInput.placeholder = placeholderForType(computedRow.type);
    conceptInput.setAttribute('aria-label', `Concepto (${typeNameEs(computedRow.type)})`);

    this.#syncDateUI(computedRow, isHighlighted);

    if (!builtFresh && prevType !== computedRow.type) {
      this.#syncOperatorAndInput(computedRow);
    }

    const amountInput = this.shadowRoot.querySelector('.amount-input');
    if (amountInput) {
      amountInput.setAttribute('aria-label', `Importe en euros (${computedRow.label || typeNameEs(computedRow.type)})`);
      if (this.shadowRoot.activeElement !== amountInput) {
        amountInput.value = formatCentsForInput(computedRow.cents);
      }
    }

    const showNeg = computedRow.type === 'subtotal' || computedRow.type === 'balance';
    if (showNeg && computedRow.isNeg) {
      this.setAttribute('data-negative', 'true');
    } else {
      this.removeAttribute('data-negative');
    }

    this.#renderAmountDisplay(computedRow.displayCents, showNeg);

    if (showNeg) {
      const deltaPill = this.shadowRoot.querySelector('.delta-pill');
      if (deltaPill) {
        if (computedRow.deltaCents !== null && computedRow.deltaCents !== undefined) {
          const sign = computedRow.deltaCents >= 0 ? '+' : '';
          deltaPill.textContent = `Δ ${sign}${formatCentsPlain(computedRow.deltaCents)}`;
          deltaPill.hidden = false;
        } else {
          deltaPill.textContent = '';
          deltaPill.hidden = true;
        }
      }

      if (pulse && this.#lastComputedCents !== undefined && this.#lastComputedCents !== computedRow.displayCents) {
        const box = this.shadowRoot.querySelector('.node-box');
        if (box) {
          box.classList.remove('did-change');
          void box.offsetWidth;
          box.classList.add('did-change');
        }
      }
      this.#lastComputedCents = computedRow.displayCents;
    }
  }

  #buildStructure(kind) {
    this.#renderedKind = kind;
    const isNote = kind === 'note';

    this.shadowRoot.innerHTML = `
      <button type="button" class="drag-handle" aria-pressed="false">
        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <circle cx="5.5" cy="3.5" r="1.3"/><circle cx="10.5" cy="3.5" r="1.3"/>
          <circle cx="5.5" cy="8" r="1.3"/><circle cx="10.5" cy="8" r="1.3"/>
          <circle cx="5.5" cy="12.5" r="1.3"/><circle cx="10.5" cy="12.5" r="1.3"/>
        </svg>
      </button>
      <span class="kb-hint" aria-hidden="true">Espacio para mover</span>
      ${isNote ? `
        <div class="note-card">
          <div class="note-preview" tabindex="0" role="button" aria-label="Nota Markdown (clic o Intro para editar)"></div>
          <textarea class="note-textarea" rows="2" placeholder="Escribe una nota en Markdown… (**negrita**, *cursiva*, # título, - lista, - [ ] tarea)" aria-label="Texto de la nota en Markdown"></textarea>
          <div class="note-edit-hint" aria-hidden="true">Markdown · Ctrl/⌘ + Intro para confirmar · Esc cancelar</div>
        </div>
      ` : `
        <div class="concept-cell">
          <button type="button" class="date-status-badge" tabindex="-1" hidden></button>
          <div class="concept-stack">
            <input type="text" class="concept-input">
            <button type="button" class="concept-date-btn" hidden></button>
          </div>
        </div>
        <div class="node-col">
          <div class="tally-rule" aria-hidden="true"></div>
          <div class="node-box">
            <span class="op-slot"></span>
            <div class="amount-cell">
              <div class="amount-stage">
                <span class="amount-display"><span class="amt-sign"></span><span class="amt-int">0</span><span class="amt-dec is-zero" aria-hidden="true">,00</span></span>
              </div>
              <span class="amt-cur">€</span>
            </div>
          </div>
        </div>
      `}
      <div class="row-actions">
        ${isNote ? '' : `
          <button type="button" class="row-action-btn date-btn" title="Asociar fecha" aria-label="Asociar fecha" aria-haspopup="dialog" aria-expanded="false">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="2.3" y="3.3" width="11.4" height="10.4" rx="2"/>
              <path d="M2.3 6.5h11.4M5.3 1.9v2.4M10.7 1.9v2.4"/>
            </svg>
          </button>
          <button type="button" class="row-action-btn highlight-btn" title="Marcar como ejecutado / resaltado" aria-label="Marcar como ejecutado" aria-pressed="false">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3.2 8.4l3 3 6.6-6.8"/>
            </svg>
          </button>
        `}
        <button type="button" class="row-action-btn dup-btn" title="Duplicar fila" aria-label="Duplicar fila">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="5.5" y="5.5" width="8" height="8" rx="1.8"/>
            <path d="M10.5 5.5V3.8A1.3 1.3 0 0 0 9.2 2.5H3.8A1.3 1.3 0 0 0 2.5 3.8v5.4a1.3 1.3 0 0 0 1.3 1.3h1.7"/>
          </svg>
        </button>
        <button type="button" class="row-action-btn delete-btn" title="Eliminar fila" aria-label="Eliminar fila">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8"/>
          </svg>
        </button>
      </div>
      ${isNote ? '' : `
        <div class="date-popover" popover="auto" role="dialog" aria-label="Fecha asociada">
          <div class="date-pop-header">
            <span class="date-pop-title">Fecha asociada</span>
            <button type="button" class="date-pop-today-btn">Hoy</button>
          </div>
          <input type="date" class="date-pop-input" aria-label="Fecha del movimiento">
          <button type="button" class="date-pop-clear-btn" hidden>Quitar fecha</button>
        </div>
      `}
    `;

    this.#bindStaticListeners(isNote);
    if (!isNote && this.#data) {
      this.#syncOperatorAndInput(this.#data);
    }
  }

  #bindStaticListeners(isNote) {
    const sr = this.shadowRoot;
    const handle = sr.querySelector('.drag-handle');

    handle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      this.dispatchEvent(new CustomEvent('row-drag-start', {
        detail: { rowId: this.rowId, pointerId: e.pointerId, clientY: e.clientY, handle },
        bubbles: true,
        composed: true,
      }));
    });

    handle.addEventListener('keydown', (e) => {
      this.dispatchEvent(new CustomEvent('row-handle-keydown', {
        detail: { rowId: this.rowId, originalEvent: e, handle },
        bubbles: true,
        composed: true,
      }));
    });

    handle.addEventListener('focus', () => {
      if (handle.matches(':focus-visible')) this.classList.add('is-handle-focused');
    });

    handle.addEventListener('blur', () => {
      this.classList.remove('is-handle-focused');
      this.dispatchEvent(new CustomEvent('row-handle-blur', {
        detail: { rowId: this.rowId, handle },
        bubbles: true,
        composed: true,
      }));
    });

    sr.querySelector('.highlight-btn')?.addEventListener('click', () => {
      store.toggleRowHighlight(this.rowId);
    });

    sr.querySelector('.dup-btn').addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('row-duplicate', {
        detail: { rowId: this.rowId },
        bubbles: true,
        composed: true,
      }));
    });

    sr.querySelector('.delete-btn').addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('row-delete', {
        detail: { rowId: this.rowId },
        bubbles: true,
        composed: true,
      }));
    });

    if (isNote) {
      this.#bindNoteListeners();
    } else {
      this.#bindConceptListeners();
      this.#bindDateListeners();
    }
  }

  #bindDateListeners() {
    const sr = this.shadowRoot;
    const dateBtn = sr.querySelector('.date-btn');
    const conceptDateBtn = sr.querySelector('.concept-date-btn');
    const badgeBtn = sr.querySelector('.date-status-badge');
    const popover = sr.querySelector('.date-popover');
    const dateInput = sr.querySelector('.date-pop-input');
    const todayBtn = sr.querySelector('.date-pop-today-btn');
    const clearBtn = sr.querySelector('.date-pop-clear-btn');

    if (!popover || !dateBtn || !dateInput) return;

    let snapOnOpen = null;
    let dateOnOpen = null;
    let didExplicitAction = false;
    let activeTriggerEl = dateBtn;
    let suppressReopenForTrigger = null;
    let openFollowAc = null;

    const positionPopoverNear = (triggerEl) => {
      const rect = triggerEl.getBoundingClientRect();
      const popW = popover.offsetWidth || 232;
      const popH = popover.offsetHeight || 128;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const left = Math.max(10, Math.min(vw - popW - 10, rect.right - popW));
      const dropUp = rect.bottom + popH + 12 > vh && rect.top > popH + 12;
      const top = dropUp ? rect.top - popH - 6 : rect.bottom + 6;

      popover.style.left = `${Math.round(left)}px`;
      popover.style.top = `${Math.round(Math.max(8, top))}px`;
    };

    for (const trig of [dateBtn, conceptDateBtn, badgeBtn]) {
      trig?.addEventListener('pointerdown', () => {
        suppressReopenForTrigger =
          popover.matches(':popover-open') && activeTriggerEl === trig ? trig : null;
      });
    }

    const openFromTrigger = (triggerEl) => {
      if (!this.#data || !isEntryType(this.#data.type)) return;
      if (suppressReopenForTrigger === triggerEl) {
        suppressReopenForTrigger = null;
        if (popover.matches(':popover-open')) popover.hidePopover();
        return;
      }
      suppressReopenForTrigger = null;
      if (popover.matches(':popover-open') && activeTriggerEl === triggerEl) {
        popover.hidePopover();
        return;
      }
      activeTriggerEl = triggerEl;
      if (!popover.matches(':popover-open')) {
        popover.showPopover();
      }
      positionPopoverNear(triggerEl);
    };

    dateBtn.addEventListener('click', () => openFromTrigger(dateBtn));
    conceptDateBtn?.addEventListener('click', () => openFromTrigger(conceptDateBtn));
    badgeBtn?.addEventListener('click', () => openFromTrigger(badgeBtn));

    popover.addEventListener('toggle', (e) => {
      const isOpen = e.newState === 'open';
      this.classList.toggle('is-date-open', isOpen);
      dateBtn.setAttribute('aria-expanded', String(isOpen));

      if (isOpen) {
        openFollowAc?.abort();
        openFollowAc = new AbortController();
        const follow = () => {
          if (popover.matches(':popover-open')) positionPopoverNear(activeTriggerEl);
        };
        window.addEventListener('scroll', follow, { passive: true, capture: true, signal: openFollowAc.signal });
        window.addEventListener('resize', follow, { passive: true, signal: openFollowAc.signal });

        snapOnOpen = store.snapshot();
        dateOnOpen = this.#data?.date ?? null;
        didExplicitAction = false;
        dateInput.value = dateOnOpen ?? '';
        clearBtn.hidden = !dateOnOpen;
        positionPopoverNear(activeTriggerEl);
        requestAnimationFrame(() => {
          dateInput.focus({ preventScroll: true });
        });
      } else {
        openFollowAc?.abort();
        openFollowAc = null;
        if (!didExplicitAction && snapOnOpen && this.#data) {
          const current = store.getRow(this.rowId)?.date ?? null;
          if (current !== dateOnOpen) {
            store.pushHistory(snapOnOpen);
            const summary = summarizeRowLabel(this.#data);
            store.announce(
              current ? `Fecha ${formatDateEs(current)} asociada a ${summary}` : `Fecha quitada de ${summary}`
            );
          }
        }
        snapOnOpen = null;
        dateOnOpen = null;
        didExplicitAction = false;
      }
    });

    dateInput.addEventListener('change', () => {
      if (!this.#data || !isEntryType(this.#data.type)) return;
      const nextDate = normalizeIsoDate(dateInput.value);
      clearBtn.hidden = !nextDate;
      store.updateRow(this.rowId, { date: nextDate }, { pulse: false });
      if (popover.matches(':popover-open')) {
        positionPopoverNear(activeTriggerEl);
      }
    });

    dateInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (popover.matches(':popover-open')) popover.hidePopover();
      }
    });

    todayBtn.addEventListener('click', () => {
      didExplicitAction = true;
      store.setRowDate(this.rowId, getTodayIsoDate(), { recordSnap: snapOnOpen });
      if (popover.matches(':popover-open')) popover.hidePopover();
    });

    clearBtn.addEventListener('click', () => {
      didExplicitAction = true;
      store.setRowDate(this.rowId, null, { recordSnap: snapOnOpen });
      if (popover.matches(':popover-open')) popover.hidePopover();
    });
  }

  #syncDateUI(computedRow, isHighlighted) {
    const dateBtn = this.shadowRoot.querySelector('.date-btn');
    const conceptDateBtn = this.shadowRoot.querySelector('.concept-date-btn');
    const badge = this.shadowRoot.querySelector('.date-status-badge');
    if (!dateBtn || !conceptDateBtn || !badge) return;

    if (!isEntryType(computedRow.type)) {
      conceptDateBtn.hidden = true;
      badge.hidden = true;
      return;
    }

    const status = computeDateStatus(computedRow.date, { completed: isHighlighted });
    if (status.kind === 'none') {
      delete dateBtn.dataset.hasDate;
      dateBtn.title = 'Asociar fecha';
      dateBtn.setAttribute('aria-label', 'Asociar fecha');
      conceptDateBtn.hidden = true;
      conceptDateBtn.textContent = '';
      delete conceptDateBtn.dataset.status;
      badge.hidden = true;
      badge.innerHTML = '';
      delete badge.dataset.badge;
      return;
    }

    dateBtn.dataset.hasDate = 'true';
    dateBtn.title = `Cambiar o quitar fecha (${status.formatted})`;
    dateBtn.setAttribute('aria-label', `Cambiar o quitar fecha (${status.formatted})`);

    conceptDateBtn.hidden = false;
    conceptDateBtn.textContent = `(${status.formatted})`;
    conceptDateBtn.dataset.status = status.kind;
    conceptDateBtn.title = `Fecha asociada: ${status.formatted} (clic para editar)`;
    conceptDateBtn.setAttribute('aria-label', `Fecha asociada ${status.formatted}. Clic para editar.`);

    if (status.kind === 'today' || status.kind === 'overdue' || status.kind === 'soon') {
      badge.hidden = false;
      badge.dataset.badge = status.kind;
      badge.innerHTML = status.kind === 'overdue' ? EXCLAMATION_SVG : '';
      if (status.kind === 'today') {
        badge.title = `Fecha de hoy (${status.formatted})`;
      } else if (status.kind === 'overdue') {
        badge.title = `Fecha vencida (${status.formatted})`;
      } else {
        const d = status.diffDays;
        badge.title = `Próxima fecha: en ${d} ${d === 1 ? 'día' : 'días'} (${status.formatted})`;
      }
    } else {
      badge.hidden = true;
      badge.innerHTML = '';
      delete badge.dataset.badge;
    }
  }

  #bindNoteListeners() {
    const noteCard = this.shadowRoot.querySelector('.note-card');
    const preview = this.shadowRoot.querySelector('.note-preview');
    const textarea = this.shadowRoot.querySelector('.note-textarea');
    let snapBeforeFocus = null;

    preview.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('a')) return;
      if (e.target instanceof HTMLInputElement && e.target.classList.contains('md-task-cb')) {
        store.pushHistory();
        const taskIdx = Number(e.target.dataset.taskIdx);
        const nextLabel = toggleMarkdownTaskAt(this.#data.label, taskIdx, e.target.checked);
        store.updateRow(this.rowId, { label: nextLabel });
        return;
      }
      this.enterNoteEditMode();
    });

    preview.addEventListener('keydown', (e) => {
      if (e.target !== preview) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.enterNoteEditMode();
      }
    });

    textarea.addEventListener('focus', () => {
      snapBeforeFocus = store.snapshot();
    });

    textarea.addEventListener('input', () => {
      this.#data.label = textarea.value;
      this.#updateHandleAriaLabel();
      store.updateRow(this.rowId, { label: textarea.value }, { persistOnly: true });
    });

    textarea.addEventListener('blur', () => {
      delete noteCard.dataset.editing;
      this.#renderNotePreview();
      if (snapBeforeFocus) {
        const prevItem = snapBeforeFocus.rows.find((x) => x.id === this.rowId);
        if (prevItem && prevItem.label !== this.#data.label) {
          store.pushHistory(snapBeforeFocus);
        }
      }
      snapBeforeFocus = null;
      store.persist();
    });

    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        textarea.blur();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (snapBeforeFocus) {
          const prevItem = snapBeforeFocus.rows.find((x) => x.id === this.rowId);
          if (prevItem) {
            this.#data.label = prevItem.label;
            textarea.value = prevItem.label;
            store.updateRow(this.rowId, { label: prevItem.label }, { persistOnly: true });
            this.#updateHandleAriaLabel();
          }
        }
        snapBeforeFocus = null;
        textarea.blur();
      }
    });
  }

  #bindConceptListeners() {
    const conceptInput = this.shadowRoot.querySelector('.concept-input');
    let snapBeforeFocus = null;

    conceptInput.addEventListener('focus', () => {
      snapBeforeFocus = store.snapshot();
    });

    conceptInput.addEventListener('input', () => {
      this.#data.label = conceptInput.value;
      this.#updateHandleAriaLabel();
      const amountInp = this.shadowRoot.querySelector('.amount-input');
      if (amountInp) {
        amountInp.setAttribute('aria-label', `Importe en euros (${this.#data.label || typeNameEs(this.#data.type)})`);
      }
      store.updateRow(this.rowId, { label: conceptInput.value }, { persistOnly: true });
    });

    conceptInput.addEventListener('blur', () => {
      if (snapBeforeFocus) {
        const prevItem = snapBeforeFocus.rows.find((x) => x.id === this.rowId);
        if (prevItem && prevItem.label !== this.#data.label) {
          store.pushHistory(snapBeforeFocus);
        }
      }
      snapBeforeFocus = null;
    });

    conceptInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.altKey) {
        e.preventDefault();
        const amountInp = this.shadowRoot.querySelector('.amount-input');
        if (amountInp) {
          amountInp.focus();
          amountInp.select();
        } else {
          conceptInput.blur();
        }
      } else if (e.key === 'Escape') {
        if (snapBeforeFocus) {
          const prevItem = snapBeforeFocus.rows.find((x) => x.id === this.rowId);
          if (prevItem) {
            this.#data.label = prevItem.label;
            conceptInput.value = prevItem.label;
            store.updateRow(this.rowId, { label: prevItem.label }, { persistOnly: true });
            this.#updateHandleAriaLabel();
          }
        }
        snapBeforeFocus = null;
        conceptInput.blur();
      }
    });
  }

  #syncOperatorAndInput(data) {
    const nodeBox = this.shadowRoot.querySelector('.node-box');
    const oldOp = nodeBox.querySelector('.op-btn, .op-static, .op-slot');
    const meta = operatorMetaForType(data.type);

    if (meta) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'op-btn';
      btn.textContent = meta.symbol;
      btn.title = meta.title;
      btn.setAttribute('aria-label', meta.title);
      btn.addEventListener('click', () => {
        store.cycleRowType(this.rowId);
        requestAnimationFrame(() => {
          this.shadowRoot.querySelector('.op-btn')?.focus({ preventScroll: true });
        });
      });
      oldOp?.replaceWith(btn);
    } else {
      const span = document.createElement('span');
      span.className = 'op-static';
      span.setAttribute('aria-hidden', 'true');
      span.textContent = data.type === 'balance' ? '==' : '=';
      oldOp?.replaceWith(span);
    }

    const nodeCol = this.shadowRoot.querySelector('.node-col');
    const amountStage = this.shadowRoot.querySelector('.amount-stage');
    const existingInput = amountStage.querySelector('.amount-input');
    const existingDelta = nodeCol.querySelector('.delta-pill');

    if (isEntryType(data.type)) {
      existingDelta?.remove();
      if (!existingInput) {
        const inp = document.createElement('input');
        inp.type = 'text';
        inp.inputMode = 'decimal';
        inp.className = 'amount-input';
        inp.placeholder = '0';
        inp.value = formatCentsForInput(data.cents);
        amountStage.append(inp);
        this.#bindAmountInputListeners(inp);
      }
    } else {
      existingInput?.remove();
      if (!existingDelta) {
        const deltaPill = document.createElement('span');
        deltaPill.className = 'delta-pill';
        deltaPill.setAttribute('aria-hidden', 'true');
        nodeCol.append(deltaPill);
      }
    }
  }

  #bindAmountInputListeners(amountInput) {
    let snapBeforeEdit = null;
    let originalCents = 0;
    let originalType = 'income';

    amountInput.addEventListener('focus', () => {
      snapBeforeEdit = store.snapshot();
      originalCents = this.#data.cents;
      originalType = this.#data.type;
      amountInput.value = formatCentsForInput(this.#data.cents);
      requestAnimationFrame(() => amountInput.select());
    });

    amountInput.addEventListener('input', () => {
      const parsed = parseUserAmount(amountInput.value);
      if (!parsed.valid) return;

      const patch = { cents: parsed.cents };
      if (parsed.explicitSign === '-' && this.#data.type !== 'expense') {
        patch.type = 'expense';
      } else if (parsed.explicitSign === '+' && this.#data.type !== 'income') {
        patch.type = 'income';
      }
      store.updateRow(this.rowId, patch, { pulse: false });
    });

    amountInput.addEventListener('blur', () => {
      const parsed = parseUserAmount(amountInput.value);
      const nextCents = parsed.valid ? parsed.cents : originalCents;
      const changed = nextCents !== originalCents || this.#data.type !== originalType;
      amountInput.value = formatCentsForInput(nextCents);

      store.updateRow(this.rowId, { cents: nextCents }, {
        recordSnap: changed ? snapBeforeEdit : null,
        pulse: true,
      });
      snapBeforeEdit = null;
    });

    amountInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.altKey) {
        e.preventDefault();
        if (e.shiftKey) {
          const nextType = this.#data.type;
          amountInput.blur();
          this.dispatchEvent(new CustomEvent('row-insert-after', {
            detail: { rowId: this.rowId, type: nextType },
            bubbles: true,
            composed: true,
          }));
        } else {
          amountInput.blur();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        snapBeforeEdit = null;
        store.updateRow(this.rowId, { cents: originalCents, type: originalType }, { pulse: false });
        amountInput.blur();
      }
    });
  }

  #renderAmountDisplay(cents, showNegativeSign) {
    const display = this.shadowRoot.querySelector('.amount-display');
    if (!display) return;
    const { signStr, intStr, decStr, isZeroDec } = splitCentsParts(cents, showNegativeSign);
    display.querySelector('.amt-sign').textContent = signStr;
    display.querySelector('.amt-int').textContent = intStr;
    const decEl = display.querySelector('.amt-dec');
    decEl.textContent = decStr;
    decEl.classList.toggle('is-zero', isZeroDec);
    if (isZeroDec) decEl.setAttribute('aria-hidden', 'true');
    else decEl.removeAttribute('aria-hidden');
  }

  #renderNotePreview() {
    const noteCard = this.shadowRoot.querySelector('.note-card');
    const preview = this.shadowRoot.querySelector('.note-preview');
    if (!noteCard || !preview) return;
    const trimmed = (this.#data?.label || '').trim();
    noteCard.dataset.empty = String(!trimmed);
    preview.innerHTML = trimmed
      ? renderMarkdownSafe(this.#data.label)
      : '<span class="note-placeholder">Haz clic para escribir una nota en Markdown…</span>';
  }

  #updateHandleAriaLabel() {
    const handle = this.shadowRoot.querySelector('.drag-handle');
    if (handle && this.#data) {
      handle.setAttribute('aria-label', `Reordenar ${summarizeRowLabel(this.#data)}`);
    }
  }

  #startDeferredMouseDrag(e) {
    const startX = e.clientX;
    const startY = e.clientY;
    const pid = e.pointerId;
    const ac = new AbortController();

    document.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== pid) return;
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) >= 5) {
        ac.abort();
        if (this.shadowRoot.activeElement instanceof HTMLElement) {
          this.shadowRoot.activeElement.blur();
        }
        this.dispatchEvent(new CustomEvent('row-drag-start', {
          detail: { rowId: this.rowId, pointerId: pid, clientY: ev.clientY, handle: this.dragHandle },
          bubbles: true,
          composed: true,
        }));
      }
    }, { signal: ac.signal });

    document.addEventListener('pointerup', () => ac.abort(), { signal: ac.signal });
    document.addEventListener('pointercancel', () => ac.abort(), { signal: ac.signal });
  }
}

customElements.define('spender-row', SpenderRow);
