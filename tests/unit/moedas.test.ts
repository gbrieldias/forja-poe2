// A tela Currency: a conta dos preços, o que fica quando a troca oficial falha e as favoritas. As horas são inventadas, no formato da GGG; nada usa a internet.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { Moedas } from '../../main/src/prices/moedas';
import { valida } from '../../shared/validadores';

const C = 'Metadata/Items/Currency/', DIV = C + 'CurrencyModValues', EX = C + 'CurrencyAddModToRare', CH = C + 'CurrencyRerollRare', CAT = C + 'Catalisador', LIGA = 'Liga Nova', FIM = 1893459600;
const troca = (a: string, qa: number, b: string, qb: number, league = LIGA) => ({ league, market_id: `${a}|${b}`, volume_traded: { [a]: qa, [b]: qb } });
const velho = { nome: 'Mirror of Kalandra', grupo: 'Currency', divine: 900, volume: 5, semana: 1, quando: 1000, oficial: false };
const real = globalThis.fetch;
let pasta = '', pedidos: number[] = [], horas = new Map<number, unknown>(), agora = (FIM + 300) * 1000;
beforeEach(() => {
  pasta = mkdtempSync(path.join(tmpdir(), 'forja-c-')); pedidos = []; horas = new Map(); agora = (FIM + 300) * 1000;
  mkdirSync(path.join(pasta, 'dados'));
  base({ liga: LIGA, quando: 1000, exalted: 300, chaos: 20, itens: [velho] });
  globalThis.fetch = (async (u: URL | string) => { const h = Number(String(u).split('/').pop()); pedidos.push(h); assert.match(String(u), /^https:\/\/web\.poecdn\.com\/api\/currency-exchange\/poe2\/\d+$/); return new Response(JSON.stringify({ next_change_id: h + 3600, markets: horas.get(h) ?? [] })); }) as typeof fetch;
});
afterEach(() => { globalThis.fetch = real; rmSync(pasta, { recursive: true, force: true }); });
const base = (precos: unknown) => writeFileSync(path.join(pasta, 'dados', 'moedas.json'), JSON.stringify({ ids: { [DIV]: ['Divine Orb', 'Currency'], [EX]: ['Exalted Orb', 'Currency'], [CH]: ['Chaos Orb', 'Currency'], [CAT]: ['Catalyst', 'Breach'] }, efeitos: { Catalyst: [['', ['Faz algo']]] }, precos }));
const nova = (liga = LIGA) => new Moedas(path.join(pasta, 'dados'), path.join(pasta, 'u'), () => liga, () => undefined, () => agora);
const enche = () => {
  horas.set(FIM - 3600, [troca(DIV, 10, EX, 3000), troca(DIV, 4, CH, 100), troca(DIV, 1, EX, 5, 'HC ' + LIGA), troca(EX, 600, CAT, 10), troca(EX, 0, CAT, 0)]);
  horas.set(FIM - 7200, [troca(DIV, 10, EX, 3400), troca(CH, 50, CAT, 10), troca(EX, 5, 'Metadata/Items/Nada', 5)]);
  horas.set(FIM - 604800 - 3600, [troca(DIV, 1, EX, 200), troca(DIV, 1, CH, 20), troca(EX, 100, CAT, 10)]);
};

