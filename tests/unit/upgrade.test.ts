// As decisões do otimizador que não dependem do Path of Building: papéis, exigências, pesos, pesquisa e conselho.
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { test } from 'node:test';
import { calibra } from '../../main/src/builds/analise';
import { afina, ajusta } from '../../main/src/builds/pontos';
import { sorteia, sorteio, totalDe } from '../../main/src/builds/otimizador';
import { procura, type Pedida } from '../../main/src/trade/busca';
import { exigencias, papel, REGRAS } from '../../shared/otimiza';
import { aconselha, classe, destaques, fronteira, melhorOferta, primeiro, type Oferta } from '../../shared/recomenda';
import type { AnaliseSlot, Conta, PecaMontada, SemAtributo } from '../../shared/tipos';
import { AJUSTES } from '../../shared/constantes';

const regua = AJUSTES.regua, O = { id: 'forja', pesos: { dps: 1, ehp: 0.5, golpe: 0.5 }, minimos: {} };
const of = (id: string, ganho: number, divine: number | null, mais: Partial<Oferta> = {}): Oferta => ({ id, slot: 'Gloves', nome: id, ganho, dano: ganho, vida: 0, divine, troca: '', selo: ganho > 0 ? 'Significativo' : 'Downgrade', quebra: [], perde: [], reserva: false, velho: false, unico: false, ...mais });
const conta = (ficha: Record<string, number>, mais: Partial<Conta> = {}): Conta => ({ dps: 100, ficha, of: {}, tipos: {}, nivel: 1, suportes: 0, ...mais }) as unknown as Conta;
const peca = (ganho: number, quebra: string[] = []): PecaMontada => ({ linhas: [{ t: '+2 to Level of all Melee Skills', pt: '', tipo: 'Suffix', ids: ['1'] }], base: 'x', basePt: 'x', ganho, v: {}, quebra, alertas: [] });
const analise = (slot: string, viavel: number, melhor: number, topo: number): AnaliseSlot => ({ slot, completa: false, nivel: 90, base: 'x', basePt: 'x', usada: true, antes: conta({}), sem: conta({}), perdeSem: [], vSem: {}, exige: [], mods: [], sinergias: [], minhas: [], melhor: peca(melhor), viavel: peca(viavel), topo, semRestricao: null, bases: [], planos: [], deixadas: [], prova: null, contas: 0, ms: 0 });

