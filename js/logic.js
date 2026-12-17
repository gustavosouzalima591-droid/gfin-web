// Estado do app e regras que usam os dados salvos (cartões, faturas, painel, recebimento automático).
import { db, uid } from './db.js';
import { Money, MK, Invoice, parseText, suggestCategory, merchantKey, findDuplicates, debtSummary, buildForecast, addMonths, startOfDay } from './core.js';

export const DEFAULT_CATEGORIES = [
  ['Alimentação', 'food', '#F97316', false], ['Moradia', 'house', '#0EA5E9', false], ['Transporte', 'car', '#6366F1', false],
  ['Lazer', 'game', '#EC4899', false], ['Saúde', 'health', '#EF4444', false], ['Compras', 'bag', '#A855F7', false],
  ['Assinaturas', 'repeat', '#14B8A6', false], ['Eletrônicos', 'laptop', '#64748B', false], ['Dívidas', 'bank', '#B91C1C', false],
  ['Educação', 'book', '#CA8A04', false], ['Outros', 'dots', '#8E8E93', false],
  ['Salário', 'brief', '#22C55E', true], ['Freelas', 'cam2', '#16A34A', true], ['Outras receitas', 'money', '#4ADE80', true],
];

export const S = {
  entries: [], cards: [], debts: [], bills: [], categories: [], rules: {},
  settings: { userName: 'Gustavo', monthlyIncome: 0, anchorCents: 0, anchorDate: null, autoSave: true, hideValues: false,
    lockEnabled: false, pinHash: null, credId: null, importedHashes: [], lastImport: null },
};

export async function load() {
  const [entries, cards, debts, bills, categories, rules, meta] = await Promise.all(
    ['entries', 'cards', 'debts', 'bills', 'categories', 'rules', 'meta'].map((s) => db.all(s)));
  S.entries = entries.map(reviveEntry); S.cards = cards; S.debts = debts; S.bills = bills;
  S.categories = categories.sort((a, b) => a.order - b.order);
  S.rules = Object.fromEntries(rules.map((r) => [r.key, r.category]));
  const st = meta.find((m) => m.key === 'settings'); if (st) Object.assign(S.settings, st.value);
  if (!S.categories.length) {
    S.categories = DEFAULT_CATEGORIES.map(([name, icon, color, income], i) => ({ id: uid(), name, icon, color, income, order: i }));
    await db.putMany('categories', S.categories);
  }
}
const reviveEntry = (e) => ({ ...e, date: new Date(e.date), createdAt: new Date(e.createdAt) });
export const saveSettings = () => db.put('meta', { key: 'settings', value: S.settings });
export const saveEntry = (e) => db.put('entries', e);
export const saveCard = (c) => db.put('cards', c);
export const saveDebt = (d) => db.put('debts', d);
export const saveBill = (b) => db.put('bills', b);
export const saveCategory = (c) => db.put('categories', c);

export const confirmed = () => S.entries.filter((e) => e.status !== 'pending');
export const pending = () => S.entries.filter((e) => e.status === 'pending');
export const catOf = (name) => S.categories.find((c) => c.name === name);
export const cardOf = (id) => S.cards.find((c) => c.id === id);
export const displayTitle = (e) => { const b = e.title || e.merchant || (e.kind === 'income' ? 'Receita' : 'Despesa'); return e.instCount > 1 ? `${b} (${e.instNo}/${e.instCount})` : b; };

// ---------- Categorias ----------
export function suggest(merchant, income = false) {
  const s = suggestCategory(merchant, S.rules);
  return s && S.categories.some((c) => c.name === s && !!c.income === !!income) ? s : null;
}
export async function learn(merchant, category) {
  const key = merchantKey(merchant || ''); if (!key) return;
  S.rules[key] = category; await db.put('rules', { key, category });
}

