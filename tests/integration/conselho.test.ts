// O Conselheiro no motor de verdade: peças vestidas juntas, planos dentro do orçamento, e a peça que só serve acompanhada.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { limpo } from '../../shared/combina';
import type { Forja } from '../../main/src/builds/forja';
import { abre, objetivo, rara, veste } from '../apoio/forja';
import { antiga, calculadora, cena, chaveDe, combina, mediana, todos } from '../apoio/conjuntos';
const op = (id: string, slot: string, raw: string, divine: number | null) => ({ id, slot, raw, divine });
const monta = (f: Forja, opcoes: ReturnType<typeof op>[], teto = 0, max = 3) => f.conselho({ opcoes, teto, max, profundidade: 'inteligente' });

test('duas peças juntas dão a mesma conta que vestir uma e depois a outra', async () => {
  const { f, nivel, fecha } = await abre('b20');
  try {
    const a = rara('Sapphire Ring', ['+80 to maximum Life', '+35% to Fire Resistance']), b = rara('Heavy Belt', ['+90 to maximum Life', '+40% to Cold Resistance', '+30 to Strength'], 'Cinto'), c = await calculadora(f, [{ id: 'a', slot: 'Ring 1', raw: a }, { id: 'b', slot: 'Belt', raw: b }], nivel);
    const [so, junto, invertido] = await c.calcula([['a'], ['a', 'b'], ['b', 'a']]); assert.ok(so && junto && invertido);
    assert.deepEqual(junto.ficha, invertido.ficha); assert.notEqual(so.ficha['Life'], junto.ficha['Life']);
    await veste(f, 'Ring 1', a); await veste(f, 'Belt', b);
    const real = f.estado().resumo!.conta!; for (const k of ['Life', 'TotalEHP', 'FireResist', 'ColdResistTotal', 'Str']) assert.ok(Math.abs(real.ficha[k] - junto.ficha[k]) < 1e-6 * Math.max(1, Math.abs(real.ficha[k])), `${k}: ${real.ficha[k]} ${junto.ficha[k]}`);
    assert.ok(Math.abs(real.dps - junto.dps) <= real.dps * 1e-6, `${real.dps} ${junto.dps}`);
  } finally { fecha(); }
});

test('acha o melhor conjunto que existe, com menos de um quarto das contas, e passa a regra antiga', async (t) => {
  const { f, nivel, fecha } = await abre('b20'), slots = ['Body Armour', 'Boots', 'Ring 1', 'Gloves'];
  try {
    await objetivo(f, 'forja', { dps: 1, ehp: 0.5, golpe: 0.5 }); await mediana(f, slots, nivel, 5);
    const c = await cena(f, slots, nivel, 6, 5, true), teto = 25, tudo = await todos(c, 3, teto), certo = tudo.filter((x) => limpo(x)).sort((a, b) => b.ganho - a.ganho)[0], n0 = c.contas();
    const r = await combina({ ops: c.ops, antes: c.antes, o: c.o, exige: c.exige, max: 3, teto, contas: 170, calcula: c.calcula, nota: c.nota }), melhor = r.filter((x) => limpo(x)).sort((a, b) => b.ganho - a.ganho)[0], velho = tudo.find((x) => chaveDe(x.ids) === chaveDe(antiga(tudo, c.ops, teto, 3)));
    t.diagnostic(`melhor possível ${certo.ganho.toFixed(1)}%, achado ${melhor.ganho.toFixed(1)}%, regra antiga ${velho?.ganho.toFixed(1)}%, ${c.contas() - n0} contas de ${tudo.length}`);
    assert.ok(melhor.ganho >= certo.ganho * 0.98); assert.ok(melhor.ganho > (velho?.ganho ?? 0) + 1); assert.ok(r.every((x) => x.custo! <= teto * 1.0001));
    // pela porta que a tela usa: planos do mais barato ao mais caro, cada um calculado inteiro e com a explicação dele
    const m = await monta(f, c.ops, teto);
    assert.ok(m.planos.length); assert.ok(m.planos.every((p, i) => !i || p.custo! >= m.planos[i - 1].custo!)); const p = m.planos.at(-1)!;
    assert.ok(p.ganho >= certo.ganho * 0.95, `${p.ganho} ${certo.ganho}`); assert.equal(p.parcelas.length, p.ids.length); assert.ok(p.parcelas.every((x) => x.falta > 0), JSON.stringify(p.parcelas));
    const presa = m.planos.flatMap((x) => x.parcelas).find((x) => x.quebraSozinha.length); assert.ok(presa, 'nenhum plano usa peça que sozinha seria reprovada'); assert.ok(m.possiveis > m.calculados);
  } finally { fecha(); }
});

