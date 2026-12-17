// GFin – regras de negócio (sem interface). Mesma lógica do app nativo (FinanceCore), em JavaScript.
// Valores sempre em centavos (inteiros). Meses como inteiros AAAAMM.

// ---------- Texto ----------
export const fold = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const collapse = (s) => (s || '').split(/[ \t]+/).filter(Boolean).join(' ');
export function merchantKey(s) {
  const f = fold(s).replace(/[^a-z ]/g, ' ');
  return f.split(' ').filter((w) => w.length > 1).join(' ');
}

// ---------- Dinheiro ----------
export const Money = {
  format(cents) {
    const neg = cents < 0; const a = Math.abs(Math.round(cents));
    const reais = Math.floor(a / 100), c = a % 100;
    const body = 'R$ ' + reais.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + String(c).padStart(2, '0');
    return neg ? '-' + body : body;
  },
  plain(cents) {
    const neg = cents < 0; const a = Math.abs(cents);
    return (neg ? '-' : '') + Math.floor(a / 100) + ',' + String(a % 100).padStart(2, '0');
  },
  compact(cents) { const f = Money.format(Math.round(cents / 100) * 100); return f.slice(0, -3); },
  parse(raw) {
    if (raw === null || raw === undefined) return null;
    if (typeof raw === 'number') return Math.round(raw * 100);
    let s = String(raw).trim().replace(/R\$|BRL|\u00a0|\s/g, '');
    let neg = false; if (s.startsWith('-')) { neg = true; s = s.slice(1); }
    if (!s || !/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
    const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    let ip = s, fp = '';
    const split = (i) => { ip = s.slice(0, i); fp = s.slice(i + 1); };
    if (lc >= 0 && ld >= 0) split(Math.max(lc, ld));
    else if (lc >= 0) { if ((s.match(/,/g) || []).length > 1) { ip = s; } else split(lc); }
    else if (ld >= 0) { const after = s.slice(ld + 1); if (after.length === 3) ip = s; else split(ld); }
    const id = ip.replace(/\D/g, ''); let fd = fp.replace(/\D/g, '').slice(0, 2);
    while (fd.length < 2) fd += '0';
    const v = parseInt(id || '0', 10) * 100 + parseInt(fd, 10);
    if (Number.isNaN(v)) return null;
    return neg ? -v : v;
  },
};

// ---------- Meses ----------
export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MK = {
  of(date) { const d = new Date(date); return d.getFullYear() * 100 + d.getMonth() + 1; },
  make(y, m) { while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return y * 100 + m; },
  y: (k) => Math.floor(k / 100),
  m: (k) => k % 100,
  add(k, n) { return MK.make(MK.y(k), MK.m(k) + n); },
  diff(a, b) { return (MK.y(b) - MK.y(a)) * 12 + (MK.m(b) - MK.m(a)); },
  first(k) { return new Date(MK.y(k), MK.m(k) - 1, 1, 0, 0, 0); },
  end(k) { return MK.first(MK.add(k, 1)); },
  days(k) { return new Date(MK.y(k), MK.m(k), 0).getDate(); },
  date(k, day) { return new Date(MK.y(k), MK.m(k) - 1, Math.min(Math.max(day, 1), MK.days(k)), 12, 0, 0); },
  short(k) { return `${MONTHS_SHORT[MK.m(k) - 1]}/${MK.y(k)}`; },
  long(k) { const n = MONTHS[MK.m(k) - 1]; return n[0].toUpperCase() + n.slice(1) + ' de ' + MK.y(k); },
};
export const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addMonths = (d, n) => {
  const x = new Date(d); const day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n);
  x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x;
};

