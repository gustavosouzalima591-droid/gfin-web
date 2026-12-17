// Telas do GFin.
import { Money, MK, METHODS, DOC_LABEL, Invoice, parseText, addMonths } from './core.js';
import { S, dashboard, confirmed, pending, catOf, cardOf, displayTitle, invoices, invoice, usedLimit, calc, STATUS_LABEL, STATUS_BADGE,
  debtSum, installmentPlans } from './logic.js';
import { icon, esc, fmt, barChart, groupedBars, donut, lineChart, monthLabel, METHOD_ICON } from './ui.js';

export const money = (c) => (S.settings.hideValues ? 'R$ •••••' : Money.format(c));
const signed = (e) => (S.settings.hideValues ? '•••' : (e.kind === 'income' ? '+ ' : '- ') + Money.format(e.amountCents));
const amtClass = (e) => (e.kind === 'income' ? 'income' : e.kind === 'invoicePayment' ? 'muted' : 'expense');

export function catIcon(e) {
  if (e.kind === 'invoicePayment') return `<div class="ic" style="background:#64748B">${icon('card')}</div>`;
  const c = catOf(e.category);
  return `<div class="ic" style="background:${c?.color || '#8E8E93'}">${icon(c?.icon || 'tag')}</div>`;
}

export function entryRow(e, opts = {}) {
  const sub = [e.kind === 'invoicePayment' ? 'Pagamento de fatura' : e.category, e.cardId ? cardOf(e.cardId)?.name : METHODS[e.method]]
    .concat(e.source !== 'manual' ? [SOURCE_LABEL[e.source] || e.source] : []).filter(Boolean).join(' • ');
  return `<button class="item" data-act="edit-entry" data-id="${e.id}">${catIcon(e)}
    <div class="grow"><div class="t1 ellipsis">${esc(displayTitle(e))} ${e.attachments?.length ? icon('clip', 'muted') .replace('<svg', '<svg style="width:12px;height:12px"') : ''}</div>
    <div class="t2 ellipsis">${esc(opts.sub || sub)}</div>${opts.note ? `<div class="t2 warn">${esc(opts.note)}</div>` : ''}</div>
    <div class="amt ${amtClass(e)}">${signed(e)}</div></button>`;
}
export const SOURCE_LABEL = { manual: 'Manual', applepay: 'Apple Pay', sms: 'SMS', email: 'E-mail', compartilhado: 'Compartilhado', foto: 'Comprovante', colado: 'Texto colado', backup: 'Backup' };

