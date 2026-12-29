// A conta de cada modificador de Waystone, no motor de verdade, com um personagem público.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { Forja } from '../../main/src/builds/forja';
import { abreGemas } from '../../main/src/pob/gemas';
import { Ajudante } from '../../main/src/pob/ajudante';
import { decodifica } from '../../main/src/pob/build-xml';
import { abreAtributos } from '../../main/src/trade/atributos';
import { abreCategorias } from '../../main/src/trade/categorias';

const exe = 'ajudante/target/release/forja-ajudante.exe', dados = path.resolve('dados');
let f: Forja, a: Ajudante, b: Ajudante, pasta: string;
before(async () => {
  assert.ok(existsSync(exe)); abreGemas(dados); abreAtributos(dados); abreCategorias(dados);
  pasta = mkdtempSync(path.join(tmpdir(), 'forja-'));
  a = new Ajudante(exe, '--motor', dados, path.join(pasta, 'log'), 60_000); b = new Ajudante(exe, '--motor', dados, path.join(pasta, 'log'), 60_000);
  f = new Forja({ dados, usuario: pasta, documentos: pasta, versao: 'teste' }, a, b);
  const p = new Promise<void>((ok) => { const v = () => { const e = f.estado(); if (!e.calculando && (e.resumo || e.erro)) { f.off('muda', v); ok(); } }; f.on('muda', v); });
  await f.importa(decodifica((JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>)['b13'])); await p;
  assert.equal(f.estado().erro, '');
});
after(() => { a.desliga(); b.desliga(); f.fecha(); rmSync(pasta, { recursive: true, force: true }); });
const way = (l: string[]) => `Item Class: Waystones\nRarity: Rare\nCursed Test\nWaystone (Tier 15)\n--------\nWaystone Tier: 15\nRevives Available: 0 (augmented)\nMonster Pack Size: +30% (augmented)\nWaystone Drop Chance: +110% (augmented)\n--------\nItem Level: 80\n--------\n${l.join('\n')}\n--------\nCan be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.\n--------\nCorrupted`;

test('os modificadores entram na conta do Path of Building, e a build volta ao que era', async () => {
  const antes = f.estado().resumo!.conta!, ve = async (t: string) => { const r = (await f.waystone(way([t])))!; assert.deepEqual(r.desconhecidas, [], t); assert.equal(r.linhas.length, 1, t); return r; };
  for (const t of ['Monsters deal 24% of Damage as Extra Fire', 'Monsters deal 24% of Damage as Extra Cold', 'Monsters deal 24% of Damage as Extra Lightning', 'Monsters deal 24% of Damage as Extra Chaos', '24% increased Monster Damage', 'Monsters have 300% increased Critical Hit Chance', 'Monster Damage Penetrates 16% Elemental Resistances', '-10% maximum Player Resistances', 'Monsters have 50% increased Accuracy Rating'])
    assert.ok((await ve(t)).golpes! < -0.5, t);
  assert.ok((await ve('Monsters take 30% reduced Extra Damage from Critical Hits')).dps! < -0.5);
  assert.match((await ve('Players have 40% less Recovery Rate of Life and Energy Shield')).linhas[0].motivos.join(), /de \d+ para \d+/);
  // 24% a mais de dano: o golpe cresce no máximo isso, mas quem se recupera entre os golpes perde mais do que a proporção
  const um = await ve('Monsters deal 24% of Damage as Extra Fire'), dois = (await f.waystone(way(['Monsters deal 24% of Damage as Extra Fire', '24% increased Monster Damage'])))!;
  assert.ok(dois.golpes! < um.golpes!);
  assert.equal(um.tier, 15); assert.ok(um.corrompida);
  assert.equal((await ve('Area has patches of Chilled Ground')).golpes, null);
  const de = (await f.waystone(way(['24% increased Monster Damage'])))!, novo = (await f.waystone(way(['24% increased Monster Damage'])))!;
  assert.deepEqual(de, novo); assert.equal(f.estado().resumo!.conta!.dps, antes.dps);
});
test('modificador desconhecido aparece e impede o "pode fazer"', async () => {
  const r = (await f.waystone(way(['Area has patches of Chilled Ground', 'Something new nobody knows'])))!;
  assert.deepEqual(r.desconhecidas, ['Something new nobody knows']); assert.equal(r.selo, 'confira');
});
test('Waystone copiada em outros idiomas: a base vem pela linha do tier', async () => {
  const mods = (l: string) => new Map((JSON.parse(readFileSync(`dados/idiomas/${l}.json`, 'utf8')) as { mods: [number, string][] }).mods), id = [...mods('en')].find(([, t]) => t === '#% increased Monster Damage')![0];
  const frases = JSON.parse(readFileSync('dados/idiomas/lista.json', 'utf8')) as { codigo: string; frases: Record<string, string> }[];
  for (const l of ['pt', 'de', 'fr', 'ru', 'ko']) {
    const x = frases.find((i) => i.codigo === l)!.frases, t = mods(l).get(id)!.replace('#', '24');
    const r = await f.waystone(`${x['ITEM_CLASS']}X\n${x['RARITY']}${x['RARITY_RARE']}\nAbc\nXyz\n--------\n${x['WAYSTONE_TIER']}15\n--------\n${x['ITEM_LEVEL']}80\n--------\n${t}`);
    assert.ok(r, l); assert.equal(r.tier, 15); assert.ok(r.golpes! < -0.5, l);
  }
});
test('o que não é Waystone fica com quem já cuidava', async () => { assert.equal(await f.waystone('Item Class: Belts\nRarity: Rare\nDoom Belt\nHeavy Belt\n--------\nItem Level: 80\n--------\n+92 to maximum Life'), null); });
