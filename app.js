'use strict';

const el = id => document.getElementById(id);
const LANG_KEY = 'tw-legal-letter.language';
const DRAFT_KEY = 'tw-legal-letter.draft.v1';
const PREFS_KEY = 'tw-legal-letter.prefs.v1';

const languageSelect = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastMessage = el('toastMessage');
const toastAction = el('toastAction');
const workspace = document.querySelector('.workspace');

let toastTimer = 0;
let undoSnapshot = null;
let currentPage = 0;
let activeLang = 'en';

function createDefaultDraft() {
  const today = formatRocDate();
  return {
    schemaVersion: 1,
    sender: { name: '', address: '' },
    recipients: [{ name: '', address: '' }],
    copyRecipients: [],
    rocYear: today.rocYear,
    rocMonth: today.month,
    rocDay: today.day,
    body: ''
  };
}

function createDefaultPrefs() {
  return {
    schemaVersion: 1,
    autoFullWidth: true,
    redGrid: true
  };
}

function safeReadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function loadDraft() {
  const defaults = createDefaultDraft();
  const saved = safeReadJson(DRAFT_KEY, null);
  if (!saved) return defaults;
  const recipients = Array.isArray(saved.recipients) && saved.recipients.length
    ? saved.recipients.slice(0, 10).map(r => ({
        name: String(r?.name ?? ''),
        address: String(r?.address ?? '')
      }))
    : defaults.recipients;
  const copyRecipients = Array.isArray(saved.copyRecipients)
    ? saved.copyRecipients.slice(0, 10).map(c => ({
        name: String(c?.name ?? ''),
        address: String(c?.address ?? '')
      }))
    : [];
  return {
    schemaVersion: 1,
    sender: {
      name: String(saved.sender?.name ?? ''),
      address: String(saved.sender?.address ?? '')
    },
    recipients,
    copyRecipients,
    rocYear: String(saved.rocYear ?? defaults.rocYear),
    rocMonth: String(saved.rocMonth ?? defaults.rocMonth),
    rocDay: String(saved.rocDay ?? defaults.rocDay),
    body: String(saved.body ?? '')
  };
}

function loadPrefs() {
  const defaults = createDefaultPrefs();
  const saved = safeReadJson(PREFS_KEY, null);
  if (!saved) return defaults;
  return {
    schemaVersion: 1,
    autoFullWidth: saved.autoFullWidth !== false,
    redGrid: saved.redGrid !== false
  };
}

let draft = loadDraft();
let prefs = loadPrefs();
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}

function showToast(message, durationMs = 1800, actionLabel = '', onAction = null) {
  if (!toast || !toastMessage || !toastAction) return;
  clearTimeout(toastTimer);
  toastMessage.textContent = String(message ?? '');
  if (actionLabel && typeof onAction === 'function') {
    toastAction.textContent = actionLabel;
    toastAction.hidden = false;
    toastAction.onclick = () => {
      onAction();
      hideToast();
    };
  } else {
    toastAction.hidden = true;
    toastAction.onclick = null;
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(hideToast, durationMs);
}

function hideToast() {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.classList.remove('show');
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}

function renderBoldText(node, markdownText) {
  node.replaceChildren();
  const parts = String(markdownText ?? '').split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      node.append(strong);
    } else if (part) {
      node.append(document.createTextNode(part));
    }
  }
}

function formatTemplate(templateStr, vars) {
  let out = String(templateStr ?? '');
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll('{' + k + '}', String(v));
  }
  return out;
}

function buildPartyInputRows(container, items, kind) {
  const t = messages[activeLang];
  container.replaceChildren();
  items.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'party-row';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.autocomplete = 'off';
    nameInput.placeholder = t.namePlaceholder;
    nameInput.value = item.name;
    nameInput.setAttribute('aria-label', `${kind === 'recipient' ? t.recipientLabel : t.copyLabel} ${idx + 1} ${t.namePlaceholder}`);
    nameInput.oninput = () => {
      items[idx].name = nameInput.value;
      saveAndRender(false);
    };

    const addrInput = document.createElement('input');
    addrInput.type = 'text';
    addrInput.autocomplete = 'off';
    addrInput.placeholder = t.addrPlaceholder;
    addrInput.value = item.address;
    addrInput.setAttribute('aria-label', `${kind === 'recipient' ? t.recipientLabel : t.copyLabel} ${idx + 1} ${t.addrPlaceholder}`);
    addrInput.oninput = () => {
      items[idx].address = addrInput.value;
      saveAndRender(false);
    };

    row.append(nameInput, addrInput);

    if (kind === 'copy' || items.length > 1) {
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'mini-btn danger-ghost';
      removeBtn.textContent = t.removeParty;
      removeBtn.onclick = () => {
        items.splice(idx, 1);
        renderParties();
        saveAndRender(true);
      };
      row.append(removeBtn);
    }

    container.append(row);
  });
}