// ---------- Início ----------
export function homeView() {
  const d = dashboard();
  const s = S.settings;
  const next4 = d.forecast.slice(0, 4).map((m) => ({ label: monthLabel(m.month), value: m.outflow }));
  const recent = confirmed().filter((e) => e.date <= new Date()).sort((a, b) => b.date - a.date).slice(0, 5);
  const cats = d.categoryTotals(d.cur);
  const months6 = Array.from({ length: 6 }, (_, i) => MK.add(d.cur, i - 5)).map((k) => ({ label: monthLabel(k), a: d.expenses(k), b: d.income(k) }));
  const last = months6[5].a, prev = months6[4].a;
  const queueOld = !s.lastImport || Date.now() - new Date(s.lastImport) > 86400000;
  return `
  <div class="row" style="justify-content:space-between;margin-top:4px">
    <div class="brand">${icon('bars')}<span>GFin</span></div>
    <div class="header-icons">
      <button class="icon-btn" data-act="pending" aria-label="Pendências">${icon('bell')}${d.pendingCount || d.overdueCount ? '<span class="dot"></span>' : ''}</button>
      <button class="icon-btn" data-act="tab" data-tab="settings" aria-label="Configurações">${icon('user')}</button>
    </div>
  </div>
  <div class="hello">${s.userName ? `Olá, ${esc(s.userName)}` : 'Olá!'}</div>
  <div class="stack">
    <div class="balance" data-act="forecast">
      <div class="grow"><div class="label">${s.anchorDate ? 'Saldo disponível' : 'Saldo calculado'}</div>
        <div class="value num">${money(d.balance)}</div><div class="sub">Entradas no mês: ${money(d.monthIncome)}</div></div>
      <button class="eye" data-act="toggle-hide" aria-label="Ocultar valores">${icon(s.hideValues ? 'eyeOff' : 'eye')}</button>
    </div>
    <div class="grid2">
      <div class="card stat"><div class="bar" style="background:var(--expense)"></div><div><div class="t">Dívidas restantes</div><div class="v num">${money(d.totalDebt)}</div></div></div>
      <div class="card stat"><div class="bar" style="background:var(--income)"></div><div><div class="t">Gastos do mês</div><div class="v num">${money(d.monthExpenses)}</div></div></div>
    </div>
    <div class="grid2">
      <button class="btn btn-primary" data-act="add" data-kind="expense">${icon('plus')} Adicionar gasto</button>
      <button class="btn btn-secondary" data-act="scan">${icon('camera')} Escanear comprovante</button>
    </div>
    ${d.pendingCount ? `<button class="banner" data-act="pending">${icon('alert')}<span class="grow">${d.pendingCount === 1 ? '1 registro aguardando revisão' : d.pendingCount + ' registros aguardando revisão'}</span>${icon('chevR')}</button>` : ''}
    ${queueOld ? `<button class="banner info" data-act="import-queue">${icon('inbox')}<span class="grow">Importar compras do Atalhos<br><span class="small muted" style="font-weight:400">${s.lastImport ? 'Última importação: ' + fmt.relative(s.lastImport) : 'Arquivo GFin/fila.txt do iCloud Drive'}</span></span>${icon('chevR')}</button>` : ''}
    <div class="card"><h3>Compromissos (R$)</h3>${S.settings.hideValues ? barChart(next4, { valueFmt: () => '•••' }) : barChart(next4)}
      ${next4.every((x) => !x.value) ? '<div class="hint">Cadastre contas fixas, cartões e dívidas para ver seus compromissos dos próximos meses.</div>' : ''}</div>
    <div class="card"><h3><span class="row" style="gap:8px"><span style="color:var(--accent);display:flex">${icon('cal').replace('<svg', '<svg style="width:20px;height:20px"')}</span>Próximos pagamentos</span>
      ${d.overdueCount ? `<span class="badge">${d.overdueCount} atrasado(s)</span>` : ''}</h3>
      <div class="list">${d.upcoming.length ? d.upcoming.slice(0, 6).map((u, i) => `
        <div class="item"><div class="ic plain" style="${u.overdue ? 'color:var(--expense)' : ''}">${icon(u.kind === 'invoice' ? 'card' : u.kind === 'debt' ? 'bank' : 'cal')}</div>
        <div class="grow"><div class="t1 ellipsis">${esc(u.title)}</div><div class="t2 ${u.overdue ? 'expense' : ''}">${u.overdue ? 'Venceu' : 'Venc.'} ${fmt.short(u.date)} • ${esc(u.sub)}</div></div>
        <div class="amt">${money(u.amount)}</div>
        ${u.kind === 'bill' ? `<button class="icon-btn" style="color:var(--accent)" data-act="pay-bill" data-id="${u.ref.id}" data-month="${u.month}" aria-label="Marcar como paga">${icon('checkCircle')}</button>` : ''}
        </div>`).join('') : '<div class="empty">Nada a pagar nos próximos 30 dias.</div>'}</div></div>
    <div class="card"><h3>Transações recentes <button class="link" data-act="tab" data-tab="movs">Ver todas ›</button></h3>
      <div class="list">${recent.length ? recent.map((e) => `<button class="item" data-act="edit-entry" data-id="${e.id}">
        <div class="ic plain">${icon(e.kind === 'invoicePayment' ? 'card' : catOf(e.category)?.icon || 'tag')}</div>
        <div class="grow"><div class="t1 ellipsis">${esc(displayTitle(e))}</div><div class="t2">${fmt.relative(e.date)}</div></div>
        <div class="amt ${amtClass(e)}">${signed(e)}</div></button>`).join('') : '<div class="empty">Nenhuma transação ainda. Toque em Adicionar gasto ou configure os Atalhos.</div>'}</div></div>
    <div class="grid2">
      <div class="card"><div class="small" style="color:var(--income);font-weight:600">Renda mensal</div><div class="bold num">${money(d.incomeRef)}</div><div class="tiny muted">${s.monthlyIncome ? 'informada' : 'receitas do mês'}</div></div>
      <div class="card"><div class="small warn" style="font-weight:600">Comprometido</div><div class="bold num">${d.commitment == null ? '—' : fmt.pct(d.commitment)}</div><div class="tiny muted">${d.commitment == null ? 'informe sua renda' : money(d.committed) + ' da renda'}</div></div>
      <div class="card"><div class="small" style="color:#3b82f6;font-weight:600">Contas do mês</div><div class="bold">${d.unpaidBills.length} pendente(s)</div><div class="tiny ${d.overdueBills.length ? 'expense' : 'muted'}">${d.overdueBills.length ? d.overdueBills.length + ' atrasada(s)' : 'nenhuma atrasada'}</div></div>
      <div class="card"><div class="small" style="color:#a855f7;font-weight:600">Faturas em aberto</div><div class="bold num">${money(d.cardsOpen)}</div><div class="tiny muted">${S.cards.length} cartão(ões)</div></div>
    </div>
    <div class="card"><h3>Gastos por categoria <span class="small muted" style="font-weight:400">${MK.long(d.cur)}</span></h3>
      ${cats.length ? `${donut(cats.map((c) => ({ value: c.cents, color: c.color })), S.settings.hideValues ? '•••' : Money.compact(d.monthExpenses), 'no mês')}
      <div class="legend">${cats.slice(0, 7).map((c) => `<div class="li"><span class="sw" style="background:${c.color}"></span><span class="grow">${esc(c.name)}</span>
        <span class="num">${money(c.cents)}</span><span class="muted small" style="width:38px;text-align:right">${fmt.pct(c.cents / Math.max(d.monthExpenses, 1))}</span></div>`).join('')}</div>`
      : '<div class="empty">Sem despesas neste mês.</div>'}</div>
    <div class="card"><h3>Comparação entre meses</h3>${groupedBars(months6)}
      ${prev > 0 ? `<div class="small ${last >= prev ? 'expense' : 'income'}" style="margin-top:6px">Gastos ${last >= prev ? 'subiram' : 'caíram'} ${fmt.pct(Math.abs(last - prev) / prev)} em relação a ${months6[4].label.toLowerCase()}.</div>` : ''}</div>
    <button class="card" style="text-align:left" data-act="forecast"><h3>Previsão de 12 meses ${icon('chevR').replace('<svg', '<svg style="width:18px;height:18px;color:var(--muted)"')}</h3>
      ${lineChart(d.forecast.map((m) => ({ label: monthLabel(m.month), value: m.balance })))}
      <div class="small ${d.forecast[11].balance < 0 ? 'expense' : 'muted'}">Saldo projetado em ${MK.short(d.forecast[11].month)}: ${money(d.forecast[11].balance)}</div></button>
  </div>`;
}

