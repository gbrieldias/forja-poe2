// O Conselheiro sem o Path of Building: um mundo de contas simples, pequeno o bastante para saber a resposta certa por força bruta.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { monta } from '../../main/src/builds/conselheiro';
import { formaDe } from '../../main/src/builds/analise';
import { abreAtributos, idsDeBusca } from '../../main/src/trade/atributos';
import { semNenhum } from '../../main/src/trade/busca';
import { chaveDe, combina, degraus, planos, preve, type Feito } from '../../shared/combina';
import { semEfeito } from '../../shared/diagnostico';
import { comparaPlanos, conselhoDoPlano, explicaPlano, ondeParar } from '../../shared/explica';
import { sacrifica } from '../../shared/objetivos';
import { exigencias, falta, ganhoDe, REGRAS, reposicao } from '../../shared/otimiza';
import { combinaNome } from '../../shared/nome-atributo';
import type { Conta, Objetivo, Veredito } from '../../shared/tipos';
import { valida } from '../../shared/validadores';

/** soma: dano somado; inc: dano aumentado; mais: multiplicador; fogo: resistência; forca; vida; pede: Força exigida */
interface Mundo { id: string; slot: string; divine: number | null; soma?: number; inc?: number; mais?: number; fogo?: number; forca?: number; vida?: number; pede?: number }
/** O ganho é a média pesada: com estes pesos, 30% só de dano valem 20 pontos. */
const O: Objetivo = { id: 'x', pesos: { dps: 1, ehp: 0.5 }, minimos: {} };
const BASE = { soma: 100, inc: 100, mais: 1, fogo: 80, forca: 100, vida: 1000, pede: 100 };
function conta(l: Mundo[], b = BASE): Conta {
  const s = (k: 'soma' | 'inc' | 'fogo' | 'forca' | 'vida') => b[k] + l.reduce((n, x) => n + (x[k] ?? 0), 0), fogo = s('fogo'), r = Math.min(75, fogo), vida = s('vida');
  return { dps: s('soma') * (1 + s('inc') / 100) * l.reduce((n, x) => n * (x.mais ?? 1), b.mais), bruto: 0, nivel: 20, suportes: 0, modo: '', lacaio: false, skill: 'x', of: {}, ficha: { Life: vida, TotalEHP: vida / (1 - r / 100), FireResist: r, FireResistTotal: fogo, ColdResist: 75, ColdResistTotal: 75, LightningResist: 75, LightningResistTotal: 75, ChaosResist: 0, ChaosResistTotal: 0, Str: s('forca'), ReqStr: Math.max(b.pede, ...l.map((x) => x.pede ?? 0)), Dex: 50, Int: 50, ReqDex: 0, ReqInt: 0, SpiritUnreserved: 0 } } as unknown as Conta;
}
const RES = { fire: 75, cold: 75, lightning: 75, chaos: null };
function julga(antes: Conta, c: Conta): Veredito { const q = reposicao(exigencias(antes, antes, REGRAS, RES, O), c); return { pontos: ganhoDe(antes, c, O), quebra: q.falta.map((x) => `falta ${x.n} de ${x.nome}`), alertas: [], medidas: { dps: (c.dps / antes.dps - 1) * 100, ehp: (c.ficha['TotalEHP'] / antes.ficha['TotalEHP'] - 1) * 100 }, vida_pct: 0, selo: 'Upgrade', nome: '' } as unknown as Veredito; }
const aconselha = (l: Mundo[], p: Partial<{ teto: number; max: number; ganhoMin: number; profundidade: 'rapida' | 'inteligente' | 'profunda'; parou: () => boolean; o: Objetivo; b: typeof BASE }> = {}) => { const antes = conta([], p.b), por = new Map(l.map((x) => [x.id, x])); let n = 0;
  return monta({ opcoes: l.map((x) => ({ ...x, raw: x.id })), teto: p.teto ?? 0, max: p.max ?? 3, profundidade: p.profundidade ?? 'inteligente', objetivo: p.o ?? O, ganhoMin: p.ganhoMin ?? 3, exige: (a) => exigencias(a, a, REGRAS, RES, O) }, { veste: async (q) => { n += q.length; return { antes, l: q.map((x) => ({ ...conta(x.map((y) => por.get(y.raw)!), p.b), perde: [], nivelReq: 1 })) }; }, julga, diz: () => undefined, parou: p.parou ?? (() => false) }).then((r) => Object.assign(r, { n })); };