function renderParties() {
  el('senderName').value = draft.sender.name;
  el('senderAddress').value = draft.sender.address;
  el('rocYear').value = draft.rocYear;
  el('rocMonth').value = draft.rocMonth;
  el('rocDay').value = draft.rocDay;
  el('letterBody').value = draft.body;
  buildPartyInputRows(el('recipientsList'), draft.recipients, 'recipient');
  buildPartyInputRows(el('copiesList'), draft.copyRecipients, 'copy');
}

function createSheetElement({ pageGrid, pageIndex, totalPages, copyBadge }) {
  const sheet = document.createElement('article');
  sheet.className = 'sheet';

  const header = document.createElement('div');
  header.className = 'sheet-header';
  const title = document.createElement('span');
  title.className = 'sheet-title';
  title.textContent = '郵局存證信函用紙';
  header.append(title);

  if (copyBadge) {
    const badge = document.createElement('span');
    badge.className = 'sheet-copy-badge';
    badge.textContent = copyBadge;
    header.append(badge);
  }

  const pageNum = document.createElement('span');
  pageNum.className = 'sheet-page-num';
  pageNum.textContent = `第 ${pageIndex + 1} 頁 ／ 共 ${totalPages} 頁`;
  header.append(pageNum);
  sheet.append(header);

  // Party header table (full on Page 1, compact summary on continuation pages)
  const partyTable = document.createElement('table');
  partyTable.className = 'party-table';
  const partyBody = document.createElement('tbody');

  const addPartyRow = (label, text) => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = label;
    const td = document.createElement('td');
    td.textContent = text || '　';
    tr.append(th, td);
    partyBody.append(tr);
  };

  const formatPartyLine = p => [p?.name?.trim(), p?.address?.trim()].filter(Boolean).join('　');

  if (pageIndex === 0) {
    addPartyRow('寄件人', formatPartyLine(draft.sender));
    draft.recipients.forEach((r, idx) => {
      const label = draft.recipients.length > 1 ? `收件人 ${idx + 1}` : '收件人';
      addPartyRow(label, formatPartyLine(r));
    });
    if (draft.copyRecipients.length > 0) {
      const ccLines = draft.copyRecipients
        .map((c, idx) => (draft.copyRecipients.length > 1 ? `(${idx + 1}) ` : '') + formatPartyLine(c))
        .filter(Boolean)
        .join('；');
      addPartyRow('副本收件人', ccLines);
    }
  } else {
    const recSummary = draft.recipients.map(r => r.name.trim()).filter(Boolean).join('、');
    addPartyRow('續頁', `寄件人：${draft.sender.name.trim() || '—'}　｜　收件人：${recSummary || '—'}`);
  }

  partyTable.append(partyBody);
  sheet.append(partyTable);

  // 20x10 Grid table
  const gridTable = document.createElement('table');
  gridTable.className = 'grid-table';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  const corner = document.createElement('th');
  corner.textContent = '行＼格';
  headRow.append(corner);
  for (let c = 1; c <= GRID_COLS; c++) {
    const th = document.createElement('th');
    th.textContent = String(c);
    headRow.append(th);
  }
  thead.append(headRow);
  gridTable.append(thead);

  const tbody = document.createElement('tbody');
  for (let r = 0; r < GRID_ROWS; r++) {
    const tr = document.createElement('tr');
    const rHead = document.createElement('th');
    rHead.scope = 'row';
    rHead.textContent = ROW_LABELS[r];
    tr.append(rHead);
    for (let c = 0; c < GRID_COLS; c++) {
      const td = document.createElement('td');
      const ch = pageGrid[r][c];
      td.textContent = ch || '';
      tr.append(td);
    }
    tbody.append(tr);
  }
  gridTable.append(tbody);
  sheet.append(gridTable);

  // Footer
  const footer = document.createElement('div');
  footer.className = 'sheet-footer';
  if (pageIndex === totalPages - 1) {
    const signRow = document.createElement('div');
    signRow.className = 'sheet-sign-row';
    const dateSpan = document.createElement('span');
    dateSpan.textContent = `中華民國 ${draft.rocYear || '___'} 年 ${draft.rocMonth || '__'} 月 ${draft.rocDay || '__'} 日`;
    const sealSpan = document.createElement('span');
    sealSpan.textContent = '寄件人簽名或蓋章：________________';
    signRow.append(dateSpan, sealSpan);
    footer.append(signRow);
  }
  const editNote = document.createElement('div');
  editNote.className = 'sheet-edit-note';
  editNote.textContent = '備註：本頁如有增刪塗改，應由寄件人於該處及備註欄註明頁行格數與字數並蓋章（每頁不得逾 20 字）。';
  footer.append(editNote);
  sheet.append(footer);

  return sheet;
}