test('o papel sai das duas medições, e não de uma tabela', () => {
  const p = (liso: number, cheio: number, mais = {}) => papel({ liso, cheio, cobre: false, medidas: {}, topo: 10, ...mais });
  assert.deepEqual([p(6, 5), p(1, 1), p(0, 2), p(0, 0), p(-3, -1), p(0, 0, { cobre: true }), p(0, 0, { medidas: { mana: 8 } })], ['prioritario', 'desejavel', 'situacional', 'irrelevante', 'incompativel', 'obrigatorio', 'situacional']);
});
test('exige só o que a build tem hoje e perderia', () => {
  const antes = conta({ FireResist: 75, ColdResist: 60, LightningResist: 75, Int: 106, ReqInt: 126, Str: 50, ReqStr: 40 }), sem = conta({ FireResist: 60, ColdResist: 60, LightningResist: 75, Int: 99, ReqInt: 126, Str: 30, ReqStr: 40 });
  const v = (c: Conta) => Object.fromEntries(exigencias(antes, c, REGRAS, { fire: 75, cold: 75, lightning: 75, chaos: null }, O).filter((e) => e.falta > 0).map((e) => [e.id, e.falta]));
  assert.deepEqual(v(sem), { 'resist:fire': 15, 'atributo:Str': 10 }, 'a Inteligência já faltava e nada novo desliga: não vira exigência');
  assert.equal(v({ ...sem, pede: [{ de: 'gema', nome: 'X', k: 'Int', pede: 103, tem: 99 }] as SemAtributo[] })['atributo:Int'], 4, 'só o que falta para a gema não desligar');
});
test('totais do site: linhas que valem por mais de uma entram em cada total', () => {
  const t = '+30% to Fire and Cold Resistances\n+10% to all Elemental Resistances\n+5% to Chaos Resistance\n+12 to Strength and Dexterity\n+4 to all Attributes';
  assert.deepEqual(['fire', 'cold', 'lightning', 'chaos'].map((k) => totalDe(t, `pseudo_total_${k}_resistance`)), [40, 40, 10, 5]);
  assert.deepEqual(['strength', 'dexterity', 'intelligence'].map((k) => totalDe(t, `pseudo_total_${k}`)), [16, 16, 4]);
});
test('o ajuste dos pesos segue a medição sem dado contrário, e corrige com ele', () => {
  const r = sorteio(1), x = Array.from({ length: 60 }, () => [r(), r()]), igual = ajusta(x, x.map(([a, b]) => 3 * a + b), [3, 1], 8), outro = ajusta(x, x.map(([a, b]) => 3 * a + 5 * b), [3, 1], 0.01);
  assert.ok(Math.abs(igual.a[0] - 3) < 1e-6 && Math.abs(igual.a[1] - 1) < 1e-6); assert.ok(Math.abs(outro.a[1] - 5) < 0.1);
});
test('atributos que só rendem juntos ganham peso, e o topo nunca piora', async () => {
  // a e b valem 1 sozinhos e 12 juntos; c vale 3 sempre
  const r = sorteio(3), v = Array.from({ length: 1500 }, () => ({ a: r() < 0.15 ? 10 : 0, b: r() < 0.15 ? 10 : 0, c: r() < 0.15 ? 10 : 0 })), g = (x: { a: number; b: number; c: number }) => (x.a && x.b ? 12 : x.a || x.b ? 1 : 0) + (x.c ? 3 : 0);
  const k = await afina([{ h: 'a', em: 10, g: 1 }, { h: 'b', em: 10, g: 1 }, { h: 'c', em: 10, g: 3 }], { valores: v, calcula: async (i) => i.map((n) => conta({ g: g(v[n]) })) }, (c) => c.ficha['g'], 26);
  assert.ok(k.depois >= k.antes && k.g[0] + k.g[1] > k.g[2], JSON.stringify(k)); assert.ok(k.n < 300, 'calcula só o que ficaria no topo');
});
test('a régua dos pontos: sem relação entre pontos e ganho, não há mínimo', () => {
  const l = Array.from({ length: 20 }, (_, i) => ({ s: i, g: i * 2 - 10 })), c = calibra(l, 4)!; assert.ok(Math.abs(c.min - 7) < 0.01 && c.r > 0.999);
  assert.equal(calibra(l.map((x) => ({ s: x.s, g: 1 })), 4), null); assert.equal(calibra(l.slice(0, 5), 4), null);
});
test('raras sorteadas respeitam o jogo e se repetem com a mesma semente', () => {
  const m = Array.from({ length: 10 }, (_, i) => ({ tipo: i % 2 ? 'Prefix' as const : 'Suffix' as const, familia: `f${i}`, tiers: [{ nivel: 1, min: `+${i}1 to X${i}`, max: `+${i}9 to X${i}` }] })), a = sorteia(m, 50, sorteio(9));
  assert.deepEqual(a, sorteia(m, 50, sorteio(9))); for (const l of a) { assert.ok(l.length >= 4 && l.length <= 6); const lado = l.filter((t) => Number(/X(\d)/.exec(t)![1]) % 2).length; assert.ok(lado <= 3 && l.length - lado <= 3); }
});
const PD: Pedida = { liga: 'S', categoria: 'armour.gloves', nivel: 90, ilvl: 0, semCorrompido: true, teto: 5, moeda: 'divine', pesos: Array.from({ length: 40 }, (_, i) => ({ id: `explicit.stat_${i}`, peso: 40 - i })), min: 3, arma: 0, totais: [{ id: 'pseudo_total_cold_resistance', min: 12 }], exige: [], grupos: [] };
const le = (l: string) => JSON.parse(gunzipSync(Buffer.from(l.split('/').pop()!, 'base64url')).toString()) as { stats: { type: string; value?: { min: number }; filters: { id: string; value?: { weight?: number; min?: number } }[] }[]; filters: Record<string, { filters: Record<string, unknown> }>; type?: string };
test('a pesquisa por pontos cabe no que o site aceita, e quem cede são os que menos rendem', () => {
  const gasto = (q: ReturnType<typeof le>) => 54 + q.stats.reduce((n, g) => n + 4 * g.filters.length + (g.type === 'weight' ? 0 : 4), 0) + 4 + 3 * Object.values(q.filters).reduce((n, g) => n + Object.keys(g.filters).length, 0);
  const a = le(procura(PD).link), w = a.stats.find((g) => g.type === 'weight')!; assert.ok(gasto(a) <= 200, String(gasto(a))); assert.equal(w.filters[0].id, 'explicit.stat_0'); assert.equal(w.value!.min, 3);
  assert.deepEqual(a.filters['trade_filters'].filters['price'], { max: 5, option: 'divine' }); assert.ok(a.stats.some((g) => g.type === 'and' && g.filters.some((f) => /cold/.test(f.id) && f.value!.min === 12)));
  const tipos = (i: number) => ['explicit', 'fractured', 'desecrated', 'crafted'].map((t) => `${t}.stat_${i}`), b = le(procura({ ...PD, exige: [900, 901, 902, 903, 904, 905].map((i) => ({ ids: tipos(i) })) }).link), todos = b.stats.flatMap((g) => g.filters.map((f) => f.id));
  assert.ok(gasto(b) <= 200 && [900, 901, 902, 903, 904, 905].every((i) => todos.includes(`explicit.stat_${i}`)), 'nenhuma exigência some');
});
test('a recomendada: maior ganho, ou quase o mesmo por metade do preço', () => {
  assert.equal(melhorOferta([of('a', 20, 10), of('b', 18, 4)], regua)!.id, 'b'); assert.equal(melhorOferta([of('a', 20, 10), of('b', 18, 6)], regua)!.id, 'a'); assert.equal(melhorOferta([of('a', 20, 10), of('b', 12, 1)], regua)!.id, 'a');
  assert.equal(melhorOferta([of('a', 30, 1, { quebra: ['x'], selo: 'Incompativel' }), of('b', 5, 1)], regua)!.id, 'b'); assert.equal(melhorOferta([of('a', -5, 1)], regua), null);
});
test('ninguém supera: some só quem perde em dano, defesa e preço ao mesmo tempo', () => {
  assert.deepEqual([...fronteira([of('a', 10, 5, { vida: 2 }), of('b', 8, 6, { vida: 1 }), of('c', 4, 1), of('d', 1, 20, { vida: 30 })])].sort(), ['a', 'c', 'd']);
  const d = destaques([of('a', 20, 10), of('d', 5, 3, { dano: 0, vida: 30 }), of('e', 4, 0.1)], regua, 3); assert.equal(d['a'], 'forja'); assert.equal(d['d'], 'defesa'); assert.equal(d['e'], 'custo');
});
test('classes de uma peça sozinha', () => {
  assert.deepEqual([classe(of('a', 9, 1), regua), classe(of('a', 9, 1, { perde: ['X'] }), regua), classe(of('a', 9, 1, { reserva: true }), regua), classe(of('a', -9, 1), regua), classe(of('a', 9, 1, { selo: 'Incompativel' }), regua)], ['significativo', 'condicionado', 'situacional', 'downgrade', 'incompativel']);
});
test('o conselho diz a verdade em cada caso', () => {
  const p = { ganho: 3, teto: '', regua };
  assert.match(aconselha(null, [of('Luva A', 20, 10), of('Luva B', 18, 2)], p)!.titulo, /custo-benefício: Luva B/);
  const c = aconselha(analise('Gloves', 1, 2, 2.5), [of('Luva', 12, 1, { quebra: ['Falta 10 de Força'], selo: 'Minimo' })], p)!; assert.equal(c.tipo, 'condicionado'); assert.match(c.texto, /Falta 10 de Força/);
  const [boa] = primeiro([{ a: analise('Weapon 1', 9, 14, 18), ofertas: [] }], 3, regua), n = aconselha(analise('Gloves', -2, 1, 2), [], { ...p, outro: boa })!; assert.equal(n.tipo, 'nada'); assert.match(n.texto, /rende mais em arma/);
  assert.match(aconselha(analise('Gloves', -2, 1, 6), [], p)!.titulo, /quase perfeita/); assert.ok(aconselha(analise('Gloves', 5, 8, 9), [], p)!.estimado);
});
test('ordem das peças: o que já dá o ganho pedido vem antes do que só uma perfeita daria', () => {
  const l = primeiro([{ a: analise('Gloves', -1, 3, 5), ofertas: [] }, { a: analise('Weapon 1', -5, 10, 16), ofertas: [] }, { a: analise('Belt', 4, 5, 6), ofertas: [] }, { a: analise('Boots', -9, -3, -1), ofertas: [] }, { a: analise('Ring 1', 1, 2, 2), ofertas: [of('r', 8, 1)] }], 3, regua);
  assert.deepEqual(l.map((x) => x.slot), ['Ring 1', 'Belt', 'Weapon 1', 'Gloves', 'Boots']); assert.deepEqual(l.map((x) => x.vale), [true, true, true, true, false]); assert.equal(l[0].confirmado?.id, 'r');
});
test('atributo exigido: soma as linhas da peça, respeita o mínimo e não conta a runa', async () => {
  const { temAtributo } = await import('../../shared/otimiza');
  const l = [{ k: 'implicito', t: '+30 to Spirit' }, { k: 'explicito', t: '+25 to Spirit' }, { k: 'runa', t: '+20 to maximum Life' }] as const;
  assert.ok(temAtributo([...l], '+61 to Spirit')); assert.ok(temAtributo([...l], '+61 to Spirit', 55)); assert.ok(!temAtributo([...l], '+61 to Spirit', 56));
  assert.ok(!temAtributo([...l], '+100 to maximum Life')); assert.ok(!temAtributo([...l], '10% increased Spirit'));
});