test('junta sete horas, compara com a semana anterior e mantém o que não foi trocado', async () => {
  enche();
  const m = nova(), r = await m.atualiza(), e = m.estado(), cat = e.itens.find((p) => p.nome === 'Catalyst')!;
  assert.equal(pedidos.length, 10); assert.equal(pedidos[0], FIM - 3600); assert.equal(pedidos[7], FIM - 604800 - 3600);
  assert.match(r.texto, /^4 de 5 itens/);
  assert.equal(e.exalted, 320); assert.equal(e.chaos, 25); assert.equal(e.quando, FIM * 1000);
  // 10 a 60 Exalted e 10 a 5 Chaos: (600/320 + 50/25) / 20; uma semana antes, 0,05
  assert.ok(Math.abs(cat.divine - 0.19375) < 1e-9); assert.ok(Math.abs(cat.semana! - 287.5) < 1e-6); assert.ok(cat.oficial);
  assert.deepEqual(e.itens.find((p) => p.nome === velho.nome), velho);
  // o que foi baixado continua depois de fechar o programa
  assert.equal(nova().estado().exalted, 320);
});
test('não baixa de novo a mesma hora, e dois cliques valem por um', async () => {
  enche();
  const m = nova(); await Promise.all([m.atualiza(), m.atualiza()]); assert.equal(pedidos.length, 10);
  assert.match((await m.atualiza()).texto, /já são os preços mais novos/); assert.equal(pedidos.length, 10);
});
test('sem internet para logo e os preços antigos continuam', async () => {
  let n = 0;
  globalThis.fetch = (async () => { n++; throw new TypeError('fetch failed'); }) as typeof fetch;
  const m = nova(); await assert.rejects(m.atualiza(), /não respondeu.*Os preços antigos continuam/); assert.ok(n <= 4, `${n} pedidos`); assert.deepEqual(m.estado().itens, [velho]);
});
test('site que pede pausa não é chamado de novo, e uma hora que falta não estraga a conta', async () => {
  let n = 0;
  const f = globalThis.fetch;
  globalThis.fetch = (async () => { n++; return new Response('', { status: 429 }); }) as typeof fetch;
  await assert.rejects(nova().atualiza(), /pediu uma pausa/); assert.equal(n, 1);
  enche();
  globalThis.fetch = (async (u: URL | string) => (String(u).endsWith(String(FIM - 3 * 3600)) ? new Response('', { status: 404 }) : f(u))) as typeof fetch;
  assert.match((await nova().atualiza()).texto, /^4 de 5/);
});
test('o preço de uma liga nunca aparece em outra', async () => {
  enche();
  const m = nova('Outra'); assert.deepEqual(m.estado().itens, []);
  await assert.rejects(m.atualiza(), /não trouxe preços da liga Outra/);
});
test('sem preços de partida nem liga escolhida, vale a liga mais movimentada', async () => {
  base(null); enche(); horas.set(FIM - 3600, [troca(DIV, 1, EX, 9, 'Standard'), troca(DIV, 1, CH, 9, 'Standard'), ...(horas.get(FIM - 3600) as object[])]);
  const m = nova(''); assert.deepEqual(m.estado().itens, []); await m.atualiza(); assert.equal(m.estado().liga, LIGA); assert.equal(m.estado().itens.length, 4);
});
test('trocar de liga não baixa nada: cada uma usa só as próprias trocas', async () => {
  enche(); horas.set(FIM - 3600, [...(horas.get(FIM - 3600) as object[]), troca(DIV, 10, EX, 900, 'Standard'), troca(DIV, 10, CH, 500, 'Standard')]);
  let liga = LIGA, avisos = 0;
  const m = new Moedas(path.join(pasta, 'dados'), path.join(pasta, 'u'), () => liga, () => undefined, () => agora, () => { avisos++; });
  await m.atualiza(); const n = pedidos.length; assert.ok(avisos >= 1);
  liga = 'Standard'; m.troca(); assert.deepEqual([m.estado().liga, m.estado().exalted, m.estado().chaos], ['Standard', 90, 50]); assert.equal(m.preco('Catalyst'), null);
  liga = LIGA; m.troca(); assert.equal(m.estado().exalted, 320); assert.equal(pedidos.length, n); assert.ok(m.ligas().includes('Standard'));
});
test('garante: espera só a hora mais nova, não repete com ela aqui e baixa só a que falta quando a próxima fecha', async () => {
  enche(); const m = nova(); await m.garante(); assert.equal(m.estado().quando, FIM * 1000); await m.garante(true); assert.equal(pedidos.length, 10);
  await m.garante(); assert.equal(pedidos.length, 10);
  agora = (FIM + 3600 + 60) * 1000; await m.garante(true); assert.equal(pedidos.length, 10, 'a hora acabou de fechar: o arquivo ainda não saiu');
  horas.set(FIM, [troca(DIV, 1000, EX, 350_000), troca(DIV, 1000, CH, 21_000)]); agora = (FIM + 3600 + 200) * 1000; pedidos = []; await m.garante(true);
  // a hora nova, e a da semana anterior que entrou no lugar da que saiu
  assert.deepEqual(pedidos, [FIM, FIM - 604800]); assert.deepEqual([m.estado().exalted, m.estado().chaos], [350, 21]);
});
test('garante nunca falha: sem internet fica o último preço bom, e ele não insiste a cada chamada', async () => {
  enche(); await nova().atualiza(); agora = (FIM + 3 * 3600 + 200) * 1000; let n = 0;
  globalThis.fetch = (async () => { n++; throw new TypeError('fetch failed'); }) as typeof fetch;
  const m = nova(); await m.garante(true); const uma = n; await m.garante(true); assert.equal(n, uma); assert.equal(m.estado().exalted, 320); assert.equal(m.estado().quando, FIM * 1000); assert.match(m.estado().erro, /não respondeu/);
});
test('favoritas ficam gravadas e o pedido é conferido', () => {
  const m = nova(); m.favorita('Catalyst', true); m.favorita('Divine Orb', true); m.favorita('Catalyst', false);
  assert.deepEqual(nova().estado().favoritas, ['Divine Orb']); assert.deepEqual(m.efeito('Catalyst'), [['', ['Faz algo']]]);
  assert.throws(() => valida('moedas.favorita', { nome: '', sim: true })); assert.throws(() => valida('moedas.favorita', { nome: 'x', sim: 1 }));
});
test('os dados que vêm com o programa: todo item com preço tem grupo e código, e as três moedas da conta existem', () => {
  const d = JSON.parse(readFileSync('dados/moedas.json', 'utf8')) as { ids: Record<string, [string, string]>; precos: { itens: { nome: string; divine: number }[] } | null }, nomes = new Set(Object.values(d.ids).map((x) => x[0]));
  assert.deepEqual([DIV, EX, CH].map((c) => d.ids[c][0]), ['Divine Orb', 'Exalted Orb', 'Chaos Orb']);
  assert.ok(!Object.values(d.ids).some(([n, g]) => !n || !g || n.startsWith('[')));
  for (const p of d.precos?.itens ?? []) { assert.ok(p.divine > 0, p.nome); assert.ok(nomes.has(p.nome), p.nome); }
});