const rec = (r: Awaited<ReturnType<typeof aconselha>>) => r.planos.find((x) => x.nome === 'recomendado')!;
const nome = (id: string) => ({ nome: id, lugar: 'Cinto' });

test('duas peças que sozinhas quebram, ou valem pouco, viram o melhor plano juntas', async () => {
  const r = await aconselha([{ id: 'forte', slot: 'Belt', divine: 5, soma: 60, fogo: -20 }, { id: 'escora', slot: 'Ring 1', divine: 1, fogo: 20 }, { id: 'segura', slot: 'Belt', divine: 5, soma: 10 }]), p = rec(r);
  assert.deepEqual([...p.ids].sort(), ['escora', 'forte']); assert.equal(p.passos[0], 'escora'); assert.equal(p.seguro, true);
  const e = explicaPlano(p, O, nome); assert.ok(e.junto.some((x) => /forte só entra com escora/.test(x)), e.junto.join('\n')); assert.match(e.ordem, /escora .*depois forte/); assert.match(conselhoDoPlano(r, nome)!.texto, /sozinha seria reprovada/);
});
test('a força que uma peça pede, outra pode trazer', async () => {
  const r = await aconselha([{ id: 'arma', slot: 'Weapon 1', divine: 3, soma: 80, pede: 130 }, { id: 'anel', slot: 'Ring 1', divine: 1, forca: 30 }]); assert.deepEqual([...rec(r).ids].sort(), ['anel', 'arma']);
});
test('sinergia: o plano mostra o ganho calculado junto, e não a soma', async () => {
  const r = await aconselha([{ id: 'a', slot: 'Ring 1', divine: 1, mais: 1.3 }, { id: 'b', slot: 'Belt', divine: 1, mais: 1.3 }]), p = r.planos.at(-1)!; assert.equal(p.ids.length, 2); assert.ok(Math.abs(p.ganho - 46) < 1e-6); assert.ok(p.ganho > p.soma + 5);
  assert.ok(explicaPlano(p, O, nome).junto.some((x) => /Somar os ganhos separados daria \+40%. Calculadas juntas, dão \+46%/.test(x)), explicaPlano(p, O, nome).junto.join('\n'));
});
test('atributo repetido perde força: o segundo não é contado como o primeiro', async () => {
  const r = await aconselha([{ id: 'a', slot: 'Ring 1', divine: 1, inc: 100 }, { id: 'b', slot: 'Belt', divine: 1, inc: 100 }]), p = r.planos.at(-1)!; assert.equal(p.ids.length, 2); assert.ok(p.ganho < 101 && p.soma <= 101);
});
test('o orçamento nunca é passado, e item barato com quase o mesmo ganho é o recomendado', async () => {
  const l: Mundo[] = [{ id: 'caro', slot: 'Belt', divine: 40, soma: 50 }, { id: 'barato', slot: 'Belt', divine: 2, soma: 46 }, { id: 'semPreco', slot: 'Ring 1', divine: null, soma: 500 }];
  const r = await aconselha(l); assert.deepEqual(rec(r).ids, ['barato']); assert.deepEqual(r.planos.at(-1)!.ids, ['caro']); assert.equal(r.planos.at(-1)!.nome, 'maximo');
  const t = await aconselha(l, { teto: 10 }); assert.ok(t.planos.every((p) => p.custo! <= 10) && t.planos.length === 1); assert.match(comparaPlanos(r.planos)[0], /mais 38 Divine por mais 2,7 pontos/);
});
test('nada que valha a pena: nenhum plano, em vez de um conselho fraco', async () => {
  const r = await aconselha([{ id: 'quase', slot: 'Belt', divine: 1, soma: 2 }, { id: 'pior', slot: 'Ring 1', divine: 1, soma: -5 }]); assert.deepEqual([r.planos, r.escolhas, r.porTamanho], [[], [], []]); assert.equal(conselhoDoPlano(r, nome), null);
});
test('a peça forte sem quem a segure aparece como presa, com o que falta', async () => {
  const r = await aconselha([{ id: 'forte', slot: 'Belt', divine: 5, soma: 60, fogo: -20 }, { id: 'ok', slot: 'Belt', divine: 5, soma: 10 }]); assert.deepEqual(r.presas.map((x) => x.id), ['forte']); assert.match(r.presas[0].quebra[0], /falta 15 de Resistência a fogo/); assert.deepEqual(rec(r).ids, ['ok']);
});
test('dano, sobrevivência e equilíbrio são planos diferentes quando são compras diferentes', async () => {
  const r = await aconselha([{ id: 'dano', slot: 'Belt', divine: 5, soma: 40, vida: -200 }, { id: 'vida', slot: 'Belt', divine: 5, vida: 500 }, { id: 'meio', slot: 'Belt', divine: 5, soma: 20, vida: 180 }], { max: 1 }), todos = [...r.planos, ...r.escolhas];
  assert.deepEqual(new Set(todos.map((x) => x.ids[0])), new Set(['dano', 'vida', 'meio']));
});
test('a mesma peça oferecida nos dois dedos só é vestida uma vez', async () => {
  const l = [{ id: 'x', slot: 'Ring 1', peca: 'x', divine: 1, mais: 1.3 }, { id: 'x2', slot: 'Ring 2', peca: 'x', divine: 1, mais: 1.3 }, { id: 'y', slot: 'Ring 2', peca: 'y', divine: 1, mais: 1.2 }], r = await aconselha(l), m = r.planos.at(-1)!;
  assert.deepEqual([...m.ids].sort(), ['x', 'y']);
});
test('parar no meio devolve o que já foi calculado, e diz que parou', async () => {
  let n = 0; const l = Array.from({ length: 40 }, (_, i): Mundo => ({ id: `p${i}`, slot: ['Belt', 'Ring 1', 'Boots', 'Gloves'][i % 4], divine: 1 + i, soma: i })), r = await aconselha(l, { parou: () => ++n > 2 }); assert.equal(r.parado, true); assert.ok(r.calculados > 0 && r.calculados < 60); assert.ok(r.planos.length);
});
test('a profundidade muda a quantidade de contas de verdade', async () => {
  const l = Array.from({ length: 120 }, (_, i): Mundo => ({ id: `p${i}`, slot: ['Belt', 'Ring 1', 'Boots', 'Gloves', 'Helmet'][i % 5], divine: 1 + (i % 17), soma: (i * 7) % 31, fogo: ((i * 13) % 41) - 25, vida: ((i * 29) % 300) - 100 })), [a, b, c] = await Promise.all((['rapida', 'inteligente', 'profunda'] as const).map((profundidade) => aconselha(l, { profundidade, teto: 25 })));
  assert.ok(a.calculados < b.calculados && b.calculados < c.calculados, [a, b, c].map((x) => x.calculados).join()); assert.ok(a.planos.at(-1)!.ganho <= b.planos.at(-1)!.ganho + 1e-9 && b.planos.at(-1)!.ganho <= c.planos.at(-1)!.ganho + 1e-9);
});
test('nunca recomenda trocar um lado pelo outro, nem fazer faltar mais Espírito', async () => {
  const r = await aconselha([{ id: 'troca', slot: 'Belt', divine: 1, soma: -30, vida: 2500 }, { id: 'certa', slot: 'Belt', divine: 1, soma: 15 }]); assert.ok([...r.planos, ...r.porTamanho].every((p) => !p.ids.includes('troca')), JSON.stringify(r.planos.map((p) => p.ids)));
  const d = r.escolhas.find((x) => x.nome === 'defesa')!; assert.deepEqual(d.ids, ['troca']); assert.match(d.alertas[0], /É uma troca, e não uma melhora completa/);
});
test('linha sem efeito: Espírito e atributo que algo usa não são sobra', () => {
  const c = conta([]); assert.equal(semEfeito({ t: '+50 to Spirit', v: {} }, c), false); assert.equal(semEfeito({ t: '+20 to Strength', v: {} }, c), false); assert.equal(semEfeito({ t: '+20 to Dexterity', v: {} }, c), true); assert.equal(semEfeito({ t: '30% increased Movement Speed', v: { movimento: 30 } }, c), false); assert.equal(semEfeito({ t: '9.9 Life Regeneration per second', v: {} }, c), true);
});
test('em mercados sorteados, chega a pelo menos 98% do melhor que a força bruta acha', async () => {
  let s = 9; const ac = (a: number, b: number) => { s = (s * 1103515245 + 12345) % 2147483648; return a + (s / 2147483648) * (b - a); }, partes: number[] = [];
  for (let v = 0; v < 12; v++) {
    const l = Array.from({ length: 32 }, (_, i): Mundo => ({ id: `p${i}`, slot: ['Belt', 'Ring 1', 'Boots', 'Gloves'][i % 4], divine: ac(0.5, 20), soma: ac(-10, 40), inc: ac(0, 40), mais: ac(1, 1.12), fogo: ac(-35, 30), forca: ac(-20, 25), vida: ac(-150, 200), pede: ac(0, 1) > 0.8 ? 115 : 0 })), teto = 25, antes = conta([]);
    let topo = 0; const ve = (x: Mundo[]) => { if (x.reduce((n, y) => n + y.divine!, 0) > teto) return; const j = julga(antes, conta(x)); if (!j.quebra.length && !sacrifica(j.medidas, O).length) topo = Math.max(topo, j.pontos); };
    for (const [i, a] of l.entries()) { ve([a]); for (const [j, b] of l.entries()) if (j > i && b.slot !== a.slot) { ve([a, b]); for (const c of l.slice(j + 1)) if (c.slot !== a.slot && c.slot !== b.slot) ve([a, b, c]); } }
    const r = await aconselha(l, { teto }); partes.push(topo > 3 ? (r.planos.at(-1)?.ganho ?? 0) / topo : 1);
  }
  assert.ok(partes.every((x) => x >= 0.98 && x <= 1 + 1e-9), partes.map((x) => x.toFixed(3)).join());
});
test('a previsão soma resistência com sobra e respeita o limite', () => {
  const a = conta([]), x = preve(a, [conta([{ id: '', slot: '', divine: 0, fogo: -20 }]), conta([{ id: '', slot: '', divine: 0, fogo: 40 }])]); assert.equal(x.ficha['FireResistTotal'], 100); assert.equal(x.ficha['FireResist'], 75);
});
test('planos iguais viram um só, e a curva diz onde parar', () => {
  const f = (id: string, custo: number, ganho: number): Feito => ({ ids: [id], c: conta([]), ganho, quebra: [], custo }); assert.deepEqual(planos([f('a', 1, 10)], 3).map((x) => x.nome), ['recomendado']); assert.deepEqual(planos([f('a', 1, 2)], 3), []);
  const d = degraus([f('a', 1, 10), f('b', 5, 19), f('c', 50, 20), f('d', 60, 19.5)]); assert.deepEqual(d.map((x) => x.custo), [1, 5, 50]); assert.equal(ondeParar(d)?.custo, 5); assert.equal(ondeParar(d.slice(0, 2)), null); assert.equal(chaveDe(['b', 'a']), chaveDe(['a', 'b']));
});
test('um único de texto enorme não derruba o pedido inteiro', () => {
  const raw = 'Rarity: UNIQUE\n' + 'x'.repeat(8800), id = `Weapon 1 ${raw}`, p = { opcoes: [{ id, slot: 'Weapon 1', peca: id, raw, divine: 1 }], teto: 0, max: 3, profundidade: 'inteligente' }; assert.deepEqual(valida('conselho.monta', p), p);
  assert.throws(() => valida('conselho.monta', { ...p, opcoes: [{ ...p.opcoes[0], raw: 'x'.repeat(20_001) }] }));
});
test('uma peça caríssima não dita a recomendação', () => {
  const f = (id: string, custo: number, ganho: number): Feito => ({ ids: [id], c: conta([]), ganho, quebra: [], custo }), rec = (l: Feito[]) => planos(l, 3).find((x) => x.nome === 'recomendado')!.f.ids[0];
  assert.equal(rec([f('barata', 0.1, 57), f('boa', 4.5, 69), f('cara', 562, 93), f('topo', 569, 109)]), 'boa'); // 74% do ganho por menos de 1% do preço
  assert.equal(rec([f('fraca', 4.5, 50), f('cara', 562, 93)]), 'cara'); // pouco demais para trocar
  assert.equal(rec([f('boa', 100, 80), f('cara', 562, 93)]), 'boa'); // esta já passa dos 85%
  assert.equal(rec([f('troco', 0.05, 80), f('cara', 0.9, 100)]), 'cara'); // abaixo de 1 Divine não há o que poupar
});
test('sem conjuntos quando a pessoa pede uma peça só', async () => { const r = await combina({ ops: [{ id: 'a', slot: 'Belt', divine: 1 }, { id: 'b', slot: 'Ring 1', divine: 1 }], antes: conta([]), o: O, exige: [], max: 1, teto: 0, contas: 100, calcula: async (l) => l.map(() => conta([])), nota: () => ({ ganho: 5, quebra: [] }) }); assert.ok(r.every((x) => x.ids.length === 1)); });
test('o que falta a uma peça vira o que a outra precisa trazer de sobra', () => {
  const a = conta([]), c = conta([{ id: '', slot: '', divine: 0, fogo: -20, forca: -10 }]), q = reposicao(exigencias(a, a, REGRAS, RES, O), c); assert.deepEqual(q.mais, { fire: 15, Str: 10 }); assert.deepEqual(q.resto, []);
  const e = exigencias(a, a, REGRAS, RES, O, q.mais).find((x) => x.id === 'sobra:fire')!; assert.equal(e.alvo, 95); assert.equal(e.busca, 'pseudo_total_fire_resistance'); assert.equal(falta(e, conta([{ id: '', slot: '', divine: 0, fogo: 15 }])), 0); assert.equal(falta(e, a), 15);
});
test('a forma da curva: reta, com retorno que cai, que para e que salta', () => {
  const l = (g: number[]) => g.map((x, i) => ({ v: (i + 1) * 10, g: x })); assert.equal(formaDe(l([5, 10, 15, 20])).tipo, 'reta'); assert.equal(formaDe(l([5, 9, 11, 12])).tipo, 'cai'); assert.deepEqual(formaDe(l([5, 10, 10, 10])), { tipo: 'para', em: 20 }); assert.deepEqual(formaDe(l([0.1, 0.2, 12, 12.1])), { tipo: 'salta', em: 30 }); assert.equal(formaDe(l([0, 0, 0])).tipo, 'reta');
});
test('atributo pedido: todos os tipos em que ele existe, lista vazia reconhecida, e nome em português', () => {
  abreAtributos('dados'); assert.deepEqual(idsDeBusca('4220027924'), ['explicit', 'fractured', 'desecrated', 'crafted'].map((x) => `${x}.stat_4220027924`));
  assert.ok(semNenhum('Trade\nShowing 0 results (0 matched)')); assert.ok(!semNenhum('Showing 50 results')); assert.ok(!semNenhum('Showing 10 results'));
  assert.ok(combinaNome('+# to maximum Life', 'vida máxima')); assert.ok(combinaNome('+#% to Cold Resistance', 'resist frio')); assert.ok(!combinaNome('+#% to Cold Resistance', 'fogo')); assert.ok(combinaNome('+#% de Resistência a Frio', 'resistencia frio')); assert.ok(combinaNome('qualquer', ''));
});
test('os pedidos do Conselheiro são conferidos antes de rodar', () => {
  const op = { id: 'a', slot: 'Belt', raw: 'Rarity: RARE\nA\nHeavy Belt', divine: 1 }, bom = { opcoes: [op], teto: 0, max: 3, profundidade: 'rapida' }; assert.deepEqual(valida('conselho.monta', bom), bom);
  for (const x of [{ ...bom, max: 9 }, { ...bom, teto: -1 }, { ...bom, profundidade: 'infinita' }, { ...bom, opcoes: [{ ...op, slot: 'Bolso' }] }, { ...bom, opcoes: Array.from({ length: 401 }, () => op) }]) assert.throws(() => valida('conselho.monta', x as never), /inválido/);
  assert.throws(() => valida('conselho.compensa', { peca: null, pede: { fire: 0 }, lugares: [], nivel: 90 } as never), /inválido/);
  assert.throws(() => valida('melhora.filtros', { filtros: { teto: 0, moeda: 'divine', ganho: 3, lugares: { Belt: { ilvl: 0, semCorrompido: true, exige: [], exigeMin: { '1': 'x' }, fora: [] } } } } as never), /inválido/);
});
