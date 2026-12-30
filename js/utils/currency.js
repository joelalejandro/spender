/**
 * Currency formatting and safe arithmetic expression parser for Spender.
 * Supports Spanish/international decimals (5.490,95 | 5,490.95 | 5490,95)
 * and inline expressions (+ - * /) without eval().
 */

export function splitCentsParts(cents, includeNegativeSign = false) {
  const isNeg = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const euros = Math.floor(abs / 100);
  const rem = abs % 100;
  return {
    isNeg,
    signStr: includeNegativeSign && isNeg ? '−' : '',
    intStr: String(euros),
    decStr: ',' + String(rem).padStart(2, '0'),
    isZeroDec: rem === 0,
  };
}

export function formatCentsPlain(cents, forceDecimals = false) {
  const { isNeg, intStr, decStr, isZeroDec } = splitCentsParts(cents, true);
  const num = isZeroDec && !forceDecimals ? intStr : intStr + decStr;
  return (isNeg ? '−' : '') + num + ' €';
}

export function formatCentsForInput(cents) {
  const abs = Math.abs(Math.round(cents));
  if (abs === 0) return '';
  const euros = Math.floor(abs / 100);
  const rem = abs % 100;
  return rem === 0 ? String(euros) : `${euros},${String(rem).padStart(2, '0')}`;
}

export function parseUserAmount(raw) {
  if (typeof raw !== 'string') return { cents: 0, explicitSign: null, valid: false };
  let cleaned = raw.replace(/[€$\s\u00A0]/g, '').replace(/−/g, '-');
  if (!cleaned) return { cents: 0, explicitSign: null, valid: true };

  let explicitSign = null;
  if (cleaned.startsWith('+') && !/[+\-*/]/.test(cleaned.slice(1))) {
    explicitSign = '+';
    cleaned = cleaned.slice(1);
  } else if (cleaned.startsWith('-') && !/[+\-*/]/.test(cleaned.slice(1))) {
    explicitSign = '-';
    cleaned = cleaned.slice(1);
  }

  const normalizeToken = (tok) => {
    let s = tok.trim();
    if (!s) return NaN;
    const hasComma = s.includes(',');
    const hasDot = s.includes('.');
    if (hasComma && hasDot) {
      s = s.lastIndexOf(',') > s.lastIndexOf('.')
        ? s.replace(/\./g, '').replace(',', '.')
        : s.replace(/,/g, '');
    } else if (hasComma) {
      const parts = s.split(',');
      s = parts.length > 2
        ? parts.slice(0, -1).join('') + '.' + parts.at(-1)
        : s.replace(',', '.');
    } else if (hasDot) {
      const parts = s.split('.');
      if (parts.length > 2) s = parts.join('');
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  };

  const value = evaluateSimpleExpression(cleaned, normalizeToken);
  if (!Number.isFinite(value)) {
    return { cents: 0, explicitSign: null, valid: false };
  }

  if (value < 0 && explicitSign === null) {
    explicitSign = '-';
  }

  return {
    cents: Math.round(Math.abs(value) * 100),
    explicitSign,
    valid: true,
  };
}

function evaluateSimpleExpression(expr, parseNum) {
  const tokens = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];
    if ('+-*/'.includes(ch)) {
      if ((ch === '+' || ch === '-') && (tokens.length === 0 || typeof tokens.at(-1) === 'string')) {
        let numStr = ch;
        i++;
        while (i < expr.length && /[0-9.,]/.test(expr[i])) {
          numStr += expr[i++];
        }
        const n = parseNum(numStr.slice(1));
        if (Number.isNaN(n)) return NaN;
        tokens.push(ch === '-' ? -n : n);
        continue;
      }
      tokens.push(ch);
      i++;
    } else if (/[0-9.,]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.,]/.test(expr[i])) {
        numStr += expr[i++];
      }
      const n = parseNum(numStr);
      if (Number.isNaN(n)) return NaN;
      tokens.push(n);
    } else {
      return NaN;
    }
  }

  if (tokens.length === 0 || typeof tokens.at(-1) === 'string') return NaN;

  // Pass 1: * and /
  const addQueue = [tokens[0]];
  for (let j = 1; j < tokens.length; j += 2) {
    const op = tokens[j];
    const next = tokens[j + 1];
    if (typeof next !== 'number') return NaN;
    if (op === '*') {
      addQueue[addQueue.length - 1] *= next;
    } else if (op === '/') {
      if (next === 0) return NaN;
      addQueue[addQueue.length - 1] /= next;
    } else {
      addQueue.push(op, next);
    }
  }

  // Pass 2: + and -
  let acc = addQueue[0];
  for (let j = 1; j < addQueue.length; j += 2) {
    const op = addQueue[j];
    const next = addQueue[j + 1];
    acc = op === '+' ? acc + next : acc - next;
  }
  return acc;
}
