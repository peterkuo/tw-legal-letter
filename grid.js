'use strict';

// Pure deterministic 20x10 grid pagination & fee reference engine for
// Taiwan Post Certified Legal Letters (中華郵政存證信函).
// Zero DOM or network dependencies.

const GRID_COLS = 20;
const GRID_ROWS = 10;
const CELLS_PER_PAGE = GRID_COLS * GRID_ROWS;
const ROW_LABELS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

// Chunghwa Post Postal Operating Rules reference constants (NT$).
const FEE_RULES = Object.freeze({
  firstPage: 50,
  extraPage: 30,
  copyMultiplier: 0.5,
  attachmentPerSheet: 30,
  maxEditsPerPage: 20,
  retentionYears: 3
});

const PUNCT_MAP = Object.freeze({
  ',': '，',
  ';': '；',
  ':': '：',
  '?': '？',
  '!': '！',
  '(': '（',
  ')': '）',
  '[': '「',
  ']': '」',
  '{': '｛',
  '}': '｝',
  '<': '＜',
  '>': '＞',
  '/': '／',
  '\\': '＼',
  '+': '＋',
  '-': '－',
  '=': '＝',
  '_': '＿',
  '@': '＠',
  '#': '＃',
  '$': '＄',
  '%': '％',
  '&': '＆',
  '*': '＊',
  '~': '～',
  '"': '＂',
  "'": '＇'
});

function createEmptyPage() {
  return Array.from({ length: GRID_ROWS }, () => Array(GRID_COLS).fill(''));
}

function splitGraphemes(text) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('zh-TW', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), item => item.segment);
  }
  return Array.from(text);
}

function toFullWidthChar(ch, prevChar, nextChar) {
  if (ch === ' ') return '\u3000';
  if (ch === '.') {
    const betweenDigits = /\d/.test(prevChar || '') && /\d/.test(nextChar || '');
    return betweenDigits ? '．' : '。';
  }
  if (Object.hasOwn(PUNCT_MAP, ch)) return PUNCT_MAP[ch];
  const code = ch.charCodeAt(0);
  if (code >= 0x21 && code <= 0x7e) {
    return String.fromCharCode(code + 0xfee0);
  }
  return ch;
}

function normalizeBodyText(rawText, autoFullWidth = true) {
  const clean = String(rawText ?? '')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .replaceAll('\t', autoFullWidth ? '\u3000\u3000' : '  ');
  if (!autoFullWidth) return clean;
  const chars = Array.from(clean);
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '\n') {
      out += '\n';
      continue;
    }
    out += toFullWidthChar(ch, chars[i - 1], chars[i + 1]);
  }
  return out;
}

function countNonSpaceChars(text) {
  let count = 0;
  for (const ch of splitGraphemes(text)) {
    if (!/^[\s\u3000]+$/.test(ch)) count++;
  }
  return count;
}

function paginateLetter(rawText, options = {}) {
  const autoFullWidth = options.autoFullWidth !== false;
  const normalized = normalizeBodyText(rawText, autoFullWidth);
  const trimmed = normalized.replace(/\n+$/, '');

  if (!trimmed) {
    return {
      pages: [createEmptyPage()],
      totalPages: 1,
      charCount: 0,
      cellCount: 0,
      normalizedText: ''
    };
  }

  const lines = trimmed.split('\n');
  const pages = [createEmptyPage()];
  let pageIdx = 0;
  let row = 0;
  let col = 0;
  let cellCount = 0;
  let charCount = 0;
  let pendingNewPage = false;

  const ensurePage = () => {
    if (pendingNewPage || row >= GRID_ROWS) {
      pages.push(createEmptyPage());
      pageIdx = pages.length - 1;
      row = 0;
      col = 0;
      pendingNewPage = false;
    }
  };

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const graphemes = splitGraphemes(line);

    if (graphemes.length > 0) {
      for (const g of graphemes) {
        if (col >= GRID_COLS) {
          col = 0;
          row++;
        }
        if (row >= GRID_ROWS) {
          pendingNewPage = true;
        }
        ensurePage();
        pages[pageIdx][row][col] = g;
        col++;
        cellCount++;
        if (!/^[\s\u3000]+$/.test(g)) charCount++;
      }
    }

    if (lineIdx < lines.length - 1) {
      row++;
      col = 0;
      if (row >= GRID_ROWS) {
        pendingNewPage = true;
      }
    }
  }

  return {
    pages,
    totalPages: pages.length,
    charCount,
    cellCount,
    normalizedText: trimmed
  };
}

