// Vale parar? A resposta sai do momento do Atlas, das passivas que a pessoa tem e do ritmo dela; e as regras se atualizam sem versão nova.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { Mapas } from '../../main/src/mapas/mapas';
import { ARQUIVOS, buscaRegras, vale } from '../../main/src/mapas/regras';
import { ate, tabletNaLoja } from '../../main/src/trade/busca';
import { agora } from '../../shared/agora';
import { custoDaParada, decisoes, faseFarm, gargalo } from '../../shared/farm';
import type { EstadoMapas, MapaFeito } from '../../shared/tipos';

const DADOS = path.resolve('dados');
const mapa = (x: Partial<MapaFeito> = {}): MapaFeito => ({ id: 'MapA', nome: 'A', pt: '', nivel: 79, t: 1, tempo: 200, vezes: 1, mortes: 0, parada: '', dentro: false, desde: null, morreu: false, vale: true, ...x });
function jogador(o: { missao?: boolean; pontos?: number; tem?: string[]; lista?: Partial<MapaFeito>[] } = {}): EstadoMapas {
  const e: EstadoMapas = { ...new Mapas(DADOS, path.join(tmpdir(), 'forja-farm-nada')).estado(null, ''), ligado: true, lista: (o.lista ?? [{}]).map(mapa) };
  for (const p of e.rota.paradas) p.feita = !!o.missao && !p.mao;
  e.rota.proxima = o.missao ? '' : 'torre'; e.atlas.principal.tem = o.pontos ?? 0; e.atlas.notaveis = o.tem ?? [];
  return e;
}
const v = (e: EstadoMapas): Record<string, string> => Object.fromEntries(decisoes(e).map((d) => [d.id, d.v]));

