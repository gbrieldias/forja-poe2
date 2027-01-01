// O passo a passo, o conselho de farm e o rendimento: a ordem, o que volta a cada mapa e o que a Forja não pode afirmar.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { aconselha, dicas, faltaSaber, PREF, waystoneParaFarm, type EntradaConselho } from '../../shared/conselho-farm';
import { anda, andamento, chaveJornada, passoDe, velho, type AcaoJornada, type GuiasPassos, type Jornada } from '../../shared/jornada';
import { contaRenda, porFarm, type Sessao } from '../../shared/rendimento';
import type { GuiaFarm } from '../../shared/tipos';
import { arrumaFarming, Farming } from '../../main/src/mapas/farming';
import { valida } from '../../shared/validadores';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { vale } from '../../main/src/mapas/regras';

const G = JSON.parse(readFileSync('dados/mapas/passos.json', 'utf8')) as GuiasPassos, F = (JSON.parse(readFileSync('dados/mapas/farms.json', 'utf8')) as { farms: GuiaFarm[] }).farms;
const g = G.guias['Abyss'];
const faz = (j: Jornada | null, ...a: (AcaoJornada | [AcaoJornada, string])[]): Jornada => a.reduce<Jornada | null>((x, y) => (Array.isArray(y) ? anda(x, g, 'Abyss', 'barato', y[0], 5, y[1]) : anda(x, g, 'Abyss', 'barato', y, 5)), j)!;

test('todo guia tem passos nas três fases, e cada passo diz o que fazer, por quê e quando está pronto', () => {
  assert.equal(vale('passos.json', G), true);
  assert.deepEqual(Object.keys(G.guias).sort(), F.map((f) => f.id).sort());
  for (const [id, x] of Object.entries(G.guias)) {
    assert.deepEqual([...new Set(x.passos.map((p) => p.fase))], ['antes', 'mapa', 'sessao'], `${id}: as fases vêm em ordem`);
    assert.equal(new Set(x.passos.map((p) => p.id)).size, x.passos.length, id);
    for (const p of x.proximos) assert.ok(G.guias[p.id] && p.id !== id, `${id} aponta para ${p.id}`);
  }
});
test('o texto do guia é em português neutro, sem gíria nem ordem no "tu"', () => {
  const t = JSON.stringify([G, F]);
  assert.doesNotMatch(t, /\b(teu|tua|teus|tuas|contigo|escolhe o|faz isso|clica aqui|bora|galera)\b| (né|pra)[ ,.?]/i);
  assert.doesNotMatch(t, /[\u{1F300}-\u{1FAFF}!]{2}|\u{1F600}/u);
});
test('regra baixada com campo estranho não troca a do programa', () => {
  const ruim = (f: (x: GuiasPassos) => void): boolean => { const x = structuredClone(G); f(x); return vale('passos.json', x); };
  assert.equal(ruim((x) => { x.guias['Abyss'].passos[0].fase = 'outra' as 'mapa'; }), false);
  assert.equal(ruim((x) => { x.guias['Abyss'].passos[0].ir = 'https://x.com' as 'atlas'; }), false);
  assert.equal(ruim((x) => { x.guias['Abyss'].passos = []; }), false);
  assert.equal(ruim((x) => { x.guias['Abyss'].passos[0].faca = ['a'.repeat(700)]; }), false);
  assert.equal(ruim((x) => { x.guias['Abyss'].passos = x.guias['Abyss'].passos.filter((p) => p.fase !== 'mapa'); }), false);
});
test('a preparação é feita uma vez; o mapa recomeça e conta uma volta', () => {
  const antes = g.passos.filter((p) => p.fase === 'antes').map((p) => p.id), mapa = g.passos.filter((p) => p.fase === 'mapa').map((p) => p.id);
  let j = faz(null, 'comeca');
  assert.equal(j.passo, antes[0]);
  for (const _ of antes) j = faz(j, 'proximo');
  assert.equal(j.passo, mapa[0]);
  assert.deepEqual(andamento(j, g), { n: 1, de: mapa.length, fase: 'mapa', feitos: 0 });
  for (const _ of mapa) j = faz(j, 'proximo');
  assert.equal(j.mapas, 1);
  assert.equal(j.passo, mapa[0]);
  assert.deepEqual(j.feitos, antes);
});
test('pausar guarda o lugar; voltar, repetir, ir a um passo, parar e recomeçar', () => {
  let j = faz(null, 'comeca', 'proximo', 'proximo', 'pausa');
  assert.equal(j.estado, 'pausada');
  const onde = j.passo;
  j = faz(j, 'retoma');
  assert.equal(j.passo, onde);
  j = faz(j, 'anterior');
  assert.equal(passoDe(j, g), 1);
  assert.ok(j.feitos.includes(g.passos[1].id), 'voltar para reler não desfaz');
  j = faz(j, 'desfaz');
  assert.ok(!j.feitos.includes(g.passos[1].id));
  j = faz(j, ['vai', 'venda']);
  assert.equal(j.passo, 'venda');
  assert.equal(faz(j, ['vai', 'nao-existe']).passo, 'venda');
  assert.equal(faz(j, 'para').estado, 'parada');
  assert.deepEqual(faz(j, 'recomeca').feitos, []);
  assert.equal(faz(j, 'proximo').passo, 'waystone', 'depois de vender, o próximo mapa');
});
test('passo que saiu do guia numa revisão não prende a pessoa, e cada personagem tem o seu andamento', () => {
  const j: Jornada = { farm: 'Abyss', nivel: 'barato', estado: 'indo', passo: 'sumiu', feitos: ['well', 'sumiu-tambem'], mapas: 3, comecou: 1, mexeu: 1 };
  assert.equal(passoDe(j, g), 1);
  assert.deepEqual(faz(j, 'proximo').feitos, ['well', 'master']);
  assert.notEqual(chaveJornada('A', 'L', 'Abyss'), chaveJornada('B', 'L', 'Abyss'));
  assert.notEqual(chaveJornada('A', 'L', 'Abyss'), chaveJornada('A', 'M', 'Abyss'));
});
test('conteúdo velho é dito, sem sumir', () => {
  assert.equal(velho(G, new Date(2026, 11, 31)), '');
  assert.match(velho(G, new Date(2027, 2, 1)), /31\/12\/2026/);
  assert.match(velho(G, new Date(2026, 11, 31), '1.1.0'), /O jogo está no 1\.1\.0/);
});