function renderPreviewAndStats() {
  const t = messages[activeLang];
  const result = paginateLetter(draft.body, { autoFullWidth: prefs.autoFullWidth });
  const feeInfo = calculateCopiesAndFees({
    pages: result.totalPages,
    recipientsCount: draft.recipients.length,
    copyRecipientsCount: draft.copyRecipients.length
  });

  el('statChars').textContent = String(result.charCount);
  el('statPages').textContent = String(result.totalPages);
  el('statCopies').textContent = String(feeInfo.totalCopies);
  el('statFee').textContent = `NT$ ${feeInfo.totalCertFee}`;

  el('printAll').textContent = formatTemplate(t.printAll, { count: feeInfo.totalCopies });

  if (currentPage >= result.totalPages) currentPage = result.totalPages - 1;
  if (currentPage < 0) currentPage = 0;

  el('pageIndicator').textContent = formatTemplate(t.pageOf, {
    current: currentPage + 1,
    total: result.totalPages
  });
  el('prevPage').disabled = currentPage <= 0;
  el('nextPage').disabled = currentPage >= result.totalPages - 1;

  const previewFrame = el('sheetPreview');
  previewFrame.dataset.gridStyle = prefs.redGrid ? 'red' : 'black';
  previewFrame.replaceChildren(
    createSheetElement({
      pageGrid: result.pages[currentPage],
      pageIndex: currentPage,
      totalPages: result.totalPages,
      copyBadge: '正本（寄交收件人）'
    })
  );

  return { result, feeInfo };
}

function saveAndRender(shouldRenderParties = false) {
  safeWriteJson(DRAFT_KEY, draft);
  if (shouldRenderParties) renderParties();
  renderPreviewAndStats();
}

function translate() {
  const code = choice || detectLanguage(navigator.languages, navigator.language);
  activeLang = code;
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle;

  languageSelect.options[0].textContent = t.auto;
  languageSelect.value = choice || 'auto';

  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  el('prevPage').setAttribute('aria-label', t.prevPage);
  el('nextPage').setAttribute('aria-label', t.nextPage);

  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  for (const node of document.querySelectorAll('[data-ph]')) {
    const key = node.dataset.ph;
    if (Object.hasOwn(t, key)) node.setAttribute('placeholder', t[key]);
  }
  for (const node of document.querySelectorAll('[data-guide]')) {
    const key = node.dataset.guide;
    if (Object.hasOwn(t, key)) renderBoldText(node, t[key]);
  }

  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'tw-legal-letter', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }

  renderParties();
  renderPreviewAndStats();
}

