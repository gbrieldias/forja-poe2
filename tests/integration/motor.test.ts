// Usa o motor de verdade. FORJA_BUILD aponta para um .xml do Path of Building 2; sem ele, vale um personagem público de dados/builds.json.
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { Forja } from '../../main/src/builds/forja';
import { Ajudante } from '../../main/src/pob/ajudante';
import { decodifica, leBuild } from '../../main/src/pob/build-xml';
import { abreGemas } from '../../main/src/pob/gemas';
import { paraJogo } from '../personagem';
import { reserva } from '../../shared/constantes';
import { diferencas } from '../../shared/diferencas';
import { OBJETIVO, pontos } from '../../shared/objetivos';
import { abreAtributos } from '../../main/src/trade/atributos';
import { abreCategorias } from '../../main/src/trade/categorias';

const exe = 'ajudante/target/release/forja-ajudante.exe', dados = path.resolve('dados');
const xml = process.env['FORJA_BUILD'] ? readFileSync(process.env['FORJA_BUILD'], 'utf8') : decodifica((JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>)['b13']);
const oficial = Number(/<PlayerStat[^>]*stat="FullDPS"[^>]*value="([\d.]+)"/.exec(xml)?.[1] ?? /<PlayerStat[^>]*value="([\d.]+)"[^>]*stat="FullDPS"/.exec(xml)?.[1] ?? 0);
let f: Forja, a: Ajudante, b: Ajudante, pasta: string;
const pronta = () => new Promise<void>((ok) => { const v = () => { const e = f.estado(); if (!e.calculando && (e.resumo || e.erro)) { f.off('muda', v); ok(); } }; f.on('muda', v); });
before(() => {
  abreGemas(dados); abreAtributos(dados); abreCategorias(dados);
  pasta = mkdtempSync(path.join(tmpdir(), 'forja-'));
  a = new Ajudante(exe, '--motor', dados, path.join(pasta, 'log'), 60_000);
  b = new Ajudante(exe, '--motor', dados, path.join(pasta, 'log'), 60_000);
  f = new Forja({ dados, usuario: pasta, documentos: pasta, versao: 'teste' }, a, b);
});
after(() => { a.desliga(); b.desliga(); f.fecha(); rmSync(pasta, { recursive: true, force: true }); });