test('para a peça que sozinha seria reprovada, diz o que falta, onde repor e com que pesquisa', async (t) => {
  const { f, nivel, fecha } = await abre('b20'), slots = ['Body Armour', 'Ring 1'];
  try {
    await objetivo(f, 'forja', { dps: 1, ehp: 0.5, golpe: 0.5 }); await mediana(f, slots, nivel, 5);
    const c = await cena(f, ['Body Armour'], nivel, 10, 5, true), feitas = (await c.calcula(c.ops.map((x) => [x.id]))).flatMap((y, k) => (y ? [{ id: c.ops[k].id, ...c.nota(y) }] : [])), presa = feitas.filter((x) => x.quebra.length === 1 && /Resistência/.test(x.quebra[0])).sort((a, b) => b.ganho - a.ganho)[0]; assert.ok(presa, 'o mercado do teste não tem peça reprovada'); t.diagnostic(`${presa.ganho.toFixed(1)}% e ${presa.quebra.join('; ')}`);
    const r = await f.compensa({ peca: { slot: 'Body Armour', raw: c.ops.find((x) => x.id === presa.id)!.raw }, pede: {}, lugares: ['Body Armour', 'Ring 1'], nivel });
    assert.ok(r.falta.length && r.falta.every((x) => x.n > 0)); assert.deepEqual(r.lugares.map((x) => x.slot), ['Ring 1']); t.diagnostic(JSON.stringify({ falta: r.falta, ...r.lugares[0], plano: r.lugares[0].plano?.filtros }));
    if (r.lugares[0].quebra.length) assert.ok(r.semSaida); else { const n = r.falta[0].nome, pede = r.lugares[0].plano?.filtros.find((x) => x.startsWith(`${n} de sobra`)); assert.ok(pede && Number(/\d+/.exec(pede)?.[0]) > 0, 'a pesquisa não pede o que falta'); } // o número é menor quando a base já traz parte
    const corrige = await f.compensa({ peca: null, pede: { cold: 10 }, lugares: ['Ring 1'], nivel }); assert.deepEqual(corrige.falta, [{ nome: 'Resistência a frio', n: 10, un: '%' }]); assert.ok(corrige.lugares[0]?.plano);
  } finally { fecha(); }
});

test('sem nada que ajude, não manda comprar; e parar devolve o que já foi calculado', async () => {
  const { f, fecha } = await abre('b13');
  try {
    await objetivo(f, 'forja', { dps: 1, ehp: 0.5, golpe: 0.5 });
    const ruim = op('ruim', 'Ring 1', rara('Sapphire Ring', ['+10 to maximum Mana']), 1), r = await monta(f, [ruim]); assert.deepEqual([r.planos, r.porTamanho, r.degraus], [[], [], []]);
    const p = monta(f, Array.from({ length: 60 }, (_, i) => op(`x${i}`, i % 2 ? 'Ring 1' : 'Belt', rara(i % 2 ? 'Sapphire Ring' : 'Heavy Belt', [`+${20 + i} to maximum Life`], `P${i}`), 1))); f.paraConselho(); assert.equal((await p).parado, true);
    assert.equal((await monta(f, [])).planos.length, 0);
  } finally { fecha(); }
});
