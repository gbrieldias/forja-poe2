import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { resolve, type Catalogo } from '../../main/src/imagens/catalogo';
import { decodifica, leBuild } from '../../main/src/pob/build-xml';

const cat = JSON.parse(readFileSync(path.resolve('dados/imagens.json'), 'utf8')) as Catalogo;
test('builds de verdade, de todas as classes: toda peça, joia, habilidade e classe acha a imagem', () => {
  const builds = Object.entries(JSON.parse(readFileSync(path.resolve('dados/builds.json'), 'utf8')) as Record<string, string>), falta = new Set<string>(), n = { pecas: 0, joias: 0, gemas: 0, classes: 0 }, classes = new Set<string>();
  for (const [id, codigo] of builds) {
    const b = leBuild(decodifica(codigo)); classes.add(b.classe);
    for (const c of [b.classe, b.asc].filter((x) => x && x !== 'None')) { n.classes++; if (!resolve(cat, { tipo: 'classe', nome: c })) falta.add(`classe ${c}`); }
    for (const f of [b.ativa, ...b.fases]) {
      for (const p of f.pecas) { n.pecas++; if (!resolve(cat, { tipo: 'item', nome: p.nome, base: p.base, rar: p.rar })) falta.add(`${id} ${p.slot}: ${p.nome}, ${p.base}`); }
      for (const j of f.passivas?.joias ?? []) { n.joias++; if (!resolve(cat, { tipo: 'item', nome: j.nome, base: j.base, rar: j.rar })) falta.add(`${id} joia: ${j.nome}, ${j.base}`); }
      for (const g of f.grupos.flatMap((x) => x.gemas)) { n.gemas++; if (!resolve(cat, { tipo: 'gema', nome: g.nome, sup: g.suporte })) falta.add(`${id} ${g.suporte ? 'suporte' : 'habilidade'}: ${g.nome}`); }
    }
  }
  console.log(builds.length, 'builds,', [...classes].sort().join(', '), JSON.stringify(n));
  // o site não tem o desenho destas duas gemas: aparecem sem imagem
  assert.deepEqual([...new Set([...falta].map((x) => x.replace(/^b\d+ /, '')))].sort(), ["suporte: Morrigan's Insight", "suporte: Oisin's Oath"]); assert.ok(builds.length >= 40 && n.pecas > 400 && n.gemas > 1000);
});
test('mágico com base de uma palavra só, companheiro e espectro; nome parecido não vira outra coisa', () => {
  const v = (nome: string, rar = 'MAGIC') => resolve(cat, { tipo: 'item', nome, base: nome, rar }), g = (nome: string) => resolve(cat, { tipo: 'gema', nome });
  assert.match(v('Authoritative Sapphire of Orchestration')!, /SapphireJewel/); assert.match(v('Heavy Greatsword of Skill')!, /TwoHandSword/i);
  for (const n of ['Glowing Unknown Ring of the Fox', 'Sapphire Contraption', 'Strange Thing']) assert.equal(v(n), null, n);
  assert.match(g('Companion: Quadrilla')!, /SummonCompanion/); assert.match(g('Tamed Companion')!, /SummonCompanion/); assert.match(g('Spectre: Plague Harvester')!, /WitchSpectre/); assert.equal(g('Companionship'), null);
});