// ---------- Cartões e faturas ----------
export const calc = (card) => new Invoice(card.closingDay, card.dueDay);
export function matchCard(digits, name) {
  if (digits && digits.length === 4) { const c = S.cards.find((x) => x.lastDigits === digits); if (c) return c; }
  const n = (name || '').toLowerCase();
  if (n) {
    let c = S.cards.find((x) => x.lastDigits && n.includes(x.lastDigits)); if (c) return c;
    c = S.cards.find((x) => x.name && (n.includes(x.name.toLowerCase()) || x.name.toLowerCase().includes(n))); if (c) return c;
    const byBank = S.cards.filter((x) => x.bank && n.includes(x.bank.toLowerCase())); if (byBank.length === 1) return byBank[0];
  }
  return null;
}
export function invoice(card, key, today = new Date()) {
  const es = S.entries.filter((e) => e.cardId === card.id && e.invoiceKey === key);
  const total = es.filter((e) => e.kind === 'expense' && e.status !== 'pending').reduce((a, e) => a + e.amountCents, 0);
  const paid = es.filter((e) => e.kind === 'invoicePayment').reduce((a, e) => a + e.amountCents, 0);
  const c = calc(card); const open = Math.max(total - paid, 0);
  return { key, total, paid, open, closing: c.closingDate(key), due: c.dueDate(key), status: c.status(key, open, total, today) };
}
export function invoices(card, today = new Date()) {
  const keys = new Set(S.entries.filter((e) => e.cardId === card.id && e.invoiceKey).map((e) => e.invoiceKey));
  keys.add(calc(card).invoiceFor(today));
  return [...keys].sort((a, b) => a - b).map((k) => invoice(card, k, today));
}
export const usedLimit = (card) => invoices(card).reduce((a, i) => a + i.open, 0);
export const STATUS_LABEL = { aberta: 'aberta', fechada: 'fechada', vencida: 'vencida', paga: 'paga', futura: 'futura' };
export const STATUS_BADGE = { aberta: 'blue', fechada: 'orange', vencida: '', paga: 'green', futura: 'gray' };

// ---------- Criação de lançamentos ----------
export function blankDraft(kind = 'expense') {
  return { kind, amountCents: 0, title: '', merchant: '', date: new Date(), category: kind === 'income' ? 'Salário' : 'Outros',
    method: kind === 'income' ? 'pix' : (S.cards.length ? 'credito' : 'pix'), cardId: S.cards.length === 1 ? S.cards[0].id : null,
    installments: 1, notes: '', source: 'manual', status: 'confirmed', rawText: null, bank: null, cardDigits: null, items: [], reviewNote: '', attachments: [] };
}

export async function createEntries(d) {
  const created = []; const count = Math.max(d.installments || 1, 1);
  const title = (d.title || '').trim() || d.merchant;
  const base = { kind: d.kind, title, merchant: d.merchant || null, category: d.category, method: d.method, notes: d.notes || '',
    status: d.status || 'confirmed', source: d.source || 'manual', rawText: d.rawText || null, bank: d.bank || null, cardDigits: d.cardDigits || null,
    items: d.items || [], reviewNote: d.reviewNote || '', createdAt: new Date(), debtId: d.debtId || null, billId: d.billId || null };
  const card = d.cardId ? cardOf(d.cardId) : null;
  if (d.kind === 'expense' && d.method === 'credito' && card) {
    const group = count > 1 ? uid() : null;
    for (const inst of calc(card).installments(d.amountCents, count, d.date)) {
      created.push({ ...base, id: uid(), amountCents: inst.amount, date: addMonths(d.date, inst.number - 1), cardId: card.id,
        invoiceKey: inst.invoice, group, instNo: inst.number, instCount: inst.count, attachments: [] });
    }
  } else {
    const group = count > 1 ? uid() : null;
    Invoice.split(d.amountCents, count).forEach((v, i) => created.push({ ...base, id: uid(), amountCents: v, date: addMonths(d.date, i),
      cardId: null, invoiceKey: null, group, instNo: i + 1, instCount: count, attachments: [] }));
  }
  if (d.attachments?.length) created[0].attachments = [...d.attachments];
  S.entries.push(...created);
  await db.putMany('entries', created);
  if (base.status === 'confirmed' && d.kind !== 'invoicePayment') await learn(d.merchant || title, d.category);
  return created;
}

export async function addAttachment(blob, ocrText = '') {
  const a = { id: uid(), blob, ocrText, createdAt: new Date().toISOString() };
  await db.put('attachments', a);
  return a.id;
}

export function refreshInvoice(e) {
  const card = e.cardId ? cardOf(e.cardId) : null;
  if (e.kind === 'expense' && e.method === 'credito' && card) {
    if (!e.group || e.instNo === 1) e.invoiceKey = calc(card).invoiceFor(e.date);
    else e.invoiceKey = MK.add(calc(card).invoiceFor(addMonths(e.date, -(e.instNo - 1))), e.instNo - 1);
  } else if (e.kind === 'expense') { e.invoiceKey = null; if (e.method !== 'credito') e.cardId = null; }
}