// ---------- Leitura de textos (SMS, e-mail, comprovantes) ----------
const RE = {
  amount: /(?:R\$|BRL)\s*(-?\d{1,3}(?:\.\d{3})+,\d{2}|-?\d+,\d{2}|-?\d+\.\d{2}(?!\d)|-?\d+)/gi,
  bare: /(?<![\d/.,])(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2})(?![\d/])/g,
  dateNum: /(?<!\d)(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?(?![\d/])/g,
  dateIso: /(?<!\d)(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/g,
  dateText: /(?<!\d)(\d{1,2})\s*(?:de\s+)?(jan(?:eiro)?|fev(?:ereiro)?|mar(?:co|ço)?|abr(?:il)?|mai(?:o)?|jun(?:ho)?|jul(?:ho)?|ago(?:sto)?|set(?:embro)?|out(?:ubro)?|nov(?:embro)?|dez(?:embro)?)\.?(?:\s*(?:de\s+)?(\d{4}))?(?![a-z])/gi,
  time: /(?<!\d)([01]?\d|2[0-3])(?::|h)([0-5]\d)(?::([0-5]\d))?(?!\d)/i,
  card: /(?:final|terminad[oa] em|cart[aã]o)\s*(?:n[º°o.]*\s*)?(?:de\s+)?(?:cr[eé]dito\s+|d[eé]bito\s+)?(?:\*+\s*)?[:\-]?\s*(\d{4})(?!\d)|\*{2,}\s*(\d{4})(?!\d)|(?:x{4}|\.{4})\s*(\d{4})(?!\d)/i,
  inst: /(?<!\d)(\d{1,2})\s*x\b|(?<!\d)(\d{1,2})\s*parcelas|parc(?:ela)?\.?\s*\d{1,2}\s*(?:\/|de)\s*(\d{1,2})/gi,
  labelInline: /^\s*(?:estabelecimento|loja|local|comerciante|destinat[aá]rio|favorecido|recebedor|benefici[aá]rio|quem recebeu|para|nome do recebedor|nome do favorecido|raz[aã]o social|cedente)\s*[:\-]\s*(.+)$/i,
  labelOnly: /^\s*(?:estabelecimento|loja|local|destinat[aá]rio|favorecido|recebedor|benefici[aá]rio|quem recebeu|para|nome do recebedor|nome do favorecido|raz[aã]o social|cedente|destino)\s*:?\s*$/i,
  company: /\b(ltda|eireli|s\.?\s?a\.?|me|epp|mei)\.?\s*$/i,
  phrase: /(?:\bem|\bno estabelecimento|\bna loja|\bcompra(?: aprovada| realizada)? (?:no|na|de))\s+([A-Za-zÀ-ÿ0-9*&'._\- ]{3,60}?)(?=\s*(?:,|\.(?:\s|$)|;| - |\bno valor\b|\bvalor\b|\bde R\$|R\$|\bem \d|\bpara o\b|\bno cart|\bcart[aã]o\b|\bfinal\b|\b[àa]s\b|\bdia\b|\baprovad|\bfoi\b|\bcom\b|\d{1,2}\/\d{1,2}|$))/gi,
};

export const BANKS = [
  [/nubank|\bnu pagamentos/i, 'Nubank'], [/ita[uú]/i, 'Itaú'], [/bradesco/i, 'Bradesco'], [/santander/i, 'Santander'],
  [/banco do brasil|^bb[:\s]|\bbb cart/im, 'Banco do Brasil'], [/\bcaixa\b|cef\b/i, 'Caixa'], [/banco inter|\binter[:\s]/i, 'Inter'],
  [/\bc6\b|c6 bank/i, 'C6 Bank'], [/picpay/i, 'PicPay'], [/mercado ?pago/i, 'Mercado Pago'], [/\bbtg\b/i, 'BTG Pactual'],
  [/sicoob/i, 'Sicoob'], [/sicredi/i, 'Sicredi'], [/\bneon\b/i, 'Neon'], [/pagbank|pagseguro/i, 'PagBank'], [/\bxp\b/i, 'XP'],
  [/will bank/i, 'Will Bank'], [/banrisul/i, 'Banrisul'], [/\bnext\b/i, 'Next'], [/porto (?:seguro|bank)/i, 'Porto Bank'], [/\boriginal\b/i, 'Banco Original'],
];
const STOP = ['compra aprovada', 'compra realizada', 'transacao aprovada', 'transacao realizada', 'aprovada', 'aprovado', 'seu cartao', 'cartao',
  'credito', 'debito', 'final', 'no valor de', 'valor', 'compra', 'de r', 'pix', 'voce', 'sua conta', 'conta', 'saldo', 'limite', 'disponivel',
  'parcela', 'parcelas', 'fatura', 'dia'];

export const DOC_LABEL = { pix: 'Comprovante de Pix', cartao: 'Comprovante de cartão', cupomFiscal: 'Cupom fiscal', notaFiscal: 'Nota fiscal',
  boleto: 'Boleto', recibo: 'Recibo', transferencia: 'Comprovante de transferência', desconhecido: 'Documento' };

export const METHODS = { credito: 'Cartão de crédito', debito: 'Cartão de débito', pix: 'Pix', dinheiro: 'Dinheiro', boleto: 'Boleto', transferencia: 'Transferência', outro: 'Outro' };

function allMatches(re, s) { re.lastIndex = 0; return [...s.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))]; }

export function parseText(text, ref = new Date()) {
  const lines = String(text || '').split(/\r?\n/).map((l) => collapse(l.trim())).filter(Boolean);
  const joined = lines.join('\n');
  const f = fold(joined);
  const r = { amountCents: null, merchant: null, date: null, hasTime: false, bank: null, cardLastDigits: null, paymentMethod: null,
    installments: null, dueDate: null, items: [], isIncome: false, documentType: 'desconhecido' };
  r.documentType = detectDoc(f);
  r.isIncome = ['pix recebido', 'voce recebeu', 'recebeu um pix', 'recebeu uma transferencia', 'transferencia recebida', 'deposito recebido',
    'credito em conta', 'credito de salario', 'salario creditado', 'ted recebida', 'estorno'].some((k) => f.includes(k));
  r.bank = (BANKS.find(([re]) => re.test(f)) || [])[1] || null;
  r.paymentMethod = detectMethod(f, r.documentType);
  const cm = joined.match(RE.card); r.cardLastDigits = cm ? (cm[1] || cm[2] || cm[3]) : null;
  for (const m of allMatches(RE.inst, joined)) { const v = parseInt(m[1] || m[2] || m[3], 10); if (v >= 1 && v <= 48) { r.installments = v; break; } }
  r.amountCents = detectAmount(lines);
  const d = detectDates(lines, ref); r.date = d.date; r.hasTime = d.hasTime; r.dueDate = d.due;
  r.merchant = detectMerchant(lines, r.documentType);
  if (r.documentType === 'cupomFiscal' || r.documentType === 'notaFiscal') r.items = detectItems(lines);
  r.isReliable = (r.amountCents || 0) > 0 && !!r.merchant;
  r.missing = [];
  if (!((r.amountCents || 0) > 0)) r.missing.push('valor');
  if (!r.merchant) r.missing.push(r.isIncome ? 'origem' : 'estabelecimento');
  if (!r.date) r.missing.push('data');
  return r;
}

function detectDoc(f) {
  if (f.includes('boleto') || f.includes('linha digitavel') || f.includes('codigo de barras')) return 'boleto';
  if (f.includes('pix')) return 'pix';
  if (f.includes('danfe') || f.includes('nota fiscal') || f.includes('nf-e')) return (f.includes('consumidor') || f.includes('nfc-e')) ? 'cupomFiscal' : 'notaFiscal';
  if (f.includes('cupom fiscal') || f.includes('nfc-e') || f.includes('extrato no') || f.includes('sat no')) return 'cupomFiscal';
  if (f.includes('recibo')) return 'recibo';
  if (f.includes(' ted') || f.includes('ted ') || f.includes('transferencia')) return 'transferencia';
  if (['via cliente', 'via do cliente', 'cielo', 'getnet', 'stone', 'rede', 'cartao'].some((k) => f.includes(k))) return 'cartao';
  return 'desconhecido';
}

function detectMethod(f, doc) {
  if (doc === 'pix' || f.includes('pix')) return 'pix';
  if (doc === 'boleto') return 'boleto';
  if (f.includes('debito') && !f.includes('debito automatico')) return 'debito';
  if (f.includes('credito') && !f.includes('credito em conta')) return 'credito';
  if (f.includes('transferencia')) return 'transferencia';
  if (f.includes('dinheiro')) return 'dinheiro';
  return null;
}

function amountsIn(line, allowBare) {
  let res = allMatches(RE.amount, line).map((m) => Money.parse(m[1])).filter((v) => v > 0);
  if (!res.length && allowBare) res = allMatches(RE.bare, line).map((m) => Money.parse(m[1])).filter((v) => v > 0);
  return res;
}

function detectAmount(lines) {
  const priority = ['valor total', 'total a pagar', 'valor a pagar', 'valor pago', 'valor da compra', 'valor do pagamento', 'valor da transferencia',
    'valor do pix', 'valor do documento', 'valor cobrado', 'total'];
  const ignore = ['subtotal', 'troco', 'desconto', 'tributos', 'impostos', 'lei 12.741', 'limite', 'saldo', 'disponivel', 'acrescimo'];
  for (const key of priority) {
    for (let i = 0; i < lines.length; i++) {
      const f = fold(lines[i]);
      if (!f.includes(key) || ignore.some((k) => f.includes(k))) continue;
      const a = amountsIn(lines[i], true); if (a.length) return a[a.length - 1];
      if (i + 1 < lines.length) { const b = amountsIn(lines[i + 1], true); if (b.length) return b[0]; }
    }
  }
  for (const line of lines) {
    const f = fold(line);
    if (ignore.some((k) => f.includes(k))) {
      const cuts = ['limite', 'saldo', 'disponivel'].map((k) => f.indexOf(k)).filter((i) => i >= 0);
      const prefix = line.slice(0, cuts.length ? Math.min(...cuts) : line.length);
      const a = amountsIn(prefix, false); if (a.length) return a[0];
      continue;
    }
    const a = amountsIn(line, false); if (a.length) return a[0];
  }
  return null;
}

function makeDate(day, month, year, ref) {
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;
  const refYear = ref.getFullYear();
  if (year != null && (year < 2000 || year > refYear + 30)) return null;
  let y = year ?? refYear;
  let d = new Date(y, month - 1, day, 12);
  if (year == null && d - ref > 3 * 86400000) { y -= 1; d = new Date(y, month - 1, day, 12); }
  if (d.getDate() !== day) return null;
  return { y, m: month, d: day };
}

function datesIn(line, ref) {
  const out = [];
  for (const m of allMatches(RE.dateIso, line)) {
    const c = makeDate(+m[3], +m[2], +m[1], ref);
    if (c) { if (m[4]) { c.h = +m[4]; c.mi = +m[5]; } out.push([m.index, c]); }
  }
  for (const m of allMatches(RE.dateNum, line)) {
    if (out.some(([i]) => Math.abs(i - m.index) < 8)) continue;
    let y = null; if (m[3]) y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    const c = makeDate(+m[1], +m[2], y, ref); if (c) out.push([m.index, c]);
  }
  for (const m of allMatches(RE.dateText, line)) {
    const tok = fold(m[2]); const mo = MONTHS_SHORT.findIndex((s) => tok.startsWith(fold(s))) + 1;
    if (!mo) continue;
    const c = makeDate(+m[1], mo, m[3] ? +m[3] : null, ref); if (c) out.push([m.index, c]);
  }
  return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}

function detectDates(lines, ref) {
  let main = null, due = null, time = null;
  lines.forEach((line, i) => {
    const f = fold(line);
    const isDue = f.includes('venc') || (i > 0 && fold(lines[i - 1]).endsWith('vencimento'));
    const ignored = ['validade', 'emissao do boleto', 'nascimento', 'autorizacao'].some((k) => f.includes(k));
    for (const c of datesIn(line, ref)) {
      if (isDue) { if (!due) due = c; } else if (!ignored && !main) main = c;
    }
    if (!time && !isDue) { const m = line.match(RE.time); if (m) time = [+m[1], +m[2]]; }
  });
  const build = (c, withTime) => {
    if (!c) return null;
    if (c.h != null) return new Date(c.y, c.m - 1, c.d, c.h, c.mi);
    if (withTime && time) return new Date(c.y, c.m - 1, c.d, time[0], time[1]);
    return new Date(c.y, c.m - 1, c.d, 12, 0);
  };
  return { date: build(main, true), hasTime: !!main && (!!time || main.h != null), due: build(due, false) };
}

function cleanMerchant(raw) {
  let s = String(raw).replace(/^[\s.,;:\-*]+|[\s.,;:\-*]+$/g, '');
  const r1 = s.indexOf('R$'); if (r1 >= 0) s = s.slice(0, r1);
  const dm = s.match(/\s\d{1,2}\/\d{1,2}/); if (dm) s = s.slice(0, dm.index);
  s = collapse(s.replace(/^[\s.,;:\-]+|[\s.,;:\-]+$/g, ''));
  const em = s.toLowerCase().lastIndexOf(' em '); if (em >= 0) s = s.slice(em + 4);
  const f = fold(s);
  const first = f.split(' ')[0] || '';
  if (['seu', 'sua', 'seus', 'suas', 'um', 'uma', 'o', 'a', 'os', 'as', 'conta', 'cartao', 'nome'].includes(first)) return null;
  const letters = (s.match(/\p{L}/gu) || []).length;
  if (letters < 2 || s.length > 60) return null;
  if (STOP.includes(f)) return null;
  if (f.startsWith('seu cartao') || f.startsWith('sua conta') || f.startsWith('cartao') || f.startsWith('conta ')) return null;
  if (f.startsWith('r$') || (/^\d/.test(f) && letters < 3)) return null;
  if (BANKS.some(([, n]) => fold(n) === f)) return null;
  if (['cpf', 'cnpj', 'agencia', 'instituicao', 'chave'].some((k) => f.startsWith(k))) return null;
  return s;
}

function uppercaseResidue(s) {
  let t = s;
  for (const p of [/R\$\s*[\d.,]+/g, /\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/g, /\d{1,2}[:h]\d{2}(?::\d{2})?/g, /final\s*\d{4}/gi, /\d+/g, /[:;,.]/g]) t = t.replace(p, ' | ');
  const generic = new Set(['compra', 'aprovada', 'aprovado', 'realizada', 'no', 'na', 'seu', 'sua', 'cartao', 'credito', 'debito', 'de', 'em', 'valor', 'as',
    'dia', 'final', 'elo', 'visa', 'mastercard', 'master', 'hipercard', 'amex', 'pix', 'o', 'a', 'para', 'com', 'transacao', 'cartoes', 'foi', 'r$']);
  const bankWords = new Set(BANKS.flatMap(([, n]) => fold(n).split(' ')));
  let best = null;
  for (const seg of t.split('|').map((x) => collapse(x.trim()))) {
    const words = seg.split(' ').filter(Boolean);
    while (words.length && (generic.has(fold(words[0])) || bankWords.has(fold(words[0])))) words.shift();
    while (words.length && (generic.has(fold(words[words.length - 1])) || bankWords.has(fold(words[words.length - 1])))) words.pop();
    const cand = words.join(' ');
    const letters = cand.match(/\p{L}/gu) || [];
    if (letters.length < 3) continue;
    if (!(letters.every((c) => c === c.toUpperCase() && c !== c.toLowerCase()) || letters.length <= 3)) continue;
    const v = cleanMerchant(cand); if (v && v.length > (best ? best.length : 0)) best = v;
  }
  return best;
}

function detectMerchant(lines, doc) {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(RE.labelInline); if (m) { const v = cleanMerchant(m[1]); if (v) return v; }
    if (RE.labelOnly.test(lines[i])) {
      for (let j = i + 1; j < lines.length && j <= i + 3; j++) {
        const c = lines[j]; const f = fold(c);
        if (f.startsWith('nome')) { const k = c.indexOf(':'); if (k >= 0) { const v = cleanMerchant(c.slice(k + 1)); if (v) return v; } continue; }
        if (!RE.labelOnly.test(c)) { const v = cleanMerchant(c); if (v) return v; }
      }
    }
  }
  const joined = lines.join(' ');
  for (const m of allMatches(RE.phrase, joined)) { const v = cleanMerchant(m[1]); if (v) return v; }
  if (['cupomFiscal', 'notaFiscal', 'recibo', 'cartao'].includes(doc)) {
    for (const l of lines.slice(0, 8)) if (RE.company.test(l)) { const v = cleanMerchant(l); if (v) return v; }
  }
  if (lines.length <= 4) { const v = uppercaseResidue(joined); if (v) return v; }
  if (doc === 'cupomFiscal' || doc === 'notaFiscal') {
    for (const l of lines.slice(0, 4)) {
      const f = fold(l);
      if (['cnpj', 'cpf', 'cupom', 'nfc', 'danfe', 'documento', 'extrato', 'ie:', 'rua', 'av.', 'avenida'].some((k) => f.includes(k))) continue;
      const v = cleanMerchant(l); if (v && (v.match(/\p{L}/gu) || []).length >= 4) return v;
    }
  }
  return null;
}