export function forecastBody() {
  const d = dashboard();
  const row = (t, v, inc) => (v ? `<div class="row small"><span class="grow muted">${t}</span><span class="${inc ? 'income' : 'expense'} num">${inc ? '+ ' : '- '}${money(v)}</span></div>` : '');
  return `<div class="hint">Renda mensal informada − contas fixas − faturas em aberto − parcelas de dívidas − lançamentos futuros já cadastrados. Não inclui gastos do dia a dia que ainda não aconteceram.</div>
  ${d.forecast.map((m) => `<div class="card"><h3>${MK.long(m.month)} <span class="${m.net >= 0 ? 'income' : 'expense'} num">${money(m.net)}</span></h3>
    ${row('Renda', m.income, true)}${row('Contas fixas', m.bills)}${row('Faturas de cartão', m.card)}${row('Parcelas de dívidas', m.debt)}${row('Outros lançamentos', m.other)}
    <div class="row small bold" style="margin-top:6px"><span class="grow">Saldo projetado</span><span class="num ${m.balance < 0 ? 'expense' : ''}">${money(m.balance)}</span></div></div>`).join('')}`;
}

// ---------- Movimentações ----------
export function movsView(ui) {
  const k = ui.month; const a = MK.first(k), b = MK.end(k); const q = (ui.search || '').toLowerCase();
  const items = confirmed().filter((e) => e.date >= a && e.date < b)
    .filter((e) => ui.filter === 'todos' || (ui.filter === 'despesas' ? e.kind === 'expense' : e.kind === 'income'))
    .filter((e) => !q || [displayTitle(e), e.merchant, e.category, e.notes].some((x) => (x || '').toLowerCase().includes(q)))
    .sort((x, y) => y.date - x.date);
  const inc = items.filter((e) => e.kind === 'income').reduce((s, e) => s + e.amountCents, 0);
  const exp = items.filter((e) => e.kind === 'expense').reduce((s, e) => s + e.amountCents, 0);
  const groups = {}; for (const e of items) (groups[e.date.toDateString()] = groups[e.date.toDateString()] || []).push(e);
  const pend = pending().length;
  return `<div class="view-title">Movimentações</div>
  <div class="card">
    <div class="month-nav"><button data-act="month" data-d="-1">${icon('chevL')}</button><b>${MK.long(k)}</b><button data-act="month" data-d="1">${icon('chevR')}</button></div>
    <div class="row" style="justify-content:space-between">
      <div><div class="tiny muted">Receitas</div><div class="income bold num">${money(inc)}</div></div>
      <div style="text-align:center"><div class="tiny muted">Despesas</div><div class="expense bold num">${money(exp)}</div></div>
      <div style="text-align:right"><div class="tiny muted">Resultado</div><div class="bold num ${inc - exp >= 0 ? 'income' : 'expense'}">${money(inc - exp)}</div></div>
    </div></div>
  <div class="stack" style="margin-top:12px">
    <input class="search" type="search" placeholder="Buscar" value="${esc(ui.search || '')}" data-input="search">
    <div class="seg">${['todos', 'despesas', 'receitas'].map((f) => `<button class="${ui.filter === f ? 'on' : ''}" data-act="filter" data-f="${f}">${f[0].toUpperCase() + f.slice(1)}</button>`).join('')}</div>
    ${pend ? `<button class="banner" data-act="pending">${icon('alert')}<span class="grow">${pend} aguardando revisão</span>${icon('chevR')}</button>` : ''}
  </div>
  ${Object.keys(groups).length ? Object.entries(groups).map(([day, es]) => `<div class="group-title">${fmt.dayHeader(es[0].date)}</div>
    <div class="card" style="padding:4px 14px"><div class="list">${es.map((e) => entryRow(e)).join('')}</div></div>`).join('')
    : `<div class="empty">Nenhuma movimentação em ${MK.long(k).toLowerCase()}.</div>`}`;
}

