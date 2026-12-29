// A árvore do Atlas com os desenhos do jogo: cada ponto dos dados precisa apontar para um ícone, e nada fora da lista vira endereço.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { doAtlas } from '../../main/src/imagens/atlas';

test('todo ponto do Atlas tem ícone, e todo começo tem medalhão', () => {
  const nos = readFileSync('dados/mapas/atlas_arvore.txt', 'utf8').split(/\r?\n/).filter((l) => l.startsWith('N\t')).map((l) => l.split('\t'));
  assert.equal(nos.length, 281);
  for (const n of nos) assert.match(doAtlas(n[5]) ?? '', /^pArt\/2DArt\/SkillIcons\/passives\/\w/, n[1]);
  for (const n of nos.filter((x) => x[7] === '1')) assert.ok(doAtlas('inicio-' + n[6]), n[6]);
  for (const t of ['comum', 'notavel', 'chave']) for (const e of [0, 1, 2]) assert.ok(doAtlas(`${t}-${e}`));
});
test('nome desconhecido não vira endereço', () => { for (const n of ['', '88', '999', '-1', '../x', 'fundo-Main', 'constructor', '1e1']) assert.equal(doAtlas(n), null, n); });