export async function deleteEntry(e, wholeGroup) {
  const victims = wholeGroup && e.group ? S.entries.filter((x) => x.group === e.group) : [e];
  const ids = new Set(victims.map((v) => v.id));
  S.entries = S.entries.filter((x) => !ids.has(x.id));
  await db.delMany('entries', [...ids]);
  const att = victims.flatMap((v) => v.attachments || []);
  if (att.length) await db.delMany('attachments', att);
}

export function duplicates(amount, date, merchant, exclude = []) {
  if (!(amount > 0)) return [];
  const ex = new Set(exclude);
  const pool = S.entries.filter((e) => e.kind !== 'invoicePayment' && !ex.has(e.id));
  const groupTotal = (e) => (e.group ? pool.filter((x) => x.group === e.group).reduce((a, x) => a + x.amountCents, 0) : e.amountCents);
  const cands = pool.map((e) => ({ id: e.id, amountCents: e.instCount > 1 && e.instNo === 1 ? groupTotal(e) : e.amountCents, date: e.date, merchant: e.merchant || e.title }))
    .concat(pool.filter((e) => e.instCount > 1 && e.instNo === 1).map((e) => ({ id: e.id, amountCents: e.amountCents, date: e.date, merchant: e.merchant || e.title })));
  const seen = new Set();
  return findDuplicates(amount, date, merchant, cands).filter((m) => !seen.has(m.id) && seen.add(m.id)).map((m) => S.entries.find((e) => e.id === m.id));
}

// ---------- Pagamentos ----------
export async function payInvoice(card, key, amount, date, method) {
  const e = { id: uid(), kind: 'invoicePayment', amountCents: amount, title: `Fatura ${card.name} ${MK.short(key)}`, merchant: null, date, category: 'Dívidas',
    method, cardId: card.id, invoiceKey: key, group: null, instNo: 1, instCount: 1, notes: '', status: 'confirmed', source: 'manual', items: [], reviewNote: '',
    attachments: [], createdAt: new Date() };
  S.entries.push(e); await saveEntry(e);
}
export async function payDebt(debt, amount, date, note, asExpense, method) {
  debt.payments = debt.payments || [];
  debt.payments.push({ id: uid(), amountCents: amount, date: date.toISOString(), note });
  await saveDebt(debt);
  if (asExpense) await createEntries({ ...blankDraft('expense'), amountCents: amount, title: `Pagamento: ${debt.name}`, merchant: debt.creditor || debt.name,
    date, category: 'Dívidas', method, cardId: null, notes: note, debtId: debt.id });
}
export async function payBill(bill, month, amount, date, method, asExpense) {
  bill.paidMonths = bill.paidMonths || [];
  if (!bill.paidMonths.includes(month)) bill.paidMonths.push(month);
  await saveBill(bill);
  if (asExpense) await createEntries({ ...blankDraft('expense'), amountCents: amount, title: bill.name, merchant: bill.name, date, category: bill.category,
    method, cardId: null, billId: bill.id });
}
export const debtPaid = (d) => (d.payments || []).reduce((a, p) => a + p.amountCents, 0);
export const debtSum = (d) => debtSummary(d, debtPaid(d));