export function pendingBody() {
  const p = pending().sort((a, b) => b.createdAt - a.createdAt);
  if (!p.length) return '<div class="center">' + icon('checkCircle').replace('<svg', '<svg style="width:48px;height:48px;color:var(--income)"') + '<b>Tudo revisado</b><span class="muted">Não há registros aguardando revisão.</span></div>';
  return `<div class="card" style="padding:4px 14px"><div class="list">${p.map((e) => entryRow(e, { note: e.reviewNote, sub: `Recebido via ${SOURCE_LABEL[e.source] || e.source} em ${fmt.dayTime(e.createdAt)}` })).join('')}</div></div>
  <div class="hint">Toque em um registro para revisar e confirmar. Ao confirmar, ele passa a contar nos totais.</div>`;
}

// ---------- Cartões ----------
export function cardTile(c) {
  const inv = invoice(c, calc(c).invoiceFor(new Date())); const used = usedLimit(c);
  return `<button class="ccard" style="background:linear-gradient(135deg, ${c.color}, ${c.color}cc)" data-act="card" data-id="${c.id}">
    <div class="row" style="justify-content:space-between"><div><div class="bold">${esc(c.name)}</div><div class="tiny" style="opacity:.85">${esc(c.bank || 'Cartão de crédito')}</div></div>
    <div class="num" style="font-family:ui-monospace,monospace">•••• ${esc(c.lastDigits)}</div></div>
    <div><div class="tiny" style="opacity:.85">Fatura ${MK.short(inv.key)} • ${STATUS_LABEL[inv.status]}</div><div class="num" style="font-size:24px;font-weight:700">${money(inv.open)}</div>
    <div class="tiny" style="opacity:.8">Fecha ${fmt.short(inv.closing)} • vence ${fmt.short(inv.due)}</div></div>
    <div><div class="progress"><div style="width:${c.limitCents ? Math.min(100, (used / c.limitCents) * 100) : 0}%"></div></div>
    <div class="row tiny" style="justify-content:space-between;margin-top:4px"><span>Usado ${money(used)}</span><span>Disponível ${money(c.limitCents - used)}</span></div></div></button>`;
}
export function cardsView() {
  if (!S.cards.length) return `<div class="view-title">Cartões</div><div class="center">${icon('card').replace('<svg', '<svg style="width:52px;height:52px;color:var(--muted)"')}
    <b>Nenhum cartão</b><span class="muted">Cadastre seus cartões de crédito para acompanhar limites, faturas e parcelas.</span>
    <button class="btn btn-primary" data-act="card-new">${icon('plus')} Cadastrar cartão</button></div>`;
  const used = S.cards.reduce((a, c) => a + usedLimit(c), 0), limit = S.cards.reduce((a, c) => a + c.limitCents, 0);
  return `<div class="view-title">Cartões <button class="icon-btn" style="color:var(--accent)" data-act="card-new" aria-label="Novo cartão">${icon('plus')}</button></div>
  <div class="stack"><div class="card"><h3>Todos os cartões</h3><div class="row" style="justify-content:space-between">
    <div><div class="tiny muted">Usado</div><div class="expense bold num">${money(used)}</div></div>
    <div style="text-align:right"><div class="tiny muted">Disponível</div><div class="income bold num">${money(limit - used)}</div></div></div>
    <div class="progress" style="margin-top:8px"><div style="width:${limit ? Math.min(100, (used / limit) * 100) : 0}%;background:var(--expense)"></div></div></div>
    ${S.cards.map(cardTile).join('')}</div>`;
}
export function cardDetailBody(c) {
  const invs = invoices(c).reverse();
  return `${cardTile(c).replace('data-act="card"', 'data-act="noop"')}
  <div class="card"><div class="row small"><span class="grow muted">Limite</span><b class="num">${money(c.limitCents)}</b></div>
    <div class="row small"><span class="grow muted">Fechamento</span><b>dia ${c.closingDay}</b></div><div class="row small"><span class="grow muted">Vencimento</span><b>dia ${c.dueDay}</b></div></div>
  <div class="card" style="padding:4px 14px"><div class="list">${invs.map((i) => `<button class="item" data-act="invoice" data-card="${c.id}" data-key="${i.key}">
    <div class="grow"><div class="t1">${MK.long(i.key)}</div><div class="t2">vence ${fmt.day(i.due)}</div></div>
    <div style="text-align:right"><div class="amt">${money(i.total)}</div><span class="badge ${STATUS_BADGE[i.status]}">${STATUS_LABEL[i.status]}</span></div></button>`).join('')}</div></div>
  <div class="grid2"><button class="btn btn-secondary" data-act="card-edit" data-id="${c.id}">Editar</button><button class="btn btn-danger" data-act="card-del" data-id="${c.id}">Apagar cartão</button></div>
  <div class="hint">Ao apagar o cartão, as compras continuam salvas, mas deixam de estar ligadas a ele.</div>`;
}
export function invoiceBody(c, key) {
  const i = invoice(c, key);
  const es = S.entries.filter((e) => e.cardId === c.id && e.invoiceKey === key);
  const buys = es.filter((e) => e.kind === 'expense' && e.status !== 'pending').sort((a, b) => b.date - a.date);
  const pays = es.filter((e) => e.kind === 'invoicePayment');
  const r = (t, v, cls = '') => `<div class="row small"><span class="grow muted">${t}</span><b class="num ${cls}">${v}</b></div>`;
  return `<div class="card">${r('Total', money(i.total))}${r('Pago', money(i.paid))}${r('Em aberto', money(i.open), i.open ? 'expense' : 'income')}
    ${r('Fechamento', fmt.day(i.closing))}${r('Vencimento', fmt.day(i.due))}${r('Situação', STATUS_LABEL[i.status])}
    ${i.open > 0 ? `<button class="btn btn-primary btn-block" style="margin-top:10px" data-act="pay-invoice" data-card="${c.id}" data-key="${key}">${icon('check')} Registrar pagamento</button>` : ''}</div>
  ${pays.length ? `<div class="group-title">Pagamentos</div><div class="card" style="padding:4px 14px"><div class="list">${pays.map((e) => entryRow(e)).join('')}</div></div>` : ''}
  <div class="group-title">Compras (${buys.length})</div><div class="card" style="padding:4px 14px"><div class="list">${buys.length ? buys.map((e) => entryRow(e)).join('') : '<div class="empty">Nenhuma compra nesta fatura.</div>'}</div></div>`;
}