function detectItems(lines) {
  const skip = ['total', 'subtotal', 'troco', 'desconto', 'dinheiro', 'cartao', 'credito', 'debito', 'pix', 'valor', 'tributos', 'cnpj', 'cpf', 'pagamento', 'acrescimo'];
  const re = /^(?:\d{1,3}\s+)?(?:\d{4,14}\s+)?([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9 .,/%&'\-]{2,}?)\s+(?:\d+(?:[.,]\d+)?\s*(?:un|und|kg|g|lt|l|cx|pc|pct)?\s*(?:x|\*)\s*)?[\d.]*\d,\d{2}/i;
  const items = [];
  for (const l of lines) {
    const f = fold(l); if (skip.some((k) => f.includes(k))) continue;
    const m = l.match(re);
    if (m) { const c = collapse(m[1].trim()); if ((c.match(/\p{L}/gu) || []).length >= 3) items.push(c); }
    if (items.length >= 60) break;
  }
  return items;
}

// ---------- Categorias ----------
export const DEFAULT_KEYWORDS = [
  ['Assinaturas', ['netflix', 'spotify', 'amazon prime', 'prime video', 'primevideo', 'disney', 'hbo', 'max.com', 'youtube', 'google one', 'apple.com', 'icloud',
    'globoplay', 'deezer', 'paramount', 'crunchyroll', 'chatgpt', 'openai', 'claude.ai', 'anthropic', 'adobe', 'canva', 'microsoft 365', 'office 365', 'dropbox',
    'tinder', 'duolingo', 'smart fit', 'smartfit', 'academia']],
  ['Alimentação', ['ifood', 'ifd', 'rappi', 'restaurante', 'lanchonete', 'padaria', 'panificadora', 'supermercado', 'mercado ', 'mercadinho', 'atacadao',
    'atacadista', 'assai', 'carrefour', 'pao de acucar', 'extra ', 'burger', 'mcdonald', 'mc donald', 'subway', 'pizza', 'acai', 'cafe', 'cafeteria',
    'hortifruti', 'sacolao', 'acougue', 'churrascaria', 'sorvete', 'doceria', 'bk ', 'habib', 'outback', 'starbucks', 'food', 'emporio', 'bar ', 'lanches', 'sushi']],
  ['Transporte', ['uber', '99app', '99 pop', '99pop', '99 taxi', 'cabify', 'posto', 'combustivel', 'shell', 'ipiranga', 'petrobras', 'br mania', 'estacionamento',
    'estapar', 'sem parar', 'semparar', 'veloe', 'conectcar', 'pedagio', 'metro', 'onibus', 'bilhete unico', 'taxi', 'auto posto', 'autopecas', 'oficina',
    'lava rapido', 'localiza', 'movida', 'unidas', 'detran']],
  ['Moradia', ['aluguel', 'condominio', 'enel', 'cemig', 'copel', 'light ', 'celesc', 'coelba', 'energisa', 'sabesp', 'copasa', 'cedae', 'embasa', 'comgas',
    'naturgy', 'energia', 'saneamento', 'leroy', 'telhanorte', 'c&c', 'imobiliaria', 'iptu']],
  ['Saúde', ['farmacia', 'drogaria', 'droga raia', 'drogasil', 'pague menos', 'panvel', 'hospital', 'clinica', 'laboratorio', 'unimed', 'amil', 'hapvida',
    'bradesco saude', 'sulamerica', 'odonto', 'dentista', 'medico', 'exame', 'fleury', 'dasa']],
  ['Lazer', ['cinema', 'cinemark', 'ingresso', 'sympla', 'eventim', 'show', 'teatro', 'steam', 'playstation', 'psn', 'xbox', 'nintendo', 'parque', 'viagem',
    'hotel', 'airbnb', 'booking', 'decolar', 'latam', 'gol linhas', 'azul linhas', 'clube', 'boliche']],
  ['Eletrônicos', ['kabum', 'fast shop', 'fastshop', 'pichau', 'terabyte', 'apple store', 'samsung', 'dell', 'lenovo', 'positivo', 'eletronic', 'informatica',
    'celular', 'multilaser', 'xiaomi', 'motorola']],
  ['Compras', ['amazon', 'mercado livre', 'mercadolivre', 'mercadolibre', 'shopee', 'shein', 'aliexpress', 'magalu', 'magazine luiza', 'americanas',
    'casas bahia', 'ponto frio', 'renner', 'riachuelo', 'c&a', 'cea ', 'zara', 'centauro', 'netshoes', 'dafiti', 'decathlon', 'havan', 'tok stok', 'loja',
    'shopping', 'boticario', 'natura', 'sephora', 'temu']],
  ['Dívidas', ['emprestimo', 'financiamento', 'consorcio', 'acordo', 'renegociacao']],
];

export function suggestCategory(merchant, learned = {}) {
  if (!merchant) return null;
  const key = merchantKey(merchant);
  if (learned[key]) return learned[key];
  if (key) {
    let best = null;
    for (const [k, v] of Object.entries(learned)) if (k.length >= 4 && (key.includes(k) || k.includes(key)) && (!best || k.length > best[0].length)) best = [k, v];
    if (best) return best[1];
  }
  const folded = ' ' + fold(merchant) + ' ';
  for (const [cat, words] of DEFAULT_KEYWORDS) {
    if (words.some((w) => folded.includes(w) || folded.includes(' ' + w.trim() + ' '))) return cat;
  }
  if (folded.includes(' 99 ')) return 'Transporte';
  return null;
}

// ---------- Faturas ----------
export class Invoice {
  constructor(closingDay, dueDay) { this.closingDay = Math.min(Math.max(closingDay, 1), 31); this.dueDay = Math.min(Math.max(dueDay, 1), 31); }
  get dueOffset() { return this.dueDay > this.closingDay ? 0 : 1; }
  closingDate(key) { return MK.date(MK.add(key, -this.dueOffset), this.closingDay); }
  dueDate(key) { return MK.date(key, this.dueDay); }
  invoiceFor(date) {
    const d = new Date(date); const pm = MK.of(d);
    const eff = Math.min(this.closingDay, MK.days(pm));
    const closing = d.getDate() >= eff ? MK.add(pm, 1) : pm;
    return MK.add(closing, this.dueOffset);
  }
  static split(total, count) {
    const n = Math.max(count, 1); const base = Math.trunc(total / n); const rem = total - base * n;
    return Array.from({ length: n }, (_, i) => (i === 0 ? base + rem : base));
  }
  installments(total, count, date) {
    const first = this.invoiceFor(date);
    return Invoice.split(total, count).map((v, i, arr) => ({ number: i + 1, count: arr.length, amount: v, invoice: MK.add(first, i) }));
  }
  status(key, open, total, today = new Date()) {
    if (total > 0 && open <= 0) return 'paga';
    const due = startOfDay(this.dueDate(key)); const t = startOfDay(today);
    if (t > due && open > 0) return 'vencida';
    if (today >= startOfDay(this.closingDate(key))) return 'fechada';
    if (key > this.invoiceFor(today)) return 'futura';
    return 'aberta';
  }
}

// ---------- Dívidas ----------
export function debtSummary(debt, paid) {
  const total = debt.totalCents, count = debt.installmentCount || 0, value = debt.installmentValueCents || 0;
  const remaining = Math.max(total - paid, 0);
  const settled = total > 0 && paid >= total;
  const instPaid = count > 0 && value > 0 ? (settled ? count : Math.min(Math.floor(paid / value), count)) : 0;
  const dueOf = (n) => (debt.firstDueDate ? addMonths(new Date(debt.firstDueDate), n - 1) : null);
  const next = settled ? null : (count > 0 ? dueOf(instPaid + 1) : (debt.firstDueDate ? new Date(debt.firstDueDate) : null));
  return {
    total, paid, remaining, settled, count, value, instPaid, instPending: Math.max(count - instPaid, 0),
    percent: total > 0 ? Math.min(paid / total, 1) : 0, next, dueOf,
    overdue: (today = new Date()) => !!next && startOfDay(next) < startOfDay(today),
    schedule(start, months) {
      const out = {}; if (settled) return out;
      if (count > 0 && value > 0) {
        let rem = remaining;
        for (let n = instPaid + 1; n <= Math.max(count, instPaid + 1) && rem > 0; n++) {
          let k = MK.of(dueOf(n)); if (k < start) k = start;
          if (k >= MK.add(start, months)) break;
          const v = Math.min(value, rem); out[k] = (out[k] || 0) + v; rem -= v;
        }
      } else if (debt.firstDueDate) {
        let k = MK.of(debt.firstDueDate); if (k < start) k = start;
        if (k < MK.add(start, months)) out[k] = (out[k] || 0) + remaining;
      }
      return out;
    },
  };
}

// ---------- Duplicidade ----------
export function merchantSimilarity(a, b) {
  if (!a || !b) return null;
  const ka = merchantKey(a), kb = merchantKey(b);
  if (!ka || !kb) return null;
  if (ka === kb) return 1;
  if (ka.includes(kb) || kb.includes(ka)) return 0.85;
  const ta = new Set(ka.split(' ')), tb = new Set(kb.split(' '));
  const inter = [...ta].filter((x) => tb.has(x)).length; const uni = new Set([...ta, ...tb]).size;
  return uni ? inter / uni : 0;
}

export function findDuplicates(amount, date, merchant, candidates, maxDays = 2) {
  const out = [];
  for (const c of candidates) {
    if (c.amountCents !== amount) continue;
    let score = 0.5;
    if (date) {
      const days = Math.abs(new Date(c.date) - new Date(date)) / 86400000;
      if (days > maxDays) continue;
      score += days < 0.1 ? 0.25 : (days < 1 ? 0.15 : 0.05);
    }
    const sim = merchantSimilarity(merchant, c.merchant);
    if (sim != null) score += sim < 0.2 ? -0.3 : 0.25 * sim;
    if (score > 0.5) out.push({ id: c.id, score: Math.min(score, 1) });
  }
  return out.sort((a, b) => b.score - a.score);
}

// ---------- Previsão ----------
export function buildForecast({ start, months = 12, startingBalance, monthlyIncome, extraIncome = {}, monthlyBills, cardByMonth = {}, debtByMonth = {}, otherByMonth = {} }) {
  let bal = startingBalance; const out = [];
  for (let i = 0; i < months; i++) {
    const m = MK.add(start, i);
    const income = monthlyIncome + (extraIncome[m] || 0);
    const row = { month: m, income, bills: monthlyBills, card: cardByMonth[m] || 0, debt: debtByMonth[m] || 0, other: otherByMonth[m] || 0 };
    row.outflow = row.bills + row.card + row.debt + row.other;
    row.net = income - row.outflow;
    bal += row.net; row.balance = bal;
    out.push(row);
  }
  return out;
}

// ---------- CSV ----------
export function csv(rows) {
  const esc = (s) => { s = String(s ?? ''); return /[;",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '\ufeff' + rows.map((r) => r.map(esc).join(';')).join('\r\n') + '\r\n';
}

// ---------- Fila do Atalhos (arquivo no iCloud Drive) ----------
// Cada registro: linhas entre "@@GFIN" e "@@FIM", com "campo: valor". O campo "texto" pode ter várias linhas.
export function parseQueue(content) {
  const records = [];
  const re = /@@GFIN([\s\S]*?)@@FIM/g;
  let m;
  while ((m = re.exec(content))) {
    const body = m[1].replace(/^\s*\n/, '');
    const rec = { raw: m[0] };
    let current = null;
    for (const line of body.split(/\r?\n/)) {
      const kv = line.match(/^\s*(origem|quando|valor|loja|cartao|cartão|texto)\s*:\s?(.*)$/i);
      if (kv) { current = fold(kv[1]).replace('cartao', 'cartao'); rec[current] = kv[2]; }
      else if (current === 'texto') rec.texto += '\n' + line;
    }
    if (rec.texto) rec.texto = rec.texto.trim();
    records.push(rec);
  }
  return records;
}

export async function hashText(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}