function buildPrintSheets(singleDraftOnly) {
  const { result } = renderPreviewAndStats();
  const printArea = el('printArea');
  printArea.dataset.gridStyle = prefs.redGrid ? 'red' : 'black';
  printArea.replaceChildren();

  const descriptors = singleDraftOnly
    ? [{ kind: 'draft', badgeZh: '草稿預覽（單份）' }]
    : buildCopyDescriptors(draft.recipients, draft.copyRecipients);

  for (const copy of descriptors) {
    for (let p = 0; p < result.totalPages; p++) {
      const sheet = createSheetElement({
        pageGrid: result.pages[p],
        pageIndex: p,
        totalPages: result.totalPages,
        copyBadge: copy.badgeZh
      });
      const wrapper = document.createElement('div');
      wrapper.className = 'print-sheet';
      if (!prefs.redGrid) wrapper.style.setProperty('--grid-stroke', 'var(--grid-black)');
      wrapper.append(sheet);
      printArea.append(wrapper);
    }
  }
}

function formatPlainTextForCopy() {
  const result = paginateLetter(draft.body, { autoFullWidth: prefs.autoFullWidth });
  const recLines = draft.recipients
    .map((r, i) => `收件人${draft.recipients.length > 1 ? i + 1 : ''}：${r.name} ${r.address}`.trim())
    .join('\n');
  const ccLines = draft.copyRecipients
    .map((c, i) => `副本收件人${draft.copyRecipients.length > 1 ? i + 1 : ''}：${c.name} ${c.address}`.trim())
    .join('\n');
  const header = [
    '【郵局存證信函】',
    `寄件人：${draft.sender.name} ${draft.sender.address}`.trim(),
    recLines,
    ccLines,
    `日期：中華民國 ${draft.rocYear} 年 ${draft.rocMonth} 月 ${draft.rocDay} 日`
  ].filter(Boolean).join('\n');
  return `${header}\n\n${result.normalizedText}`;
}

async function copyStringWithToast(text, successMsg) {
  const t = messages[activeLang];
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
      return;
    }
  } catch {
    // Fall through to textarea copy fallback
  }
  try {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.setAttribute('readonly', '');
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.append(temp);
    temp.select();
    const ok = document.execCommand('copy');
    temp.remove();
    showToast(ok ? successMsg : t.toastCopyFail, 2400);
  } catch {
    showToast(t.toastCopyFail, 2400);
  }
}

// Initialize language selector
el('version').textContent = RELEASE;
languageSelect.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) {
  languageSelect.add(new Option(text.name, code));
}

