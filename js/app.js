// GFin web – inicialização, navegação e formulários.
import { Money, MK, METHODS, DOC_LABEL, Invoice, parseText, parseQueue, hashText, csv, addMonths } from './core.js';
import { db, uid } from './db.js';
import * as L from './logic.js';
import { S } from './logic.js';
import { icon, esc, $, $$, fmt, openSheet, closeAllSheets, toast, confirmSheet, ICON_CHOICES, COLOR_CHOICES, METHOD_ICON, fromInputDate, fromInputDateTime } from './ui.js';
import * as V from './views.js';

const ui = { tab: 'home', month: MK.of(new Date()), filter: 'todos', search: '' };
const TABS = [['home', 'Início', 'home'], ['movs', 'Movimentações', 'list'], ['cards', 'Cartões', 'card'], ['debts', 'Dívidas', 'debt'], ['settings', 'Configurações', 'gear']];
const main = () => $('#main');

// ---------- Render ----------
export function render() {
  const view = { home: V.homeView, movs: () => V.movsView(ui), cards: V.cardsView, debts: V.debtsView, settings: V.settingsView }[ui.tab];
  main().innerHTML = view();
  $('#tabbar').innerHTML = TABS.map(([id, label, ic]) => `<button class="${ui.tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}">${icon(ic)}<span>${label}</span></button>`).join('');
  $('#fab').classList.toggle('hidden', ui.tab === 'home' || ui.tab === 'settings');
}
const refresh = () => { render(); for (const fn of refreshers) fn(); };
const refreshers = new Set();

// Folha cujo conteúdo é recalculado quando os dados mudam.
function liveSheet(opts, bodyFn) {
  const s = openSheet({ ...opts, body: bodyFn() });
  const fn = () => { if (document.body.contains(s.el)) s.setBody(bodyFn()); else refreshers.delete(fn); };
  refreshers.add(fn);
  const close = s.close; s.close = () => { refreshers.delete(fn); close(); };
  return s;
}

// ---------- Ações (delegação de eventos) ----------
document.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, id = el.dataset.id;
  switch (a) {
    case 'tab': closeAllSheets(); ui.tab = el.dataset.tab; render(); window.scrollTo(0, 0); break;
    case 'add': entryEditor(null, el.dataset.kind || 'expense'); break;
    case 'fab': addMenu(); break;
    case 'scan': scanFlow(); break;
    case 'pending': liveSheet({ title: 'Pendências', cancelLabel: 'Fechar', full: true }, V.pendingBody); break;
    case 'forecast': if (ev.target.closest('[data-act="toggle-hide"]')) break; openSheet({ title: 'Previsão de 12 meses', cancelLabel: 'Fechar', full: true, body: V.forecastBody() }); break;
    case 'toggle-hide': ev.stopPropagation(); S.settings.hideValues = !S.settings.hideValues; await L.saveSettings(); refresh(); break;
    case 'edit-entry': { const e = S.entries.find((x) => x.id === id); if (e) entryEditor(e); break; }
    case 'month': ui.month = MK.add(ui.month, +el.dataset.d); render(); break;
    case 'filter': ui.filter = el.dataset.f; render(); break;
    case 'pay-bill': { const b = S.bills.find((x) => x.id === id); if (b) payBillSheet(b, +el.dataset.month); break; }
    case 'card': { const c = L.cardOf(id); if (c) liveSheet({ title: c.name, cancelLabel: 'Fechar', full: true }, () => (L.cardOf(id) ? V.cardDetailBody(L.cardOf(id)) : '<div class="empty">Cartão apagado.</div>')); break; }
    case 'card-new': cardEditor(null); break;
    case 'card-edit': cardEditor(L.cardOf(id)); break;
    case 'card-del': {
      const c = L.cardOf(id); if (!c) break;
      const ok = await confirmSheet(`Apagar ${c.name}?`, 'As compras continuam salvas, mas deixam de estar ligadas ao cartão.', [{ label: 'Apagar cartão', value: true, danger: true }]);
      if (ok) { S.cards = S.cards.filter((x) => x.id !== id); await db.del('cards', id);
        for (const e of S.entries.filter((x) => x.cardId === id)) { e.cardId = null; e.invoiceKey = null; await L.saveEntry(e); }
        closeAllSheets(); refresh(); }
      break;
    }
    case 'invoice': { const c = L.cardOf(el.dataset.card), k = +el.dataset.key; liveSheet({ title: `Fatura ${MK.short(k)}`, cancelLabel: 'Voltar', full: true }, () => V.invoiceBody(c, k)); break; }
    case 'pay-invoice': payInvoiceSheet(L.cardOf(el.dataset.card), +el.dataset.key); break;
    case 'debt': liveSheet({ title: S.debts.find((d) => d.id === id)?.name || 'Dívida', cancelLabel: 'Fechar', full: true }, () => { const d = S.debts.find((x) => x.id === id); return d ? V.debtDetailBody(d) : '<div class="empty">Dívida apagada.</div>'; }); break;
    case 'debt-new': debtEditor(null); break;
    case 'debt-edit': debtEditor(S.debts.find((d) => d.id === id)); break;
    case 'debt-pay': debtPaySheet(S.debts.find((d) => d.id === id)); break;
    case 'debt-pay-del': { const d = S.debts.find((x) => x.id === id); d.payments = d.payments.filter((p) => p.id !== el.dataset.pid); await L.saveDebt(d); refresh(); break; }
    case 'debt-del': {
      const d = S.debts.find((x) => x.id === id);
      if (await confirmSheet(`Apagar ${d.name}?`, 'A dívida e todos os pagamentos registrados nela serão apagados.', [{ label: 'Apagar', value: true, danger: true }])) {
        S.debts = S.debts.filter((x) => x.id !== id); await db.del('debts', id); closeAllSheets(); refresh(); }
      break;
    }
    case 'balance': balanceSheet(); break;
    case 'bills': liveSheet({ title: 'Contas fixas', cancelLabel: 'Fechar', full: true }, billsBody); break;
    case 'bill-new': billEditor(null); break;
    case 'bill-edit': billEditor(S.bills.find((b) => b.id === id)); break;
    case 'categories': liveSheet({ title: 'Categorias', cancelLabel: 'Fechar', full: true }, categoriesBody); break;
    case 'cat-new': categoryEditor(null); break;
    case 'cat-edit': categoryEditor(S.categories.find((c) => c.id === id)); break;
    case 'tutorial': openSheet({ title: 'Automações', cancelLabel: 'Fechar', full: true, body: V.tutorialBody() }); break;
    case 'import-queue': importQueue(); break;
    case 'paste': pasteSheet(); break;
    case 'security': securitySheet(); break;
    case 'backup': backup(); break;
    case 'restore': restore(); break;
    case 'csv': exportCsv(); break;
    case 'report': reportSheet(); break;
    case 'view-att': viewAttachment(id); break;
    default: break;
  }
});
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset.input === 'search') { ui.search = t.value; const pos = t.selectionStart; render(); const n = $('[data-input="search"]'); n.focus(); n.setSelectionRange(pos, pos); }
});
document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.dataset.setting === 'userName') { S.settings.userName = t.value.trim(); await L.saveSettings(); }
  if (t.dataset.setting === 'monthlyIncome') { S.settings.monthlyIncome = Math.max(Money.parse(t.value) || 0, 0); await L.saveSettings(); }
  if (t.dataset.toggle === 'autoSave') { S.settings.autoSave = t.checked; await L.saveSettings(); }
});