const base = (x: Partial<EntradaConselho> = {}): EntradaConselho => ({ farms: F, passos: G.guias, atual: '', pref: PREF, build: null, atlas: { tem: 40, de: 75, ligas: {}, missao: false }, vista: null, sessoes: [], agora: 10_000, gargalo: null, ...x });
const forte = { raridade: 130, caos: 60, golpe: { fisico: 9000, caos: 9000, elemental: 14000 }, sobra: [], dps: 2e6, passo: 1.35, vida: 3000 }, fraca = { ...forte, raridade: 0, golpe: { fisico: 2000, caos: 1500, elemental: 3000 }, passo: 1 };
test('no máximo três conselhos, sem repetir farm, e diferentes para builds diferentes', () => {
  const a = aconselha(base({ build: forte, atlas: { tem: 75, de: 75, ligas: {}, missao: false } })), b = aconselha(base({ build: fraca, gargalo: 'defesa' }));
  for (const l of [a, b]) { assert.ok(l.length >= 1 && l.length <= 3); assert.equal(new Set(l.map((x) => x.farm)).size, l.length); for (const x of l) assert.ok(x.porque.length >= 1 && x.porque.length <= 3); }
  assert.notEqual(a[0].farm, b[0].farm);
  assert.ok(!['Expedition', 'Delirium'].includes(b[0].farm), 'build frágil não vai para o farm mais perigoso');
  assert.deepEqual(aconselha(base({ build: forte })), aconselha(base({ build: forte })));
});
test('evitar e dificuldade máxima são respeitados; a favorita sobe', () => {
  assert.ok(!aconselha(base({ build: forte, pref: { ...PREF, evitar: ['Abyss', 'Ritual'] } })).some((x) => ['Abyss', 'Ritual'].includes(x.farm)));
  assert.equal(aconselha(base({ build: forte, pref: { ...PREF, dificuldade: 1 } }))[0].farm, 'Abyss');
  assert.equal(aconselha(base({ build: forte, pref: { ...PREF, favoritas: ['Temple'] }, atlas: { tem: 75, de: 75, ligas: { Temple: 8 }, missao: false } }))[0].farm, 'Temple');
});
test('a oportunidade no Atlas só vale com uma leitura recente, e diz quantos mapas', () => {
  const vista = { quando: 9_000, mapas: 80, conta: { ritual: 6, delirium: 9 } };
  const o = aconselha(base({ build: fraca, vista })).find((x) => x.papel === 'atlas');
  assert.match(o!.porque[0], /9 mapas com Delirium/);
  assert.ok(!aconselha(base({ build: fraca, vista: { ...vista, quando: 0 } })).some((x) => x.papel === 'atlas'));
  assert.equal(faltaSaber(base()).length, 2);
});
test('o histórico da pessoa pesa só com amostra que baste', () => {
  const s = (n: number, ganho: number): Sessao => ({ id: 'x', farm: 'Ritual', personagem: '', liga: '', de: 0, ate: 1, mapas: n, minutos: n * 5, gastos: [{ nome: 'Ritual Tablet', qt: 1, cada: 1 }], ganhos: [{ nome: 'Omen of Whittling', qt: 1, cada: ganho }] });
  const diz = (l: Sessao[]): boolean => aconselha(base({ build: forte, sessoes: l, pref: { ...PREF, favoritas: ['Ritual'] } })).some((x) => x.farm === 'Ritual' && x.porque.some((p) => /seu histórico/.test(p)));
  assert.equal(diz([s(5, 30)]), false);
  assert.equal(diz([s(25, 30)]), true);
});
test('dicas: a mais grave primeiro, e o que foi dispensado ou desligado não volta', () => {
  const e = { ...base({ atual: 'Ritual', gargalo: 'defesa' as const, build: fraca }), validade: 'Revisão antiga.' }, l = dicas(e, new Set());
  assert.deepEqual(l.map((d) => d.tom), ['importante', 'informacao']);
  assert.deepEqual(dicas(e, new Set([l[0].chave])).map((d) => d.tom), ['informacao']);
  assert.deepEqual(dicas({ ...e, pref: { ...PREF, calar: ['informacao', 'importante'] } }, new Set()), []);
});
test('rendimento: com e sem o prêmio raro, por hora e por mapa, e sem tempo não inventa', () => {
  const s: Sessao = { id: 'a', farm: 'Abyss', personagem: '', liga: '', de: 0, ate: 1, mapas: 10, minutos: 60, gastos: [{ nome: 'Abyss Tablet', qt: 10, cada: 0.1 }], ganhos: [{ nome: 'Omen of Light', qt: 1, cada: 20, raro: true }, { nome: 'Ancient Rib', qt: 3, cada: 1 }] };
  const c = contaRenda([s]);
  assert.equal(c.lucro, 22); assert.equal(c.porHora, 22); assert.equal(c.semRaros.lucro, 2); assert.equal(c.semRaros.porMapa, 0.2); assert.equal(c.amostra, 'pouca');
  assert.equal(contaRenda([{ ...s, minutos: 0 }]).porHora, null);
  assert.equal(contaRenda([]).porMapa, null);
  assert.deepEqual(porFarm([s, { ...s, farm: 'Ritual', ganhos: [] }]).map((x) => x.farm), ['Abyss', 'Ritual']);
});
test('Waystone: o veredito é o da conta com a build; o guia só diz o que ajuda', () => {
  const w = waystoneParaFarm('pode', ['30% increased Pack size'], 6, { id: 'Ritual', nome: 'Ritual' });
  assert.equal(w.v, 'recomendada'); assert.match(w.linhas[0], /Pack Size/);
  assert.equal(waystoneParaFarm('perigo', ['30% increased Pack size'], 6, { id: 'Ritual', nome: 'Ritual' }).v, 'nao', 'prêmio bom não apaga o perigo');
  assert.equal(waystoneParaFarm('confira', [], 3, null).v, 'atencao');
});