function calculateCopiesAndFees({ pages = 1, recipientsCount = 1, copyRecipientsCount = 0, attachmentsCount = 0 } = {}) {
  const safePages = Math.max(1, Math.floor(Number(pages) || 1));
  const safeRecipients = Math.max(1, Math.floor(Number(recipientsCount) || 1));
  const safeCopies = Math.max(0, Math.floor(Number(copyRecipientsCount) || 0));
  const safeAttachments = Math.max(0, Math.floor(Number(attachmentsCount) || 0));

  const totalCopies = 2 + safeRecipients + safeCopies;
  const extraCopies = Math.max(0, totalCopies - 3);
  const baseFee = FEE_RULES.firstPage + Math.max(0, safePages - 1) * FEE_RULES.extraPage;
  const perExtraCopy = Math.round(baseFee * FEE_RULES.copyMultiplier);
  const extraCopyFee = extraCopies * perExtraCopy;
  const attachmentFee = safeAttachments * FEE_RULES.attachmentPerSheet;
  const totalCertFee = baseFee + extraCopyFee + attachmentFee;

  return {
    totalCopies,
    extraCopies,
    baseFee,
    extraCopyFee,
    attachmentFee,
    totalCertFee
  };
}

function buildCopyDescriptors(recipients = [], copyRecipients = []) {
  const cleanRecipients = recipients.length ? recipients : [{ name: '', address: '' }];
  const list = [];
  cleanRecipients.forEach((rec, idx) => {
    const labelName = (rec?.name || '').trim();
    const tag = cleanRecipients.length > 1 ? ` #${idx + 1}` : '';
    list.push({
      kind: 'original',
      badgeZh: labelName ? `正本（寄交收件人${tag}：${labelName}）` : `正本（寄交收件人${tag}）`,
      badgeEn: labelName ? `Original — Recipient${tag}: ${labelName}` : `Original — Recipient${tag}`
    });
  });
  copyRecipients.forEach((cc, idx) => {
    const labelName = (cc?.name || '').trim();
    const tag = copyRecipients.length > 1 ? ` #${idx + 1}` : '';
    list.push({
      kind: 'cc',
      badgeZh: labelName ? `副本（寄交副本收件人${tag}：${labelName}）` : `副本（寄交副本收件人${tag}）`,
      badgeEn: labelName ? `Copy — CC${tag}: ${labelName}` : `Copy — CC${tag}`
    });
  });
  list.push({
    kind: 'sender',
    badgeZh: '副本（寄件人留存）',
    badgeEn: 'Copy — Sender Retention'
  });
  list.push({
    kind: 'post',
    badgeZh: '副本（郵局存查）',
    badgeEn: 'Copy — Post Office Archive'
  });
  return list;
}

function formatRocDate(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  return {
    rocYear: String(d.getFullYear() - 1911),
    month: String(d.getMonth() + 1),
    day: String(d.getDate())
  };
}

if (typeof module !== 'undefined') {
  module.exports = {
    GRID_COLS,
    GRID_ROWS,
    CELLS_PER_PAGE,
    ROW_LABELS,
    FEE_RULES,
    splitGraphemes,
    toFullWidthChar,
    normalizeBodyText,
    countNonSpaceChars,
    paginateLetter,
    calculateCopiesAndFees,
    buildCopyDescriptors,
    formatRocDate
  };
}
