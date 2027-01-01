// O painel Runeshape Combinations: o que é prêmio, o que é bate-papo e quanto vale. As linhas imitam as que o leitor devolve.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { nomesDePremio } from '../../main/src/game/runas-tela';
import { valores } from '../../main/src/prices/premios';
import { lePremio, leRunas } from '../../shared/runas';

const TROCAS = ['Divine Orb', 'Orb of Annulment', 'Perfect Chaos Orb', 'Perfect Flux', 'Uncut Skill Gem (Level 20)', 'Healing Runes'], DADOS = path.resolve('dados');
const en = nomesDePremio(DADOS, 'en', TROCAS), pt = nomesDePremio(DADOS, 'pt', TROCAS);
/** Um painel com o título no meio e os prêmios encostados à direita. */
const painel = (titulo: string, l: string[]): [string[], [number, number, number, number][]] => [[titulo, ...l], [[257, 23, 233, 24], ...l.map((t, i): [number, number, number, number] => [702 - t.length * 11, 130 + i * 60, t.length * 11, 22])]];

test('habilidade com e sem nível, suporte, moeda com quantidade e gema bruta', () => {
  const v = (t: string, n = en) => { const p = lePremio(t, n); return [p.en, p.tipo, p.nivel, p.quantos, p.duvida]; };
  assert.deepEqual(v('Skill Level 20: Skyfall'), ['Skyfall', 'gema', 20, 1, false]);
  assert.deepEqual(v('Skill: Triskelion Cascade'), ['Triskelion Cascade', 'gema', null, 1, false]);
  assert.deepEqual(v('Support: Healing Runes'), ['Healing Runes', 'suporte', null, 1, false]);
  assert.deepEqual(v('Divine Orb x10'), ['Divine Orb', 'troca', null, 10, false]); assert.deepEqual(v('3x Orb of Annulment'), ['Orb of Annulment', 'troca', null, 3, false]);
  assert.deepEqual(v('Uncut Skill Gem (Level 20)').slice(0, 3), ['Uncut Skill Gem (Level 20)', 'troca', 20]);
  assert.deepEqual(v('Nível de Habilidade 2o: Céu em Queda', pt), ['Skyfall', 'gema', 20, 1, false]); assert.deepEqual(v('Orbe da Anulação x3', pt), ['Orb of Annulment', 'troca', null, 3, false]);
});
test('letra trocada vira dúvida, e nome que não existe não vira outro', () => {
  assert.deepEqual([lePremio('Skill: Triskelion Cascode', en).en, lePremio('Skill: Triskelion Cascode', en).duvida], ['Triskelion Cascade', true]);
  assert.equal(lePremio('Skill: Skyfoll Lentrax', en).en, ''); assert.equal(lePremio('Skill: Divine Orb', en).en, '', 'depois dos dois-pontos só vale gema');
});
test('só o painel é lido: bate-papo e desenhos de runa ficam de fora, e o que não foi reconhecido é dito', () => {
  const [l, c] = painel('Runeshape Combinations', ['Skill Level 20: Skyfall', 'Divine Orb x10', 'Algo Que Nao Existe']);
  l.push('Fulano: vendo Perfect Flux', '对华河電酒', 'Orb of Annulment x3'); c.push([20, 1200, 300, 22], [67, 73, 308, 30], [1500, 200, 200, 22]);
  assert.deepEqual(leRunas(l, c, en)!.map((p) => p.en || p.lido), ['Skyfall', 'Divine Orb', 'Algo Que Nao Existe']);
  assert.equal(leRunas(['Divine Orb x10', 'oi'], [[0, 0, 100, 20], [0, 40, 100, 20]], en), null, 'moeda solta na tela não é o painel');
  assert.equal(leRunas(['Runeshape Combinations'], [[257, 23, 233, 24]], en), null);
  const [l2, c2] = painel('Título em outro idioma', ['Skill: Skyfall', 'Skill: Leylines', 'Support: Healing Runes']); assert.equal(leRunas(l2, c2, en)?.length, 3);
});
test('valor: soma a quantidade, ordena, e gema sem cotação não recebe o preço de outra coisa', async () => {
  const p = (t: string) => lePremio(t, en), pedidos: string[] = [], f = { troca: async (n: string) => { pedidos.push(n); return ({ 'Orb of Annulment': 0.5, 'Healing Runes': 0.1 } as Record<string, number>)[n] ?? null; }, unico: async () => null, nome: (n: string) => n };
  const r = await valores(['Skill Level 20: Skyfall', 'Orb of Annulment x3', 'Divine Orb x10', 'Support: Healing Runes', 'Perfect Flux'].map(p), f);
  assert.deepEqual(r.itens.map((x) => [x.en, x.divine]), [['Divine Orb', 10], ['Orb of Annulment', 1.5], ['Healing Runes', 0.1], ['Skyfall', null], ['Perfect Flux', null]]);
  assert.ok(!pedidos.includes('Skyfall')); assert.match(r.itens[3].raw, /Skyfall\n-+\nLevel: 20$/);
  const cai = await valores([p('Divine Orb'), p('Perfect Flux')], { ...f, troca: async () => { throw new Error('fora do ar'); } }); assert.equal(cai.itens[0].divine, 1); assert.equal(cai.erro, 'fora do ar');
});