languageSelect.onchange = () => {
  choice = matchLanguage(languageSelect.value);
  try {
    if (choice) localStorage.setItem(LANG_KEY, choice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => {
  if (!choice) translate();
});

// Wire party & editor inputs
el('senderName').oninput = e => { draft.sender.name = e.target.value; saveAndRender(false); };
el('senderAddress').oninput = e => { draft.sender.address = e.target.value; saveAndRender(false); };
el('rocYear').oninput = e => { draft.rocYear = e.target.value; saveAndRender(false); };
el('rocMonth').oninput = e => { draft.rocMonth = e.target.value; saveAndRender(false); };
el('rocDay').oninput = e => { draft.rocDay = e.target.value; saveAndRender(false); };
el('letterBody').oninput = e => { draft.body = e.target.value; saveAndRender(false); };

el('addRecipient').onclick = () => {
  if (draft.recipients.length >= 10) return;
  draft.recipients.push({ name: '', address: '' });
  saveAndRender(true);
};

el('addCopy').onclick = () => {
  if (draft.copyRecipients.length >= 10) return;
  draft.copyRecipients.push({ name: '', address: '' });
  saveAndRender(true);
};

el('fillToday').onclick = () => {
  const today = formatRocDate();
  draft.rocYear = today.rocYear;
  draft.rocMonth = today.month;
  draft.rocDay = today.day;
  saveAndRender(true);
};

el('insertIndent').onclick = () => {
  const ta = el('letterBody');
  const start = ta.selectionStart ?? draft.body.length;
  const end = ta.selectionEnd ?? draft.body.length;
  const indent = '\u3000\u3000';
  draft.body = draft.body.slice(0, start) + indent + draft.body.slice(end);
  saveAndRender(true);
  ta.focus();
  ta.setSelectionRange(start + indent.length, start + indent.length);
};

el('loadSample').onclick = () => {
  const t = messages[activeLang];
  const prevSnapshot = JSON.stringify(draft);
  const today = formatRocDate();
  draft = {
    schemaVersion: 1,
    sender: { name: t.sampleSenderName, address: t.sampleSenderAddr },
    recipients: [{ name: t.sampleRecName, address: t.sampleRecAddr }],
    copyRecipients: [],
    rocYear: today.rocYear,
    rocMonth: today.month,
    rocDay: today.day,
    body: t.sampleBody
  };
  currentPage = 0;
  saveAndRender(true);
  showToast(t.toastLoadedSample, 4000, t.toastUndo, () => {
    try { draft = JSON.parse(prevSnapshot); } catch {}
    saveAndRender(true);
    showToast(t.toastRestored);
  });
};

el('clearDraft').onclick = () => {
  const t = messages[activeLang];
  undoSnapshot = JSON.stringify(draft);
  draft = createDefaultDraft();
  currentPage = 0;
  saveAndRender(true);
  showToast(t.toastCleared, 4500, t.toastUndo, () => {
    if (!undoSnapshot) return;
    try { draft = JSON.parse(undoSnapshot); } catch {}
    undoSnapshot = null;
    saveAndRender(true);
    showToast(t.toastRestored);
  });
};

// Mobile view tabs
function setMobileView(view) {
  workspace.dataset.mobileView = view;
  el('tabEdit').setAttribute('aria-selected', String(view === 'edit'));
  el('tabPreview').setAttribute('aria-selected', String(view === 'preview'));
}
el('tabEdit').onclick = () => setMobileView('edit');
el('tabPreview').onclick = () => setMobileView('preview');

// Pager
el('prevPage').onclick = () => {
  if (currentPage > 0) {
    currentPage--;
    renderPreviewAndStats();
  }
};
el('nextPage').onclick = () => {
  currentPage++;
  renderPreviewAndStats();
};

// Actions
el('printAll').onclick = () => {
  buildPrintSheets(false);
  if (typeof window.print === 'function') window.print();
};

el('printSingle').onclick = () => {
  buildPrintSheets(true);
  if (typeof window.print === 'function') window.print();
};

el('copyText').onclick = () => {
  copyStringWithToast(formatPlainTextForCopy(), messages[activeLang].toastCopied);
};

el('shareSummary').onclick = async () => {
  const t = messages[activeLang];
  const { result, feeInfo } = renderPreviewAndStats();
  // Privacy rule: share summary & canonical tool URL only; NEVER leak personal names/addresses/body.
  const shareUrl = location.protocol === 'file:'
    ? 'https://peterkuo.github.io/tw-legal-letter/'
    : location.origin + location.pathname;
  const summaryText = formatTemplate(t.toastShareText, {
    chars: result.charCount,
    pages: result.totalPages,
    copies: feeInfo.totalCopies
  });
  if (navigator.share) {
    try {
      await navigator.share({ title: t.appTitle, text: summaryText, url: shareUrl });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  await copyStringWithToast(`${summaryText}\n${shareUrl}`, t.toastShared);
};

// Preferences & Help dialog
el('help').onclick = () => dialog.showModal();

const optFullWidth = el('optFullWidth');
const optRedGrid = el('optRedGrid');
optFullWidth.checked = prefs.autoFullWidth;
optRedGrid.checked = prefs.redGrid;

optFullWidth.onchange = () => {
  prefs.autoFullWidth = optFullWidth.checked;
  safeWriteJson(PREFS_KEY, prefs);
  renderPreviewAndStats();
};

optRedGrid.onchange = () => {
  prefs.redGrid = optRedGrid.checked;
  safeWriteJson(PREFS_KEY, prefs);
  renderPreviewAndStats();
};

// Keyboard shortcut: '?' opens Help when not typing in an input/textarea
document.addEventListener('keydown', event => {
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const tag = document.activeElement?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && !dialog.open) {
      event.preventDefault();
      dialog.showModal();
    }
  }
});

// Global error escape hatch
const showErrorRecovery = () => {
  const banner = el('errorBanner');
  if (banner) banner.hidden = false;
};
window.addEventListener('error', showErrorRecovery);
window.addEventListener('unhandledrejection', showErrorRecovery);
el('resetAppView').onclick = () => {
  el('errorBanner').hidden = true;
  currentPage = 0;
  setMobileView('edit');
  translate();
};

translate();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
