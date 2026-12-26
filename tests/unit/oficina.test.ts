import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leOficina } from '../../main/src/builds/oficina';

test('craft: cada linha do motor vai para o lugar dela', () => {
  const r = leOficina(['H\tGloves\tLuva\tRARE\tStocky Mitts\t80\t0\t0\t0\t2 de 3\t1 de 3', 'M\tVida5\tPrefixo\t+80 to maximum Life\tT3 de 9\t\t1', 'G\tVida', 'A\tVida|Prefix\tVida\t+(140-159)\tprefixo\t\tvida efetiva +1,4%\t0\t0\t1', 'T\tVida\t3\t+(100-119)\t9', 'R\tEssência\tGreater\tem outra base\tgarantido\tgarantido\t1,0 div\tconfirmado\t', 'P\tUse a essência\t1,0 div', 'X\tOcupa a vaga', 'D\tTruque\tFaça assim\tvisto\t1', 'F\tMorto\tNão pega'].join('\n'), 40);
  assert.deepEqual([r.nome, r.ilvl, r.mods[0].estado, r.grupos[0].l[0].nome, r.alvo?.id, r.nivel], ['Luva', '80', 1, 'Vida', 'Vida|Prefix', 40]);
  assert.deepEqual([r.caminhos[0].garantido, r.caminhos[0].nova, r.caminhos[0].passos, r.caminhos[0].riscos, r.truques[0].serve, r.mortos.length], [true, true, [{ texto: 'Use a essência', custo: '1,0 div' }], ['Ocupa a vaga'], true, 1]);
});
