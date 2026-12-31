// Os anúncios trazidos do site: estimativa, conversão, filtros, soma de páginas e pesquisa acompanhada. Vendedores e preços inventados.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agrupa, comFolga, cotacaoVelha, emDivine, estima, haQuanto, marcaDe, mostra, naMoeda, novosDaVigia, SEM_FILTRO, soma, tabelaDivine, temLinhas } from '../../shared/anuncios';
import type { Anuncio, Vigia } from '../../shared/tipos';
import { valida } from '../../shared/validadores';

const T = { exalted: 361, chaos: 20, annul: 5 }, AGORA = 1_800_000_000_000;
let n = 0;
const um = (v: number, m = 'divine', a: Partial<Anuncio> = {}): Anuncio => { n++; return { id: `i${n}`, nome: `Peça ${n}`, base: 'Wide Belt', rar: 'RARE', ilvl: 80, corrompido: false, preco: [v, m, m], divine: emDivine(v, m, T), desde: AGORA - n * 60_000, imediata: true, quem: `v${n}`, raw: `r${n}`, pt: [], ...a }; };
const muitos = (l: number[]) => l.map((v) => um(v));

test('a estimativa usa o preço do meio dos dez mais baratos, e a faixa deixa fora os mais caros', () => {
  const e = estima(muitos([1, 2, 2, 2, 2, 2, 2, 2.4, 2.5, 3, 90, 400]), 3213)!;
  assert.deepEqual([e.de, e.valor, e.ate, e.n, e.iscas, e.confianca], [1, 2, 2, 10, 0, 'alta']);
});
test('isca sai da conta, mas nunca até sobrar menos de três preços', () => {
  const e = estima(muitos([0.01, 0.2, 5, 5, 5.5, 6, 6, 6, 6, 7]), 200)!;
  assert.deepEqual([e.iscas, e.de, e.valor, e.confianca], [2, 5, 6, 'alta']);
  assert.equal(estima(muitos([0.01, 5, 6]), 3)!.iscas, 0);
});
test('confiança cai com poucos vendedores, poucos anúncios ou preços espalhados', () => {
  assert.equal(estima([], 0), null);
  assert.equal(estima(muitos([3]), 1)!.confianca, 'insuficiente');
  assert.equal(estima(muitos([3, 3, 3]), 9000)!.confianca, 'insuficiente');
  assert.equal(estima(muitos([3, 3, 3, 4, 4]), 5)!.confianca, 'media');
  assert.equal(estima(muitos([1, 3, 6, 9, 12, 20, 30, 50, 80]), 500)!.confianca, 'baixa');
  // sem o total na página, só vale o que veio
  assert.equal(estima(muitos([3, 3, 3, 3, 3, 3, 3, 3]), null)!.confianca, 'media');
});
test('o mesmo vendedor conta uma vez, e moeda sem cotação não vira número', () => {
  const l = [um(1, 'divine', { quem: 'a' }), um(1, 'divine', { quem: 'a' }), um(1, 'divine', { quem: 'a' }), um(4, 'divine', { quem: 'b' })];
  assert.equal(estima(l, 4)!.n, 2);
  assert.equal(emDivine(3, 'moeda-nova', T), null);
  assert.equal(estima([um(3, 'x'), um(3, 'x'), um(1)], 3), null, 'a maioria não tem cotação');
  assert.equal(estima([um(3, 'x'), um(1), um(1)], 3)!.n, 2);
});
test('conversão: moeda de referência, sem taxa e cotação velha', () => {
  assert.deepEqual(naMoeda(2, 'auto', T), { v: 2, n: 'divine' });
  assert.deepEqual(naMoeda(0.5, 'auto', T), { v: 180.5, n: 'exalted' });
  assert.deepEqual(naMoeda(2, 'chaos', T), { v: 40, n: 'chaos' });
  assert.deepEqual(naMoeda(2, 'chaos', {}), { v: 2, n: 'divine' }, 'sem taxa, fica em Divine');
  assert.deepEqual(tabelaDivine(361).slice(0, 3), [[0.1, 36], [0.2, 72], [0.3, 108]]);
  assert.ok(cotacaoVelha(null) && cotacaoVelha({ liga: 'S', quando: AGORA - 90_000_000, porDivine: T }, AGORA) && !cotacaoVelha({ liga: 'S', quando: AGORA - 1000, porDivine: T }, AGORA));
});
test('a ordem compara moedas diferentes, e os filtros não deixam passar o que a página não disse', () => {
  const a = um(45, 'chaos', { ilvl: 81 }), b = um(1), c = um(50, 'x'), d = um(700, 'exalted', { imediata: false, ilvl: 60 }), e = um(3, 'divine', { imediata: null, desde: null }), l = [a, b, c, d, e], ids = (f: object) => mostra(l, { ...SEM_FILTRO, ...f }, AGORA).map((x) => x.id);
  assert.deepEqual(ids({}), [b, d, a, e, c].map((x) => x.id));
  assert.deepEqual(ids({ ordem: 'caro' }), [e, a, d, b, c].map((x) => x.id));
  assert.deepEqual(ids({ compra: 'fala' }), [d.id]);
  assert.ok(!ids({ compra: 'ja' }).includes(e.id) && !ids({ desde: 43_200 }).includes(e.id));
  assert.deepEqual(ids({ moeda: 'chaos' }), [a.id]);
  assert.deepEqual(ids({ de: 1.5, ate: 2.5 }), [d.id, a.id], 'sem cotação não entra em faixa de preço');
  assert.equal(ids({ ordem: 'ilvl' })[0], a.id);
});
test('trazer de novo soma sem repetir, fica com o preço de agora e agrupa anúncios iguais', () => {
  const a = um(2), b = um(3), c = um(4), r = soma([a, b], [{ ...b, id: 'outro', preco: [2.5, 'divine', 'divine'], desde: null }, c]);
  assert.deepEqual([r.itens.map((x) => x.id), r.entraram, r.itens[1].preco[0], r.itens[1].desde], [[a.id, b.id, c.id], 1, 2.5, b.desde]);
  const g = agrupa([a, { ...a, id: 'z' }, b, um(1, 'divine', { quem: '' }), um(1, 'divine', { quem: '' })]);
  assert.deepEqual(g.map((x) => x.vezes), [2, 1, 1, 1]);
});
test('a folga vai para o lado pior também nos negativos e nos atributos em que menos é melhor', () => {
  assert.deepEqual([comFolga(105, 10, { inteiro: true }), comFolga(1, 10, { inteiro: true }), comFolga(-30, 10, { inteiro: true }), comFolga(-30, 10, { teto: true, inteiro: true })], [95, 1, -33, -27]);
  assert.deepEqual([comFolga(361.4, 5), comFolga(1.56, 10), comFolga(12.5, 20, { inteiro: true }), comFolga(105, 0)], [343.3, 1.4, 10, 105]);
});
test('há quanto tempo', () => assert.deepEqual([0, 2, 180, 1440, 7200, 50_000, 200_000].map((m) => haQuanto(AGORA - m * 60_000, AGORA)).concat(haQuanto(null)), ['agora', 'há 2 min', 'há 3 h', 'ontem', 'há 5 dias', 'há 1 mês', 'há 4 meses', '']));
test('pesquisa acompanhada: só o que é novo e cabe no limite', () => {
  const a = um(1), b = um(3), c = um(400, 'exalted'), v: Vigia = { id: '1', nome: 'x', link: 'l', liga: 'S', limite: [2, 'divine'], criada: 0, vistos: [marcaDe(a)], ultima: null };
  assert.deepEqual(novosDaVigia(v, [a, b, c], T).map((x) => x.id), [c.id]);
  assert.deepEqual(novosDaVigia({ ...v, limite: null }, [a, b, c], T).map((x) => x.id), [b.id, c.id]);
  assert.deepEqual(novosDaVigia({ ...v, limite: [2, 'chaos'] }, [c], {}), [], 'sem cotação não dá para saber');
  assert.ok(!marcaDe(a).includes(a.quem));
});
test('as telas só mandam pesquisa do mercado oficial', () => {
  const ok = 'https://pathofexile2.com/trade/search/poe2/Standard/abcDEF_-12';
  assert.deepEqual(valida('preco.guardados', { link: ok }), { link: ok });
  for (const l of ['https://exemplo.com/trade/search/poe2/S/a', 'javascript:alert(1)', 'https://pathofexile2.com.x.com/trade/search/poe2/S/a', 'https://pathofexile2.com/api/trade/search/poe2/S']) assert.throws(() => valida('preco.guardados', { link: l }), l);
  assert.throws(() => valida('preco.vigia', { nome: 'x', link: ok, limite: [0, 'divine'] }));
  assert.throws(() => valida('preco.vigia', { nome: 'x', link: ok, limite: [1, 'mirror'] }));
});
test('a linha que o site não procura é conferida nos anúncios que vieram', () => {
  const x = { raw: 'Doom Fist\nGreatsword\nAdds 41 to 71 Physical Damage\nForged by the Betrayal of Aldur', pt: ['Adiciona 41 a 71 de Dano Físico'] };
  assert.ok(temLinhas(x, []) && temLinhas(x, ['FORGED BY THE BETRAYAL OF ALDUR']) && temLinhas(x, ['ADDS 40 TO 70 PHYSICAL DAMAGE', 'Adiciona 41 a 71 de Dano Físico']));
  assert.ok(!temLinhas(x, ['Adds 50 to 80 Physical Damage']) && !temLinhas(x, ['Adds 1 to 2 Fire Damage']) && !temLinhas(x, ['Forged by the Betrayal of Aldur', 'Outra linha']));
});