// ---------- Dívidas ----------
export function debtsView() {
  const plans = installmentPlans();
  const active = S.debts.filter((d) => !debtSum(d).settled), settled = S.debts.filter((d) => debtSum(d).settled);
  const rem = active.reduce((a, d) => a + debtSum(d).remaining, 0) + plans.reduce((a, p) => a + p.remaining, 0);
  const total = S.debts.reduce((a, d) => a + d.totalCents, 0) + plans.reduce((a, p) => a + p.total, 0);
  const paid = S.debts.reduce((a, d) => a + Math.min(debtSum(d).paid, d.totalCents), 0) + plans.reduce((a, p) => a + p.paid, 0);
  return `<div class="view-title">Dívidas <button class="icon-btn" style="color:var(--accent)" data-act="debt-new" aria-label="Nova dívida">${icon('plus')}</button></div>
  <div class="stack"><div class="card"><div class="tiny muted">Total a pagar</div><div class="expense num" style="font-size:28px;font-weight:700">${money(rem)}</div>
    <div class="progress" style="margin:8px 0"><div style="width:${total ? (paid / total) * 100 : 0}%"></div></div>
    <div class="small muted">${total ? `${fmt.pct(paid / total)} quitado • ${money(paid)} pagos` : 'Nenhuma dívida cadastrada'}</div></div>
  <div class="group-title" style="margin-top:6px">Empréstimos, financiamentos e dívidas</div>
  <div class="card" style="padding:4px 14px"><div class="list">${active.length ? active.map(debtRow).join('') : '<div class="empty">Nenhuma dívida em aberto.</div>'}</div></div>
  ${plans.length ? `<div class="group-title">Compras parceladas</div><div class="card" style="padding:4px 14px"><div class="list">${plans.map((p) => `<div class="item" style="display:block">
    <div class="row"><span class="t1 grow ellipsis">${esc(p.title)}</span><b class="num">${money(p.remaining)}</b></div>
    <div class="progress" style="margin:6px 0"><div style="width:${(p.paid / p.total) * 100}%"></div></div>
    <div class="t2">${p.paidCount}/${p.count} parcelas pagas • ${esc(METHODS[p.where] || p.where || '')}${p.next ? ' • próxima ' + fmt.short(p.next) : ''}</div></div>`).join('')}</div></div>
    <div class="hint">Calculado a partir das compras parceladas. A parcela conta como paga quando a fatura dela é paga.</div>` : ''}
  ${settled.length ? `<div class="group-title">Quitadas</div><div class="card" style="padding:4px 14px"><div class="list">${settled.map(debtRow).join('')}</div></div>` : ''}</div>`;
}
const DEBT_KIND = { emprestimo: 'Empréstimo', financiamento: 'Financiamento', pessoal: 'Dívida pessoal', parcelamento: 'Compra parcelada', cartao: 'Acordo de cartão', outro: 'Outra' };
export { DEBT_KIND };
function debtRow(d) {
  const s = debtSum(d); const od = s.overdue();
  return `<button class="item" style="display:block" data-act="debt" data-id="${d.id}">
    <div class="row"><span class="t1 grow ellipsis">${esc(d.name)}</span><b class="num">${money(s.remaining)}</b></div>
    <div class="progress" style="margin:6px 0"><div style="width:${s.percent * 100}%;${od ? 'background:var(--expense)' : ''}"></div></div>
    <div class="row t2"><span class="grow">${fmt.pct(s.percent)} quitado${s.count ? ` • ${s.instPaid}/${s.count} parcelas` : ''}</span>
    ${s.next ? `<span class="${od ? 'expense' : ''}">${od ? 'atrasada desde ' : 'vence '}${fmt.short(s.next)}</span>` : ''}</div></button>`;
}
export function debtDetailBody(d) {
  const s = debtSum(d); const pays = [...(d.payments || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
  const r = (t, v, cls = '') => `<div class="row small"><span class="grow muted">${t}</span><b class="num ${cls}">${v}</b></div>`;
  return `<div class="card"><div class="tiny muted">${DEBT_KIND[d.kind] || ''}${d.creditor ? ' • ' + esc(d.creditor) : ''}</div>
    <div class="num" style="font-size:28px;font-weight:700">${money(s.remaining)}</div><div class="small muted">restante de ${money(s.total)}</div>
    <div class="progress" style="margin:8px 0"><div style="width:${s.percent * 100}%"></div></div><div class="small income bold">${fmt.pct(s.percent)} quitado</div>
    ${!s.settled ? `<button class="btn btn-primary btn-block" style="margin-top:10px" data-act="debt-pay" data-id="${d.id}">${icon('plus')} Registrar pagamento</button>` : ''}</div>
  <div class="card">${r('Valor total', money(s.total))}${r('Já pago', money(s.paid))}${r('Restante', money(s.remaining))}
    ${s.count ? r('Parcela', money(s.value)) + r('Parcelas pagas', `${s.instPaid} de ${s.count}`) + r('Parcelas pendentes', s.instPending) : ''}
    ${s.next ? r('Próximo vencimento', fmt.day(s.next), s.overdue() ? 'expense' : '') : ''}${d.notes ? `<div class="hint" style="margin-top:6px">${esc(d.notes)}</div>` : ''}</div>
  ${s.count ? `<div class="group-title">Calendário de parcelas</div><div class="card" style="padding:4px 14px"><div class="list">${Array.from({ length: s.count }, (_, i) => i + 1).map((n) =>
    `<div class="item"><span style="color:${n <= s.instPaid ? 'var(--income)' : 'var(--muted)'};display:flex">${icon(n <= s.instPaid ? 'checkCircle' : 'cal').replace('<svg', '<svg style="width:20px;height:20px"')}</span>
    <span class="grow">Parcela ${n}</span><span class="small muted">${fmt.day(s.dueOf(n))}</span></div>`).join('')}</div></div>` : ''}
  <div class="group-title">Pagamentos (${pays.length})</div><div class="card" style="padding:4px 14px"><div class="list">${pays.length ? pays.map((p) => `<div class="item">
    <div class="grow"><div class="t1">${fmt.day(p.date)}</div>${p.note ? `<div class="t2">${esc(p.note)}</div>` : ''}</div><b class="income num">${money(p.amountCents)}</b>
    <button class="icon-btn muted" data-act="debt-pay-del" data-id="${d.id}" data-pid="${p.id}" aria-label="Apagar">${icon('trash')}</button></div>`).join('') : '<div class="empty">Nenhum pagamento registrado.</div>'}</div></div>
  <div class="grid2"><button class="btn btn-secondary" data-act="debt-edit" data-id="${d.id}">Editar</button><button class="btn btn-danger" data-act="debt-del" data-id="${d.id}">Apagar dívida</button></div>`;
}

// ---------- Configurações ----------
export function settingsView() {
  const s = S.settings; const d = dashboard();
  const li = (act, ic, t, right = '') => `<button class="item" data-act="${act}"><div class="ic" style="background:var(--accent)">${icon(ic)}</div><span class="grow t1">${t}</span><span class="muted small">${right}</span>${icon('chevR').replace('<svg', '<svg style="width:16px;height:16px;color:var(--muted)"')}</button>`;
  return `<div class="view-title">Configurações</div>
  <div class="stack">
    <div class="card"><div class="field"><label>Seu nome</label><input data-setting="userName" value="${esc(s.userName)}" placeholder="Nome"></div>
      <div class="field" style="margin-top:10px"><label>Renda mensal</label><input data-setting="monthlyIncome" inputmode="decimal" value="${s.monthlyIncome ? Money.plain(s.monthlyIncome) : ''}" placeholder="0,00"></div></div>
    <div class="card" style="padding:4px 14px"><div class="list">
      ${li('balance', 'money', 'Ajustar saldo atual', money(d.balance))}
      ${li('bills', 'cal', 'Contas fixas mensais', S.bills.length)}
      ${li('categories', 'tag', 'Categorias', S.categories.length)}
    </div></div>
    <div class="group-title">Registro automático</div>
    <div class="card" style="padding:4px 14px"><div class="list">
      ${li('tutorial', 'wand', 'Configurar automações no Atalhos')}
      ${li('import-queue', 'inbox', 'Importar fila do Atalhos', s.lastImport ? fmt.relative(s.lastImport) : 'nunca')}
      ${li('paste', 'text', 'Colar SMS ou notificação')}
    </div></div>
    <div class="card"><label class="switch"><span>Salvar automaticamente registros completos</span><input type="checkbox" data-toggle="autoSave" ${s.autoSave ? 'checked' : ''}></label>
      <div class="hint">Registros com valor e estabelecimento são salvos direto. Os incompletos ou possivelmente duplicados vão para Pendências.</div></div>
    <div class="group-title">Segurança</div>
    <div class="card" style="padding:4px 14px"><div class="list">${li('security', 'lock', 'Bloqueio com PIN / Face ID', s.lockEnabled ? (s.credId ? 'PIN + Face ID' : 'PIN') : 'desligado')}</div></div>
    <div class="group-title">Backup e exportação</div>
    <div class="card" style="padding:4px 14px"><div class="list">
      ${li('backup', 'download', 'Criar backup')}${li('restore', 'upload', 'Restaurar backup')}${li('csv', 'file', 'Exportar movimentações (CSV)')}${li('report', 'file', 'Relatório mensal (PDF)')}
    </div></div>
    <div class="hint">Os dados ficam somente neste iPhone (banco de dados do navegador). Faça backup de vez em quando e guarde no iCloud Drive. A leitura de comprovantes é feita no próprio aparelho.</div>
    <div class="hint" style="text-align:center">GFin web • ${S.entries.length} lançamentos</div>
  </div>`;
}

export function tutorialBody() {
  const sec = (n, t, steps, extra = '') => `<div class="card"><h3>${n}. ${t}</h3><ol class="steps">${steps.map((s) => `<li><span>${s}</span></li>`).join('')}</ol>${extra}</div>`;
  const tpl = (origem, campos) => `<code class="box">@@GFIN
origem: ${origem}
quando: [Data Atual]
${campos}
@@FIM</code>`;
  return `<div class="hint">O iPhone não deixa nenhum app ou site ler as notificações dos bancos. O GFin usa o app <b>Atalhos</b>: cada compra é anotada num arquivo no iCloud Drive (sem abrir nada), e você importa tudo com um toque no GFin.</div>
  ${sec(1, 'Compras no Apple Pay', [
    'Atalhos ▸ <b>Automação</b> ▸ <b>+</b> ▸ <b>Transação</b> ▸ escolha os cartões ▸ <b>Executar Imediatamente</b> ▸ Seguinte ▸ <b>Novo Atalho em Branco</b>.',
    'Adicione a ação <b>Texto</b> e escreva o modelo abaixo. Onde está entre colchetes, toque e escolha a variável: [Data Atual], Entrada do Atalho ▸ <b>Quantia</b>, ▸ <b>Comerciante</b>, ▸ <b>Cartão ou Passe</b>.',
    'Adicione a ação <b>Adicionar ao Arquivo de Texto</b> (Append to Text File): Texto = o Texto acima; arquivo <b>GFin/fila.txt</b> na pasta do Atalhos no iCloud Drive; marque "Nova linha".'],
    tpl('applepay', 'valor: [Quantia]\nloja: [Comerciante]\ncartao: [Cartão ou Passe]'))}
  ${sec(2, 'SMS de compra do banco', [
    'Atalhos ▸ Automação ▸ + ▸ <b>Mensagem</b>. Remetente: o banco (opcional). Mensagem contém: <b>compra</b>. Executar Imediatamente.',
    'Ação <b>Texto</b> com o modelo abaixo (texto = Entrada do Atalho ▸ <b>Conteúdo</b>) e depois <b>Adicionar ao Arquivo de Texto</b> no mesmo arquivo GFin/fila.txt.'],
    tpl('sms', 'texto: [Conteúdo da mensagem]'))}
  ${sec(3, 'E-mails do banco', [
    'Atalhos ▸ Automação ▸ + ▸ <b>E-mail</b>. Remetente e/ou Assunto contém (ex.: compra aprovada). Executar Imediatamente.',
    'Mesmo modelo, com origem <b>email</b> e texto = Entrada do Atalho. Funciona com e-mails do app Mail do iPhone.'],
    tpl('email', 'texto: [Entrada do Atalho]'))}
  ${sec(4, 'Importar no GFin', [
    'Abra o GFin e toque em <b>Importar compras do Atalhos</b> (no Início ou em Configurações).',
    'Escolha o arquivo <b>iCloud Drive ▸ Atalhos ▸ GFin ▸ fila.txt</b>. O GFin importa só o que é novo (nunca duplica) e o que estiver incompleto vai para Pendências.',
    'O arquivo pode continuar crescendo; se quiser, apague-o de vez em quando pelo app Arquivos.'])}
  ${sec(5, 'Notificação do app do banco', [
    'Tire um print da notificação ou do comprovante.',
    'No GFin, toque em <b>Escanear comprovante</b> ▸ escolha o print. O GFin lê o texto e mostra para você confirmar.',
    'Ou copie o texto da notificação/SMS e use <b>Colar SMS ou notificação</b>.'])}
  ${sec(6, 'Atalho na Tela de Início', ['No Safari, abra o GFin ▸ Compartilhar ▸ <b>Adicionar à Tela de Início</b>. Ele abre em tela cheia, como um app.'])}
  <div class="card"><h3>Como o GFin decide</h3><div class="small">✅ Valor + estabelecimento e sem duplicidade → salva sozinho.<br>⚠️ Faltou algo ou parece repetido → Pendências.<br>📷 Comprovantes por foto sempre passam pela sua revisão.<br>Nada é inventado: o que não aparece no texto fica em branco.</div></div>`;
}

export { DOC_LABEL, parseText, Invoice, addMonths };
