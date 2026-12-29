import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leOficina } from '../../main/src/builds/oficina';

test('craft: cada linha do motor vai para o lugar dela', () => {
  const r = leOficina(['H\tGloves\tLuva\tRARE\tStocky Mitts\t80\t0\t0\t0\t2 de 3\t1 de 3', 'M\tVida5\tPrefixo\t+80 to maximum Life\tT3 de 9\t\t1', 'G\tVida', 'A\tVida|Prefix\tVida\t+(140-159)\tprefixo\t\tvida efetiva +1,4%\t0\t0\t1', 'T\tVida\t3\t+(100-119)\t9', 'R\tEssência\tGreater\tem outra base\tgarantido\tgarantido\t1,0 div\tconfirmado\t', 'P\tUse a essência\t1,0 div', 'X\tOcupa a vaga', 'D\tTruque\tFaça assim\tvisto\t1', 'F\tMorto\tNão pega'].join('\n'), 40);
  assert.deepEqual([r.nome, r.ilvl, r.mods[0].estado, r.grupos[0].l[0].nome, r.alvo?.id, r.nivel], ['Luva', '80', 1, 'Vida', 'Vida|Prefix', 40]);
  assert.deepEqual([r.caminhos[0].garantido, r.caminhos[0].nova, r.caminhos[0].passos, r.caminhos[0].riscos, r.truques[0].serve, r.mortos.length], [true, true, [{ texto: 'Use a essência', custo: '1,0 div' }], ['Ocupa a vaga'], true, 1]);
});

test('craft: cada situação da peça leva as suas formas, com e sem custo médio', () => {
  const r = leOficina(['E\tPesos iguais.', 'S\tPeça nova\tComece por aqui.', 'V\tMaior chance\tGreater Orb of Transmutation + Greater Orb of Augmentation\t4,0%\t25\t2 ex\t50 ex\t75\tconfirmado no jogo\t', 'V\tMenor custo médio\tOrb of Alchemy\tgarantido\t\t1 ex\t\t\tdito em guias\tAviso.', 'W\tOrb of Alchemy\t1,0%\t100\t1 ex\t100 ex\t82', 'S\tAposta\tRepita.', 'L\tEssence of Haste\t(17-19)% increased Attack Speed\tsufixo\t20,0 div'].join('\n'), null);
  assert.equal(r.pesos, 'Pesos iguais.');
  assert.deepEqual(r.situacoes.map((s) => [s.nome, s.l.length]), [['Peça nova', 2], ['Aposta', 0]]);
  assert.deepEqual(r.situacoes[0].l[0], { qual: 'Maior chance', passos: ['Greater Orb of Transmutation', 'Greater Orb of Augmentation'], chance: '4,0%', garantido: false, vezes: 25, custo: '2 ex', medio: '50 ex', ilvl: '75', confianca: 'confirmado no jogo', aviso: '' });
  assert.deepEqual([r.situacoes[0].l[1].garantido, r.situacoes[0].l[1].vezes, r.situacoes[0].l[1].aviso], [true, 0, 'Aviso.']);
  assert.deepEqual(r.situacoes[0].todas, [{ passos: 'Orb of Alchemy', chance: '1,0%', vezes: 100, custo: '1 ex', medio: '100 ex', ilvl: '82' }]);
  assert.deepEqual(r.situacoes[1].travas, [{ nome: 'Essence of Haste', texto: '(17-19)% increased Attack Speed', lado: 'sufixo', custo: '20,0 div' }]);
});