test('o andamento fica guardado por personagem, liga e estratégia, e volta ao abrir de novo', () => {
  const p = mkdtempSync(path.join(tmpdir(), 'forja-farming-')), A = { personagem: 'a', nome: 'A', liga: 'L', farm: 'Abyss' }, B = { ...A, personagem: 'b' };
  try {
    let t = 100; const f = new Farming(p, () => t);
    f.anda(A, G, 'Abyss', 'barato', 'comeca'); f.anda(A, G, 'Abyss', 'barato', 'proximo');
    assert.equal(f.estado(B).jornada, null); assert.equal(f.estado({ ...A, liga: 'M' }).jornada, null);
    assert.throws(() => f.anda(B, G, 'Abyss', 'barato', 'proximo'), /Comece/);
    f.anda(A, G, 'Ritual', 'barato', 'comeca');
    const de = new Farming(p).estado(A);
    assert.equal(de.jornada?.passo, 'master'); assert.deepEqual(de.outras.map((x) => x.farm), ['Ritual']);
    // sessão: conta só a volta que a pessoa marcou, e só uma aberta por vez
    f.sessao(A, { o: 'abre', farm: 'Abyss' }); const id = f.estado(A).sessoes[0].id;
    assert.throws(() => f.sessao(A, { o: 'abre', farm: 'Abyss' }), /Já há/);
    f.anda(A, G, 'Abyss', 'barato', 'mapa'); f.anda(B, G, 'Abyss', 'barato', 'comeca'); f.anda(B, G, 'Abyss', 'barato', 'mapa');
    f.sessao(A, { o: 'poe', id, lado: 'ganhos', item: { nome: 'Omen of Light', qt: 1, cada: 3 } }); t += 600; f.sessao(A, { o: 'fecha', id });
    const s = new Farming(p).estado(A).sessoes[0];
    assert.equal(s.mapas, 1); assert.equal(s.minutos, 10); assert.equal(s.ganhos.length, 1); assert.equal(s.ate, 700);
  } finally { rmSync(p, { recursive: true, force: true }); }
});
test('arquivo estragado, antigo ou mexido à mão não derruba a tela', () => {
  for (const x of [null, 3, [], { jornadas: 4, sessoes: 'x', pref: { evitar: [1], dificuldade: 9 } }]) { const a = arrumaFarming(x); assert.deepEqual(a.jornadas, {}); assert.deepEqual(a.sessoes, []); assert.deepEqual(a.pref.evitar, []); assert.equal(a.pref.dificuldade, 0); }
  const p = mkdtempSync(path.join(tmpdir(), 'forja-farming-'));
  try { mkdirSync(path.join(p, 'mapas')); writeFileSync(path.join(p, 'mapas', 'farming.json'), '{"jornadas":{'); const f = new Farming(p); assert.equal(f.estado({ personagem: '', nome: '', liga: '', farm: 'Abyss' }).jornada, null); f.faz({ fixa: true }); assert.ok(existsSync(path.join(p, 'mapas', 'farming.json'))); assert.equal(new Farming(p).estado({ personagem: '', nome: '', liga: '', farm: '' }).fixa, true); } finally { rmSync(p, { recursive: true, force: true }); }
});
test('pedidos das telas: o que falta ou passa do limite é recusado', () => {
  assert.throws(() => valida('farming.sessao', { o: 'poe', id: 'a' })); assert.throws(() => valida('farming.anda', { farm: 'Abyss', nivel: 'barato', o: 'apaga' }));
  assert.throws(() => valida('atlas.ajusta', { pedido: { modo: 'x' }, corr: {} })); assert.throws(() => valida('atlas.le', { de: 'C:/x.png' }));
  assert.ok(valida('atlas.ajusta', { pedido: { destino: 3 }, corr: { 3: { estado: 'feito', poe: ['ritual'], evita: true } } }));
});
