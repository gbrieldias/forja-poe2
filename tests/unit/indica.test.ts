// As até três indicações do Conselheiro: o que entra, em que ordem, e quando não entra nada. Peças inventadas.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { equivale } from '../../shared/economia';
import { indica, type Oferta, type Prioridade } from '../../shared/recomenda';

const oferta = (id: string, slot: string, x: Partial<Oferta> = {}): Oferta => ({ id, slot, nome: id, ganho: 5, dano: 5, vida: 0, divine: 1, troca: '', selo: { nome: '', cor: '' } as unknown as Oferta['selo'], quebra: [], perde: [], reserva: false, velho: false, unico: true, ...x });
const lugar = (slot: string, de: number, ate: number, x: Partial<Prioridade> = {}): Prioridade => ({ slot, confirmado: null, de, ate, vale: ate >= 3, porque: `por ${slot}`, ...x });

test('o plano recomendado vem primeiro, na ordem de compra, e nunca passa de três', () => {
  const l = indica([{ oferta: oferta('a', 'Belt', { dano: 2, vida: 9 }), aviso: '' }, { oferta: oferta('b', 'Boots'), aviso: '' }], [lugar('Boots', 9, 12), lugar('Gloves', 4, 8), lugar('Helmet', 5, 7)], 3);
  assert.deepEqual(l.map((x) => [x.slot, x.id]), [['Belt', 'a'], ['Boots', 'b'], ['Gloves', null]]);
  assert.equal(l[0].bem, '+9% de vida efetiva'); assert.equal(l[0].mais, '+2% de dano'); assert.equal(l[1].porque, 'por Boots');
});
test('sem plano, vale a peça já calculada e o espaço em que uma rara comum já dá o ganho pedido', () => {
  const c = oferta('x', 'Ring 1', { troca: 'a resistência a caos' }), l = indica([], [lugar('Ring 1', 1, 9, { confirmado: c }), lugar('Amulet', 7, 16.4)], 3);
  assert.deepEqual(l.map((x) => x.id), ['x', null]); assert.equal(l[0].aviso, 'Piora a resistência a caos'); assert.equal(l[1].bem, '+7% a +16,4%');
});
test('não recomenda à força: espaço que só melhora com rara quase perfeita fica de fora, e lista vazia é resposta', () => {
  assert.deepEqual(indica([], [lugar('Body Armour', -2, 17), lugar('Gloves', 2.9, 9), lugar('Belt', -9, 1)], 3), []);
  assert.deepEqual(indica([], [], 3), []);
});
test('a conversão que acompanha o preço: outra moeda, nunca a mesma, e nada sem cotação', () => {
  const t = { exalted: 320, chaos: 16 };
  assert.deepEqual(equivale(2, 'divine', t), { v: 640, n: 'exalted' }); assert.deepEqual(equivale(160, 'exalted', t), { v: 0.5, n: 'divine' });
  assert.deepEqual(equivale(16, 'exalted', t), { v: 0.8, n: 'chaos' }); assert.deepEqual(equivale(1, 'chaos', t), { v: 20, n: 'exalted' });
  assert.equal(equivale(3, 'mirror', t), null); assert.equal(equivale(3, 'divine', {}), null);
});