// ---------- Recebimento automático (Atalhos / texto colado) ----------
export async function ingest({ text, source, amountText, merchantOverride, cardName, when, attachments = [], ocrText = '', forceReview = false }) {
  const full = [text, ocrText].filter(Boolean).join('\n');
  const p = parseText(full, when || new Date());
  const d = blankDraft(p.isIncome ? 'income' : 'expense');
  d.source = source; d.rawText = full || null; d.items = p.items; d.bank = p.bank; d.cardDigits = p.cardLastDigits; d.installments = p.installments || 1;
  d.attachments = attachments;
  const parsedAmount = amountText ? Money.parse(amountText) : null;
  d.amountCents = parsedAmount != null ? Math.abs(parsedAmount) : (p.amountCents || 0);
  const merchant = (merchantOverride || '').trim() || p.merchant;
  d.merchant = merchant || ''; d.title = merchant || '';
  const notes = [];
  if (p.date) d.date = p.date;
  else if (when) d.date = when;
  else if (['applepay', 'sms', 'email'].includes(source)) d.date = new Date();
  else { d.date = new Date(); notes.push('data não encontrada (usada a data de hoje)'); }
  const card = matchCard(p.cardLastDigits, cardName || p.bank);
  d.cardId = card ? card.id : null;
  if (p.paymentMethod) d.method = p.paymentMethod;
  else if (card) d.method = 'credito';
  else { d.method = 'outro'; if (source !== 'applepay') notes.push('forma de pagamento não identificada'); }
  if (d.method === 'credito' && !card && d.kind === 'expense') notes.push('cartão não cadastrado' + (p.cardLastDigits ? ` (final ${p.cardLastDigits})` : ''));
  const sug = suggest(merchant, d.kind === 'income');
  d.category = sug || (d.kind === 'income' ? 'Outras receitas' : 'Outros');
  if (!sug) notes.push('categoria não identificada');
  const missing = [];
  if (!(d.amountCents > 0)) missing.push('valor');
  if (!d.merchant) missing.push(d.kind === 'income' ? 'origem' : 'estabelecimento');
  const dups = duplicates(d.amountCents, d.date, merchant);
  const reasons = [];
  if (missing.length) reasons.push('faltou: ' + missing.join(', '));
  if (dups.length) reasons.push(`possível duplicidade com "${displayTitle(dups[0])}" de ${dups[0].date.toLocaleDateString('pt-BR')}`);
  if (forceReview) reasons.push('revise os dados lidos do comprovante');
  const auto = S.settings.autoSave && !missing.length && !dups.length && !forceReview;
  d.status = auto ? 'confirmed' : 'pending';
  d.reviewNote = [...reasons, ...(auto ? [] : notes)].join('; ');
  if (auto && notes.length) d.notes = 'Observação automática: ' + notes.join('; ');
  const created = await createEntries(d);
  return { created, auto, draft: d };
}

