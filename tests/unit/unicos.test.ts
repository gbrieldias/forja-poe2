// A aba Únicos, em Currency: grupos, modificadores que servem para procurar e o que acontece quando falta uma lista. As respostas são inventadas, no formato do poe.ninja.
import assert from 'node:assert/strict';
import { afterEach, before, test } from 'node:test';
import { esqueceListas, listaUnicos, precosUnicos } from '../../main/src/prices/mercado';
import { abreAtributos, idsDoModelo } from '../../main/src/trade/atributos';
import { mkdtempSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { valida } from '../../shared/validadores';

const op = (text: string) => ({ text, optional: true }), fixo = (text: string) => ({ text, optional: false });
const linha = (name: string, baseType: string, primaryValue: number, explicitModifiers?: { text: string; optional: boolean }[], corrupted = false) => ({ name, baseType, primaryValue, listingCount: 10, corrupted, explicitModifiers });
const LISTA = { quando: 5000, core: { primary: 'divine', rates: { exalted: 300 } }, lines: [
  linha('Prism of Belief', 'Diamond', 0.002, [op('+(1-2) to Level of all Electrocution Trap Skills'), op('+1 to Level of all Iron Ward Skills')], true),
  linha('Megalomaniac', 'Diamond', 0.7), linha('Sem preço', 'Diamond', 0),
  linha('From Nothing', 'Diamond', 0.05, [op('Passives in Radius of [Conduit] can be Allocated\nwithout being connected to your tree')]),
  linha('Against the Darkness', 'Time-Lost Diamond', 4, [op('[SmallPassive|Small Passive] Skills in Radius also grant +(2-4)% to [Resistances|Fire Resistance]'), op('Frase que o site não conhece')]),
  linha('Grand Spectrum', 'Ruby', 1, [fixo('2% increased Maximum Life')]) ] };
const real = globalThis.fetch;
before(() => abreAtributos('dados'));
afterEach(() => { globalThis.fetch = real; esqueceListas(); });

test('as Diamonds formam um grupo, e cada modificador sorteado vira filtro do site', () => {
  const l = listaUnicos(LISTA, 'UniqueJewels'), de = (n: string) => l.find((x) => x.nome === n)!;
  assert.deepEqual(l.filter((x) => x.grupo === 'Diamonds').map((x) => x.nome), ['Prism of Belief', 'Megalomaniac', 'From Nothing', 'Against the Darkness']);
  assert.equal(de('Grand Spectrum').grupo, 'UniqueJewels'); assert.deepEqual(de('Grand Spectrum').mods, []);
  assert.deepEqual(de('Prism of Belief').mods.map((m) => [m.t, m.valor]), [['+(1-2) to Level of all Electrocution Trap Skills', true], ['+1 to Level of all Iron Ward Skills', false]]);
  assert.deepEqual(de('Prism of Belief').mods[1].ids, ['explicit.stat_448592698|205']);
  assert.match(de('From Nothing').mods[0].ids[0], /^explicit\.stat_2422708892\|33979$/);
  assert.deepEqual(de('Against the Darkness').mods.map((m) => m.t), ['Small Passive Skills in Radius also grant +(2-4)% to Fire Resistance']);
  // sem lista de modificadores no poe.ninja, valem as passivas Notable que o site conhece
  assert.ok(de('Megalomaniac').mods.length > 300); assert.ok(de('Megalomaniac').mods.some((m) => m.t === 'Allocates Abasement' && m.ids.includes('explicit.stat_2954116742|7338')));
});
test('todo filtro sai num formato que o pedido aceita, e o atributo da própria peça vai com o geral', () => {
  assert.deepEqual(idsDoModelo('(10-20)% increased Armour'), ['explicit.stat_1062208444', 'explicit.stat_2866361420']);
  const pede = (ids: string[]) => valida('preco.link', { filtro: { props: [], linhas: [{ ids, min: 2, max: null }], numeros: [], categoria: null, base: 'Diamond', nome: 'Prism of Belief', raridade: 'unique', identificado: '', corrupted: '', mirrored: '', sanctified: '', venda: 'securable', moeda: '', desde: '' } });
  for (const x of listaUnicos(LISTA, 'UniqueJewels')) for (const m of x.mods) pede(m.ids);
  pede(idsDoModelo('(10-20)% increased Armour')); assert.throws(() => pede(['explicit.stat_1|x']));
});
test('lista que não veio é dita, e as outras valem; sem nenhuma, é erro', async () => {
  globalThis.fetch = (async (u: URL | string) => (/UniqueArmours/.test(String(u)) ? new Response('', { status: 500 }) : new Response(JSON.stringify(/UniqueJewels/.test(String(u)) ? LISTA : { lines: [] })))) as typeof fetch;
  const pedidos: string[] = [], f = globalThis.fetch; globalThis.fetch = (async (u: URL | string) => { pedidos.push(String(u)); return f(u); }) as typeof fetch;
  const r = await precosUnicos('Liga Nova'); assert.deepEqual(r.faltam, ['UniqueArmours']); assert.equal(r.itens.length, 5); assert.equal(r.exalted, 300); assert.equal(r.quando, 5000);
  // Atualizar só pede de novo depois de um minuto, e a recusa do site é respeitada
  await precosUnicos('Liga Nova', 0, true); assert.equal(pedidos.length, 7);
  const agora = Date.now; Date.now = () => agora() + 61_000;
  try { await precosUnicos('Liga Nova'); assert.equal(pedidos.length, 8, 'só a lista que falhou'); await precosUnicos('Liga Nova', 0, true); assert.equal(pedidos.length, 14); } finally { Date.now = agora; }
  pedidos.splice(7);
  // a tela não pode mostrar duas cotações diferentes
  esqueceListas(); assert.equal((await precosUnicos('Liga Nova', 350)).exalted, 350); pedidos.splice(7);
  // o programa lê o que a tarefa publicou, e nunca chama o poe.ninja
  assert.equal(pedidos.length, 7); for (const u of pedidos) assert.match(u, /^https:\/\/raw\.githubusercontent\.com\/gbrieldias\/forja-poe2\/precos\/liga-nova\/Unique\w+\.json$/);
  esqueceListas(); globalThis.fetch = (async () => new Response('', { status: 429 })) as typeof fetch;
  await assert.rejects(precosUnicos('Liga Nova'), /pediu uma pausa/);
  { const agora = Date.now; Date.now = () => agora() + 61_000; let n = 0; globalThis.fetch = (async () => { n++; return new Response('{}'); }) as typeof fetch; try { await assert.rejects(precosUnicos('Liga Nova', 0, true), /pediu uma pausa/); assert.equal(n, 0); } finally { Date.now = agora; } }
});
test('a tarefa publica só as ligas em uso, mantém a lista que falhou e para quando o poe.ninja recusa', async () => {
  const p = mkdtempSync(path.join(tmpdir(), 'forja-p-')), le = (f: string) => JSON.parse(readFileSync(path.join(p, f), 'utf8'));
  const { publica } = await import(pathToFileURL(path.resolve('ferramentas/baixa-precos.mjs')).href);
  let cai = false, n = 0;
  const pega = (async (u: string) => { n++; return cai && u.includes('Abyss') ? new Response('', { status: 500 }) : new Response(JSON.stringify(u.includes('index-state') ? { economyLeagues: [{ name: 'Early Access' }, { name: 'HC Liga Nova', hardcore: true }, { name: 'Liga Nova', indexed: true }, { name: 'Standard' }] } : { ...LISTA, items: [] })); }) as typeof fetch;
  try {
    assert.deepEqual(await publica(p, { pega, pausa: 0, agora: () => 1 }), { certas: 63, falhas: [] }); assert.equal(n, 64);
    assert.deepEqual(le('ligas.json').economyLeagues.map((l: { name: string }) => l.name), ['HC Liga Nova', 'Liga Nova', 'Standard']); assert.ok(!existsSync(path.join(p, 'early-access')));
    // o que foi publicado dá a mesma conta que a resposta inteira
    assert.deepEqual(listaUnicos(le('liga-nova/UniqueJewels.json'), 'UniqueJewels'), listaUnicos(LISTA, 'UniqueJewels'));
    cai = true; assert.equal((await publica(p, { pega, pausa: 0, agora: () => 2 })).falhas.length, 3); assert.equal(le('liga-nova/Abyss.json').quando, 1); assert.equal(le('liga-nova/Runes.json').quando, 2);
    let r = 0; await assert.rejects(publica(p, { pega: (async () => { r++; return new Response('', { status: 429 }); }) as typeof fetch, pausa: 0 }), /recusou/); assert.equal(r, 1);
  } finally { rmSync(p, { recursive: true, force: true }); }
});