test('na missão nada segura a pessoa; com o Atlas de Essence, só ela paga a parada', () => {
  assert.equal(faseFarm(jogador()), 'missao'); assert.ok(!Object.values(v(jogador({ tem: ["Edict's Aftermath"] }))).includes('faz'));
  const e = jogador({ missao: true, pontos: 35, tem: ["Edict's Aftermath"] });
  assert.equal(faseFarm(e), 'encher'); assert.deepEqual(Object.entries(v(e)).filter(([, x]) => x === 'faz').map(([k]) => k), ['Essence']);
  assert.equal(v(jogador({ missao: true, pontos: 35 }))['Essence'], 'caminho', 'sem a passiva, não vale o desvio');
  assert.match(decisoes(e).find((d) => d.id === 'Ritual')!.muda, /^Com o Atlas em 75 pontos e mais \d+ pontos aqui \(Reborn in Shadow/);
});
test('Atlas cheio: a liga com mais pontos vira o farm, e as outras seguem de fora', () => {
  const e = jogador({ missao: true, pontos: 75 }); e.rota.ligas.find((x) => x.nome === 'Ritual')!.tem = 4;
  assert.equal(faseFarm(e), 'liga'); assert.equal(v(e)['Ritual'], 'faz'); assert.equal(v(e)['Breach'], 'passa');
  e.atlas.nucleo['Ritual'].falta = 0; assert.equal(faseFarm(e), 'farm'); assert.match(decisoes(e)[0].porque, /É o seu farm/);
});
test('as passivas da pessoa são só as que ela pegou, sem as que o caminho ainda sugere', () => {
  assert.deepEqual(new Mapas(DADOS, path.join(tmpdir(), 'forja-farm-nada')).estado(null, '').atlas.notaveis, []);
});
test('o que segura a build: morte, depois lentidão, depois raridade; com poucos mapas não opina', () => {
  const b = { raridade: 47, caos: 0, golpe: { fisico: 2100, caos: 2000, elemental: 7000 }, sobra: [{ nome: 'raio', n: 31 }] }, l = (n: number, x: Partial<MapaFeito> = {}) => Array.from({ length: n }, () => mapa(x));
  assert.equal(gargalo(l(4), b, 100), null); assert.equal(gargalo(l(9), b, 100)!.id, 'raridade'); assert.equal(gargalo(l(9), null, 100)!.id, 'nada'); assert.equal(gargalo(l(9, { tempo: 500 }), b, 100)!.id, 'dano');
  assert.equal(gargalo([...l(7), ...l(2, { mortes: 1 })], b, 100)!.id, 'defesa'); assert.equal(gargalo(l(9, { nivel: 70 }), b, 100), null);
  const p = agora({ mapas: jogador({ missao: true, pontos: 35, lista: l(9) }), nivel: 87, resist: null, guia: '', build: b }).find((x) => x.id === 'build')!;
  assert.match(p.titulo, /47% de 100%/); assert.match(p.faz.join(' '), /caos: aguenta um golpe de 2\.000.*vai a 2\.857.*raio 31%/);
});
test('custo da parada: três minutos a mais em cada mapa', () => { assert.equal(custoDaParada(272), 5); });
test('Arbiter de novo: compara com o tempo dos mapas da própria pessoa', () => {
  const l = (tempo: number): Partial<MapaFeito>[] => [...Array.from({ length: 6 }, (_, i) => ({ t: 1 + i * 270 })), { t: 1621, id: 'MapUberBoss_Divinity', parada: 'div', tempo }];
  const faz = (t: number) => agora({ mapas: jogador({ missao: true, pontos: 35, lista: l(t) }), nivel: 87, resist: null, guia: '' }).find((x) => x.id === 'encher')!.faz[0];
  assert.match(faz(480), /8 min.*13 min 30 s.*Compensa em tempo/); assert.match(faz(1200), /os mapas são mais rápidos/);
});
test('o quadro do jogo não dá dica de iniciante', () => {
  for (const e of [jogador({ lista: [{ dentro: true }] }), jogador({ missao: true, pontos: 35, lista: [{ dentro: true }] })]) assert.doesNotMatch(JSON.stringify(agora({ mapas: e, nivel: 87, resist: null, guia: '' })[0]), /Shrine|ative o|Relay|mate o chefe/i);
});
test('regras novas: só entram as mais novas e bem formadas, e valem sem abrir de novo', async () => {
  const u = mkdtempSync(path.join(tmpdir(), 'forja-regras-'));
  try {
    const farm = JSON.parse(readFileSync(path.join(DADOS, 'mapas', 'farm.json'), 'utf8')) as Record<string, unknown>, m = new Mapas(DADOS, u);
    for (const n of ARQUIVOS) assert.ok(vale(n, JSON.parse(readFileSync(path.join(DADOS, 'mapas', n), 'utf8'))), n);
    const com = (x: unknown) => buscaRegras(DADOS, u, (url) => (url.endsWith('/farm.json') ? Promise.resolve(typeof x === 'string' ? x : JSON.stringify(x)) : Promise.reject(new Error('sem internet'))));
    for (const ruim of [farm, '{"revisao": 9', { ...farm, revisao: 99, formato: 2 }, { ...farm, revisao: 99, ligas: { Abyss: { solto: 'talvez', porque: 'x' } } }, { ...farm, revisao: 99, outros: null }]) assert.deepEqual(await com(ruim), []);
    assert.ok(!existsSync(path.join(u, 'mapas', 'baixados'))); assert.equal(m.carrega(), false);
    assert.deepEqual(await com({ ...farm, revisao: 99, patch: '1.0.2' }), ['farm.json']); assert.ok(m.carrega()); assert.equal(m.estado(null, '').farm.patch, '1.0.2');
    assert.deepEqual(await com({ ...farm, revisao: 98 }), [], 'mais velha que a baixada');
    mkdirSync(path.join(u, 'mapas', 'baixados'), { recursive: true }); writeFileSync(path.join(u, 'mapas', 'baixados', 'farm.json'), '{'); m.carrega(); assert.equal(m.estado(null, '').farm.patch, farm['patch'], 'arquivo estragado: vale o do programa');
  } finally { rmSync(u, { recursive: true, force: true }); }
});

const GUIAS = new Mapas(DADOS, path.join(tmpdir(), 'forja-farm-nada')).farms();
test('guia de farm: toda passiva, opção e fonte existe, e cada versão diz o que foi medido', () => {
  const nos = readFileSync(path.join(DADOS, 'mapas', 'atlas_arvore.txt'), 'utf8').split(/\r?\n/).map((l) => l.split('\t')).filter((c) => c[0] === 'N');
  for (const f of GUIAS.farms) {
    const arvore = f.liga === 'Temple' ? 'Incursion' : f.liga;
    for (const [grupo, l] of [['Main', f.atlas], [arvore, f.ligaAtlas]] as const) for (const a of l) assert.ok(nos.some((c) => c[6] === grupo && c[8] === a.nome && (!a.opcao || (c[10] ?? '').split('|').includes(a.opcao))), `${f.id}: ${a.nome}, ${a.opcao}`);
    for (const n of f.niveis) { assert.match(n.rende, /Div|medição/, f.id); assert.ok(n.tablets.reduce((s, t) => s + t.qt, 0) <= 4, `${f.id} ${n.id}: a cidade aceita quatro Tablets`); }
    // a mesma passiva com duas opções só faz sentido com a condição de cada uma
    for (const a of [...f.atlas, ...f.ligaAtlas]) if ([...f.atlas, ...f.ligaAtlas].filter((b) => b.nome === a.nome).length > 1) assert.ok(a.quando, `${f.id}: ${a.nome}`);
  }
  for (const id of ['Abyss', 'Breach', 'Expedition', 'Ritual', 'Delirium', 'Temple', 'Chefes']) assert.ok(GUIAS.farms.some((f) => f.id === id), id);
  // quem abre a tela não pode precisar de outro site: requisitos, grupo e o que vender em todos
  assert.ok(GUIAS.grupo!.length >= 6);
  for (const f of GUIAS.farms) {
    assert.ok(f.antes!.some((n) => n.t === 'Atlas') && f.antes!.some((n) => n.t === 'Raridade') && f.emGrupo!.length && f.vende!.length && f.grupo, f.id);
    for (const n of f.niveis) for (const k of n.fontes) assert.ok(f.fontes.includes(k), `${f.id}: ${k} fora da lista de fontes`);
  }
  assert.match(GUIAS.farms.find((f) => f.id === 'Breach')!.emGrupo!.map((n) => n.d).join(' '), /Uma pessoa com Atlas cheio.*golpe final/);
});
test('guia de farm estragado ou com endereço estranho não entra', () => {
  const g = JSON.parse(readFileSync(path.join(DADOS, 'mapas', 'farms.json'), 'utf8')) as Record<string, never>, com = (f: (j: { fontes: Record<string, { url: string }>; farms: { niveis: { tablets: { base: string; mods?: { id: string }[] }[] }[]; fontes: string[] }[] }) => void) => { const j = structuredClone(g); f(j as never); return vale('farms.json', j); };
  assert.ok(com(() => undefined));
  assert.ok(!com((j) => { Object.values(j.fontes)[0].url = 'https://site-qualquer.com/x'; })); assert.ok(!com((j) => { j.farms[0].niveis[0].tablets[0].base = 'Mirror of Kalandra'; }));
  assert.ok(!com((j) => { j.farms[0].niveis[0].tablets[0].mods = [{ id: 'explicit.outro' }]; })); assert.ok(!com((j) => { j.farms[0].fontes = ['nao-existe']; })); assert.ok(!com((j) => { j.farms[0].niveis = []; }));
  assert.ok(!com((j) => { (j.farms[0] as { emGrupo?: unknown }).emGrupo = [{ t: 'x' }]; })); assert.ok(com((j) => { const f = j.farms[0] as { antes?: unknown; emGrupo?: unknown; vende?: unknown }; delete f.antes; delete f.emGrupo; delete f.vende; }), 'guia sem os campos novos ainda vale');
});
test('o farm escolhido manda no Atlas, no que vale parar e no que fazer agora', () => {
  const m = new Mapas(DADOS, path.join(tmpdir(), 'forja-farm-nada')), cheio = (id: string, nivel: 'barato' | 'melhor' = 'barato'): EstadoMapas => { const e: EstadoMapas = { ...m.estado(null, '', true, { id, nivel }), ligado: true, lista: [mapa()] }; for (const p of e.rota.paradas) p.feita = true; e.rota.proxima = ''; e.atlas.principal.tem = e.atlas.principal.de; e.rota.ligas.find((x) => x.nome === 'Abyss')!.tem = 9; return e; };
  const r = cheio('Ritual'), p = agora({ mapas: r, nivel: 90, resist: null, guia: '' }), x = p.find((y) => y.id === 'farm')!;
  assert.equal(v(r)['Ritual'], 'faz', 'vale a escolha, não a árvore com mais pontos'); assert.equal(v(r)['Abyss'], r.farm.ligas['Abyss'].solto);
  assert.match(x.titulo, /Ritual, versão barata/); assert.match(x.faz.join(' '), /1x Freedom of Faith \(Ritual Tablet\)/); assert.deepEqual(x.vai, ['farm', 'Ver o farm']);
  assert.ok(!agora({ mapas: cheio(''), nivel: 90, resist: null, guia: '' }).some((y) => y.id === 'farm')); assert.equal(v(cheio(''))['Abyss'], 'faz');
  const op = (e: EstadoMapas, nome: string) => e.atlas.rumo.find((y) => y.nome === nome)?.opcao;
  assert.match(op(cheio('Abyss'), 'Balance of Power')!, /^Amanamu \(sem raridade na build\), ou Ulaman \(com raridade na build\)$/); assert.equal(op(cheio(''), 'Balance of Power'), 'Ulaman');
  assert.equal(m.escolha({ id: 'Chefes', nivel: 'melhor' })!.versao.id, 'barato', 'versão que não existe'); assert.equal(m.escolha({ id: 'sumiu', nivel: 'barato' }), null);
});
// a árvore exportada não traz o texto da terceira opção de The Journey Ahead, que o jogo mostra como Rarity
test('o que a pessoa quer de cada árvore: passiva e opção existem, a escolha muda a ordem, e nada fechado passa na frente', () => {
  const m = new Mapas(DADOS, path.join(tmpdir(), 'forja-farm-nada')), a = m.arvore(), base = m.estado(null, ''), nada = { id: '', nivel: 'barato' as const };
  assert.deepEqual(Object.keys(base.focos).sort(), ['Abyss', 'Breach', 'Delirium', 'Expedition', 'Main', 'Ritual', 'Temple']); assert.deepEqual(base.quer, {});
  for (const l of Object.values(base.focos)) { assert.equal(new Set(l.map((f) => f.id)).size, l.length); assert.ok(l.filter((f) => f.maior).length <= 1 && l.every((f) => !f.maior || f.medido)); }
  for (const [g, l] of Object.entries(base.focos)) for (const f of l) {
    const nos = a.nos.filter((n) => n.grupo === (g === 'Temple' ? 'Incursion' : g)), no = (x: string) => nos.find((n) => n.nome === x), e = m.estado(null, '', true, nada, { [g]: f.id }), liga = g === 'Main' ? '' : g, r = e.atlas.rumo.filter((x) => x.liga === liga), era = base.atlas.rumo.filter((x) => x.liga === liga);
    for (const x of Object.keys(f.motivos ?? {})) assert.ok(f.primeiro.includes(x) || f.opcoes[x], `${g}, ${f.id}: motivo solto, ${x}`);
    for (const x of f.primeiro) assert.ok(no(x), `${g}, ${f.id}: ${x}`);
    for (const [x, o] of Object.entries(f.opcoes)) { assert.ok(no(x)?.op.includes(o) || (x === 'The Journey Ahead' && o === 'Rarity'), `${g}, ${f.id}: ${x}, ${o}`); const y = r.find((z) => z.nome === x); if (y) assert.equal(y.opcao, o); else assert.match(e.atlas.dicas[no(x)!.i], /^Escolha: /); }
    assert.deepEqual(era.map((x) => x.nome).filter((x) => !r.some((y) => y.nome === x)), [], `${g}, ${f.id}: a árvore continua inteira`);
    assert.equal(new Set(r.flatMap((x) => x.nos)).size, r.flatMap((x) => x.nos).length, 'nenhum ponto duas vezes');
    const fim = (l: typeof r): number => Math.max(...l.map((x, k) => (f.primeiro.includes(x.nome) ? k : -1)));
    assert.ok(!liga || fim(era) < 0 || fim(r) <= fim(era), `${g}, ${f.id}: o que a pessoa quer fica pronto antes`); if (f.id === 'amuletos') assert.ok(r.findIndex((x) => x.nome === 'Exquisite Design') < era.findIndex((x) => x.nome === 'Exquisite Design'));
    const veio = new Set<number>();
    for (const x of r) { for (const i of x.nos) { const q = r.find((y) => y.no === i); if (i !== x.no && q && !veio.has(i)) assert.ok(!q.requisito, `${g}, ${f.id}: ${x.nome} passa por ${q.nome}`); } veio.add(x.no); }
    assert.deepEqual(e.atlas.rumo.filter((x) => x.liga !== liga), base.atlas.rumo.filter((x) => x.liga !== liga), 'só a árvore escolhida muda');
  }
});
test('a escolha da pessoa vale mais que o farm, e quem quer algo de uma liga não passa reto por ela', () => {
  const m = new Mapas(DADOS, path.join(tmpdir(), 'forja-farm-nada')), farm = { id: 'Abyss', nivel: 'barato' as const }, op = (q: Record<string, string>) => m.estado(null, '', true, farm, q).atlas.rumo.find((x) => x.nome === 'Balance of Power')!.opcao;
  assert.match(op({}), /, ou /); assert.equal(op({ Abyss: 'kulemak' }), 'Amanamu'); assert.match(op({ Abyss: 'sumiu' }), /, ou /, 'foco que saiu da lista vale como nenhum');
  const e = jogador({ missao: true, pontos: 35 }); assert.equal(v(e)['Ritual'], 'passa');
  e.quer = { Ritual: e.focos['Ritual'][0] }; assert.equal(v(e)['Ritual'], 'caminho'); assert.match(decisoes(e).find((d) => d.id === 'Ritual')!.porque, /^Você quer Omens\. /);
});
test('com uma escolha, os próximos pontos vão para ela, mesmo com o destino ainda fechado', () => {
  const nada = { id: '', nivel: 'barato' as const }, m = new Mapas(DADOS, path.join(tmpdir(), 'forja-farm-nada')), base = m.estado(null, '', true, nada), nos = m.arvore().nos;
  assert.ok(base.atlas.rumo.every((x) => !x.quer), 'sem escolha, nada é marcado');
  for (const [g, l] of Object.entries(base.focos)) for (const f of l) {
    const r = m.estado(null, '', true, nada, { [g]: f.id }).atlas.rumo.filter((x) => x.liga === (g === 'Main' ? '' : g)), junto = (l: typeof r): boolean => { const k = l.findIndex((x) => !x.quer); return k < 0 || l.slice(k).every((x) => !x.quer); };
    assert.ok(r[0].quer, `${g}, ${f.id}: o primeiro ponto é da escolha`); assert.ok(junto(r.filter((x) => x.aberto)) && junto(r.filter((x) => !x.aberto)), `${g}, ${f.id}: o que não é da escolha vem depois`);
    // com tudo aberto, todo ponto gasto em nome da escolha é um dos dela ou leva a um dela
    if (g === 'Main') { const meus = new Set(r.filter((x) => x.quer).flatMap((x) => x.nos)), viz = (i: number): number[] => m.arvore().fios.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])); for (const i of meus) assert.ok(f.primeiro.includes(nos[i].nome) || viz(i).filter((j) => meus.has(j) || nos[j].inicio).length > 1, `Main, ${f.id}: ${nos[i].nome} não leva a nada`); }
    for (const x of f.primeiro) assert.ok(r.some((y) => y.quer && y.nos.some((i) => nos[i].nome === x)), `${g}, ${f.id}: ${x} entra na conta`);
  }
});
test('o objetivo escolhe o foco das árvores dele, e a escolha feita numa árvore vale mais', () => {
  const nada = { id: '', nivel: 'barato' as const }, m = new Mapas(DADOS, path.join(tmpdir(), 'forja-farm-nada')), de = (q: Record<string, string>) => m.estado(null, '', true, nada, q), base = de({});
  assert.ok(base.objetivos.length > 1); assert.equal(base.objetivo, null); assert.equal(de({ Objetivo: 'sumiu' }).objetivo, null);
  for (const o of base.objetivos) {
    const e = de({ Objetivo: o.id }); assert.equal(new Set(o.arvores.map((x) => x.arvore)).size, o.arvores.length);
    assert.deepEqual(Object.fromEntries(Object.entries(e.quer).map(([g, f]) => [g, f.id])), Object.fromEntries(o.arvores.map((x) => [x.arvore, x.foco])), o.id);
    for (const x of o.arvores) assert.ok(e.atlas.rumo.find((y) => y.liga === (x.arvore === 'Main' ? '' : x.arvore))!.quer, `${o.id}, ${x.arvore}: o próximo ponto é do objetivo`);
  }
  const e = de({ Objetivo: 'currency', Breach: 'experiencia' }); assert.equal(e.quer['Breach'].id, 'experiencia'); assert.equal(e.quer['Ritual'].id, 'omens');
});
test('busca de Tablet na loja: base, atributos, um destes e teto', () => {
  const abre = (u: string) => JSON.parse(gunzipSync(Buffer.from(u.split('/').pop()!, 'base64url')).toString()) as { type: string; name?: string; stats: { type: string; value?: { min: number }; filters: { id: string; value: { min?: number; max?: number } }[] }[]; filters: { trade_filters?: { filters: { price: unknown } } } };
  const t = (id: string, n: string, i: number, cot?: Record<string, number>) => abre(tabletNaLoja('Standard', GUIAS.farms.find((f) => f.id === id)!.niveis.find((y) => y.id === n)!.tablets[i], cot)), COT = { divine: 1, exalted: 360, chaos: 18 };
  const e = t('Expedition', 'melhor', 0); assert.equal(e.type, 'Irradiated Tablet'); assert.equal(e.stats[0].filters.length, 1); assert.equal(e.stats[1].type, 'count'); assert.deepEqual(e.filters.trade_filters!.filters.price, { max: 3, option: 'divine' });
  assert.deepEqual(t('Expedition', 'melhor', 0, COT).filters.trade_filters!.filters.price, { max: 1080 }, 'o teto vale para quem anuncia em qualquer moeda');
  assert.deepEqual(t('Abyss', 'barato', 0, COT).filters.trade_filters!.filters.price, { max: 60 });
  const largo = (cot?: Record<string, number>) => abre(tabletNaLoja('Standard', { qt: 1, base: 'Abyss Tablet', porque: 'x' }, cot)).filters.trade_filters?.filters.price;
  assert.deepEqual(largo(COT), { max: 360 }, 'busca larga tem limite, para a loja achar o mais barato'); assert.equal(largo(), undefined); assert.equal(t('Breach', 'barato', 0, COT).filters.trade_filters, undefined);
  assert.deepEqual(ate(2, 'divine', COT), { max: 720 }); assert.deepEqual(ate(9, 'chaos', COT), { max: 180 }); assert.deepEqual(ate(5, 'exalted'), { max: 5 }); assert.deepEqual(ate(2, 'divine'), { max: 2, option: 'divine' });
  const f = t('Ritual', 'barato', 0); assert.equal(f.name, 'Freedom of Faith'); assert.equal(f.filters.trade_filters, undefined);
  assert.deepEqual(t('Ritual', 'barato', 1).stats[0].filters.map((y) => y.value), [{}, { max: -1 }], 'custar menos é número negativo na loja');
});