test('a build abre com o dano do Path of Building', async () => {
  const p = pronta();
  await f.importa(xml);
  await p;
  const e = f.estado();
  assert.equal(e.erro, '');
  assert.ok(e.resumo!.conta!.dps > 0);
  console.log('dps', e.resumo!.conta!.dps, 'no arquivo', oficial, e.motorVersao);
});
test('minha build tem gemas, peças e passivas com nomes', () => {
  const m = f.estado().minha!;
  assert.ok(m.grupos.length && m.passivas!.nos.length && m.pecas.length);
  console.log(m.grupos.map((g) => g.gemas.map((x) => x.pt).join(' + ')).join(' | '));
});
test('comparar a própria arma dá diferença zero', async () => {
  const t = await f.atual('Weapon 1');
  assert.ok(t.raw);
  const c = await f.compara({ raw: t.raw!, slots: ['Weapon 1'] });
  assert.ok(Math.abs(c.op[0].veredito.pct) < 0.01, String(c.op[0].veredito.pct));
});
test('a troca que tira atributo diz quem desliga e segue o efeito em cadeia', async () => {
  const t = 'Rarity: RARE\nSem Atributo\nCrimson Amulet\nItem Level: 80\nImplicits: 0\n-150 to all Attributes', r = await f.compara({ raw: t, slots: ['Amulet'] }), o = r.op[0], n = o.novo, pede = n.pede ?? [];
  assert.ok(pede.length, 'alguém fica sem atributo');
  // o maior pedido desta lista é o mesmo que o Path of Building mostra
  for (const k of ['Str', 'Dex', 'Int'] as const) { const l = pede.filter((x) => x.k === k); if (l.length) assert.equal(Math.max(...l.map((x) => x.pede)), n.ficha[`Req${k}`]); else assert.ok(n.ficha[`Req${k}`] <= n.ficha[k]); }
  if (pede.some((x) => x.de === 'peca')) { assert.ok(n.cadeia!.passos.length); assert.ok(n.cadeia!.ficha['Life'] <= n.ficha['Life']); }
  assert.equal(o.veredito.selo, 'Incompativel');
  console.log(o.veredito.quebra.join(' / '));
  // a build volta inteira depois da conta
  const w = (await f.atual('Weapon 1')).raw!; assert.ok(Math.abs((await f.compara({ raw: w, slots: ['Weapon 1'] })).op[0].veredito.pct) < 0.01);
});
test('nome com acento continua inteiro depois de guardar e comparar de novo', async () => {
  const t = (await f.atual('Weapon 1')).raw!.split(/\r?\n/);
  t[1] = 'Canção Sombria';
  const c = await f.compara({ raw: t.join('\n'), slots: ['Weapon 1'] });
  assert.equal(c.item.nomePt, 'Canção Sombria');
  assert.equal((await f.compara({ raw: c.raw, slots: ['Weapon 1'] })).item.nomePt, 'Canção Sombria');
});
test('referência com as fases do próprio arquivo', async () => {
  await f.importaRef(xml, () => Promise.reject(new Error('sem página')));
  const e = f.estado();
  assert.ok(e.referencia!.fases.length >= 1);
  await f.calculaRef();
  assert.ok(f.estado().resumoFase!.conta!.dps > 0);
  const l = leBuild(decodifica(xml));
  const d = diferencas(l.ativa, l.ativa, null, 87);
  assert.equal(d.gemasFaltando, 0);
  assert.equal(d.passivas!.falta.length, 0);
  assert.ok(d.pecas.every((p) => p.igual));
});
test('o motor volta depois de cair', async () => {
  process.kill(a.pid!);
  await new Promise((r) => setTimeout(r, 300));
  const r = await f.rende('Weapon 1', 80);
  assert.ok(r.length > 3 && r.some((x) => pontos(x.v, OBJETIVO) > 0));
});
test('preço lista os atributos que dão para procurar', async () => {
  const t = await f.atual('Weapon 1');
  assert.ok(t.raw && existsSync(exe));
  const p = await f.preco(t.raw!);
  assert.ok(p.linhas.length > 0);
  assert.ok(p.props.some((x) => x.id === 'pdps' && x.valor > 0));
  assert.match((await f.precoLink({ filtro: { props: [], linhas: [{ ids: p.linhas[0].ids, min: 1, max: null }], categoria: null, base: '', raridade: 'any', nome: '', numeros: [], identificado: '', corrupted: '', mirrored: '', sanctified: '', venda: 'securable', moeda: '', desde: '' } })).link, /^https:\/\/pathofexile2\.com\/trade\/search\/poe2\//);
});
test('a peça vira uma pesquisa só dela', async () => {
  const t = await f.atual('Weapon 1'), p = await f.preco(t.raw!), u = (await f.linkDaPeca(t.raw!)).url;
  const q = JSON.parse(gunzipSync(Buffer.from(u.split('/').pop()!, 'base64url')).toString()) as { type: string; stats: { type: string; filters: { id: string; value: { min?: number; max?: number } }[] }[] };
  assert.equal(q.type, p.item!.base);
  const g = q.stats.find((x) => x.type === 'count')!;
  // cada linha que o site conhece está lá, com o valor da peça dentro da faixa
  const dentro = p.linhas.filter((l) => g.filters.some((x) => x.id.endsWith(`stat_${l.id}`) && (l.valor == null || (x.value.min! <= l.valor && x.value.max! >= l.valor))));
  assert.ok(p.linhas.length > 0 && dentro.length >= Math.min(4, p.linhas.length));
});
test('trocar as runas dá a mesma conta que vestir a peça, e não mexe na build', async () => {
  const r = await f.runas('', null), mede = async () => f.estado().resumo!.conta!.dps, antes = await mede();
  assert.equal(r.slot, r.lugares[0]);
  assert.ok(r.teto >= r.atuais.length && r.l.length > 20 && r.comp === null);
  assert.equal((await f.runas(r.slot, r.atuais)).comp, null, 'as mesmas runas não são uma troca');
  const n = Math.max(1, r.atuais.length), base = Array.from({ length: n }, () => 'None');
  const l = await f.rendeRunas(r.slot, base, 0), melhor = l.filter((x) => x.v.dps).sort((a, b) => b.v.dps! - a.v.dps!)[0];
  assert.ok(melhor, 'nenhuma runa muda o dano');
  const vazio = (await f.runas(r.slot, base)).comp, com = (await f.runas(r.slot, [melhor.nome, ...base.slice(1)])).comp!;
  const era = vazio ? vazio.op[0].novo.dps : antes;
  assert.ok(Math.abs((com.op[0].novo.dps / era - 1) * 100 - melhor.v.dps!) < 0.01, 'a lista e a comparação têm de dar o mesmo ganho');
  assert.equal(await mede(), antes);
  // o primeiro aviso ainda pode trazer a conta de antes: espera a que já tem a peça
  const ate = async (quer: number) => { for (let i = 0; i < 200 && (f.estado().calculando || Math.abs(await mede() / quer - 1) > 1e-6); i++) await new Promise((ok) => setTimeout(ok, 50)); };
  f.veste(r.slot, com.raw);
  await ate(com.op[0].novo.dps);
  assert.ok(Math.abs(await mede() / com.op[0].novo.dps - 1) < 1e-6);
  assert.equal((await f.runas(r.slot, null)).atuais[0], melhor.nome);
  f.larga(r.slot);
  await ate(antes);
  assert.ok(Math.abs(await mede() / antes - 1) < 1e-6);
});
/** Textos escritos para o teste, no formato da cópia do jogo: as linhas das runas, sem o nome delas. */
test('a runa que já está na peça copiada é reconhecida, com e sem a marca do jogo', async () => {
  const peca = (runas: string, soquetes: string) => `Item Class: Daggers\nRarity: Rare\nTest Fang\nHoned Dagger\n--------\nRequires: Level 72\n--------\n${soquetes}Item Level: 78\n--------\n${runas}\n--------\n+91 to Accuracy Rating\n+3 to Level of all Melee Skills\n`;
  const le = async (t: string) => { const c = await f.compara({ texto: t, slots: ['Weapon 1'] }); f.veste('Weapon 1', c.raw); await f.atual('Weapon 1'); const r = await f.runas('Weapon 1', null); f.larga('Weapon 1'); return r; };
  assert.deepEqual((await le(peca('18% increased Physical Damage (rune)', 'Sockets: S S \n--------\n'))).atuais, ['Greater Iron Rune', 'None'], 'o encaixe vazio continua vazio');
  const sem = await le(peca('Gain 5% of Damage as Extra Damage of all Elements\nGain 13% of Damage as Extra Chaos Damage\nBonded: Gain 8% of Damage as Extra Physical Damage\nBonded: 8% chance to gain an additional random Charge when you gain a Charge', ''));
  assert.deepEqual([...sem.atuais].sort(), ["Fenumus' Rune of Agony", "Saqawal's Rune of the Sky"]);
  const nao = await le(peca('17% increased Physical Damage (rune)', 'Sockets: S \n--------\n'));
  assert.deepEqual([nao.atuais, nao.semNome.length], [['None'], 1], 'número que nenhuma runa dá não vira palpite');
});
test('a linha Bonded só aparece e só conta para quem a libera', async () => {
  const runa = "Farrul's Rune of the Hunt", laco = /all Attack Skills/;
  const ve = async (g: Forja, slot = 'Weapon 1') => { const r = await g.runas(slot, [runa]); return { r, l: r.l.find((x) => x.nome === runa)!.linhas, c: r.comp! }; };
  const sem = await ve(f);
  assert.equal(sem.r.bonded, false);
  assert.ok(sem.l.some((x) => x.laco && laco.test(x.t)));
  assert.ok(!sem.c.item.linhas.some((x) => /Bonded/.test(x.t)) && sem.c.item.linhas.some((x) => /50% increased Attack Damage/.test(x.t)));
  assert.equal(sem.c.op[0].novo.nivel, sem.c.antes.nivel, 'o nível a mais é da linha Bonded');
  // esta tem a passiva Wisdom of the Maji
  const dir = mkdtempSync(path.join(tmpdir(), 'forja-')), m = [0, 1].map(() => new Ajudante(exe, '--motor', dados, path.join(dir, 'log'), 60_000)), g = new Forja({ dados, usuario: dir, documentos: dir, versao: 'teste' }, m[0], m[1]);
  try {
    await g.importa(decodifica((JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>)['b24']));
    for (let i = 0; i < 600 && (g.estado().calculando || !g.estado().resumo); i++) await new Promise((ok) => setTimeout(ok, 50));
    const s = (await g.runas('', null)).slot, nada = (await g.runas(s, ['None'])).comp!, com = await ve(g, s);
    assert.equal(com.r.bonded, true);
    assert.ok(com.c.item.linhas.some((x) => laco.test(x.t)));
    assert.equal(com.c.op[0].novo.nivel, nada.op[0].novo.nivel + 1);
  } finally { m.forEach((x) => x.desliga()); g.fecha(); rmSync(dir, { recursive: true, force: true }); }
});
test('minha build parte do DPS que o jogo mostra: antes e depois de uma peça saem do mesmo número', async () => {
  const eu = () => f.estado().resumo!.conta!, cru = eu().jogo!.dps, peca = ['Rarity: RARE', 'Anel', 'Topaz Ring', 'Item Level: 80', 'Implicits: 1', '+29% to Lightning Resistance', 'Adds 25 to 38 Cold damage to Attacks'].join('\n');
  const antes = await f.compara({ raw: peca }), alvo = Math.round(cru * 1.08);
  assert.match((await f.doPainel({ en: f.estado().resumo!.skills.find((x) => x.id === f.estado().resumo!.usar)!.gema, dps: alvo })).texto, /parte dos/);
  assert.equal(Math.round(eu().jogo!.dps), alvo);
  const depois = await f.compara({ raw: peca });
  assert.equal(Math.round(depois.antes.jogo!.dps), alvo);
  assert.ok(Math.abs(depois.op[0].novo.jogo!.dps / depois.antes.jogo!.dps - antes.op[0].novo.jogo!.dps / antes.antes.jogo!.dps) < 1e-9);
  assert.match((await f.doPainel({ en: f.estado().resumo!.skills.find((x) => x.id === f.estado().resumo!.usar)!.gema, dps: cru * 9 })).texto, /longe demais/); assert.equal(Math.round(eu().jogo!.dps), Math.round(cru));
  await f.doPainel({ en: f.estado().resumo!.skills.find((x) => x.id === f.estado().resumo!.usar)!.gema, dps: alvo }); await f.doPainel({ en: f.estado().resumo!.skills.find((x) => x.id === f.estado().resumo!.usar)!.gema, dps: null }); assert.equal(Math.round(eu().jogo!.dps), Math.round(cru));
});
test('o DPS no jogo só conta efeito de luta que a pessoa escolheu', { skip: !!process.env['FORJA_BUILD'] }, async () => {
  // a build pública vem com Rage 30, Frenzy Charges e condições de luta ligadas
  const jogo = () => f.estado().resumo!.conta!.jogo!, era = jogo(), inimigo = f.estado().resumo!.conta!.dps;
  assert.ok(era.luta! > era.dps * 2, 'o que veio ligado fica de fora'); assert.ok(era.deLuta!.includes('Rage') && era.deLuta!.includes('Frenzy Charges'));
  const ajusta = async (combate: Record<string, number>) => { f.ajusta({ combate }); await f.calcula(); };
  await ajusta({ rage: 30, frenzy: 3 });
  assert.ok(jogo().dps > era.dps * 2 && jogo().dps <= era.luta! * 1.001, 'escolhido, entra');
  await ajusta({});
  assert.equal(Math.round(jogo().dps), Math.round(era.dps)); assert.equal(Math.round(f.estado().resumo!.conta!.dps), Math.round(inimigo), 'contra o inimigo nada muda');
});
test('runa que não entra na peça e encaixe demais são recusados', async () => {
  const r = await f.runas('', null);
  await assert.rejects(f.runas(r.slot, ['Runa Inventada']), /não entra/);
  await assert.rejects(f.runas(r.slot, Array.from({ length: r.teto + 1 }, () => 'None')), /encaixes/);
});
/** Espera a conta que já tem a mudança: o primeiro aviso ainda pode trazer a de antes. */
const parada = async (g: Forja, quer: () => boolean) => { for (let i = 0; i < 400 && (g.estado().calculando || !quer()); i++) await new Promise((ok) => setTimeout(ok, 50)); assert.ok(quer()); };
test('trocar os suportes dá a mesma conta que usá-los, e o teste não mexe na build', async () => {
  const alvo = f.estado().resumo!.usar!, dps = () => f.estado().resumo!.conta!.dps, antes = dps(), r = await f.trocaSuportes(alvo, null, '');
  assert.ok(r.atuais.length > 1 && r.l.length > 50 && r.troca === null && r.de === alvo);
  assert.equal((await f.trocaSuportes(alvo, [...r.atuais].reverse(), '')).troca, null, 'os mesmos suportes não são uma troca');
  const l = await f.rendeSuportes(alvo, r.atuais, 0, ''), fora = new Set(r.fora.map((x) => x.nome)), melhor = l.filter((x) => x.v.dps && !fora.has(x.nome) && !r.atuais.includes(x.nome)).sort((x, y) => y.v.dps! - x.v.dps!)[0];
  const vazio = (await f.trocaSuportes(alvo, r.atuais.slice(1), '')).troca!, novos = [melhor.nome, ...r.atuais.slice(1)], com = (await f.trocaSuportes(alvo, novos, '')).troca!;
  assert.ok(Math.abs((com.novo.dps / vazio.novo.dps - 1) * 100 - melhor.v.dps!) < 0.01, 'a lista e a troca têm de dar o mesmo ganho');
  assert.ok(Math.abs(com.antes.dps / antes - 1) < 1e-9 && dps() === antes);
  await f.usaSuportes(alvo, novos);
  await parada(f, () => Math.abs(dps() / com.novo.dps - 1) < 1e-6);
  assert.deepEqual([...(await f.trocaSuportes(alvo, null, '')).atuais].sort(), [...novos].sort());
  assert.ok(f.estado().minha!.grupos.some((g) => g.gemas.some((x) => x.nome === melhor.nome)), 'a aba Habilidades mostra o suporte novo');
  f.desfaz();
  await parada(f, () => Math.abs(dps() / antes - 1) < 1e-6);
  await assert.rejects(f.trocaSuportes(alvo, ['Suporte Inventado'], ''), /não conhece/);
  await assert.rejects(f.trocaSuportes(alvo, [melhor.nome, melhor.nome], ''), /duas vezes/);
});
test('no personagem montado na Forja, a habilidade que vem de peça ou passiva aparece e aceita suportes', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'forja-')), m = [0, 1].map(() => new Ajudante(exe, '--motor', dados, path.join(dir, 'log'), 60_000)), g = new Forja({ dados, usuario: dir, documentos: dir, versao: 'teste' }, m[0], m[1]);
  try {
    const j = paraJogo(decodifica((JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>)['b13']));
    j.skills = j.skills.filter((s) => !s.dada);
    await g.criaMao({ nome: 'Teste', classe: j.classe, asc: j.asc, nivel: j.nivel });
    g.perfil!.jogo = j;
    await g.poeSkills(j.skills);
    await parada(g, () => !!g.estado().resumo?.skills.length);
    const dadas = () => g.estado().minha!.grupos.filter((x) => x.fonte), s = g.estado().resumo!.skills.find((x) => x.fonte && x.dps > 0)!, acha = () => g.estado().resumo!.skills.find((x) => x.id === s.id)!;
    assert.deepEqual(dadas().map((x) => x.gemas[0].nome).sort(), [...new Set(g.estado().resumo!.skills.filter((x) => x.fonte && x.gema).map((x) => x.gema))].sort());
    const r = await g.trocaSuportes(s.id, null, ''), novo = (await g.rendeSuportes(s.id, r.atuais, r.atuais.length, '')).filter((x) => (x.v.dps ?? 0) > 0).sort((x, y) => y.v.dps! - x.v.dps!)[0].nome;
    assert.equal(r.de, s.id, 'ela causa dano: a conta é dela');
    const t = (await g.trocaSuportes(s.id, [...r.atuais, novo], '')).troca!;
    await g.usaSuportes(s.id, [...r.atuais, novo]);
    await parada(g, () => Math.abs(acha().dps / t.novo.dps - 1) < 1e-6);
    assert.ok(dadas().find((x) => x.gemas[0].nome === s.gema)!.gemas.some((x) => x.nome === novo));
    assert.equal(g.perfil!.jogo!.skills.find((x) => x.en === s.gema)?.dada, true);
  } finally { m.forEach((x) => x.desliga()); g.fecha(); rmSync(dir, { recursive: true, force: true }); }
});
test('a habilidade concedida que a pessoa também copiou do jogo é uma só, com os suportes da cópia', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'forja-')), m = [0, 1].map(() => new Ajudante(exe, '--motor', dados, path.join(dir, 'log'), 60_000)), g = new Forja({ dados, usuario: dir, documentos: dir, versao: 'teste' }, m[0], m[1]);
  try {
    const j = paraJogo(decodifica((JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>)['b41'])), en = 'Into the Breach';
    j.skills = [...j.skills.filter((s) => s.en !== en), { en, nivel: 19, qualidade: 0, suportes: ['Clarity I'], conjunto: 0, de: 'copiado' }];
    await g.criaMao({ nome: 'Teste', classe: j.classe, asc: j.asc, nivel: j.nivel });
    g.perfil!.jogo = j;
    await g.poeSkills(j.skills);
    await parada(g, () => !!g.estado().resumo?.skills.length);
    const dela = () => g.estado().resumo!.skills.filter((x) => x.gema === en), linhas = () => g.estado().minha!.grupos.filter((x) => x.gemas[0]?.nome === en);
    assert.equal(dela().length, 1);
    assert.ok(dela()[0].fonte);
    assert.deepEqual(linhas().map((x) => [x.concedida, x.gemas.slice(1).map((y) => y.nome)]), [[true, ['Clarity I']]]);
    // como a 0.7.3 deixava a build depois de "Usar na build"
    await g.poeSkills([...g.perfil!.jogo!.skills, { en, nivel: 1, qualidade: 0, suportes: ['Clarity II'], conjunto: 0, de: 'mao', dada: true }]);
    await parada(g, () => String(dela()[0]?.suportes) === 'Clarity II');
    assert.equal(linhas().length, 1);
    await g.usaSuportes(dela()[0].id, ['Precision I']);
    await parada(g, () => String(dela()[0]?.suportes) === 'Precision I');
    assert.deepEqual(g.perfil!.jogo!.skills.filter((x) => x.en === en).map((x) => [!!x.dada, x.suportes]), [[false, ['Precision I']]]);
    assert.equal(linhas().length, 1);
  } finally { m.forEach((x) => x.desliga()); g.fecha(); rmSync(dir, { recursive: true, force: true }); }
});
const lePlano = (link: string) => JSON.parse(gunzipSync(Buffer.from(link.split('/').pop()!, 'base64url')).toString()) as { stats: { type: string; filters: { id: string; value: { weight?: number; min?: number } }[] }[]; sort?: unknown };
test('a análise monta pesquisas que o site lê, e a rara que ela sugere é uma conta que se repete', async () => {
  const a = await f.analisa({ slot: 'Weapon 1', nivel: 88, completa: false });
  assert.ok(a.planos.length, a.deixadas.map((d) => d.porque).join()); const q = lePlano(a.planos[0].link), g = q.stats.find((x) => x.type === 'weight')!;
  assert.ok(g.filters.length > 3 && g.filters.every((x) => x.value.weight! > 0) && !('sort' in q));
  const l = a.melhor!.linhas; assert.ok(l.length >= 1 && l.filter((x) => x.tipo === 'Prefix').length <= 3 && l.filter((x) => x.tipo === 'Suffix').length <= 3);
  assert.equal(await f.analisa({ slot: 'Weapon 1', nivel: 88, completa: false }), a, 'a mesma pergunta não calcula de novo');
});
test('a pesquisa exige a resistência que a peça em uso segura, inclusive a do caos quando marcada', async () => {
  const ficha = f.estado().resumo!.conta!.ficha, base = { teto: 0, moeda: 'divine' as const, ganho: 0.5, lugares: {} };
  const pede = async (slot: string) => { const a = await f.analisa({ slot, nivel: 88, completa: false }); return { falta: Object.fromEntries(a.exige.filter((e) => e.id.startsWith('resist:') && e.falta > 0).map((e) => [e.id.slice(7), Math.ceil(e.falta)])), busca: a.planos[0] && Object.fromEntries(lePlano(a.planos[0].link).stats.flatMap((s) => s.filters).filter((x) => /_resistance$/.test(x.id)).map((x) => [/total_(\w+)_res/.exec(x.id)![1], x.value.min!])) }; };
  let caos = 0, elemento = 0;
  for (const slot of Object.entries(f.estado().resumo!.pecas).filter(([s, y]) => !s.startsWith('Weapon') && y.categoria).map(([s]) => s).slice(0, 4)) {
    f.filtros({ ...base, resist: { fire: 75, cold: 75, lightning: 75, chaos: Math.round(ficha['ChaosResist'] ?? 0) } });
    const com = await pede(slot); if (com.busca) assert.deepEqual(Object.keys(com.busca).sort(), Object.keys(com.falta).sort(), slot);
    caos += com.falta['chaos'] ?? 0; elemento += (com.falta['fire'] ?? 0) + (com.falta['cold'] ?? 0) + (com.falta['lightning'] ?? 0);
    f.filtros({ ...base, resist: { fire: null, cold: null, lightning: null, chaos: null } });
    const sem = await pede(slot); assert.deepEqual(sem.falta, {}, slot); assert.deepEqual(sem.busca ?? {}, {}, slot);
  }
  f.filtros(null);
  assert.ok(caos > 0 && elemento > 0, `caos ${caos}, elementos ${elemento}`);
});
test('manter linhas da peça em uso: elas entram na pesquisa, e as outras contas seguem', async () => {
  const l = await f.minhas('Weapon 1'), ids = l.flatMap((x) => (x.id ? [x.id] : [])), base = { teto: 0, moeda: 'divine' as const, ganho: 3, lugares: {} };
  assert.ok(ids.length && l.every((x) => x.pt), JSON.stringify(l));
  const ve = async () => lePlano((await f.analisa({ slot: 'Weapon 1', nivel: 88, completa: false })).planos[0].link).stats.filter((g) => g.type !== 'weight').flatMap((g) => g.filters.map((x) => x.id));
  try {
    f.filtros({ ...base, mantem: { 'Weapon 1': [ids[0], 'explicit.stat_1'] } });
    const uma = await ve(); assert.ok(uma.includes(ids[0]) && !uma.includes('explicit.stat_1'), 'o que a peça não tem não vira exigência');
    f.filtros({ ...base, mantem: { 'Weapon 1': ids } });
    const todas = await ve(); assert.ok(ids.every((i) => todas.includes(i)), JSON.stringify({ ids, todas }));
  } finally { f.filtros(null); }
});
test('nomes dos itens mudam de idioma e voltam', async () => {
  const pt = async (em: 'en' | 'pt') => { f.mudaAjustes({ itensEm: em }); return (await f.atual('Weapon 1')).info!.linhas; };
  const a = await pt('en'), b = await pt('pt');
  assert.ok(a.every((l) => l.pt === l.t) && b.some((l) => l.pt !== l.t));
  assert.deepEqual(await pt('en'), a);
});
test('a arma vai primeiro para o conjunto que a habilidade usa', { skip: !!process.env['FORJA_BUILD'] }, async () => {
  const p = pronta();
  await f.importa((JSON.parse(readFileSync('dados/builds.json', 'utf8')) as Record<string, string>)['b04']);
  await p;
  assert.equal(f.estado().resumo!.conta!.conjunto, 2);
  const c = await f.compara({ raw: (await f.atual('Weapon 1 Swap')).raw! });
  const l = c.op.filter((o) => o.slot.startsWith('Weapon') && !reserva(o.slot, c.antes.conjunto));
  assert.ok(l.length && l.every((o) => o.slot.endsWith('Swap')), c.op.map((o) => o.slot).join());
});
/** Um guia inventado, no formato que o Maxroll entrega: duas fases, uma delas com uma passiva que não se liga a nada. */
const guiaInventado = () => {
  const caminho = [3936, 13397, 1207, 38323, 22928, 27373, 53405, 16090, 50302, 63470, 9908, 15484], gema = 'Metadata/Items/Gems/';
  const peca = (base: string, rarity: string, explicit: object, mais: object = {}) => ({ base: `Metadata/Items/${base}`, rarity, quality: 0, flags: 0, sockets: [], mods: { implicit: {}, enchant: {}, explicit }, ...mais });
  const fase = (name: string, history: unknown[]) => ({ name, ascendancy: 'Warrior1', level: 40, equipment: { variants: [{ name, items: { Weapon: 1, Ring: 2 } }] },
    skills: { steps: [{ name, skills: [{ gems: [{ id: `${gema}SkillGemBoneshatter`, level: 7, quality: 5 }, { id: `${gema}SupportGemMartialTempo`, level: 1 }, { id: `${gema}SkillGemNaoExiste`, level: 1 }] }] }] },
    passives: { variants: [{ name, history, attributes: { 13397: 0, 1207: 0, 38323: 1, 22928: 2 }, jewels: { 15484: 3 } }] } });
  return { name: 'Guia inventado', data: JSON.stringify({ profiles: [fase('Act 1', caminho.slice(0, 3)), fase('Endgame', [{ add: caminho }, { add: [61419] }])], items: {
    1: peca('Weapons/TwoHandWeapons/TwoHandMaces/FourTwoHandMace4', 'rare', { LocalAddedPhysicalDamageTwoHand5: { a: 15, b: 30 } }, { name: 'Martelo Inventado', quality: 12, flags: 1, sockets: ['Metadata/Items/SoulCores/RuneEnhance'] }),
    2: peca('Rings/FourRing1', 'rare', { FireResist5: { a: 28 }, IncreasedLife5: { a: 90 }, NaoExiste9: { a: 1 } }),
    3: peca('Jewels/JewelDex', 'magic', {}),
  } }) };
};
test('craft: mostra o que a peça tem, o que ela aceita, e um caminho até o atributo pedido', { skip: !!process.env['FORJA_BUILD'] }, async () => {
  const antes = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error('sem internet'); }) as typeof fetch;
  try {
    const slot = f.estado().minha!.pecas.find((p) => p.slot === 'Ring 1' && p.rar === 'RARE') ? 'Ring 1' : f.estado().minha!.pecas.find((p) => p.rar === 'RARE' && /^(Helmet|Gloves|Boots|Body|Belt|Ring|Amulet)/.test(p.slot))!.slot;
    const o = await f.caminhos({ slot, sai: [], nova: false }), l = o.grupos.flatMap((g) => g.l);
    assert.ok(o.mods.length && l.length > 20, `${o.mods.length} ${l.length}`); assert.ok(l.some((x) => /[+-]\d/.test(x.rende)), 'mede na build');
    const quer = l.find((x) => !x.tem && !x.so)!, c = await f.caminhos({ slot, sai: [], nova: true, alvo: quer.id });
    assert.equal(c.alvo?.id, quer.id); assert.ok(c.caminhos.length && c.caminhos[0].passos.length); assert.ok(c.truques.length > 5);
    const fraco = await f.caminhos({ slot, sai: [], nova: true, alvo: quer.id, passo: 1 }); assert.ok(fraco.alvo!.tier >= c.alvo!.tier);
  } finally { globalThis.fetch = antes; }
});
test('craft do zero: todo tipo de base abre, e um atributo comum tem caminho com chance que fecha', async () => {
  const antes = globalThis.fetch;
  globalThis.fetch = (async () => { throw new Error('sem internet'); }) as typeof fetch;
  try {
    const bases = await f.basesDeCraft();
    assert.ok(bases.length > 60, `${bases.length} bases`); assert.equal(new Set(bases.map((x) => x.nome)).size, bases.length);
    for (const tipo of new Set(bases.map((x) => x.tipo))) {
      const base = bases.find((x) => x.tipo === tipo)!.nome, p = { slot: '', base, sai: [], nova: false }, o = await f.caminhos(p), l = o.grupos.flatMap((g) => g.l), quer = l.find((x) => !x.so);
      assert.ok(l.length > 10 && quer, `${tipo}: ${l.length}`);
      const c = await f.caminhos({ ...p, alvo: quer.id }), nova = c.situacoes.find((s) => s.nome.startsWith('Peça nova'));
      assert.ok(nova?.l.length && c.pesos, `${tipo}: ${quer.nome}`);
      for (const s of c.situacoes) for (const x of s.l) assert.ok(x.chance && x.passos.every(Boolean) && !/nan|inf|nil/i.test(`${x.chance} ${x.custo} ${x.medio}`), `${tipo}: ${JSON.stringify(x)}`);
      const fraco = await f.caminhos({ ...p, alvo: quer.id, passo: 1 }); assert.ok(fraco.alvo!.tier >= c.alvo!.tier);
    }
    await assert.rejects(f.caminhos({ slot: '', base: 'Base que não existe', sai: [], nova: false }));
  } finally { globalThis.fetch = antes; }
});
test('um guia do Maxroll vira a build: peças, runa, gemas, árvore e o que ficou de fora', { skip: !!process.env['FORJA_BUILD'] }, async () => {
  const antes = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify(guiaInventado()))) as typeof fetch;
  try {
    const r = await f.importa('https://maxroll.gg/poe2/planner/ab12');
    assert.deepEqual(r.fases?.map((x) => x.titulo.includes('Act 1') || x.titulo.includes('Endgame')), [true, true]);
    const p = pronta();
    await f.importaFase(1);
    await p;
  } finally { globalThis.fetch = antes; }
  const e = f.estado(), arma = (await f.atual('Weapon 1')).info!, anel = (await f.atual('Ring 1')).info!;
  assert.equal((await f.atual('Helmet')).info, null);
  assert.equal(e.perfil!.origem.tipo, 'guia');
  assert.equal(e.resumo!.classe, 'Warrior');
  assert.equal(arma.nome, 'Martelo Inventado'); assert.equal(arma.q, 12); assert.ok(arma.corrompido);
  assert.ok(arma.linhas.some((l) => l.t === 'Adds 15 to 30 Physical Damage') && arma.linhas.some((l) => l.k === 'runa'), JSON.stringify(arma.linhas));
  assert.ok(anel.linhas.some((l) => l.t === '+90 to maximum Life'), 'vale o número do guia, mesmo fora da faixa da tabela');
  const g = e.minha!.grupos.find((x) => x.gemas[0]?.nome === 'Boneshatter')!;
  assert.equal(g.gemas[0].nivel, 7); assert.ok(g.gemas.some((x) => x.suporte));
  assert.ok(e.minha!.passivas!.nos.includes(15484) && !e.minha!.passivas!.nos.includes(61419));
  for (const x of [/1 atributo não foi reconhecido/, /Gema não reconhecida: SkillGemNaoExiste/, /1 passiva do guia não se liga/]) assert.ok(e.perfil!.avisos!.some((a) => x.test(a)), `${x}: ${e.perfil!.avisos!.join(' | ')}`);
  await assert.rejects(f.importaFase(0), /de novo/);
});
test('ler as habilidades duas vezes seguidas não soma de novo o nível que as peças dão', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'forja-')), m = [0, 1].map(() => new Ajudante(exe, '--motor', dados, path.join(dir, 'log'), 60_000)), g = new Forja({ dados, usuario: dir, documentos: dir, versao: 'teste' }, m[0], m[1]);
  try {
    await g.criaMao({ nome: 'Teste', classe: 'Ranger', asc: 'Deadeye', nivel: 85 });
    g.perfil!.jogo!.pecas['Weapon 1'] = { raw: 'Rarity: RARE\nArco Teste\nWarmonger Bow\nItem Level: 80\nImplicits: 0\n+2 to Level of all Attack Skills', de: 'mao', quando: 0 };
    await g.poeSkills([{ en: 'Ice Shot', nivel: 10, qualidade: 0, suportes: [], conjunto: 0, de: 'mao' }]);
    await parada(g, () => g.estado().resumo?.conta?.nivel === 12);
    const l = [{ nome: 'Ice Shot', en: 'Ice Shot', suporte: false, certeza: 3, valores: { nivel: 20 }, suportes: [] }], dela = () => { const s = g.perfil!.jogo!.skills.find((x) => x.en === 'Ice Shot')!; return [s.nivel, s.exato]; };
    await Promise.all([g.aplicaSkills(l), new Promise((ok) => setTimeout(ok, 20)).then(() => g.aplicaSkills(l))]);
    await parada(g, () => !g.perfil!.skills.length);
    assert.deepEqual(dela(), [18, true], 'a tela mostra 20: 18 da gema e 2 do arco');
    await g.aplicaSkills(l); await parada(g, () => !g.perfil!.skills.length);
    assert.deepEqual(dela(), [18, true]);
    // a leitura veio antes da peça: vale o nível do jogo, e o bônus se separa quando a peça entra, sem somar duas vezes
    await g.aplicaSkills([{ ...l[0], valores: { nivel: 32 } }]); await parada(g, () => !g.perfil!.skills.length);
    const x32 = () => g.perfil!.jogo!.skills.find((x) => x.en === 'Ice Shot')!;
    assert.equal(g.estado().resumo!.conta!.nivel, 32); assert.equal(x32().total, 32);
    await g.calcula(); assert.equal(g.estado().resumo!.conta!.nivel, 32); assert.equal(x32().total, 32);
    await g.registra('Item Class: Amulets\nRarity: Rare\nTeste Dois\nCrimson Amulet\n--------\nItem Level: 82\n--------\n+11 to Level of all Projectile Skills', 'Amulet');
    await parada(g, () => g.estado().resumo?.conta?.nivel === 32 && !x32().total);
    assert.deepEqual(dela(), [19, true], 'o jogo mostra 32: 19 da gema, 2 do arco e 11 do amuleto');
    await g.calcula(); assert.equal(g.estado().resumo!.conta!.nivel, 32);
    delete g.perfil!.jogo!.pecas['Amulet']; await g.poeSkills(g.perfil!.jogo!.skills); await parada(g, () => g.estado().resumo?.conta?.nivel === 21);
    // guardada por uma versão antiga, com o +2 dentro: a gema 20 não cabe no nível 85, então vale a maior que cabe, e a Forja pede para conferir
    Object.assign(g.perfil!.jogo!.skills.find((x) => x.en === 'Ice Shot')!, { nivel: 20, de: 'foto', exato: undefined, suportes: ['Fork'] });
    await g.calcula(); assert.deepEqual(dela(), [19, undefined]); assert.equal(g.estado().resumo!.conta!.nivel, 21);
    assert.deepEqual(g.perfil!.jogo!.skills.find((x) => x.en === 'Ice Shot')!.suportes, ['Fork'], 'os suportes continuam');
  } finally { m.forEach((x) => x.desliga()); g.fecha(); rmSync(dir, { recursive: true, force: true }); }
});
test('o que trocar primeiro: todos os espaços em uso, a mesma conta para quem pede de novo, e a build volta inteira', async () => {
  const antes = f.estado().resumo!.conta!.dps, r = (await f.ordemTroca(null))!, conj = f.estado().resumo!.conta!.conjunto;
  assert.deepEqual(r.pecas.map((p) => p.slot).sort(), Object.keys(f.estado().resumo!.pecas).filter((s) => !reserva(s, conj)).sort());
  for (const p of r.pecas) { assert.ok(Number.isFinite(p.ganho)); if (p.vale) { assert.ok(p.linhas.length && !p.quebra); } }
  const k = r.pecas.filter((p) => p.vale); assert.ok(k.every((p, i) => !i || k[i - 1].perde.length < p.perde.length || k[i - 1].ganho >= p.ganho || p.perde.length));
  for (const x of r.runas) assert.ok(x.ganho >= 1);
  const bota = r.pecas.find((p) => p.slot === 'Boots'); assert.ok((bota?.medidas.movimento ?? 0) > -10, `a bota sugerida não perde o movimento, só o que passa do tier 30%: ${bota?.medidas.movimento}`);
  assert.deepEqual((await f.ordemTroca(null))!.pecas, r.pecas);
  const w = (await f.atual('Weapon 1')).raw!; assert.ok(Math.abs((await f.compara({ raw: w, slots: ['Weapon 1'] })).op[0].novo.dps - antes) < 1);
  console.log(k.map((p) => `${p.lugar} ${p.ganho.toFixed(1)}`).join(', '), '| runas', r.runas.length);
});
test('o atributo da peça e o geral têm o mesmo texto, e vale o que cai na base', async () => {
  // o site tem dois códigos para cada frase; com o errado, a pesquisa não acha a peça
  const ids = async (classe: string, base: string) => { const raw = `Item Class: ${classe}\nRarity: Rare\nPeca Teste\n${base}\n--------\nItem Level: 82\n--------\n+256 to Armour\n34% increased Armour`; return (await f.preco(raw)).linhas.map((l) => l.ids[0]); };
  assert.deepEqual(await ids('Body Armours', 'Utzaal Cuirass'), ['explicit.stat_3484657501', 'explicit.stat_1062208444']);
  assert.deepEqual(await ids('Amulets', 'Gold Amulet'), ['explicit.stat_809229260', 'explicit.stat_2866361420']);
});
test('a pesquisa de uma peça do site não gasta lugar com as runas dela', async () => {
  const raw = 'Item Class: Boots\nRarity: Rare\nPeca Teste\nTasalian Greaves\n--------\nItem Level: 83\n--------\n18% increased Armour, Evasion and Energy Shield\nBonded: +20 to maximum Life\nBonded: +20 to maximum Mana\n30% increased Movement Speed\n39% increased Armour\n15% increased Rarity of Items found\n+39% to Fire Resistance\n+42% to Lightning Resistance\n+114 to Stun Threshold';
  const { url, nome } = await f.linkDaPeca(raw), q = JSON.parse(gunzipSync(Buffer.from(url.split('/').pop()!, 'base64url')).toString()), g = q.stats[1];
  assert.equal(nome, 'Peca Teste');
  assert.deepEqual([...new Set(g.filters.map((x: { value: { min: number; max: number } }) => Math.round((x.value.min + x.value.max) / 2)))], [114, 42, 39, 15, 30], 'as de baixo primeiro: as runas vêm em cima');
  assert.equal(g.value.min, 5); assert.ok(g.filters.length <= 18);
  assert.deepEqual(q.filters.type_filters.filters.ilvl, { min: 83, max: 83 });
});