// ---------- Painel ----------
export function dashboard(today = new Date()) {
  const cur = MK.of(today);
  const conf = confirmed();
  const inMonth = (k) => { const a = MK.first(k), b = MK.end(k); return conf.filter((e) => e.date >= a && e.date < b); };
  const expenses = (k) => inMonth(k).filter((e) => e.kind === 'expense').reduce((a, e) => a + e.amountCents, 0);
  const income = (k) => inMonth(k).filter((e) => e.kind === 'income').reduce((a, e) => a + e.amountCents, 0);
  const anchor = S.settings.anchorDate ? new Date(S.settings.anchorDate) : null;
  let balance = S.settings.anchorCents || 0;
  for (const e of conf) {
    if (e.date > today || (anchor && e.date <= anchor)) continue;
    if (e.kind === 'income') balance += e.amountCents;
    else if (e.kind === 'invoicePayment') balance -= e.amountCents;
    else if (e.method !== 'credito') balance -= e.amountCents;
  }
  const debtsRemaining = S.debts.reduce((a, d) => a + debtSum(d).remaining, 0);
  const cardsOpen = S.cards.reduce((a, c) => a + usedLimit(c), 0);
  const activeBills = S.bills.filter((b) => b.active !== false);
  const unpaidBills = activeBills.filter((b) => !(b.paidMonths || []).includes(cur)).sort((a, b) => a.dueDay - b.dueDay);
  const sod = startOfDay(today);
  const overdueBills = unpaidBills.filter((b) => startOfDay(MK.date(cur, b.dueDay)) < sod);

  const limit = new Date(today); limit.setDate(limit.getDate() + 30);
  const upcoming = [];
  for (const m of [cur, MK.add(cur, 1)]) for (const b of activeBills) {
    if ((b.paidMonths || []).includes(m)) continue;
    const due = MK.date(m, b.dueDay);
    if (due <= limit) upcoming.push({ kind: 'bill', ref: b, month: m, title: b.name, sub: 'Conta fixa', date: due, amount: b.amountCents, overdue: startOfDay(due) < sod });
  }
  for (const c of S.cards) for (const inv of invoices(c, today)) if (inv.open > 0 && inv.due <= limit)
    upcoming.push({ kind: 'invoice', ref: c, title: `Fatura do cartão (${c.name})`, sub: MK.short(inv.key), date: inv.due, amount: inv.open, overdue: inv.status === 'vencida', key: inv.key });
  for (const d of S.debts) {
    const s = debtSum(d);
    if (s.next && s.next <= limit) upcoming.push({ kind: 'debt', ref: d, title: d.name, sub: s.count ? `Parcela ${s.instPaid + 1}/${s.count}` : 'Dívida',
      date: s.next, amount: s.value ? Math.min(s.value, s.remaining) : s.remaining, overdue: s.overdue(today) });
  }
  upcoming.sort((a, b) => a.date - b.date);

  const billsTotal = activeBills.reduce((a, b) => a + b.amountCents, 0);
  const invThisMonth = S.cards.reduce((a, c) => a + invoices(c, today).filter((i) => MK.of(i.due) === cur).reduce((x, i) => x + i.total, 0), 0);
  const debtThisMonth = S.debts.reduce((a, d) => a + (debtSum(d).schedule(cur, 1)[cur] || 0)
    + (d.payments || []).filter((p) => MK.of(p.date) === cur).reduce((x, p) => x + p.amountCents, 0), 0);
  const committed = billsTotal + invThisMonth + debtThisMonth;
  const incomeRef = S.settings.monthlyIncome > 0 ? S.settings.monthlyIncome : income(cur);

  const categoryTotals = (k) => {
    const m = {}; for (const e of inMonth(k)) if (e.kind === 'expense') m[e.category] = (m[e.category] || 0) + e.amountCents;
    return Object.entries(m).map(([name, cents]) => ({ name, cents, color: catOf(name)?.color || '#8E8E93' })).sort((a, b) => b.cents - a.cents);
  };

  // Previsão 12 meses
  const cardByMonth = {}; for (const c of S.cards) for (const inv of invoices(c, today)) if (inv.open > 0) {
    const k = Math.max(MK.of(inv.due), cur); cardByMonth[k] = (cardByMonth[k] || 0) + inv.open; }
  const debtByMonth = {}; for (const d of S.debts) for (const [k, v] of Object.entries(debtSum(d).schedule(cur, 12))) debtByMonth[k] = (debtByMonth[k] || 0) + v;
  const other = {}, extraIncome = {};
  for (const e of conf) if (e.date > today) {
    const k = MK.of(e.date);
    if (e.kind === 'expense' && e.method !== 'credito' && !e.debtId && !e.billId) other[k] = (other[k] || 0) + e.amountCents;
    if (e.kind === 'income') extraIncome[k] = (extraIncome[k] || 0) + e.amountCents;
  }
  other[cur] = (other[cur] || 0) - activeBills.filter((b) => (b.paidMonths || []).includes(cur)).reduce((a, b) => a + b.amountCents, 0);
  const received = conf.filter((e) => e.kind === 'income' && e.date <= today && MK.of(e.date) === cur).reduce((a, e) => a + e.amountCents, 0);
  extraIncome[cur] = (extraIncome[cur] || 0) - Math.min(received, S.settings.monthlyIncome || 0);
  const forecast = buildForecast({ start: cur, months: 12, startingBalance: balance, monthlyIncome: S.settings.monthlyIncome || 0, extraIncome,
    monthlyBills: billsTotal, cardByMonth, debtByMonth, otherByMonth: other });

  return { cur, balance, monthExpenses: expenses(cur), monthIncome: income(cur), expenses, income, inMonth, debtsRemaining, cardsOpen,
    totalDebt: debtsRemaining + cardsOpen, unpaidBills, overdueBills, upcoming, overdueCount: upcoming.filter((u) => u.overdue).length,
    committed, incomeRef, commitment: incomeRef > 0 ? committed / incomeRef : null, categoryTotals, forecast, pendingCount: pending().length };
}

export function installmentPlans(today = new Date()) {
  const groups = {};
  for (const e of S.entries) if (e.group && e.status !== 'pending' && e.kind === 'expense') (groups[e.group] = groups[e.group] || []).push(e);
  const out = [];
  for (const [id, items] of Object.entries(groups)) {
    items.sort((a, b) => a.instNo - b.instNo);
    const isPaid = (e) => { const c = e.cardId && cardOf(e.cardId); return c && e.invoiceKey ? invoice(c, e.invoiceKey, today).open === 0 : e.date <= today; };
    const paid = items.filter(isPaid); if (paid.length === items.length) continue;
    const total = items.reduce((a, e) => a + e.amountCents, 0), paidC = paid.reduce((a, e) => a + e.amountCents, 0);
    const f = items[0];
    out.push({ id, title: f.title || f.merchant || 'Compra parcelada', where: f.cardId ? cardOf(f.cardId)?.name : f.method, total, paid: paidC,
      remaining: total - paidC, count: f.instCount, paidCount: paid.length, next: items.find((e) => !isPaid(e))?.date });
  }
  return out.sort((a, b) => (a.next || 0) - (b.next || 0));
}