function addMenu() {
  const s = openSheet({ title: 'Adicionar', cancelLabel: 'Fechar', body: `
    <button class="btn btn-primary btn-block" data-k="expense">${icon('minus')} Nova despesa</button>
    <button class="btn btn-secondary btn-block" data-k="income">${icon('plus')} Nova receita</button>
    <button class="btn btn-secondary btn-block" data-k="scan">${icon('camera')} Escanear comprovante</button>
    <button class="btn btn-secondary btn-block" data-k="paste">${icon('text')} Colar SMS ou notificação</button>` });
  $$('[data-k]', s.body).forEach((b) => (b.onclick = () => { s.close(); const k = b.dataset.k; if (k === 'scan') scanFlow(); else if (k === 'paste') pasteSheet(); else entryEditor(null, k); }));
}

// ---------- Formulário de lançamento ----------
const methodOptions = (sel) => Object.entries(METHODS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
const catOptions = (kind, sel) => S.categories.filter((c) => !!c.income === (kind === 'income')).map((c) => `<option ${c.name === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('')
  + (S.categories.some((c) => c.name === sel) ? '' : `<option selected>${esc(sel)}</option>`);
const cardOptions = (sel) => `<option value="">Nenhum</option>` + S.cards.map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)} •••• ${esc(c.lastDigits)}</option>`).join('');

export function entryEditor(entry, kind = 'expense', prefill = null, prefillImages = []) {
  const isNew = !entry; const isPend = entry?.status === 'pending'; const isInv = entry?.kind === 'invoicePayment';
  const d = entry ? { ...entry, installments: entry.instCount } : (prefill || L.blankDraft(kind));
  let touchedCat = !!entry && !isPend;
  const newImages = [...prefillImages]; // Blobs
  const title = isPend ? 'Revisar registro' : isInv ? 'Pagamento de fatura' : isNew ? (d.kind === 'income' ? 'Nova receita' : 'Nova despesa') : 'Editar';
  const s = openSheet({
    title, saveLabel: isPend ? 'Confirmar' : 'Salvar', full: true,
    body: `
      ${isNew && d.reviewNote ? `<div class="banner info">${icon('scan')}<span class="small" style="font-weight:500">${esc(d.reviewNote)}<br><span class="muted">Confira antes de salvar. O que não foi encontrado ficou em branco.</span></span></div>` : ''}
      ${isPend && entry.reviewNote ? `<div class="banner">${icon('alert')}<span class="small">${esc(entry.reviewNote)}</span></div>` : ''}
      ${isInv ? '' : `<div class="seg"><button data-kind="expense" class="${d.kind === 'expense' ? 'on' : ''}">Despesa</button><button data-kind="income" class="${d.kind === 'income' ? 'on' : ''}">Receita</button></div>`}
      <div class="field"><label>Valor</label><input class="big num" id="f-amount" inputmode="decimal" placeholder="0,00" value="${d.amountCents ? Money.plain(d.amountCents) : ''}" style="color:${d.kind === 'income' ? 'var(--income)' : 'var(--expense)'}"></div>
      <div class="field"><label>Descrição</label><input id="f-title" value="${esc(d.title)}" placeholder="Ex.: Mercado do mês"></div>
      <div class="field"><label id="f-merchant-l">${d.kind === 'income' ? 'Origem / pagador' : 'Estabelecimento / destinatário'}</label><input id="f-merchant" value="${esc(d.merchant || '')}"></div>
      ${isInv ? '' : `<div class="field"><label>Categoria</label><select id="f-cat">${catOptions(d.kind, d.category)}</select></div>`}
      <div class="field"><label>Data e hora</label><input id="f-date" type="datetime-local" value="${fmt.inputDateTime(d.date)}"></div>
      ${isInv ? '' : `<div class="field"><label>Forma de pagamento</label><select id="f-method">${methodOptions(d.method)}</select></div>
      <div class="field" id="f-card-w"><label>Cartão</label>${S.cards.length ? `<select id="f-card">${cardOptions(d.cardId)}</select>` : '<div class="hint">Cadastre um cartão na aba Cartões para controlar faturas.</div>'}</div>
      ${isNew ? `<div class="field" id="f-inst-w"><label>Parcelas</label><select id="f-inst">${Array.from({ length: 48 }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === (d.installments || 1) ? 'selected' : ''}>${n === 1 ? 'À vista' : n + 'x'}</option>`).join('')}</select><div class="hint" id="f-inst-h"></div></div>`
        : (entry.instCount > 1 ? `<div class="hint">Parcela ${entry.instNo} de ${entry.instCount}</div>` : '')}`}
      ${d.items?.length ? `<div class="field"><label>Produtos no comprovante</label><div class="raw">${d.items.map(esc).join('\n')}</div></div>` : ''}
      <div class="field"><label>Observações</label><textarea id="f-notes" rows="2">${esc(d.notes || '')}</textarea></div>
      <div class="field"><label>Comprovantes</label><div class="thumbs" id="f-thumbs"></div>
        <div class="grid2"><label class="btn btn-secondary">${icon('camera')} Câmera<input type="file" accept="image/*" capture="environment" hidden id="f-cam"></label>
        <label class="btn btn-secondary">${icon('file')} Galeria<input type="file" accept="image/*" multiple hidden id="f-gal"></label></div></div>
      <div id="f-dups"></div>
      ${d.rawText ? `<div class="field"><label>Texto original</label><div class="raw">${esc(d.rawText)}</div></div>` : ''}
      ${!isNew ? `<button class="btn btn-danger btn-block" id="f-del">${icon('trash')} Apagar</button>` : ''}`,
    async onSave(api) {
      read();
      if (!(d.amountCents > 0)) { toast('Informe o valor.'); return false; }
      if (d.kind === 'expense' && d.method === 'credito' && !d.cardId && S.cards.length) { toast('Escolha o cartão usado.'); return false; }
      if (d.kind === 'income' && d.method === 'credito') d.method = 'pix';
      const attIds = []; for (const b of newImages) attIds.push(await L.addAttachment(await shrink(b), d.ocrText || ''));
      if (entry) {
        Object.assign(entry, { kind: isInv ? 'invoicePayment' : d.kind, amountCents: d.amountCents, title: d.title, merchant: d.merchant || null, date: d.date,
          category: d.category, notes: d.notes });
        if (!isInv) { entry.method = d.method; entry.cardId = d.method === 'credito' && d.kind === 'expense' ? d.cardId : null; L.refreshInvoice(entry); }
        entry.attachments = [...(entry.attachments || []), ...attIds];
        if (entry.status === 'pending') {
          for (const x of S.entries.filter((x) => x === entry || (entry.group && x.group === entry.group && x.status === 'pending'))) { x.status = 'confirmed'; x.reviewNote = ''; await L.saveEntry(x); }
        }
        await L.saveEntry(entry);
        if (entry.kind !== 'invoicePayment') await L.learn(entry.merchant || entry.title, entry.category);
      } else {
        await L.createEntries({ ...d, status: 'confirmed', reviewNote: '', attachments: attIds, cardId: d.method === 'credito' && d.kind === 'expense' ? d.cardId : null });
      }
      refresh(); toast(isPend ? 'Registro confirmado.' : 'Salvo.');
    },
  });
  const B = s.body;
  function read() {
    d.amountCents = Math.abs(Money.parse($('#f-amount', B).value) || 0);
    d.title = $('#f-title', B).value.trim(); d.merchant = $('#f-merchant', B).value.trim();
    d.date = fromInputDateTime($('#f-date', B).value || fmt.inputDateTime(new Date()));
    if (!isInv) { d.category = $('#f-cat', B).value; d.method = $('#f-method', B).value; d.cardId = $('#f-card', B)?.value || null; }
    if ($('#f-inst', B)) d.installments = ['debito', 'dinheiro', 'pix'].includes(d.method) ? 1 : +$('#f-inst', B).value;
    d.notes = $('#f-notes', B).value;
  }
  function sync() {
    read();
    const isCredit = d.method === 'credito' && d.kind === 'expense';
    $('#f-card-w', B)?.classList.toggle('hidden', !isCredit);
    $('#f-inst-w', B)?.classList.toggle('hidden', d.kind !== 'expense' || ['debito', 'dinheiro', 'pix'].includes(d.method));
    const h = $('#f-inst-h', B);
    if (h) {
      const card = d.cardId && L.cardOf(d.cardId);
      const parts = Invoice.split(d.amountCents, d.installments);
      let t = d.installments > 1 ? `${d.installments}x de ${Money.format(parts[parts.length - 1])}` : '';
      if (card && isCredit) { const f = L.calc(card).invoiceFor(d.date); t += (t ? ' • ' : '') + (d.installments > 1 ? `faturas de ${MK.short(f)} a ${MK.short(MK.add(f, d.installments - 1))}` : `fatura de ${MK.short(f)}`); }
      h.textContent = t;
    }
    const dups = (isNew || isPend) ? L.duplicates(d.amountCents, d.date, d.merchant || d.title, entry ? [entry.id] : []).slice(0, 3) : [];
    const hasImgs = newImages.length || entry?.attachments?.length;
    $('#f-dups', B).innerHTML = dups.length ? `<div class="card" style="border-color:var(--warn)"><h3 class="warn">Possível registro duplicado</h3>
      ${dups.map((x) => `<div class="item" style="display:block"><div class="t1">${esc(L.displayTitle(x))}</div><div class="t2">${Money.format(x.amountCents)} • ${fmt.dayTime(x.date)} • ${V.SOURCE_LABEL[x.source] || ''}</div>
      ${hasImgs ? `<button class="btn btn-ghost" data-link="${x.id}">Vincular comprovante a este registro</button>` : ''}</div>`).join('')}
      <div class="hint">Essa compra parece já ter sido registrada. Vincule o comprovante ao registro existente para não contar duas vezes.</div></div>` : '';
    $$('[data-link]', B).forEach((b) => (b.onclick = () => linkTo(b.dataset.link)));
  }
  async function linkTo(targetId) {
    const target = S.entries.find((x) => x.id === targetId);
    for (const b of newImages) target.attachments = [...(target.attachments || []), await L.addAttachment(await shrink(b), d.ocrText || d.rawText || '')];
    if (entry) { target.attachments = [...(target.attachments || []), ...(entry.attachments || [])]; entry.attachments = []; await L.deleteEntry(entry, false); }
    if (!target.items?.length && d.items?.length) target.items = d.items;
    await L.saveEntry(target); s.close(); refresh(); toast('Comprovante vinculado ao registro existente.');
  }
  async function thumbs() {
    const box = $('#f-thumbs', B); box.innerHTML = '';
    for (const aid of entry?.attachments || []) {
      const a = await db.get('attachments', aid); if (!a) continue;
      const img = document.createElement('img'); img.src = URL.createObjectURL(a.blob); img.onclick = () => viewAttachment(aid); box.appendChild(img);
    }
    newImages.forEach((b, i) => { const img = document.createElement('img'); img.src = URL.createObjectURL(b); img.style.outline = '2px solid var(--accent)';
      img.onclick = () => viewBlob(b, d.ocrText || ''); img.oncontextmenu = (e) => { e.preventDefault(); newImages.splice(i, 1); thumbs(); }; box.appendChild(img); });
  }
  $$('.seg button', B).forEach((b) => (b.onclick = () => {
    d.kind = b.dataset.kind; $$('.seg button', B).forEach((x) => x.classList.toggle('on', x === b));
    $('#f-cat', B).innerHTML = catOptions(d.kind, d.kind === 'income' ? 'Salário' : 'Outros');
    $('#f-amount', B).style.color = d.kind === 'income' ? 'var(--income)' : 'var(--expense)';
    $('#f-merchant-l', B).textContent = d.kind === 'income' ? 'Origem / pagador' : 'Estabelecimento / destinatário';
    if (d.kind === 'income') $('#f-method', B).value = 'pix';
    sync();
  }));
  $('#f-cat', B)?.addEventListener('change', () => (touchedCat = true));
  $('#f-merchant', B).addEventListener('input', () => {
    if (touchedCat || isInv) return;
    const sug = L.suggest($('#f-merchant', B).value, d.kind === 'income'); if (sug) $('#f-cat', B).value = sug;
  });
  B.addEventListener('input', sync); B.addEventListener('change', sync);
  for (const sel of ['#f-cam', '#f-gal']) $(sel, B).addEventListener('change', (e) => { newImages.push(...e.target.files); e.target.value = ''; thumbs(); sync(); });
  $('#f-del', B)?.addEventListener('click', async () => {
    const choice = entry.instCount > 1
      ? await confirmSheet('Apagar lançamento?', 'Esta é uma compra parcelada.', [{ label: 'Apagar só esta parcela', value: 'one', danger: true }, { label: `Apagar as ${entry.instCount} parcelas`, value: 'all', danger: true }])
      : await confirmSheet('Apagar lançamento?', 'Esta ação não pode ser desfeita.', [{ label: 'Apagar', value: 'one', danger: true }]);
    if (!choice) return;
    await L.deleteEntry(entry, choice === 'all'); s.close(); refresh();
  });
  thumbs(); sync();
}

// ---------- Comprovantes (OCR) ----------
async function shrink(blob, max = 2000) {
  try {
    const bmp = await createImageBitmap(blob);
    const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((b) => r(b || blob), 'image/jpeg', 0.82));
  } catch { return blob; }
}

let workerP = null;
async function ocr(blob, onProgress) {
  if (!window.Tesseract) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'vendor/tesseract/tesseract.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
  if (!workerP) {
    const base = new URL('.', location.href).href;
    workerP = window.Tesseract.createWorker('por', 1, {
      workerPath: base + 'vendor/tesseract/worker.min.js', corePath: base + 'vendor/tesseract/', langPath: base + 'vendor/lang/', gzip: true,
      logger: (m) => onProgress?.(m),
    });
  }
  const w = await workerP;
  const img = await shrink(blob, 2200);
  const { data } = await w.recognize(img);
  return data.text || '';
}

export function scanFlow(initial = null) {
  const s = openSheet({ title: 'Comprovante', full: true, body: `
    <div class="center">${icon('scan').replace('<svg', '<svg style="width:56px;height:56px;color:var(--accent)"')}<h2 style="margin:0">Escanear comprovante</h2>
    <div class="muted small">Pix, cartão, cupom fiscal, nota fiscal, boleto, recibo ou print do app do banco. A leitura é feita no próprio iPhone.</div></div>
    <label class="btn btn-primary btn-block">${icon('camera')} Tirar foto<input type="file" accept="image/*" capture="environment" hidden id="s-cam"></label>
    <label class="btn btn-secondary btn-block">${icon('file')} Escolher da galeria ou Arquivos<input type="file" accept="image/*" hidden id="s-gal"></label>` });
  const go = async (file) => {
    s.setBody(`<div class="center"><div class="spinner"></div><b>Lendo o comprovante…</b><div class="muted small" id="s-prog">Na primeira vez o leitor é preparado (alguns segundos).</div></div>`);
    try {
      const text = await ocr(file, (m) => { const p = $('#s-prog', s.body); if (p && m.status === 'recognizing text') p.textContent = `Reconhecendo texto… ${Math.round(m.progress * 100)}%`; });
      const p = parseText(text);
      const d = L.blankDraft(p.isIncome ? 'income' : 'expense');
      Object.assign(d, { source: 'foto', ocrText: text, rawText: text, amountCents: p.amountCents || 0, merchant: p.merchant || '', title: p.merchant || '',
        date: p.date || new Date(), bank: p.bank, cardDigits: p.cardLastDigits, items: p.items, installments: p.installments || 1 });
      const card = L.matchCard(p.cardLastDigits, p.bank); d.cardId = card?.id || null;
      d.method = p.paymentMethod || (card ? 'credito' : 'outro');
      d.category = L.suggest(p.merchant, d.kind === 'income') || (d.kind === 'income' ? 'Outras receitas' : 'Outros');
      const found = [DOC_LABEL[p.documentType]]; if (p.bank) found.push(p.bank); if (p.dueDate) found.push('vencimento ' + fmt.day(p.dueDate)); if (p.installments > 1) found.push(p.installments + ' parcelas');
      const missing = [...p.missing]; if (!p.paymentMethod) missing.push('forma de pagamento');
      d.reviewNote = `Reconhecido: ${found.join(', ')}.` + (missing.length ? ` Não encontrado: ${missing.join(', ')}.` : '') + (p.date ? '' : ' Data preenchida com hoje.');
      if (p.dueDate && p.documentType === 'boleto') d.notes = 'Vencimento: ' + fmt.day(p.dueDate);
      s.close(); entryEditor(null, d.kind, d, [file]);
    } catch (err) {
      console.error(err);
      s.setBody(`<div class="center">${icon('alert').replace('<svg', '<svg style="width:44px;height:44px;color:var(--warn)"')}<b>Não foi possível ler a imagem.</b><span class="muted small">${esc(err?.message || err)}</span></div>
        <button class="btn btn-secondary btn-block" id="s-manual">Preencher manualmente</button>`);
      $('#s-manual', s.body).onclick = () => { s.close(); entryEditor(null, 'expense', null, [file]); };
    }
  };
  if (initial) { go(initial); return; }
  for (const sel of ['#s-cam', '#s-gal']) $(sel, s.body).addEventListener('change', (e) => e.target.files[0] && go(e.target.files[0]));
}

async function viewAttachment(id) { const a = await db.get('attachments', id); if (a) viewBlob(a.blob, a.ocrText); }
function viewBlob(blob, text = '') {
  const url = URL.createObjectURL(blob);
  const v = document.createElement('div'); v.className = 'viewer';
  v.innerHTML = `<div class="bar"><button data-x="close">Fechar</button><span>Comprovante</span><button data-x="share">Compartilhar</button></div>
    <div class="img"><img src="${url}" alt="Comprovante"></div>${text ? `<details style="color:#fff;padding:10px 16px calc(10px + var(--safe-b))"><summary>Texto reconhecido</summary><div class="raw" style="max-height:30vh">${esc(text)}</div></details>` : ''}`;
  document.body.appendChild(v);
  v.querySelector('[data-x="close"]').onclick = () => { v.remove(); URL.revokeObjectURL(url); };
  v.querySelector('[data-x="share"]').onclick = () => shareFile(new File([blob], 'comprovante.jpg', { type: blob.type || 'image/jpeg' }));
}

async function shareFile(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: file.name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
}

// ---------- Texto colado e fila do Atalhos ----------
function pasteSheet() {
  const s = openSheet({ title: 'Colar texto', saveLabel: 'Registrar', body: `
    <div class="hint">Copie o SMS, e-mail ou o texto da notificação do banco e cole aqui. O GFin identifica valor, estabelecimento, data, cartão e categoria.</div>
    <div class="field"><textarea id="p-text" rows="6" placeholder="Ex.: Compra aprovada no cartão final 1234 de R$ 45,90 em PADARIA REAL"></textarea></div>
    <button class="btn btn-secondary" id="p-clip">Colar da área de transferência</button>`,
    async onSave() {
      const text = $('#p-text', s.body).value.trim(); if (!text) { toast('Cole um texto primeiro.'); return false; }
      const r = await L.ingest({ text, source: 'colado' }); refresh();
      if (r.auto) toast(`Registrado: ${Money.format(r.draft.amountCents)} em ${r.draft.merchant}.`);
      else { toast('Enviado para revisão.'); setTimeout(() => entryEditor(r.created[0]), 200); }
    } });
  $('#p-clip', s.body).onclick = async () => { try { $('#p-text', s.body).value = await navigator.clipboard.readText(); } catch { toast('Toque e segure no campo e escolha Colar.'); } };
}

function importQueue() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.txt,text/plain';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    const recs = parseQueue(await f.text());
    const seen = new Set(S.settings.importedHashes || []);
    let auto = 0, review = 0, skipped = 0;
    for (const r of recs) {
      const h = await hashText(r.raw); if (seen.has(h)) { skipped++; continue; }
      const when = r.quando ? parseText(r.quando).date : null;
      const source = ({ applepay: 'applepay', 'apple pay': 'applepay', sms: 'sms', email: 'email', 'e-mail': 'email' })[(r.origem || '').toLowerCase().trim()] || 'compartilhado';
      const out = await L.ingest({ text: r.texto || '', source, amountText: r.valor, merchantOverride: r.loja, cardName: r.cartao, when });
      out.auto ? auto++ : review++;
      seen.add(h);
    }
    S.settings.importedHashes = [...seen].slice(-5000); S.settings.lastImport = new Date().toISOString(); await L.saveSettings();
    refresh();
    openSheet({ title: 'Importação', cancelLabel: 'OK', body: `<div class="center">${icon('checkCircle').replace('<svg', '<svg style="width:48px;height:48px;color:var(--income)"')}
      <b>${recs.length ? `${auto + review} novo(s) registro(s)` : 'Nenhum registro encontrado no arquivo'}</b>
      <span class="muted small">${auto} salvo(s) automaticamente • ${review} para revisar • ${skipped} já importado(s) antes</span></div>
      ${review ? '<button class="btn btn-primary btn-block" data-act="pending">Revisar pendências</button>' : ''}
      ${!recs.length ? '<div class="hint">Confira se escolheu o arquivo GFin/fila.txt e se as automações usam o modelo do tutorial (linhas @@GFIN e @@FIM).</div>' : ''}` });
  };
  inp.click();
}

// ---------- Pagamentos ----------
function paySheet(title, suggested, methods, extra, onPay) {
  const s = openSheet({ title, saveLabel: 'Salvar', body: `
    <div class="field"><label>Valor pago</label><input class="big num" id="y-amount" inputmode="decimal" value="${Money.plain(suggested)}"></div>
    <div class="field"><label>Data</label><input type="date" id="y-date" value="${fmt.inputDate(new Date())}"></div>
    <div class="field"><label>Pago com</label><select id="y-method">${methods.map((m) => `<option value="${m}">${METHODS[m]}</option>`).join('')}</select></div>${extra || ''}`,
    async onSave() {
      const amount = Money.parse($('#y-amount', s.body).value) || 0; if (amount <= 0) { toast('Informe o valor.'); return false; }
      await onPay(amount, fromInputDate($('#y-date', s.body).value), $('#y-method', s.body).value, s.body); refresh(); toast('Pagamento registrado.');
    } });
}
function payInvoiceSheet(card, key) {
  paySheet(`Pagar fatura ${MK.short(key)}`, L.invoice(card, key).open, ['pix', 'boleto', 'debito', 'transferencia', 'dinheiro', 'outro'],
    '<div class="hint">O pagamento reduz o saldo, mas não entra como gasto do mês: as compras já foram contadas. Pagamento parcial é permitido.</div>',
    (amt, date, m) => L.payInvoice(card, key, amt, date, m));
}
function payBillSheet(bill, month) {
  paySheet(`Pagar ${bill.name}`, bill.amountCents, ['pix', 'boleto', 'debito', 'transferencia', 'dinheiro', 'outro'],
    '<label class="switch"><span>Registrar como despesa</span><input type="checkbox" id="y-exp" checked></label>',
    (amt, date, m, B) => L.payBill(bill, month, amt, date, m, $('#y-exp', B).checked));
}
function debtPaySheet(debt) {
  const s = L.debtSum(debt);
  paySheet('Pagamento', s.value ? Math.min(s.value, s.remaining) : s.remaining, ['pix', 'boleto', 'debito', 'transferencia', 'dinheiro', 'outro'],
    `<div class="field"><label>Observação</label><input id="y-note"></div><label class="switch"><span>Registrar também como despesa</span><input type="checkbox" id="y-exp" checked></label>
     <div class="hint">Pode ser um pagamento parcial: o valor é abatido do saldo da dívida.</div>`,
    (amt, date, m, B) => L.payDebt(debt, amt, date, $('#y-note', B).value, $('#y-exp', B).checked, m));
}

// ---------- Cartões ----------
const CARD_COLORS = ['#8A05BE', '#EC7000', '#CC092F', '#EC0000', '#F2B705', '#005CA9', '#FF7A00', '#1C1C1E', '#16A34A', '#5E5CE6'];
function cardEditor(card) {
  let color = card?.color || CARD_COLORS[0];
  const days = (sel) => Array.from({ length: 31 }, (_, i) => `<option ${i + 1 === sel ? 'selected' : ''}>${i + 1}</option>`).join('');
  const s = openSheet({ title: card ? 'Editar cartão' : 'Novo cartão', saveLabel: 'Salvar', body: `
    <div class="field"><label>Nome (como aparece na Carteira, ex.: Nubank)</label><input id="c-name" value="${esc(card?.name || '')}"></div>
    <div class="field"><label>Banco</label><input id="c-bank" value="${esc(card?.bank || '')}"></div>
    <div class="field"><label>4 últimos dígitos</label><input id="c-digits" inputmode="numeric" maxlength="4" value="${esc(card?.lastDigits || '')}">
      <div class="hint">Por segurança, o GFin guarda apenas os 4 últimos dígitos. Nunca informe o número completo, a validade ou o CVV.</div></div>
    <div class="field"><label>Limite total</label><input id="c-limit" inputmode="decimal" value="${card ? Money.plain(card.limitCents) : ''}" placeholder="0,00"></div>
    <div class="grid2"><div class="field"><label>Fecha no dia</label><select id="c-close">${days(card?.closingDay || 25)}</select></div>
    <div class="field"><label>Vence no dia</label><select id="c-due">${days(card?.dueDay || 5)}</select></div></div>
    <div class="field"><label>Cor</label><div class="chips">${CARD_COLORS.map((c) => `<button class="swatch ${c === color ? 'on' : ''}" style="background:${c}" data-c="${c}"></button>`).join('')}</div></div>`,
    async onSave() {
      const name = $('#c-name', s.body).value.trim(), digits = $('#c-digits', s.body).value.replace(/\D/g, '');
      if (!name) { toast('Informe o nome.'); return false; }
      if (digits.length !== 4) { toast('Informe os 4 últimos dígitos.'); return false; }
      const data = { name, bank: $('#c-bank', s.body).value.trim(), lastDigits: digits, limitCents: Money.parse($('#c-limit', s.body).value) || 0,
        closingDay: +$('#c-close', s.body).value, dueDay: +$('#c-due', s.body).value, color };
      if (card) {
        const changed = card.closingDay !== data.closingDay || card.dueDay !== data.dueDay; Object.assign(card, data); await L.saveCard(card);
        if (changed) for (const e of S.entries.filter((x) => x.cardId === card.id && x.kind === 'expense')) { L.refreshInvoice(e); await L.saveEntry(e); }
      } else { const c = { id: uid(), ...data, createdAt: new Date().toISOString() }; S.cards.push(c); await L.saveCard(c); }
      refresh();
    } });
  $$('[data-c]', s.body).forEach((b) => (b.onclick = () => { color = b.dataset.c; $$('[data-c]', s.body).forEach((x) => x.classList.toggle('on', x === b)); }));
}

// ---------- Dívidas ----------
function debtEditor(debt) {
  const s = openSheet({ title: debt ? 'Editar dívida' : 'Nova dívida', saveLabel: 'Salvar', body: `
    <div class="field"><label>Nome</label><input id="d-name" value="${esc(debt?.name || '')}" placeholder="Ex.: Financiamento do carro"></div>
    <div class="field"><label>Tipo</label><select id="d-kind">${Object.entries(V.DEBT_KIND).map(([k, v]) => `<option value="${k}" ${k === debt?.kind ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="field"><label>Credor (banco, pessoa…)</label><input id="d-cred" value="${esc(debt?.creditor || '')}"></div>
    <div class="field"><label>Valor total da dívida</label><input id="d-total" inputmode="decimal" value="${debt ? Money.plain(debt.totalCents) : ''}" placeholder="0,00"></div>
    <label class="switch"><span>Pagamento parcelado</span><input type="checkbox" id="d-parc" ${!debt || debt.installmentCount ? 'checked' : ''}></label>
    <div id="d-parc-w" class="stack">
      <div class="grid2"><div class="field"><label>Nº de parcelas</label><input id="d-count" inputmode="numeric" value="${debt?.installmentCount || 12}"></div>
      <div class="field"><label>Valor da parcela</label><input id="d-inst" inputmode="decimal" value="${debt?.installmentValueCents ? Money.plain(debt.installmentValueCents) : ''}" placeholder="total ÷ parcelas"></div></div></div>
    <div class="field"><label id="d-due-l">1º vencimento</label><input type="date" id="d-due" value="${fmt.inputDate(debt?.firstDueDate || new Date())}"></div>
    ${debt ? '' : '<div class="field"><label>Já pago até hoje (opcional)</label><input id="d-paid" inputmode="decimal" placeholder="0,00"></div>'}
    <div class="field"><label>Observações</label><textarea id="d-notes" rows="2">${esc(debt?.notes || '')}</textarea></div>`,
    async onSave() {
      const B = s.body; const name = $('#d-name', B).value.trim(); const total = Money.parse($('#d-total', B).value) || 0;
      if (!name || total <= 0) { toast('Informe nome e valor total.'); return false; }
      const parc = $('#d-parc', B).checked; const count = parc ? Math.max(parseInt($('#d-count', B).value, 10) || 1, 1) : 0;
      const inst = parc ? (Money.parse($('#d-inst', B).value) || Math.ceil(total / count)) : 0;
      const data = { name, kind: $('#d-kind', B).value, creditor: $('#d-cred', B).value.trim(), totalCents: total, installmentCount: count, installmentValueCents: inst,
        firstDueDate: fromInputDate($('#d-due', B).value).toISOString(), notes: $('#d-notes', B).value };
      if (debt) { Object.assign(debt, data); await L.saveDebt(debt); }
      else {
        const d = { id: uid(), ...data, payments: [], createdAt: new Date().toISOString() };
        const paid = Money.parse($('#d-paid', B).value) || 0;
        if (paid > 0) d.payments.push({ id: uid(), amountCents: paid, date: new Date().toISOString(), note: 'Saldo pago antes do cadastro' });
        S.debts.push(d); await L.saveDebt(d);
      }
      refresh();
    } });
  const t = () => { const on = $('#d-parc', s.body).checked; $('#d-parc-w', s.body).classList.toggle('hidden', !on); $('#d-due-l', s.body).textContent = on ? '1º vencimento' : 'Vencimento'; };
  $('#d-parc', s.body).onchange = t; t();
}

// ---------- Contas fixas ----------
function billsBody() {
  const cur = MK.of(new Date());
  return `<button class="btn btn-primary btn-block" data-act="bill-new">${icon('plus')} Nova conta fixa</button>
  <div class="card" style="padding:4px 14px"><div class="list">${S.bills.length ? [...S.bills].sort((a, b) => a.dueDay - b.dueDay).map((b) => `<button class="item" data-act="bill-edit" data-id="${b.id}">
    <div class="grow"><div class="t1 ${b.active === false ? 'muted' : ''}">${esc(b.name)}</div><div class="t2">Vence dia ${b.dueDay} • ${esc(b.category)}</div></div>
    <div style="text-align:right"><div class="amt">${V.money(b.amountCents)}</div><div class="tiny ${(b.paidMonths || []).includes(cur) ? 'income' : 'warn'}">${(b.paidMonths || []).includes(cur) ? 'paga em ' + MK.short(cur) : 'em aberto'}</div></div></button>`).join('')
    : '<div class="empty">Aluguel, condomínio, luz, internet, celular, streaming… Cadastre para ver nos próximos pagamentos e na previsão.</div>'}</div></div>`;
}
function billEditor(bill) {
  const cur = MK.of(new Date());
  const s = openSheet({ title: bill ? 'Editar conta' : 'Nova conta fixa', saveLabel: 'Salvar', body: `
    <div class="field"><label>Nome</label><input id="b-name" value="${esc(bill?.name || '')}" placeholder="Ex.: Plano de celular"></div>
    <div class="field"><label>Valor mensal</label><input id="b-amt" inputmode="decimal" value="${bill ? Money.plain(bill.amountCents) : ''}" placeholder="0,00"></div>
    <div class="field"><label>Vence todo dia</label><select id="b-day">${Array.from({ length: 31 }, (_, i) => `<option ${i + 1 === (bill?.dueDay || 10) ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></div>
    <div class="field"><label>Categoria</label><select id="b-cat">${catOptions('expense', bill?.category || 'Moradia')}</select></div>
    <label class="switch"><span>Ativa</span><input type="checkbox" id="b-act" ${bill?.active === false ? '' : 'checked'}></label>
    ${bill && (bill.paidMonths || []).includes(cur) ? '<button class="btn btn-secondary btn-block" id="b-undo">Desmarcar pagamento deste mês</button>' : ''}
    ${bill ? `<button class="btn btn-danger btn-block" id="b-del">${icon('trash')} Apagar</button>` : ''}`,
    async onSave() {
      const B = s.body; const name = $('#b-name', B).value.trim(), amt = Money.parse($('#b-amt', B).value) || 0;
      if (!name || amt <= 0) { toast('Informe nome e valor.'); return false; }
      const data = { name, amountCents: amt, dueDay: +$('#b-day', B).value, category: $('#b-cat', B).value, active: $('#b-act', B).checked };
      if (bill) { Object.assign(bill, data); await L.saveBill(bill); } else { const b = { id: uid(), ...data, paidMonths: [] }; S.bills.push(b); await L.saveBill(b); }
      refresh();
    } });
  $('#b-undo', s.body)?.addEventListener('click', async () => { bill.paidMonths = bill.paidMonths.filter((m) => m !== cur); await L.saveBill(bill); s.close(); refresh(); });
  $('#b-del', s.body)?.addEventListener('click', async () => { S.bills = S.bills.filter((x) => x !== bill); await db.del('bills', bill.id); s.close(); refresh(); });
}

// ---------- Categorias ----------
function categoriesBody() {
  const row = (c) => `<button class="item" data-act="cat-edit" data-id="${c.id}"><div class="ic" style="background:${c.color}">${icon(c.icon)}</div>
    <span class="grow t1">${esc(c.name)}</span><span class="small muted">${S.entries.filter((e) => e.category === c.name).length}</span></button>`;
  return `<button class="btn btn-primary btn-block" data-act="cat-new">${icon('plus')} Nova categoria</button>
  <div class="group-title">Despesas</div><div class="card" style="padding:4px 14px"><div class="list">${S.categories.filter((c) => !c.income).map(row).join('')}</div></div>
  <div class="group-title">Receitas</div><div class="card" style="padding:4px 14px"><div class="list">${S.categories.filter((c) => c.income).map(row).join('')}</div></div>
  <div class="hint">O GFin aprende: quando você muda a categoria de um estabelecimento, ele sugere a mesma da próxima vez.</div>`;
}
function categoryEditor(cat) {
  let ic = cat?.icon || 'tag', color = cat?.color || COLOR_CHOICES[0];
  const s = openSheet({ title: cat ? 'Editar categoria' : 'Nova categoria', saveLabel: 'Salvar', body: `
    <div class="field"><label>Nome</label><input id="k-name" value="${esc(cat?.name || '')}"></div>
    <div class="seg"><button data-inc="0" class="${!cat?.income ? 'on' : ''}">Despesa</button><button data-inc="1" class="${cat?.income ? 'on' : ''}">Receita</button></div>
    <div class="field"><label>Ícone</label><div class="chips">${ICON_CHOICES.map((i) => `<button class="chip ${i === ic ? 'on' : ''}" data-i="${i}" style="width:44px;height:44px;padding:0;display:grid;place-items:center">${icon(i).replace('<svg', '<svg style="width:20px;height:20px"')}</button>`).join('')}</div></div>
    <div class="field"><label>Cor</label><div class="chips">${COLOR_CHOICES.map((c) => `<button class="swatch ${c === color ? 'on' : ''}" style="background:${c}" data-c="${c}"></button>`).join('')}</div></div>
    ${cat && !['Outros', 'Outras receitas'].includes(cat.name) ? `<button class="btn btn-danger btn-block" id="k-del">${icon('trash')} Apagar categoria</button>` : ''}`,
    async onSave() {
      const name = $('#k-name', s.body).value.trim(); if (!name) { toast('Informe o nome.'); return false; }
      if (S.categories.some((c) => c !== cat && c.name.toLowerCase() === name.toLowerCase())) { toast('Já existe uma categoria com esse nome.'); return false; }
      const income = $('.seg .on', s.body).dataset.inc === '1';
      if (cat) {
        const old = cat.name;
        if (old !== name) {
          for (const e of S.entries.filter((e) => e.category === old)) { e.category = name; await L.saveEntry(e); }
          for (const b of S.bills.filter((b) => b.category === old)) { b.category = name; await L.saveBill(b); }
          for (const [k, v] of Object.entries(S.rules)) if (v === old) { S.rules[k] = name; await db.put('rules', { key: k, category: name }); }
        }
        Object.assign(cat, { name, icon: ic, color, income }); await L.saveCategory(cat);
      } else { const c = { id: uid(), name, icon: ic, color, income, order: Math.max(0, ...S.categories.map((c) => c.order)) + 1 }; S.categories.push(c); await L.saveCategory(c); }
      refresh();
    } });
  $$('[data-i]', s.body).forEach((b) => (b.onclick = () => { ic = b.dataset.i; $$('[data-i]', s.body).forEach((x) => x.classList.toggle('on', x === b)); }));
  $$('[data-c]', s.body).forEach((b) => (b.onclick = () => { color = b.dataset.c; $$('[data-c]', s.body).forEach((x) => x.classList.toggle('on', x === b)); }));
  $$('[data-inc]', s.body).forEach((b) => (b.onclick = () => $$('[data-inc]', s.body).forEach((x) => x.classList.toggle('on', x === b))));
  $('#k-del', s.body)?.addEventListener('click', async () => {
    const fb = cat.income ? 'Outras receitas' : 'Outros';
    for (const e of S.entries.filter((e) => e.category === cat.name)) { e.category = fb; await L.saveEntry(e); }
    S.categories = S.categories.filter((c) => c !== cat); await db.del('categories', cat.id); s.close(); refresh();
  });
}

// ---------- Saldo ----------
function balanceSheet() {
  const d = L.dashboard();
  const s = openSheet({ title: 'Saldo atual', saveLabel: 'Salvar', body: `
    <div class="field"><label>Quanto você tem hoje somando suas contas</label><input class="big num" id="z-bal" inputmode="decimal" value="${Money.plain(d.balance)}"></div>
    <div class="hint">A partir de agora o GFin atualiza o saldo com as receitas, despesas no débito/Pix/dinheiro e pagamentos de fatura. Compras no crédito só mexem no saldo quando a fatura é paga.</div>
    ${S.settings.anchorDate ? '<button class="btn btn-secondary btn-block" id="z-reset">Voltar ao saldo calculado (desde o início)</button>' : ''}`,
    async onSave() {
      S.settings.anchorCents = Money.parse($('#z-bal', s.body).value) || 0; S.settings.anchorDate = new Date().toISOString(); await L.saveSettings(); refresh();
    } });
  $('#z-reset', s.body)?.addEventListener('click', async () => { S.settings.anchorCents = 0; S.settings.anchorDate = null; await L.saveSettings(); s.close(); refresh(); });
}

// ---------- Backup, CSV, relatório ----------
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const blobToB64 = (b) => new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
async function backup() {
  toast('Gerando backup…');
  const atts = await db.all('attachments');
  const data = { app: 'GFin', version: 1, createdAt: new Date().toISOString(), settings: { ...S.settings, pinHash: null, credId: null, lockEnabled: false },
    entries: S.entries, cards: S.cards, debts: S.debts, bills: S.bills, categories: S.categories, rules: S.rules,
    attachments: await Promise.all(atts.map(async (a) => ({ id: a.id, ocrText: a.ocrText, createdAt: a.createdAt, data: await blobToB64(a.blob) }))) };
  await shareFile(new File([JSON.stringify(data)], `GFin-backup-${stamp()}.json`, { type: 'application/json' }));
}
function restore() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    let data; try { data = JSON.parse(await f.text()); } catch { toast('Arquivo inválido.'); return; }
    if (data.app !== 'GFin') { toast('Este arquivo não é um backup do GFin.'); return; }
    const ok = await confirmSheet('Restaurar backup?', `Os dados atuais serão substituídos pelos do arquivo (${data.entries.length} lançamentos, de ${fmt.dayTime(data.createdAt)}).`, [{ label: 'Substituir todos os dados', value: true, danger: true }]);
    if (!ok) return;
    const keepLock = { lockEnabled: S.settings.lockEnabled, pinHash: S.settings.pinHash, credId: S.settings.credId };
    await db.clearAll();
    await db.putMany('entries', data.entries); await db.putMany('cards', data.cards); await db.putMany('debts', data.debts);
    await db.putMany('bills', data.bills); await db.putMany('categories', data.categories);
    await db.putMany('rules', Object.entries(data.rules || {}).map(([key, category]) => ({ key, category })));
    for (const a of data.attachments || []) { const blob = await (await fetch(a.data)).blob(); await db.put('attachments', { id: a.id, ocrText: a.ocrText, createdAt: a.createdAt, blob }); }
    await db.put('meta', { key: 'settings', value: { ...data.settings, ...keepLock } });
    await L.load(); refresh(); toast(`Backup restaurado: ${data.entries.length} lançamentos.`);
  };
  inp.click();
}
async function exportCsv() {
  const rows = [['Data', 'Hora', 'Tipo', 'Descrição', 'Estabelecimento', 'Categoria', 'Forma de pagamento', 'Cartão', 'Fatura', 'Parcela', 'Valor', 'Situação', 'Origem', 'Observações']];
  for (const e of [...S.entries].sort((a, b) => a.date - b.date)) {
    const c = e.cardId && L.cardOf(e.cardId);
    rows.push([fmt.day(e.date), fmt.time(e.date), { expense: 'Despesa', income: 'Receita', invoicePayment: 'Pagamento de fatura' }[e.kind], e.title, e.merchant || '', e.category,
      METHODS[e.method] || '', c ? `${c.name} final ${c.lastDigits}` : '', e.invoiceKey ? MK.short(e.invoiceKey) : '', e.instCount > 1 ? `${e.instNo}/${e.instCount}` : '',
      Money.plain(e.kind === 'income' ? e.amountCents : -e.amountCents), e.status === 'pending' ? 'Pendente' : 'Confirmado', V.SOURCE_LABEL[e.source] || e.source, e.notes || '']);
  }
  await shareFile(new File([csv(rows)], `GFin-movimentacoes-${stamp()}.csv`, { type: 'text/csv' }));
}
function reportSheet() {
  const cur = MK.of(new Date());
  const s = openSheet({ title: 'Relatório mensal', saveLabel: 'Gerar', body: `
    <div class="field"><label>Mês</label><select id="r-m">${Array.from({ length: 12 }, (_, i) => MK.add(cur, -i)).map((k) => `<option value="${k}">${MK.long(k)}</option>`).join('')}</select></div>
    <div class="hint">O relatório abre numa página pronta para imprimir. No iPhone, toque em Compartilhar ▸ Imprimir ▸ e "afaste os dedos" na prévia (ou Compartilhar ▸ Salvar em Arquivos) para gerar o PDF.</div>`,
    onSave() { openReport(+$('#r-m', s.body).value); } });
}
function openReport(k) {
  const d = L.dashboard(); const es = d.inMonth(k).sort((a, b) => a.date - b.date);
  const inc = d.income(k), exp = d.expenses(k); const cats = d.categoryTotals(k);
  const w = window.open('', '_blank');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relatório GFin ${MK.long(k)}</title>
  <style>body{font:13px -apple-system,Segoe UI,sans-serif;color:#111;margin:24px}h1{font-size:22px;margin:0}h2{font-size:15px;margin:22px 0 8px}table{width:100%;border-collapse:collapse}
  td,th{padding:5px 4px;border-bottom:1px solid #eee;text-align:left}th{color:#666;font-weight:600}.r{text-align:right}.g{color:#15803d}.v{color:#dc2626}.m{color:#666}
  .bar{height:9px;border-radius:3px;display:inline-block}button{margin:10px 0;padding:10px 16px;border-radius:10px;border:0;background:#0f3d24;color:#fff;font-size:15px}@media print{button{display:none}}</style></head><body>
  <button onclick="print()">Imprimir / salvar PDF</button>
  <h1>GFin • Relatório financeiro</h1><div class="m">${MK.long(k)} • gerado em ${fmt.dayTime(new Date())}</div>
  <h2>Resumo</h2><table>
  <tr><td>Receitas</td><td class="r g">${Money.format(inc)}</td></tr><tr><td>Despesas</td><td class="r v">${Money.format(exp)}</td></tr>
  <tr><td>Resultado do mês</td><td class="r ${inc - exp >= 0 ? 'g' : 'v'}">${Money.format(inc - exp)}</td></tr><tr><td>Saldo atual</td><td class="r">${Money.format(d.balance)}</td></tr>
  <tr><td>Total de dívidas (inclui faturas em aberto)</td><td class="r v">${Money.format(d.totalDebt)}</td></tr>
  <tr><td>Renda comprometida</td><td class="r">${d.commitment == null ? 'renda não informada' : fmt.pct(d.commitment)}</td></tr></table>
  ${cats.length ? `<h2>Despesas por categoria</h2><table>${cats.map((c) => `<tr><td>${esc(c.name)}</td><td><span class="bar" style="width:${Math.max(2, (c.cents / cats[0].cents) * 160)}px;background:${c.color}"></span></td>
    <td class="r">${Money.format(c.cents)}</td><td class="r m">${fmt.pct(c.cents / Math.max(exp, 1))}</td></tr>`).join('')}</table>` : ''}
  <h2>Movimentações (${es.length})</h2><table><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Pagamento</th><th class="r">Valor</th></tr>
  ${es.map((e) => `<tr><td>${fmt.short(e.date)}</td><td>${esc(L.displayTitle(e))}</td><td>${esc(e.category)}</td><td>${esc(e.cardId ? L.cardOf(e.cardId)?.name || '' : METHODS[e.method] || '')}</td>
    <td class="r ${e.kind === 'income' ? 'g' : e.kind === 'invoicePayment' ? 'm' : 'v'}">${e.kind === 'income' ? '+ ' : '- '}${Money.format(e.amountCents)}</td></tr>`).join('')}</table>
  <p class="m" style="font-size:11px">Pagamentos de fatura aparecem em cinza: reduzem o saldo, mas não são somados como despesa (as compras já foram contadas).</p></body></html>`;
  if (w) { w.document.write(html); w.document.close(); }
  else shareFile(new File([html], `GFin-relatorio-${k}.html`, { type: 'text/html' }));
}

// ---------- Segurança: PIN e Face ID (WebAuthn, sem servidor) ----------
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gfin:' + s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64u = { enc: (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) };

function securitySheet() {
  const st = S.settings;
  const s = openSheet({ title: 'Segurança', cancelLabel: 'Fechar', body: `
    <div class="hint">O bloqueio pede um PIN (ou Face ID) ao abrir o GFin. O GFin não guarda senhas de banco, CVV nem números completos de cartão.</div>
    ${st.lockEnabled ? `<div class="banner info">${icon('lock')}<span>Bloqueio ligado${st.credId ? ' com Face ID' : ''}.</span></div>
      ${st.credId ? '' : `<button class="btn btn-primary btn-block" id="g-face">${icon('face')} Ativar Face ID</button>`}
      <button class="btn btn-secondary btn-block" id="g-pin">Trocar PIN</button><button class="btn btn-danger btn-block" id="g-off">Desligar bloqueio</button>`
      : `<button class="btn btn-primary btn-block" id="g-pin">${icon('lock')} Criar PIN de 4 dígitos</button>`}` });
  $('#g-pin', s.body)?.addEventListener('click', () => { s.close(); pinSetup(); });
  $('#g-off', s.body)?.addEventListener('click', async () => { Object.assign(st, { lockEnabled: false, pinHash: null, credId: null }); await L.saveSettings(); s.close(); refresh(); toast('Bloqueio desligado.'); });
  $('#g-face', s.body)?.addEventListener('click', async () => {
    try {
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'GFin', id: location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'gfin', displayName: 'GFin' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000 } });
      st.credId = b64u.enc(cred.rawId); await L.saveSettings(); s.close(); refresh(); toast('Face ID ativado.');
    } catch (e) { toast('Não foi possível ativar o Face ID neste aparelho.'); }
  });
}
function pinPad(title, sub, onDone) {
  const box = document.createElement('div'); box.className = 'lock';
  let pin = '';
  box.innerHTML = `<div class="logo"><span class="g">G</span><span class="f">F</span></div><b style="font-size:20px">${esc(title)}</b><div style="opacity:.7;font-size:14px;text-align:center">${esc(sub)}</div>
    <div class="pin-dots">${'<span></span>'.repeat(4)}</div>
    <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}</button>`).join('')}<button class="txt" data-x="face">${S.settings.credId ? 'Face ID' : ''}</button><button data-n="0">0</button><button class="txt" data-x="del">Apagar</button></div>`;
  document.body.appendChild(box);
  const dots = () => $$('.pin-dots span', box).forEach((d, i) => d.classList.toggle('on', i < pin.length));
  const api = { el: box, close: () => box.remove(), fail() { pin = ''; dots(); const p = $('.pin-dots', box); p.classList.add('shake'); setTimeout(() => p.classList.remove('shake'), 400); } };
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.n != null && pin.length < 4) { pin += b.dataset.n; dots(); if (pin.length === 4) setTimeout(() => onDone(pin, api), 120); }
    if (b.dataset.x === 'del') { pin = pin.slice(0, -1); dots(); }
    if (b.dataset.x === 'face') api.face?.();
  });
  return api;
}
function pinSetup() {
  pinPad('Crie um PIN', 'Ele será pedido ao abrir o GFin', (p1, a1) => {
    a1.close();
    pinPad('Confirme o PIN', 'Digite o mesmo PIN de novo', async (p2, a2) => {
      if (p1 !== p2) { a2.fail(); toast('Os PINs não conferem.'); return; }
      S.settings.pinHash = await sha(p1); S.settings.lockEnabled = true; await L.saveSettings(); a2.close(); refresh(); toast('Bloqueio ligado.');
    });
  });
}
async function faceUnlock() {
  try {
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rpId: location.hostname,
      allowCredentials: [{ type: 'public-key', id: b64u.dec(S.settings.credId) }], userVerification: 'required', timeout: 60000 } });
    return true;
  } catch { return false; }
}
let locked = false;
function lockScreen() {
  if (!S.settings.lockEnabled || !S.settings.pinHash || locked) return;
  locked = true;
  const pad = pinPad('GFin', 'Digite seu PIN', async (p, api) => {
    if ((await sha(p)) === S.settings.pinHash) { api.close(); locked = false; } else api.fail();
  });
  pad.face = async () => { if (S.settings.credId && (await faceUnlock())) { pad.close(); locked = false; } };
  if (S.settings.credId) setTimeout(() => pad.face(), 300);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); } else if (hiddenAt && Date.now() - hiddenAt > 60000) lockScreen(); });
let hiddenAt = 0;

// ---------- Início ----------
async function boot() {
  await L.load();
  render();
  lockScreen();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const p = new URLSearchParams(location.search);
  if (p.get('acao') === 'escanear') scanFlow();
  if (p.get('acao') === 'novo') entryEditor(null, 'expense');
  if (p.get('acao') === 'importar') importQueue();
  if (p.get('texto')) { const r = await L.ingest({ text: p.get('texto'), source: 'compartilhado' }); refresh(); toast(r.auto ? 'Registrado.' : 'Enviado para revisão.'); history.replaceState(null, '', location.pathname); }
}
boot().catch((e) => { console.error(e); document.body.insertAdjacentHTML('afterbegin', `<div class="banner" style="margin:16px">Erro ao abrir o GFin: ${esc(e.message)}</div>`); });
