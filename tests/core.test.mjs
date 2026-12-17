// Testes do núcleo (rodar com: node --test tests/)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Money, MK, parseText, Invoice, debtSummary, findDuplicates, suggestCategory, merchantKey, buildForecast, csv, parseQueue } from '../js/core.js';

const ref = new Date(2026, 11, 17, 15);
const P = (t, r = ref) => parseText(t, r);
const ymdhm = (d) => (d ? [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()] : []);
const D = (y, m, d) => new Date(y, m - 1, d, 12);

test('dinheiro', () => {
  assert.equal(Money.parse('R$ 1.234,56'), 123456);
  assert.equal(Money.parse('45,90'), 4590);
  assert.equal(Money.parse('45.90'), 4590);
  assert.equal(Money.parse('1,234.56'), 123456);
  assert.equal(Money.parse('1.234'), 123400);
  assert.equal(Money.parse('R$45,9'), 4590);
  assert.equal(Money.parse('abc'), null);
  assert.equal(Money.format(123456), 'R$ 1.234,56');
  assert.equal(Money.format(-5), '-R$ 0,05');
  assert.equal(Money.format(100000000), 'R$ 1.000.000,00');
  assert.equal(Money.compact(152049), 'R$ 1.520');
});

test('Nubank', () => {
  const r = P('Compra de R$ 45,90 APROVADA em SUPERMERCADO BOM PRECO para o cartão com final 1234.');
  assert.equal(r.amountCents, 4590); assert.equal(r.merchant, 'SUPERMERCADO BOM PRECO'); assert.equal(r.cardLastDigits, '1234'); assert.ok(r.isReliable);
});
test('Itaú', () => {
  const r = P('ITAU: Compra aprovada no seu cartao final 5521 - PADARIA REAL R$ 23,50 em 16/12 as 08h12.');
  assert.equal(r.amountCents, 2350); assert.equal(r.bank, 'Itaú'); assert.equal(r.merchant, 'PADARIA REAL');
  assert.deepEqual(ymdhm(r.date), [2026, 12, 16, 8, 12]);
});
test('Bradesco', () => {
  const r = P('BRADESCO CARTOES: COMPRA APROVADA NO CARTAO FINAL 9876 DE R$ 1.299,00 EM 15/12/2026 19:45 MAGAZINE LUIZA.');
  assert.equal(r.amountCents, 129900); assert.equal(r.merchant, 'MAGAZINE LUIZA'); assert.deepEqual(ymdhm(r.date), [2026, 12, 15, 19, 45]);
});
test('Santander', () => {
  const r = P('Santander: Compra no cartao final 4321, de R$ 89,90, em 14/12/26, as 12:30, em DROGARIA SAO PAULO, aprovada.');
  assert.equal(r.amountCents, 8990); assert.equal(r.merchant, 'DROGARIA SAO PAULO'); assert.deepEqual(ymdhm(r.date), [2026, 12, 14, 12, 30]);
});
test('Inter parcelado', () => {
  const r = P('Inter: Compra aprovada no valor de R$ 600,00 em 3x em KABUM COMERCIO no cartão de crédito final 1111.');
  assert.equal(r.amountCents, 60000); assert.equal(r.installments, 3); assert.equal(r.paymentMethod, 'credito'); assert.equal(r.merchant, 'KABUM COMERCIO');
});
test('Caixa com limite', () => {
  const r = P('CAIXA: Compra aprovada UBER TRIP R$ 18,40 17/12 14:02 ELO final 3030. Limite disponivel R$ 2.500,00');
  assert.equal(r.amountCents, 1840); assert.equal(r.bank, 'Caixa'); assert.equal(r.merchant, 'UBER TRIP');
});
test('Pix por OCR', () => {
  const r = P(`Comprovante de transferência
17 DEZ 2026 - 10:41:22
Valor
R$ 150,00
Tipo de transferência
Pix
Destino
Nome
Maria Aparecida Souza
CPF
•••.456.789-••
Instituição
BCO BRADESCO S.A.
Origem
Nome
Gustavo Silva`);
  assert.equal(r.amountCents, 15000); assert.equal(r.paymentMethod, 'pix'); assert.equal(r.merchant, 'Maria Aparecida Souza');
  assert.deepEqual(ymdhm(r.date), [2026, 12, 17, 10, 41]);
});
test('Cupom fiscal', () => {
  const r = P(`SUPERMERCADOS IRMAOS LTDA
CNPJ: 12.345.678/0001-90
Rua das Flores, 100 - Centro
CUPOM FISCAL ELETRONICO - SAT
001 7891000100103 LEITE INTEGRAL 1L 2 UN X 5,49 10,98
002 7896004000015 ARROZ TIPO 1 5KG 1 UN X 27,90 27,90
003 7891910000197 CAFE TORRADO 500G 1 UN X 18,75 18,75
SUBTOTAL R$ 57,63
TOTAL R$ 57,63
Cartao de Credito 57,63
16/12/2026 18:22:10`);
  assert.equal(r.amountCents, 5763); assert.equal(r.documentType, 'cupomFiscal'); assert.equal(r.merchant, 'SUPERMERCADOS IRMAOS LTDA');
  assert.equal(r.items.length, 3); assert.equal(r.items[0], 'LEITE INTEGRAL 1L'); assert.deepEqual(ymdhm(r.date), [2026, 12, 16, 18, 22]);
});
test('Boleto', () => {
  const r = P(`Pagamento de boleto
Beneficiário: ENEL DISTRIBUICAO SAO PAULO
Vencimento: 20/12/2026
Valor do documento: R$ 212,37
Data do pagamento: 17/12/2026`);
  assert.equal(r.documentType, 'boleto'); assert.equal(r.amountCents, 21237); assert.equal(r.merchant, 'ENEL DISTRIBUICAO SAO PAULO');
  assert.deepEqual(ymdhm(r.dueDate).slice(0, 3), [2026, 12, 20]); assert.deepEqual(ymdhm(r.date).slice(0, 3), [2026, 12, 17]);
});
test('receita e dados faltando', () => {
  assert.ok(P('Você recebeu um Pix de R$ 2.000,00 de JOAO PEREIRA.').isIncome);
  const r = P('Compra aprovada no seu cartão.');
  assert.equal(r.amountCents, null); assert.equal(r.merchant, null); assert.equal(r.date, null); assert.deepEqual(r.missing, ['valor', 'estabelecimento', 'data']);
});
test('data sem ano no ano anterior e data do Atalhos', () => {
  const r = P('Compra de R$ 10,00 em LOJA X em 30/12', new Date(2027, 0, 2, 9));
  assert.deepEqual(ymdhm(r.date).slice(0, 3), [2026, 12, 30]);
  assert.deepEqual(ymdhm(P('17 de dez. de 2026 14:05').date), [2026, 12, 17, 14, 5]);
  assert.deepEqual(ymdhm(P('2026-12-17T09:30:00-03:00').date), [2026, 12, 17, 9, 30]);
});
test('faturas', () => {
  const c = new Invoice(25, 5);
  assert.equal(c.invoiceFor(D(2026, 12, 10)), 202701); assert.equal(c.invoiceFor(D(2026, 12, 25)), 202702); assert.equal(c.invoiceFor(D(2026, 12, 24)), 202701);
  assert.equal(MK.of(c.closingDate(202701)), 202612);
  const c2 = new Invoice(3, 10); assert.equal(c2.invoiceFor(D(2026, 12, 2)), 202612); assert.equal(c2.invoiceFor(D(2026, 12, 3)), 202701);
  const c3 = new Invoice(31, 10); assert.equal(c3.invoiceFor(D(2027, 2, 27)), 202703); assert.equal(c3.invoiceFor(D(2027, 2, 28)), 202704);
  assert.deepEqual(Invoice.split(10000, 3), [3334, 3333, 3333]);
  assert.deepEqual(c.installments(60000, 3, D(2026, 12, 26)).map((i) => i.invoice), [202702, 202703, 202704]);
  assert.equal(c.status(202701, 100, 100, D(2026, 12, 10)), 'aberta');
  assert.equal(c.status(202701, 100, 100, D(2026, 12, 28)), 'fechada');
  assert.equal(c.status(202701, 100, 100, D(2027, 1, 6)), 'vencida');
  assert.equal(c.status(202701, 0, 100, D(2027, 1, 6)), 'paga');
  assert.equal(c.status(202703, 100, 100, D(2026, 12, 10)), 'futura');
});
test('dívida', () => {
  const s = debtSummary({ totalCents: 120000, installmentCount: 12, installmentValueCents: 10000, firstDueDate: D(2026, 10, 10) }, 25000);
  assert.equal(s.remaining, 95000); assert.equal(s.instPaid, 2); assert.equal(s.instPending, 10);
  assert.equal(MK.of(s.next), 202612); assert.ok(s.overdue(D(2026, 12, 17)));
  const sch = s.schedule(202612, 12); assert.equal(Object.values(sch).reduce((a, b) => a + b, 0), 95000); assert.equal(sch[202612], 10000);
});
test('duplicidade', () => {
  const c = [{ id: 'a', amountCents: 4590, date: D(2026, 12, 17), merchant: 'SUPERMERCADO BOM PRECO' }, { id: 'b', amountCents: 4590, date: D(2026, 12, 1), merchant: 'SUPERMERCADO BOM PRECO' }];
  assert.deepEqual(findDuplicates(4590, D(2026, 12, 17), 'Supermercado Bom Preço', c).map((x) => x.id), ['a']);
  assert.equal(findDuplicates(4591, D(2026, 12, 17), null, c).length, 0);
  assert.equal(findDuplicates(4590, D(2026, 12, 17), 'POSTO IPIRANGA', c).length, 0);
});
test('categorias', () => {
  assert.equal(suggestCategory('UBER *TRIP HELP.UBER.COM'), 'Transporte');
  assert.equal(suggestCategory('IFD*RESTAURANTE SABOR'), 'Alimentação');
  assert.equal(suggestCategory('AMAZON PRIME BR'), 'Assinaturas');
  assert.equal(suggestCategory('AMAZON MARKETPLACE'), 'Compras');
  assert.equal(suggestCategory('JOSE DA SILVA'), null);
  assert.equal(suggestCategory('PADARIA REAL 02', { [merchantKey('Padaria Real')]: 'Lazer' }), 'Lazer');
});
test('previsão, csv e fila', () => {
  const f = buildForecast({ start: 202612, months: 3, startingBalance: 100000, monthlyIncome: 500000, monthlyBills: 200000, cardByMonth: { 202701: 150000 }, debtByMonth: { 202612: 50000 } });
  assert.equal(f[0].net, 250000); assert.equal(f[0].balance, 350000); assert.equal(f[1].balance, 500000);
  assert.ok(csv([['a;b', '1']]).includes('"a;b";1'));
  const q = parseQueue(`lixo\n@@GFIN\norigem: sms\nquando: 17 de dez. de 2026 14:05\ntexto: ITAU: Compra aprovada\nPADARIA R$ 10,00\n@@FIM\n@@GFIN\norigem: applepay\nvalor: R$ 45,90\nloja: Padaria\ncartão: Nubank\n@@FIM`);
  assert.equal(q.length, 2); assert.equal(q[0].origem, 'sms'); assert.equal(q[0].texto, 'ITAU: Compra aprovada\nPADARIA R$ 10,00');
  assert.equal(q[1].valor, 'R$ 45,90'); assert.equal(q[1].cartao, 'Nubank');
});
