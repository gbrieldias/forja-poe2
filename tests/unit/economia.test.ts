// A conta das cotações, com trocas inventadas: conversão, inverso, fração, lote, preço fora do lugar, hora sem troca e liga.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cotacaoVelha, emDivine, naMoeda } from '../../shared/anuncios';
import { CHAOS, converte, cota, DIVINE, EXALTED, meio, quantia, type HoraDaLiga } from '../../shared/economia';
import { pausaPedida } from '../../main/src/services/rede';

const perto = (a: number | null | undefined, b: number) => assert.ok(a != null && Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b)), `${a} em vez de ${b}`);
/** Uma hora com o Divine valendo `ex` Exalted e `ch` Chaos, e o que mais for trocado. */
const hora = (ex: number, ch: number, vol = 200, mais: HoraDaLiga = {}): HoraDaLiga => ({ [DIVINE]: [0, 0, vol, vol * ex, vol, vol * ch], [EXALTED]: [vol * ex, vol, 0, 0, 0, 0], [CHAOS]: [vol * ch, vol, 0, 0, 0, 0], ...mais });
const T = { divine: 1, exalted: 320, chaos: 16, mirror: 1 / 4000 };

test('converte nos dois sentidos, e ida e volta dá o mesmo valor', () => {
  perto(converte(2, 'divine', 'exalted', T), 640); perto(converte(640, 'exalted', 'divine', T), 2);
  perto(converte(1, 'chaos', 'exalted', T), 20); perto(converte(20, 'exalted', 'chaos', T), 1);
  perto(converte(1, 'mirror', 'divine', T), 4000); perto(converte(converte(0.37, 'chaos', 'exalted', T)!, 'exalted', 'chaos', T), 0.37);
  assert.equal(converte(7, 'annul', 'annul', {}), 7);
});
test('moeda sem cotação não vale zero nem o mesmo que outra', () => {
  assert.equal(converte(5, 'annul', 'divine', T), null); assert.equal(converte(5, 'divine', 'annul', T), null); assert.equal(converte(5, 'x', 'divine', { x: 0 }), null); assert.equal(emDivine(3, 'annul', T), null);
  assert.deepEqual(naMoeda(0.5, 'chaos', { divine: 1 }), { v: 0.5, n: 'divine' });
});
test('valor pequeno não é arredondado no caminho: mil vezes um milésimo continua um', () => {
  perto(converte(converte(1, 'mirror', 'exalted', T)! / 1000, 'exalted', 'mirror', T)! * 1000, 1);
  perto(converte(0.001, 'chaos', 'divine', T), 0.0000625);
});
test('fração e lote: 3/20 é 3 por 20, com vírgula ou ponto', () => {
  perto(quantia('3/20'), 0.15); perto(quantia('1,5'), 1.5); perto(quantia('10.5 / 3'), 3.5); perto(quantia(' 7 '), 7);
  for (const x of ['', '0', '3/0', '-2', 'dois', '1/2/3', '1e9x']) assert.equal(quantia(x), null, x);
  // 60 unidades por 4 Exalted: cada uma vale 4/60 de Exalted
  perto(converte(quantia('4/60')!, 'exalted', 'divine', T), 4 / 60 / 320);
});
test('com bastante troca vale só a hora mais nova, e não a média do dia', () => {
  const r = cota([hora(333, 18.4), hora(318, 16.4), hora(300, 14.5)])!;
  perto(r.exalted, 333); perto(r.chaos, 18.4); perto(r.vale.get(EXALTED)?.divine, 1 / 333); perto(r.vale.get(DIVINE)?.divine, 1);
});
test('com pouca troca junta horas, pelo que girou em cada uma', () => {
  const r = cota([hora(300, 20, 10), hora(340, 20, 30), hora(900, 20, 500)])!;
  // 10 a 300 e 30 a 340 não chegam a 100: entra a terceira hora, que tem quase todo o volume e manda na conta
  perto(r.exalted, 900);
  perto(cota([hora(300, 20, 40), hora(340, 20, 80), hora(900, 20, 500)])!.exalted, (300 * 40 + 340 * 80) / 120);
});
test('uma hora com preço absurdo sai da conta do item', () => {
  const item = (ex: number, n: number): HoraDaLiga => ({ Runa: [0, 0, n, n * ex, 0, 0] });
  const r = cota([hora(300, 20, 200, item(30, 10)), hora(300, 20, 200, item(3000, 1)), hora(300, 20, 200, item(33, 10))])!, x = r.vale.get('Runa')!;
  assert.ok(x.divine > 30 / 300 && x.divine < 33 / 300, String(x.divine)); assert.equal(x.horas, 2);
});
test('quem paga 1 Chaos por um item que vale um décimo dele não puxa o preço', () => {
  // vale 2 Exalted; 1 Chaos são 15 e 1 Divine são 300
  const h = hora(300, 20, 200, { Gema: [40, 1, 1700, 3400, 1700, 1700] }), x = cota([h, h, h])!.vale.get('Gema')!.divine * 300;
  assert.ok(x > 1.99 && x < 2.6, `${x} Exalted em vez de 2`);
});
test('uma compra grande acima do preço, numa hora só, não muda a cotação', () => {
  const h = (n: number, ex: number) => hora(300, 20, 200, { Orbe: [0, 0, n, n * ex, 0, 0] }), x = cota([h(9000, 6), h(8000, 3), h(8000, 3), h(8000, 3)])!.vale.get('Orbe')!.divine * 300;
  assert.ok(x > 2.99 && x < 4, `${x} Exalted em vez de 3`);
});
test('item pago em moedas diferentes vira um valor só', () => {
  const r = cota([hora(300, 20, 200, { Runa: [1, 0.5, 2, 300, 1, 10] })])!;
  perto(r.vale.get('Runa')?.divine, (0.5 + 1 + 0.5) / 4);
});
test('sem troca direta com o Divine, o caminho é pela outra moeda; sem caminho, não há cotação', () => {
  perto(cota([{ [DIVINE]: [0, 0, 200, 60000, 0, 0], [CHAOS]: [0, 0, 5000, 75000, 0, 0] }])?.chaos, 20);
  perto(cota([{ [DIVINE]: [0, 0, 0, 0, 200, 4000], [CHAOS]: [0, 0, 5000, 75000, 0, 0] }])?.exalted, 300);
  assert.equal(cota([]), null); assert.equal(cota([{ Runa: [0, 0, 5, 5, 0, 0] }]), null); assert.equal(cota([{ [DIVINE]: [0, 0, 5, 1500, 0, 0] }]), null);
});
test('o valor do meio conta pelo peso', () => { assert.equal(meio([{ v: 1, peso: 1 }, { v: 9, peso: 1 }, { v: 5, peso: 3 }]), 5); assert.equal(meio([]), 0); });
test('cotação de mais de três horas é velha', () => {
  const agora = 1e12, c = (h: number) => ({ liga: 'S', quando: agora - h * 3_600_000, porDivine: T });
  assert.ok(!cotacaoVelha(c(2.9), agora)); assert.ok(cotacaoVelha(c(3.1), agora));
});
test('pausa pedida pelo site: segundos ou data; valor sem sentido não vale', () => {
  const t = Date.UTC(2027, 0, 1);
  assert.equal(pausaPedida('90', t), t + 90_000); assert.equal(pausaPedida('Fri, 01 Jan 2027 00:05:00 GMT', t), t + 300_000);
  for (const x of [null, '', 'logo', '-5', '99999999']) assert.equal(pausaPedida(x, t), 0, String(x));
});
