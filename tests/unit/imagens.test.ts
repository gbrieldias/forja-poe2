import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { dica, doTexto, emparelha } from '../../shared/identidade';
import type { Peca } from '../../shared/tipos';
import { chave, monta, problema, resolve, type Catalogo, type Cru } from '../../main/src/imagens/catalogo';
import { Imagens, tipoDe } from '../../main/src/imagens/servico';
import { paginaDoMercado, parteDoMercado } from '../../main/src/windows/mercado';

const dados = path.resolve('dados'), cat = JSON.parse(readFileSync(path.join(dados, 'imagens.json'), 'utf8')) as Catalogo, dir = (p: string) => readdirSync(path.join(dados, 'pob/src/Data', p)).filter((f) => f.endsWith('.lua')).map((f) => [f.slice(0, -4), readFileSync(path.join(dados, 'pob/src/Data', p, f), 'utf8').replace(/\r/g, '')] as const);
const bases = dir('Bases').flatMap(([arq, t]) => [...t.matchAll(/\nitemBases\["([^"]+)"\] = \{\n\tname = "([^"]+)",\n\ttype = "([^"]+)"/g)].map((m) => ({ arq, id: m[1], nome: m[2], tipo: m[3] })));
const unicos = dir('Uniques').flatMap(([arq, t]) => [...t.matchAll(/\[\[\n([^\n]+)\n([^\n]+)\n([\s\S]*?)\]\]/g)].map((m) => ({ arq, nome: m[1], base: m[2] })));
/** Em que pasta do jogo mora o desenho de cada tipo de peça: pega imagem que existe, mas é de outra coisa. */
const PASTA: Record<string, RegExp> = {
  amulet: /Amulets|Talismans/i, axe: /Axes/i, belt: /Belts/i, body: /BodyArmours/i, boots: /Boots/i, bow: /Bows/i, claw: /Claws/i, crossbow: /Crossbow/i, dagger: /Daggers/i, flail: /Flails/i, flask: /Flasks|Charms/i, focus: /Foci|Focus|Shields|Quivers/i, gloves: /Gloves/i, helmet: /Helmets/i,
  jewel: /Jewels/i, mace: /Maces/i, quiver: /Quivers/i, ring: /Rings/i, sceptre: /Scepters/i, shield: /Shields|Bucklers/i, spear: /Spears/i, staff: /Staves|Staffs|Warstaves|Quarterstaves/i, sword: /Swords/i, talisman: /Talismans/i, traptool: /Trap/i, wand: /Wands/i,
};

test('toda base do Path of Building tem imagem, e da pasta certa', () => {
  assert.ok(bases.length > 900, String(bases.length));
  const sem = bases.filter((b) => !resolve(cat, { tipo: 'item', nome: 'Nome Sorteado', base: b.nome, rar: 'RARE' }));
  const fora = bases.filter((b) => { const a = resolve(cat, { tipo: 'item', nome: '', base: b.nome, rar: 'NORMAL' }); return a && PASTA[b.arq] && !PASTA[b.arq].test(a); }).map((b) => `${b.nome} (${b.arq}): ${resolve(cat, { tipo: 'item', nome: '', base: b.nome })}`);
  assert.deepEqual({ sem: sem.map((b) => b.arq + ': ' + b.nome), fora }, { sem: ['sword: Energy Blade One Handed', 'sword: Energy Blade Two Handed', 'sword: Keyblade'], fora: [] });
});
test('todo único do Path of Building tem imagem própria, da pasta certa', () => {
  const sem: string[] = [], fora: string[] = [];
  for (const u of unicos) { const a = resolve(cat, { tipo: 'item', nome: u.nome, base: u.base, rar: 'UNIQUE' }); if (!a) sem.push(`${u.arq}: ${u.nome}, ${u.base}`); else if (PASTA[u.arq] && !PASTA[u.arq].test(a)) fora.push(`${u.nome} (${u.arq}): ${a}`); }
  assert.deepEqual({ n: unicos.length > 300, sem, fora }, { n: true, sem: ['sceptre: Guiding Palm, Shrine Sceptre'], fora: [] });
});

const qual = (q: Parameters<typeof resolve>[1]) => resolve(cat, q)?.split('/').pop() ?? null;
test('raro e mágico usam a base; único usa o desenho dele; nome sorteado não atrapalha', () => {
  const anel = qual({ tipo: 'item', nome: 'Ruby Ring', rar: 'NORMAL' });
  assert.ok(anel);
  assert.equal(qual({ tipo: 'item', nome: 'Storm Coil', base: 'Ruby Ring', rar: 'RARE' }), anel);
  assert.equal(qual({ tipo: 'item', nome: 'Glowing Ruby Ring of the Fox', rar: 'MAGIC' }), anel);
  assert.equal(qual({ tipo: 'item', nome: 'Chober Chaber', base: 'Leaden Greathammer', rar: 'UNIQUE' }), 'ChoberChaber');
  assert.equal(qual({ tipo: 'item', nome: 'Único Que Não Existe', base: 'Ruby Ring', rar: 'UNIQUE' }), null, 'único desconhecido não aparece com o desenho da base');
  assert.equal(qual({ tipo: 'item', nome: 'Coisa Nova', base: 'Base Nova', rar: 'RARE' }), null);
});
test('variantes de um único: a certa ou nenhuma', () => {
  for (const [b, f] of [['Ruby', 'GrandSpectrum_Ruby'], ['Emerald', 'GrandSpectrum_Emerald'], ['Sapphire', 'GrandSpectrum_Sapphire']]) assert.equal(qual({ tipo: 'item', nome: 'Grand Spectrum', base: b, rar: 'UNIQUE' }), f);
  assert.equal(qual({ tipo: 'item', nome: 'Guiding Palm', base: 'Shrine Sceptre', rar: 'UNIQUE', dica: 'cold' }), 'GuidingPalmCold');
  assert.equal(qual({ tipo: 'item', nome: 'Guiding Palm', base: 'Shrine Sceptre', rar: 'UNIQUE' }), null);
});
test('gemas: habilidade e suporte de mesmo nome não se confundem', () => {
  const g = JSON.parse(readFileSync(path.join(dados, 'gemas.json'), 'utf8')) as Record<string, { sup: boolean }>;
  const sem = Object.entries(g).filter(([n, x]) => !resolve(cat, { tipo: 'gema', nome: n, sup: x.sup })).map(([n]) => n);
  assert.deepEqual(sem, ["Oisin's Oath", "Morrigan's Insight"]);
  assert.notEqual(qual({ tipo: 'gema', nome: 'Unleash', sup: true }), qual({ tipo: 'gema', nome: 'Unleash' }));
  assert.equal(qual({ tipo: 'gema', nome: "Xoph's Pyre", sup: true }), 'LineageXoph', 'linhagem usa o desenho da gema');
  for (const n of Object.keys(g)) assert.doesNotMatch(qual({ tipo: 'gema', nome: n, sup: g[n].sup }) ?? '', /^Blank/, n);
  for (const [n, x] of Object.entries(g)) if (x.sup && cat.gemas[chave(n)]?.s != null) assert.match(resolve(cat, { tipo: 'gema', nome: n, sup: true })!, /Support|SkillIcons/i);
});
test('moedas, passivas, classes e ascendências', () => {
  for (const n of ['Divine Orb', 'Exalted Orb', 'Chaos Orb', 'Regal Orb', 'Orb of Annulment', 'Mirror of Kalandra', "Greater Jeweller's Orb", 'Simulacrum']) assert.ok(qual({ tipo: 'item', nome: n }), n);
  assert.equal(new Set(['Divine Orb', 'Exalted Orb', 'Chaos Orb', 'Regal Orb'].map((n) => qual({ tipo: 'item', nome: n }))).size, 4);
  const arv = JSON.parse(readFileSync(path.join(dados, 'arvore.json'), 'utf8')) as { nos: { i: number; t: string; n: string }[]; classes: { nome: string; asc: { nome: string }[] }[] };
  const nos = arv.nos.filter((n) => ['chave', 'notavel'].includes(n.t)), tem = nos.filter((n) => resolve(cat, { tipo: 'passiva', nome: String(n.i) }));
  assert.ok(tem.length / nos.length > 0.98, `${tem.length} de ${nos.length}`);
  for (const c of arv.classes) for (const a of c.asc) assert.ok(resolve(cat, { tipo: 'classe', nome: a.nome }), a.nome);
});
test('catálogo novo incompleto ou estragado não toma o lugar do bom', () => {
  assert.equal(problema(cat, cat), '');
  const metade = structuredClone(cat); for (const k of Object.keys(metade.itens).slice(0, 2500)) delete metade.itens[k];
  assert.match(problema(metade, cat), /incompleto em itens/);
  assert.match(problema({ ...cat, a: ['x../../fora'] }, cat), /fora do esperado/);
  assert.match(problema({ ...cat, a: ['rArt/../../segredo', ...cat.a.slice(1)] }, cat), /fora do esperado/);
  assert.match(problema({ ...cat, itens: { ...cat.itens, x: [[999999, 'Ring']] } }, cat), /item sem arquivo/);
  assert.match(problema({} as Catalogo, cat), /fora do esperado/);
  const cru: Cru = { versao: '9', hoje: '2026-12-24', arquivos: ['Art/2DItems/A.webp', 'Art/2DItems/B.png'], bases: { 'M/x': { name: 'Tem', item_class: 'Ring', visual_identity: { dds_file: 'art/2ditems/a.dds' } }, 'M/y': { name: 'Não tem', item_class: 'Ring', visual_identity: { dds_file: 'Art/2DItems/C.dds' } } }, unicos: {}, gemas: {}, aMais: {}, passivas: {}, classes: {} };
  assert.deepEqual(Object.keys(monta(cru).itens), ['tem'], 'arquivo que o site não lista fica de fora');
});

const WEBP = Buffer.concat([Buffer.from('RIFF\x10\0\0\0WEBPVP8L', 'latin1'), Buffer.alloc(300)]);
const servico = (busca: (u: string) => Response | Promise<Response>, ligada = () => true) => { const usuario = mkdtempSync(path.join(tmpdir(), 'forja-img-')), vistas: string[] = []; return { usuario, vistas, s: new Imagens({ dados, usuario, ligada, busca: ((u: string) => { vistas.push(u); return Promise.resolve(busca(u)); }) as never }), fim: () => rmSync(usuario, { recursive: true, force: true }) }; };
const pede = (n: string, r = '') => new URL(`forja://app/arte-jogo/item?n=${encodeURIComponent(n)}&r=${r}`);
test('uma busca só para muitos pedidos, e da segunda vez vem do disco', async () => {
  const x = servico(async () => { await new Promise((r) => setTimeout(r, 20)); return new Response(WEBP); });
  const l = await Promise.all(Array.from({ length: 20 }, () => x.s.responde(pede('Divine Orb'))));
  assert.ok(l.every((r) => r.status === 200 && r.headers.get('content-type') === 'image/webp')); assert.equal(x.vistas.length, 1);
  assert.ok(x.vistas[0].startsWith('https://repoe-fork.github.io/poe2/Art/2DItems/Currency/'));
  await new Promise((r) => setTimeout(r, 60));
  const y = new Imagens({ dados, usuario: x.usuario, ligada: () => true, busca: () => { throw new Error('não devia buscar'); } });
  assert.equal((await y.responde(pede('Divine Orb'))).status, 200);
  assert.equal((await y.info()).guardadas, 1); assert.equal((await y.limpa()).guardadas, 0);
  x.fim();
});
test('no máximo seis buscas ao mesmo tempo', async () => {
  let agora = 0, pico = 0;
  const x = servico(async () => { pico = Math.max(pico, ++agora); await new Promise((r) => setTimeout(r, 5)); agora--; return new Response(WEBP); });
  await Promise.all(Object.keys(cat.itens).slice(0, 60).map((n) => x.s.responde(pede(n)))); assert.ok(pico <= 6 && pico > 1, String(pico)); x.fim();
});
test('página de erro com cara de imagem, 404, internet fora e item desconhecido viram "sem imagem"', async () => {
  const x = servico(() => new Response('<html>erro</html>', { headers: { 'content-type': 'image/webp' } }));
  assert.equal((await x.s.responde(pede('Divine Orb'))).status, 404); assert.equal((await x.s.info()).guardadas, 0);
  await x.s.responde(pede('Divine Orb')); assert.equal(x.vistas.length, 1, 'não insiste logo em seguida');
  assert.equal((await x.s.responde(pede('Coisa Que Não Existe'))).status, 404); assert.deepEqual((await x.s.info()).faltam, ['item | Coisa Que Não Existe']); x.fim();
  const z = servico(() => { throw new Error('sem internet'); }); assert.equal((await z.s.responde(pede('Exalted Orb'))).status, 404); z.fim();
  const d = servico(() => new Response(WEBP), () => false); assert.equal((await d.s.responde(pede('Exalted Orb'))).status, 404); assert.equal(d.vistas.length, 0, 'desligado não busca nada'); d.fim();
});
test('imagem guardada vence, arquivo estragado é buscado de novo, e sem internet a velha ainda serve', async () => {
  let ok = true; const x = servico(() => (ok ? new Response(WEBP) : new Response('', { status: 500 })));
  await x.s.responde(pede('Divine Orb')); await new Promise((r) => setTimeout(r, 60));
  const pasta = path.join(x.usuario, 'imagens'), f = path.join(pasta, readdirSync(pasta).find((y) => y.endsWith('.img'))!);
  const velho = new Date(Date.now() - 100 * 86_400_000); utimesSync(f, velho, velho); ok = false;
  assert.equal((await x.s.responde(pede('Divine Orb'))).status, 200); assert.equal(x.vistas.length, 2);
  writeFileSync(f, 'lixo'); ok = true; const y = new Imagens({ dados, usuario: x.usuario, ligada: () => true, busca: (async () => new Response(WEBP)) as never });
  assert.equal((await y.responde(pede('Divine Orb'))).status, 200); await new Promise((r) => setTimeout(r, 60)); assert.ok(tipoDe(readFileSync(f))); x.fim();
});
test('atualizar com resposta ruim deixa o catálogo como estava', async () => {
  const x = servico((u) => new Response(u.endsWith('.json') ? '{}' : 'PoE2 version 9.9')); await assert.rejects(x.s.atualiza(), /continua valendo/); assert.equal(existsSync(path.join(x.usuario, 'imagens/catalogo.json')), false); assert.equal((await x.s.info()).gerado, cat.gerado); x.fim();
});
test('janela do mercado: só o site do jogo, a entrada pela Steam e a verificação dele', () => {
  for (const u of ['https://pathofexile2.com/trade/search/poe2/Standard/x', 'https://www.pathofexile.com/login', 'https://br.pathofexile.com/', 'https://steamcommunity.com/openid/login', 'https://challenges.cloudflare.com/x']) assert.ok(paginaDoMercado(u), u);
  for (const u of ['http://pathofexile2.com/', 'https://pathofexile2.com.mal.com/', 'https://malpathofexile2.com/', 'https://a@pathofexile2.com/', 'https://pathofexile2.com:8443/', 'file:///c:/x', 'https://google.com/', 'https://pathofexile.com.br/']) assert.ok(!paginaDoMercado(u), u);
  // a verificação da Cloudflare pede subdomínios próprios: barrados, ela nunca termina
  assert.ok(parteDoMercado('https://brunhild.challenges.cloudflare.com/cdn-cgi/x')); assert.ok(!parteDoMercado('https://challenges.cloudflare.com.mal.net/x'));
  assert.ok(parteDoMercado('https://web.poecdn.com/x.png')); assert.ok(!parteDoMercado('https://www.google-analytics.com/x')); assert.ok(!parteDoMercado('https://poecdn.com.mal.net/x'));
});

test('o texto guardado de uma peça diz quem ela é', () => {
  assert.deepEqual(doTexto('Rarity: RARE\nKraken Thirst\nGreatsword\nQuality: 20'), { nome: 'Kraken Thirst', base: 'Greatsword', rar: 'RARE' });
  assert.deepEqual(doTexto('Item Class: Belts\r\nRarity: Unique\r\nHeadhunter\r\nHeavy Belt\r\n--------'), { nome: 'Headhunter', base: 'Heavy Belt', rar: 'UNIQUE' });
  assert.deepEqual(doTexto('Rarity: MAGIC\nPotent Life Flask'), { nome: 'Potent Life Flask', base: 'Potent Life Flask', rar: 'MAGIC' });
  assert.equal(doTexto('nada'), null); assert.equal(doTexto('Rarity: RARE'), null);
});
test('sala do templo: só as que existem têm imagem', () => {
  const c = { a: [] } as never;
  assert.equal(resolve(c, { tipo: 'sala', nome: 'smithy' }), 'pArt/2DArt/UIImages/InGame/Incursion2/RoomIcons/IconSmithy');
  assert.deepEqual([resolve(c, { tipo: 'sala', nome: 'constructor' }), resolve(c, { tipo: 'sala', nome: '../x' })], [null, null]);
});
test('a dica de elemento só vale quando o único cita um elemento só', () => {
  const p = (...linhas: string[]) => ({ nome: 'X', rar: 'UNIQUE', linhas: linhas.map((t) => ({ t, k: '' })) as never });
  assert.equal(dica(p('+20% to Fire Resistance', 'Adds 1 to 2 Fire Damage')), 'fire'); assert.equal(dica(p('+20% to Fire Resistance', '+20% to Cold Resistance')), ''); assert.equal(dica({ ...p('Fire'), rar: 'RARE' }), '');
});
test('lado a lado: os iguais se casam primeiro, e só depois os do mesmo tipo com outro número', () => {
  const pc = (...t: [string, string][]) => ({ linhas: t.map(([k, x]) => ({ k, t: x })) }) as unknown as Peca;
  const r = emparelha(pc(['runa', '36% increased Physical Damage'], ['ex', '46% increased Physical Damage'], ['ex', '+4 to Level'], ['ex', '20% reduced Attack Speed'], ['ex', 'só aqui']), pc(['ex', '36% increased Physical Damage'], ['ex', '171% increased Physical Damage'], ['ex', '10% reduced Attack Speed'], ['ex', '+3 to Level'], ['ex', '+31 to Strength']));
  assert.deepEqual(r.b.map((x) => [x.l.t, x.p]), [['36% increased Physical Damage', 'igual'], ['171% increased Physical Damage', 'sobe'], ['+3 to Level', 'desce'], ['10% reduced Attack Speed', 'muda'], ['+31 to Strength', 'unica']]);
  assert.deepEqual(r.a.map((x) => x.p), ['igual', 'igual', 'igual', 'igual', 'unica']);
  assert.deepEqual(emparelha(null, pc(['ex', 'a'])).b.map((x) => x.p), ['unica']);
});
