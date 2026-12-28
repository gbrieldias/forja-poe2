// Tempo por mapa, Atlas e Rota, com um registro escrito aqui. Com LOGREAL, mostra só os totais de um registro de verdade.
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Mapas } from '../../main/src/mapas/mapas';
import { RegistroMapas } from '../../main/src/mapas/registro';

const DADOS = path.resolve('dados'), z = (n: number) => String(n).padStart(2, '0');
function jogo() {
  const pasta = mkdtempSync(path.join(tmpdir(), 'forja-m-')), arq = path.join(pasta, 'Client.txt');
  let h = new Date(2026, 11, 20, 12).getTime();
  writeFileSync(arq, '');
  const log = (dt: number, s: string) => { h += dt * 1000; const d = new Date(h); appendFileSync(arq, `${d.getFullYear()}/${z(d.getMonth() + 1)}/${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())} ${s.startsWith('*') ? '' : '1 a [INFO Client 1] '}${s}\r\n`); };
  const mapa = (dt: number, n: number, id: string, seed: number) => log(dt, `Generating level ${n} area "${id}" with seed ${seed}`);
  const r = new RegistroMapas(), m = new Mapas(DADOS, pasta);
  return { pasta, log, mapa, r, m, agora: () => h / 1000, ve: async () => { await r.segue(arq); return m.estado(r, ''); }, fim: () => rmSync(pasta, { recursive: true, force: true }) };
}
test('voltas somam; hideout, AFK e jogo fechado não contam; quem morreu e não voltou fica fora da média', async () => {
  const j = jogo();
  j.log(0, '***** LOG FILE OPENING *****'); j.log(1, 'Connected to a.login.b.com in 1ms.'); j.log(5, ': Eu (Monk) is now level 85');
  j.mapa(5, 79, 'MapA', 1); j.mapa(100, 65, 'HideoutX', 1); j.mapa(300, 79, 'MapA', 1); j.mapa(20, 65, 'HideoutX', 1);
  j.mapa(10, 79, 'MapB', 2); j.log(60, ': AFK mode is now ON. Autoreply "This player is AFK."'); j.log(600, ': AFK mode is now OFF.'); j.mapa(140, 65, 'HideoutX', 1);
  j.mapa(10, 80, 'MapC', 3); j.log(50, ': Eu has been slain.'); j.mapa(5, 65, 'HideoutX', 1);
  j.mapa(10, 79, 'MapD', 4); j.log(30, 'x: fala qualquer');
  let e = await j.ve();
  assert.deepEqual(e.lista.map((x) => [x.id, x.nivel, x.tempo, x.mortes, x.vezes, x.morreu, x.vale, x.dentro]), [['MapA', 79, 120, 0, 2, false, true, false], ['MapB', 79, 200, 0, 1, false, true, false], ['MapC', 80, 55, 1, 1, true, false, false], ['MapD', 79, 0, 0, 1, false, false, true]]);
  assert.equal(e.lista[3].desde, j.agora() - 30);
  j.log(9000, '***** LOG FILE OPENING *****'); e = await j.ve();
  assert.equal(e.lista[3].tempo, 30, 'o jogo caiu: vale a última linha escrita'); assert.equal(e.abriu, j.agora());
  j.fim();
});
test('cada jogador vê só o próprio progresso: o programa não traz nada feito', async () => {
  const j = jogo(), e = await j.ve();
  assert.deepEqual([e.lista.length, e.atlas.pegos.filter((i) => !j.m.arvore().nos[i].inicio).length, e.genesis.pegos.length, e.rota.paradas.filter((p) => p.feita).length, e.genesis.fontes.filter((f) => f.feita).length], [0, 0, 0, 0, 0]);
  for (const n of ['rota.json', 'atlas.json', 'genesis-focos.json']) assert.doesNotMatch(readFileSync(path.join(DADOS, 'mapas', n), 'utf8'), /"(progresso|feito|feita|pegos)"/, n);
  j.fim();
});
test('o jogo caiu dentro do mapa: sem ele aberto, o tempo para na última linha', async () => {
  const j = jogo();
  j.log(0, 'Connected to a.login.b.com in 1ms.'); j.mapa(5, 79, 'MapRugosa', 1); j.log(90, 'x: fala qualquer');
  assert.equal((await j.ve()).lista[0].dentro, true);
  const [m] = j.m.estado(j.r, '', false).lista; assert.deepEqual([m.dentro, m.desde, m.tempo, m.vale], [false, null, 90, true]);
  assert.equal(j.r.visitas[0].tempo, 0, 'só a leitura muda: se o jogo volta, a conta segue de onde estava');
  j.fim();
});
test('acampamento de NPC não é mapa', async () => {
  const j = jogo();
  j.log(0, 'Connected to a.login.b.com in 1ms.'); j.mapa(5, 65, 'Map_HildaCampsite', 0); j.mapa(23, 65, 'HideoutX', 1); j.mapa(9, 65, 'MapUniqueMerchant01_Oasis', 1); j.mapa(9, 79, 'MapRugosa', 1); j.mapa(60, 65, 'HideoutX', 1);
  assert.deepEqual((await j.ve()).lista.map((x) => x.nome), ['Rugosa']);
  j.fim();
});
test('com o jogo em português: morte, AFK, nível e a fala do Gateway são lidos', async () => {
  const j = jogo();
  j.log(0, 'Connected to a.login.b.com in 1ms.'); j.log(5, ': Eu (Monge) chegou ao nível 85'); j.log(1, ': Outro (Bruxa) chegou ao nível 20');
  j.mapa(5, 79, 'MapA', 1); j.log(50, ': Eu morreu.'); j.log(1, ': Outro morreu.'); j.log(1, '#Outro: Eu morreu.'); j.mapa(8, 65, 'HideoutX', 1);
  j.mapa(10, 79, 'MapB', 2); j.log(60, ': Modo LDT ativado. Resposta automática: "Este jogador não está presente."'); j.log(600, ': Modo LDT desativado.'); j.log(1, ': Eu (Monge) chegou ao nível 86'); j.mapa(139, 65, 'HideoutX', 1);
  for (const p of ['torre', 'entrada']) j.m.marca(p);
  let e = await j.ve(); for (const p of ['torre', 'entrada']) if (!e.rota.paradas.find((x) => x.id === p)!.feita) j.m.marca(p);
  assert.deepEqual(e.lista.map((x) => [x.id, x.tempo, x.mortes, x.morreu]), [['MapA', 60, 1, true], ['MapB', 200, 0, false]]);
  j.mapa(5, 70, 'MapUniqueReactor_01', 9); j.log(60, 'Doryani: <<set:F>><<set:S>><<set:FS>>Vamos rápido.'); e = await j.ve();
  assert.equal(e.rota.proxima, 'gw'); assert.equal(e.lista.at(-1)!.parada, 'gw');
  j.log(60, 'Doryani: <<set:F>><<set:S>><<set:FS>>Até a próxima.'); e = await j.ve();
  assert.equal(e.rota.proxima, 'ge', 'a fala marca o Gateway sem precisar sair do mapa');
  j.fim();
});
test('a Rota anda sozinha, e o clique da pessoa vale mais', async () => {
  const j = jogo();
  j.log(0, 'Connected to a.login.b.com in 1ms.'); j.log(5, ': Eu (Monk) is now level 85');
  let e = await j.ve();
  assert.equal(e.rota.proxima, 'torre');
  for (const p of ['torre', 'entrada']) j.m.marca(p);
  e = j.m.estado(j.r, ''); assert.equal(e.rota.proxima, 'gw');
  j.mapa(5, 70, 'MapUniqueReactor_01', 9); j.log(60, ': Eu has been slain.'); j.mapa(5, 65, 'HideoutX', 1); j.mapa(9, 79, 'MapA', 1); e = await j.ve();
  assert.equal(e.rota.proxima, 'gw', 'morreu: não conta');
  j.mapa(5, 70, 'MapUniqueReactor_01', 10); j.mapa(300, 65, 'HideoutX', 1); j.mapa(9, 79, 'MapA', 2); e = await j.ve();
  assert.equal(e.rota.proxima, 'ge');
  j.m.marca('gw'); e = j.m.estado(j.r, ''); assert.equal(e.rota.proxima, 'gw');
  assert.equal(new Mapas(DADOS, j.pasta).estado(j.r, '').rota.proxima, 'gw', 'fica guardado');
  j.fim();
});
test('entrar na Origin Tower antes dos Halls não conta como feita, nem os Halls', async () => {
  const j = jogo();
  j.log(0, 'Connected to a.login.b.com in 1ms.'); j.log(5, ': Eu (Monk) is now level 85');
  const vai = (id: string, seed: number) => { j.mapa(5, 79, id, seed); j.mapa(100, 65, 'HideoutX', 1); };
  vai('MapUberBoss_Monolith', 1); vai('MapUberBoss_IronCitadel_Quest', 2); vai('MapUberBoss_StoneCitadel_Quest', 3);
  vai('MapA', 4); assert.equal((await j.ve()).rota.proxima, 'ash', 'a primeira ida ao Monolith foi antes dos Enigmas');
  vai('MapUberBoss_Monolith', 5); vai('MapUberBoss_Divinity', 6); vai('MapMothersoul_Male_Quest', 7); vai('MapA', 8);
  const r = (await j.ve()).rota; assert.equal(r.proxima, 'mh'); assert.ok(!r.paradas.find((p) => p.id === 'div')!.feita);
  vai('MapMothersoul_Female_Quest', 9); vai('MapUberBoss_Divinity', 10); vai('MapA', 11); assert.equal((await j.ve()).rota.proxima, '');
  j.fim();
});
test('Atlas: só recomenda agora o que já abre, a ordem é a da pesquisa, e o resto diz o que espera', async () => {
  const j = jogo(); let e = await j.ve(); const no = (n: string) => e.atlas.rumo.find((x) => x.lado === 1 && x.nome === n)!, nos = (j.m as unknown as { nos: { id: string; nome: string }[] }).nos;
  assert.equal(e.atlas.rumo[0].nome, 'Scattered Relics'); assert.ok(e.atlas.rumo[0].aberto);
  assert.ok(!no('Adaptive Biology').aberto && no('Adaptive Biology').requisito); assert.ok(!no('Grass Mastery').aberto);
  // nenhum aberto passa por dentro de um que ainda espera
  const preso = new Set(e.atlas.rumo.filter((x) => x.lado === 1 && !x.aberto).map((x) => x.no));
  for (const x of e.atlas.rumo) if (x.aberto) assert.ok(!x.nos.some((n) => preso.has(n)), x.nome);
  for (const p of ['torre', 'entrada', 'gw']) if (!e.rota.paradas.find((x) => x.id === p)!.feita) { j.m.marca(p); e = j.m.estado(j.r, ''); }
  assert.ok(no('Adaptive Biology').aberto); assert.ok(!no("Overlord's Domain").aberto);
  // o que só abre depois do Arbiter of Ash prova que ele foi feito
  j.log(1, `Successfully allocated passive skill id: ${nos.find((n) => n.nome === 'Healing the Land')!.id}, name: x`); e = await j.ve();
  assert.match(e.rota.paradas.find((x) => x.id === 'ash')!.como, /Atlas/); assert.ok(no('Grass Mastery').aberto);
  j.fim();
});
test('toda recomendação do Atlas existe na árvore, com a escolha escrita como no jogo', () => {
  const j = jogo(), nos = j.m.arvore().nos.filter((n) => n.grupo === 'Main'), a = JSON.parse(readFileSync(path.join(DADOS, 'mapas', 'atlas.json'), 'utf8')) as { fases: { abre: string[]; nos: { nome: string; ordem: number; opcao?: string; abre?: string[] }[] }[] }, l = a.fases.flatMap((f) => f.nos), ps = j.m.estado(j.r, '').rota.paradas.map((p) => p.id);
  assert.equal(new Set(l.map((x) => x.ordem)).size, l.length);
  for (const x of l) { const n = nos.find((y) => y.nome === x.nome); assert.ok(n, x.nome); if (x.opcao) assert.ok(n.op.length, `${x.nome} não tem escolha`); }
  for (const f of a.fases) for (const id of [...f.abre, ...f.nos.flatMap((x) => x.abre ?? [])]) assert.ok(ps.includes(id), id);
  j.fim();
});
test('nomes em português só com o jogo em português, e todo mapa e ponto tem o seu', async () => {
  const j = jogo(); j.log(0, 'Connected to a.login.b.com in 1ms.'); j.log(5, ': Eu (Monk) is now level 85'); let e = await j.ve();
  assert.equal(e.rota.paradas[0].pt, ''); j.log(5, ': Eu (Monge) chegou ao nível 86'); e = await j.ve();
  assert.equal(e.rota.paradas[0].pt, 'Torre Precursora'); assert.ok(e.rota.paradas.filter((p) => !p.mao).every((p) => p.pt), JSON.stringify(e.rota.paradas.filter((p) => !p.pt).map((p) => p.nome)));
  assert.ok(e.atlas.rumo.filter((x) => x.lado === 1).every((x) => x.pt)); j.fim();
});
test('Conquerors e Masters: só a pessoa marca, e nunca viram a próxima parada', async () => {
  const j = jogo(); let e = await j.ve(); for (const p of e.rota.paradas) if (!p.mao) j.m.marca(p.id);
  e = j.m.estado(j.r, ''); assert.equal(e.rota.proxima, ''); assert.deepEqual(e.rota.paradas.filter((p) => !p.feita).map((p) => p.id), ['conq', 'mestres']);
  j.m.marca('conq'); assert.ok(j.m.estado(j.r, '').rota.paradas.find((p) => p.id === 'conq')!.feita); j.fim();
});
test('o Atlas conta os pontos da liga, liga os soltos e sugere o caminho', async () => {
  const j = jogo(), a = j.m.arvore(), main = a.nos.filter((n) => n.grupo === 'Main' && !n.inicio);
  assert.ok(a.nos.length > 250 && a.fios.every((f) => f[0] < a.nos.length && f[1] < a.nos.length));
  let e = await j.ve();
  assert.equal(e.atlas.principal.tem, 0); assert.ok(e.atlas.rumo.length && e.atlas.rumo[0].nos.length && e.atlas.principal.de === 75);
  const longe = main.find((n) => n.nome === 'Eons of Domination')!, id = (j.m as unknown as { nos: { id: string }[] }).nos[longe.i].id;
  j.log(1, `Successfully allocated passive skill id: ${id}, name: Eons of Domination`); e = await j.ve();
  assert.ok(e.atlas.pegos.includes(longe.i)); assert.equal(e.atlas.principal.tem, 1 + e.atlas.soltos.length);
  j.log(1, `Successfully unallocated passive skill id: ${id}, name: Eons of Domination`); assert.equal((await j.ve()).atlas.principal.tem, 0);
  mkdirSync(path.join(j.pasta, 'mapas')); writeFileSync(path.join(j.pasta, 'mapas', 'atlas.json'), JSON.stringify({ revisao: 999, patch: 'novo', fases: [] })); assert.ok(j.m.carrega()); assert.equal(j.m.estado(j.r, '').atlas.patch, 'novo');
  j.fim();
});
test('registro de verdade', { skip: !process.env['LOGREAL'] }, async () => {
  const r = new RegistroMapas(), t = Date.now(); await r.segue(process.env['LOGREAL']!);
  const e = new Mapas(DADOS, tmpdir()).estado(r, ''), v = e.lista.filter((x) => x.vale), t15 = v.filter((x) => x.nivel === 79), md = (l: typeof v) => Math.floor(l.reduce((s, x) => s + x.tempo, 0) / l.length);
  console.log({ ms: Date.now() - t, mapas: v.length, media: md(v), t15: t15.length, mediaT15: md(t15), mortes: e.lista.reduce((s, x) => s + x.mortes, 0), rota: e.rota.proxima, principal: e.atlas.principal, liga: e.atlas.liga });
});
test('Atlas: vale a revisão mais nova entre a do programa e a da pasta do usuário, e arquivo pela metade é ignorado', () => {
  const u = mkdtempSync(path.join(tmpdir(), 'forja-atlas-')), p = path.join(u, 'mapas'); mkdirSync(p);
  const m = new Mapas(path.resolve('dados'), u), data = () => m.estado(null, '').atlas.data, era = data(), base = JSON.parse(readFileSync('dados/mapas/atlas.json', 'utf8')) as Record<string, unknown>;
  writeFileSync(path.join(p, 'atlas.json'), '{"revisao": 99'); m.carrega(); assert.equal(data(), era);
  writeFileSync(path.join(p, 'atlas.json'), JSON.stringify({ ...base, revisao: 99, pesquisado_em: '2027-01-02' })); utimesSync(path.join(p, 'atlas.json'), 1, 1); assert.ok(m.carrega()); assert.equal(data(), '02/01/2027');
  rmSync(u, { recursive: true, force: true });
});
test('Genesis Tree: cada foco é um caminho inteiro, e o registro marca pontos e paradas', async () => {
  const j = jogo(), a = j.m.genesis.arvore(), por = new Map(a.nos.map((n) => [n.i, n]));
  const liga = new Map<number, Set<number>>(a.nos.map((n) => [n.i, new Set()]));
  for (const [p, q] of a.fios) { liga.get(a.nos[p].i)!.add(a.nos[q].i); liga.get(a.nos[q].i)!.add(a.nos[p].i); }
  for (const f of a.focos) {
    const tem = new Set(a.nos.filter((n) => n.t === 2 && n.womb === f.womb).map((n) => n.i));
    assert.equal(f.passos.length, a.max[f.womb], f.id);
    for (const p of f.passos) { assert.ok(por.get(p.no)?.womb === f.womb && !tem.has(p.no) && [...liga.get(p.no)!].some((x) => tem.has(x)), `${f.id}: ${p.no}`); tem.add(p.no); }
  }
  j.log(0, 'Connected to a.login.b.com in 1ms.'); j.log(5, ': Eu (Monk) is now level 85');
  let g = (await j.ve()).genesis;
  assert.deepEqual([g.foco, g.pegos.length, g.pontos.Currency.ganhos, g.fontes.filter((x) => x.feita).length], ['exalted', 0, 0, 0]);
  const ids = (j.m.genesis as unknown as { nos: { i: number; id: string }[] }).nos, id = (i: number) => ids.find((n) => n.i === i)!.id, um = a.focos[0].passos[0].no;
  j.log(1, `Successfully allocated passive skill id: ${id(um)}, name: X`); g = (await j.ve()).genesis;
  assert.deepEqual(g.pegos, [um]); assert.deepEqual(g.pontos.Currency, { usados: 1, ganhos: 1 });
  // entrar na Hive Colony prova o que vem antes; Xesht só conta quem saiu sem morrer
  j.mapa(5, 80, 'ChayulaLeague_TowerBoss', 1); g = (await j.ve()).genesis;
  assert.deepEqual(g.fontes.filter((x) => x.feita).map((x) => x.id), ['mapa', 'hive', 'fortaleza']); assert.deepEqual([g.pontos.Currency.ganhos, g.pontos.Belt.ganhos], [4, 4]);
  j.mapa(300, 79, 'BreachDomain_01', 2); j.log(20, ': Eu has been slain.'); j.mapa(5, 65, 'HideoutX', 1); assert.equal((await j.ve()).genesis.pontos.Ring.ganhos, 6, 'morreu para Xesht');
  j.mapa(5, 79, 'BreachDomain_01', 3); assert.equal((await j.ve()).genesis.pontos.Ring.ganhos, 6, 'ainda lá dentro'); j.mapa(200, 65, 'HideoutX', 1); assert.equal((await j.ve()).genesis.pontos.Ring.ganhos, 8);
  const cresce = (j.m as unknown as { nos: { id: string; nome: string }[] }).nos.find((n) => n.nome === 'Growing Wealth')!.id;
  j.log(1, `Successfully allocated passive skill id: ${cresce}, name: Growing Wealth`); g = (await j.ve()).genesis; assert.ok(g.fontes.find((x) => x.id === 'growing')!.feita); assert.ok(g.pontos.Currency.ganhos >= 13 && g.pontos.Ring.ganhos < 13);
  // o clique vale até o jogo escrever de novo, e fica guardado
  j.m.genesis.marcaNo(um); j.m.genesis.foco('cinto-lacaio'); j.m.genesis.foco('não existe'); g = new Mapas(DADOS, j.pasta).estado(j.r, '').genesis;
  assert.deepEqual([g.pegos, g.foco], [[], 'cinto-lacaio']);
  const antes = j.m.estado(j.r, '').genesis.pontos.Ring.ganhos; j.m.genesis.marcaFonte('xesht'); assert.equal(j.m.estado(j.r, '').genesis.pontos.Ring.ganhos, antes - 2);
  j.fim();
});
test('Atlas: as seis árvores de liga têm a ordem inteira, com escolha do jogo e sem pular ponto', async () => {
  const j = jogo(), a = j.m.arvore(), at = (await j.ve()).atlas;
  for (const g of ['Abyss', 'Breach', 'Delirium', 'Expedition', 'Incursion', 'Ritual']) {
    const liga = g === 'Incursion' ? 'Temple' : g, l = at.rumo.filter((x) => x.liga === liga), notas = a.nos.filter((n) => n.grupo === g && !n.inicio && n.t);
    assert.deepEqual(l.map((x) => x.nome).sort(), notas.map((n) => n.nome).sort(), liga);
    const vistos = new Set<number>();
    for (const x of l) {
      const n = a.nos[x.no]; assert.ok(x.porque, x.nome); assert.equal(n.op.length ? n.op.includes(x.opcao) : !x.opcao, true, `${x.nome}: ${x.opcao}`);
      for (const i of x.nos) if (i !== x.no && a.nos[i].t) assert.ok(vistos.has(i), `${x.nome} passa antes por ${a.nos[i].nome}`);
      vistos.add(x.no);
    }
  }
  j.fim();
});
test('Atlas: num caminho próprio, a escolha vale na liga dele e as outras continuam', async () => {
  const j = jogo(); mkdirSync(path.join(j.pasta, 'mapas'));
  writeFileSync(path.join(j.pasta, 'mapas', 'atlas.json'), JSON.stringify({ revisao: 999, fases: [], liga_arvore: { nome: 'Breach', primeiros: [{ nome: 'Breeding Program', opcao: 'Signet Wombgifts' }] } })); j.m.carrega();
  const at = (await j.ve()).atlas, b = at.rumo.find((x) => x.nome === 'Breeding Program')!;
  assert.equal(b.opcao, 'Signet Wombgifts'); assert.ok(b.porque); assert.ok(at.rumo.some((x) => x.liga === 'Ritual')); j.fim();
});
test('Atlas: cada árvore diz o ponto que se pega agora, e a pessoa corrige o que o registro não viu', async () => {
  const j = jogo(); let at = (await j.ve()).atlas;
  const nos = j.m.arvore().nos, prim = (l: string) => at.rumo.find((x) => x.liga === l)!;
  // o que se clica agora encosta no que já está pego, em todas as árvores
  const vizinho = (i: number) => j.m.arvore().fios.some((f) => (f[0] === i && at.pegos.includes(f[1])) || (f[1] === i && at.pegos.includes(f[0])));
  for (const l of ['', 'Abyss', 'Breach', 'Delirium', 'Expedition', 'Temple', 'Ritual']) { const r = prim(l); assert.ok(vizinho(r.agora), l); assert.equal(nos[r.agora].nome, r.clica); assert.equal(r.nos[0], r.agora); }
  const era = prim('Abyss');
  j.m.ponto([era.agora], true); at = (await j.ve()).atlas;
  assert.deepEqual([at.grupos['Abyss'].tem, at.meus], [1, [era.agora]]); assert.notEqual(prim('Abyss').agora, era.agora);
  // fica gravado, e desmarcar volta
  assert.deepEqual(new Mapas(DADOS, j.pasta).estado(null, '').atlas.meus, [era.agora]);
  j.m.ponto([era.agora], false); at = (await j.ve()).atlas; assert.deepEqual([at.grupos['Abyss'].tem, prim('Abyss').agora], [0, era.agora]);
  // o que o jogo escreveu depois do clique vale mais
  const id = (j.m as unknown as { nos: { id: string }[] }).nos[era.agora].id;
  writeFileSync(path.join(j.pasta, 'mapas', 'atlas-marcado.json'), JSON.stringify({ [id]: { tem: true, quando: j.agora() } }));
  j.log(60, `Successfully unallocated passive skill id: ${id}, name: x`); await j.ve();
  assert.equal(new Mapas(DADOS, j.pasta).estado(j.r, '').atlas.grupos['Abyss'].tem, 0);
  j.m.ponto([-1], true); j.fim();
});
