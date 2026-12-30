/**
 * Self-contained XSS-safe Markdown renderer supporting headings, bold, italic,
 * strikethrough, inline & fenced code, links, blockquotes, rules, lists & task checkboxes.
 */

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeLinkUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  return /^(https?:\/\/|mailto:|#|\/)/i.test(trimmed) ? escapeHtml(trimmed) : null;
}

export function renderMarkdownSafe(markdownText) {
  const normalized = String(markdownText || '').replace(/\r\n?/g, '\n');
  const codeBlocks = [];

  const withoutFences = normalized.replace(/```[^\n]*\n([\s\S]*?)```/g, (_, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre class="md-pre"><code>${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`);
    return `\x00CODEBLOCK_${idx}\x00`;
  });

  const renderInline = (text) => {
    const tokens = [];
    const stash = (html) => {
      const id = tokens.length;
      tokens.push(html);
      return `\x00TOK_${id}\x00`;
    };

    let s = text.replace(/`([^`\n]+)`/g, (_, code) =>
      stash(`<code class="md-code">${escapeHtml(code)}</code>`)
    );

    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const safeHref = sanitizeLinkUrl(url);
      const safeLabel = escapeHtml(label);
      if (!safeHref) return safeLabel;
      return stash(`<a class="md-link" href="${safeHref}" target="_blank" rel="noopener noreferrer">${safeLabel}</a>`);
    });

    s = escapeHtml(s);
    s = s.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__(.+?)__/g, '<strong>$1</strong>');
    s = s.replace(/~~(.+?)~~/g, '<del>$1</del>');
    s = s.replace(/\*(?!\s)(.+?)(?<!\s)\*/g, '<em>$1</em>');
    s = s.replace(/(?<![\w])_(?!\s)(.+?)(?<!\s)_(?![\w])/g, '<em>$1</em>');

    return s.replace(/\x00TOK_(\d+)\x00/g, (_, i) => tokens[Number(i)] ?? '');
  };

  const lines = withoutFences.split('\n');
  const out = [];
  let paraLines = [];
  let quoteLines = [];
  let listType = null;
  let listItems = [];
  let taskCounter = 0;

  const flushPara = () => {
    if (paraLines.length > 0) {
      out.push(`<p class="md-p">${paraLines.map(renderInline).join('<br>')}</p>`);
      paraLines = [];
    }
  };
  const flushQuote = () => {
    if (quoteLines.length > 0) {
      out.push(`<blockquote class="md-quote">${quoteLines.map(renderInline).join('<br>')}</blockquote>`);
      quoteLines = [];
    }
  };
  const flushList = () => {
    if (listType && listItems.length > 0) {
      out.push(`<${listType} class="md-${listType}">${listItems.join('')}</${listType}>`);
    }
    listType = null;
    listItems = [];
  };
  const flushAll = () => {
    flushPara();
    flushQuote();
    flushList();
  };

  for (const line of lines) {
    const codeMatch = /^\x00CODEBLOCK_(\d+)\x00$/.exec(line.trim());
    if (codeMatch) {
      flushAll();
      out.push(codeBlocks[Number(codeMatch[1])] ?? '');
      continue;
    }

    if (!line.trim()) {
      flushAll();
      continue;
    }

    if (/^(?:---+|\*{3,}|_{3,})\s*$/.test(line.trim())) {
      flushAll();
      out.push('<hr class="md-hr">');
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(line);
    if (headingMatch) {
      flushAll();
      const level = headingMatch[1].length;
      const tag = `h${Math.min(6, level + 2)}`;
      out.push(`<${tag} class="md-h${level}">${renderInline(headingMatch[2])}</${tag}>`);
      continue;
    }

    const quoteMatch = /^>\s?(.*)$/.exec(line);
    if (quoteMatch) {
      flushPara();
      flushList();
      quoteLines.push(quoteMatch[1]);
      continue;
    }

    const ulMatch = /^\s*[-*+]\s+(?:\[([ xX])\]\s+)?(.+)$/.exec(line);
    if (ulMatch) {
      flushPara();
      flushQuote();
      if (listType && listType !== 'ul') flushList();
      listType = 'ul';
      if (ulMatch[1] !== undefined) {
        const checked = ulMatch[1].toLowerCase() === 'x';
        const idx = taskCounter++;
        listItems.push(
          `<li class="md-task-item"><label class="md-task-label"><input type="checkbox" class="md-task-cb" data-task-idx="${idx}"${checked ? ' checked' : ''}><span>${renderInline(ulMatch[2])}</span></label></li>`
        );
      } else {
        listItems.push(`<li>${renderInline(ulMatch[2])}</li>`);
      }
      continue;
    }

    const olMatch = /^\s*\d+\.\s+(.+)$/.exec(line);
    if (olMatch) {
      flushPara();
      flushQuote();
      if (listType && listType !== 'ol') flushList();
      listType = 'ol';
      listItems.push(`<li>${renderInline(olMatch[1])}</li>`);
      continue;
    }

    flushQuote();
    flushList();
    paraLines.push(line);
  }

  flushAll();
  return out.join('');
}

export function toggleMarkdownTaskAt(markdownText, targetTaskIdx, checked) {
  let currentIdx = 0;
  return String(markdownText || '').replace(/^(\s*[-*+]\s+\[)([ xX])(\]\s+)/gm, (full, pre, _state, post) => {
    if (currentIdx++ === targetTaskIdx) {
      return `${pre}${checked ? 'x' : ' '}${post}`;
    }
    return full;
  });
}
