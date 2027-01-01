import { codigo } from '../../main/src/shortcuts/filtro';
import assert from 'node:assert/strict';
import path from 'node:path';
import { before, test } from 'node:test';
import { reconhece } from '../../main/src/builds/fontes';
import { passivas } from '../../main/src/builds/maxroll';
import { linhaNivel, nomeValido } from '../../main/src/client-log/registro-jogo';
import { codifica, comConjunto, comFase, conjuntos, decodifica, leBuild } from '../../main/src/pob/build-xml';
import { entre, escalaTela, num, pct, sinal, tom } from '../../renderer/src/app/core/formato';
import { abreGemas, nivelDaGema } from '../../main/src/pob/gemas';
import { gunzipSync } from 'node:zlib';
import { cotacoes, escolheUnico, precosDaTela } from '../../main/src/prices/mercado';
import { noPainelDoJogo } from '../../main/src/overlay/arvore';
import { abreAtributos, linhasDaPeca, linhasDeBusca, semFiltro } from '../../main/src/trade/atributos';
import { guardaOrigens, origensDe } from '../../main/src/trade/origens';
import { leSomas, parecidos, propsDaPeca, soEsta, somaPontos } from '../../main/src/trade/busca';
import type { FiltroBusca } from '../../shared/tipos';
import { siteLiberado } from '../../shared/constantes';
import { diferencas } from '../../shared/diferencas';
import { medida, MEDIDAS, OBJETIVOS, pontos, variacoes, sacrifica } from '../../shared/objetivos';
import { julga } from '../../shared/veredito';
import { quebrado, semAtributo } from '../../shared/desliga';
import { impacto, jaDitoNoImpacto } from '../../shared/impacto';
import { abreCategorias, categoria, marca } from '../../main/src/trade/categorias';
import { PASSOS } from '../../main/src/builds/passos';
import type { Conta, LinhaBusca, MinimosResist, Objetivo, Peca } from '../../shared/tipos';
import { faseDoNivel, pistas } from '../../shared/fases';
import { arrumaTecla, repetidas } from '../../shared/teclas';
import { ehPedido, limpaAjustes, valida } from '../../shared/validadores';

before(() => { abreGemas(path.resolve('dados')); abreAtributos(path.resolve('dados')); abreCategorias(path.resolve('dados')); });
const FILTRO: FiltroBusca = { props: [], linhas: [], categoria: 'weapon.twosword', base: '', raridade: 'rare', nome: '', numeros: [], identificado: '', corrupted: 'nao', mirrored: '', sanctified: '', venda: 'securable', moeda: '', desde: '' };
const leLink = (u: string) => JSON.parse(gunzipSync(Buffer.from(u.split('/').pop()!, 'base64url')).toString()) as { stats: { type: string; filters: unknown[]; value?: { min: number } }[]; filters: Record<string, { filters: Record<string, unknown> }> };
const XML = `<?xml version="1.0"?><PathOfBuilding2><Build level="40" className="Warrior" ascendClassName="None" mainSocketGroup="1"/>
<Skills activeSkillSet="2"><SkillSet id="1" title="1-20"><Skill enabled="true"><Gem nameSpec="Boneshatter" level="5" quality="0" enabled="true"/></Skill></SkillSet>
<SkillSet id="2" title="Level 40+"><Skill enabled="true"><Gem nameSpec="Boneshatter" level="12" quality="0" enabled="true"/><Gem nameSpec="Brutality I" gemId="Metadata/Items/Gems/SupportGemBrutality" level="1" enabled="true"/></Skill></SkillSet></Skills>
<Tree activeSpec="2"><Spec title="1-20" treeVersion="1_0" classId="1" ascendClassId="0" nodes="1,2,3"/><Spec title="Level 40+" treeVersion="1_0" classId="1" ascendClassId="0" nodes="2,3,4,5"/></Tree>
<Items activeItemSet="1"><Item id="1">Rarity: RARE
Nome
Broadhelm
Implicits: 0
{range:0.5}+(10-20) to maximum Life</Item><ItemSet id="1"><Slot name="Helmet" itemId="1"/></ItemSet></Items><Notes>oi ^1cor</Notes></PathOfBuilding2>`;

test('código vai e volta, e lixo é recusado', () => {
  assert.equal(decodifica(codifica(XML)), XML);
  assert.throws(() => decodifica('isto não é código'), /não é do Path of Building/);
  assert.throws(() => decodifica(codifica('<PathOfBuilding></PathOfBuilding>')), /Exile 1/);
  assert.throws(() => decodifica(codifica('<PathOfBuilding2>' + ' '.repeat(9_000_000))));
});
test('lê fases, peças e notas do Path of Building', () => {
  const b = leBuild(XML);
  assert.deepEqual(b.fases.map((f) => [f.titulo, f.nivel, f.passivas?.nos.length]), [['1-20', 1, 3], ['Level 40+', 40, 4]]);
  assert.equal(b.ativa.grupos[0].gemas[0].nivel, 12);
  assert.equal(b.ativa.pecas[0].linhas[0], '+15 to maximum Life');
  assert.equal(b.notas, 'oi cor');
  assert.equal(leBuild(comFase(XML, 0)).ativa.grupos[0].gemas[0].nivel, 5);
});
test('diferenças entre duas fases', () => {
  const [a, b] = leBuild(XML).fases, d = diferencas(a, b, null, 20);
  assert.deepEqual(d.passivas, { igual: [2, 3], falta: [4, 5], sobra: [1] });
  assert.equal(d.gemasFaltando, 1);
  assert.ok(d.prioridades.some((p) => p.tipo === 'nivel'));
});
test('texto malicioso não trava a leitura', () => {
  const t = Date.now();
  leBuild('<PathOfBuilding2>' + '<Skills '.repeat(60_000) + '</PathOfBuilding2>');
  assert.ok(Date.now() - t < 1500, String(Date.now() - t));
});
test('nível escrito no título', () => {
  assert.deepEqual(pistas('Act 2 (15-24)'), { nivel: 15, ato: 2 });
  assert.deepEqual(pistas('Nível 65+'), { nivel: 65, ato: null });
  assert.deepEqual(pistas('Endgame'), { nivel: null, ato: null });
  assert.equal(faseDoNivel([{ nivel: 1 }, { nivel: 40 }, { nivel: null }], 50), 1);
  assert.equal(faseDoNivel([{ nivel: null }], 50), null);
});
test('links conhecidos', () => {
  assert.deepEqual(reconhece('https://poe.ninja/poe2/builds/liga/character/conta-1/Nome?x=1'), { tipo: 'ninja', conta: 'conta-1', liga: 'liga', personagem: 'Nome', url: 'https://poe.ninja/poe2/builds/liga/character/conta-1/Nome?x=1' });
  assert.equal((reconhece('pobb.in/AbC') as { url: string }).url, 'https://pobb.in/pob/AbC');
  assert.equal((reconhece('https://mobalytics.gg/poe-2/builds/x-y?a=activeVariantId%2C8') as { fase: string }).fase, '8');
  assert.equal(reconhece('https://maxroll.gg/poe2/planner/ab12').tipo, 'maxroll');
  assert.throws(() => reconhece('https://exemplo.com/abc'), /Link não reconhecido/);
});
test('só abre sites da lista', () => {
  assert.ok(siteLiberado('https://www.pathofexile.com/trade2/search/poe2/Standard/x'));
  for (const u of ['http://poe.ninja/', 'https://poe.ninja.mal.com/', 'https://a:b@poe.ninja/', 'file:///c:/x', 'javascript:1', 'https://poe.ninja:8080/']) assert.ok(!siteLiberado(u), u);
});
test('teclas', () => {
  assert.equal(arrumaTecla('shift + CTRL+c'), 'Ctrl+Shift+C');
  assert.equal(arrumaTecla('f8'), 'F8');
  for (const t of ['A', 'Shift+A', 'Ctrl+C', 'Alt+F4', 'Ctrl', 'Ctrl+A+B']) assert.equal(arrumaTecla(t), null, t);
  assert.deepEqual(repetidas({ a: 'F1', b: 'F1', c: 'F2', d: '' }), ['a', 'b']);
});
test('pedidos das telas são conferidos', () => {
  assert.ok(ehPedido('estado') && !ehPedido('constructor') && !ehPedido('__proto__'));
  assert.throws(() => valida('build.veste', { slot: 'Bolso', raw: 'x' }));
  assert.throws(() => valida('ajustes.muda', { teclas: { build: 'Ctrl+C' } }));
  assert.throws(() => valida('melhora.analisa', { slot: 'Bolso', nivel: 90, completa: false }));
  assert.deepEqual(valida('ajustes.muda', { painel: true, intruso: 1 }), { painel: true });
  assert.deepEqual(limpaAjustes({ painel: 'sim', copia: true, liga: 5 }), { copia: true });
});
test('registro do jogo: só linha de nível, nunca bate-papo', () => {
  assert.deepEqual(linhaNivel('2026/12/24 10:00:00 1 a [INFO Client 1] : Fulano (Duelist) is now level 88'), { personagem: 'Fulano', classe: 'Duelist', nivel: 88 });
  assert.equal(linhaNivel('2026/12/24 10:00:00 1 a [INFO Client 1] #Outro: Fulano (Duelist) is now level 88'), null);
  assert.ok(nomeValido('C:\\Jogos\\PoE2\\logs\\Client.txt') && !nomeValido('\\\\pc\\x\\Client.txt') && !nomeValido('C:\\x\\senhas.txt'));
});
test('cotação relativa ao divine, qualquer que seja a moeda de base', () => {
  const a = cotacoes({ lines: [{ id: 'divine', primaryValue: 200 }, { id: 'exalted', primaryValue: 1 }], items: [{ id: 'exalted', name: 'Exalted Orb' }] }), b = cotacoes({ lines: [{ id: 'divine', primaryValue: 1 }, { id: 'exalted', primaryValue: 0.005 }] });
  assert.equal(a.porDivine['exalted'], 200);
  assert.ok(Math.abs(b.porDivine['exalted'] - 200) < 1e-9);
  assert.deepEqual(cotacoes({ lines: [{ id: 'exalted', primaryValue: 1 }] }).porDivine, {});
});
test('histórico do Maxroll põe e tira passivas', () => {
  assert.deepEqual(passivas({ history: [{ add: [1, 2, { id: 3, set: 1 }] }, { remove: [2] }] }, '1_0', 1, 1)!.nos, [1, 3]);
});
test('a busca vai no formato que o site novo lê: só a consulta, sem "sort" e sem "="', () => {
  for (const u of [parecidos('Fate of the Vaal', { ...FILTRO, linhas: [{ ids: ['explicit.stat_123'], min: 41, max: null }] }), parecidos('Standard', { ...FILTRO, nome: 'Goregirdle', base: 'Plate Belt', raridade: 'unique' })]) {
    const m = /^https:\/\/pathofexile2\.com\/trade\/search\/poe2\/([^/]+)\/([\w-]+)$/.exec(u);
    assert.ok(m, u);
    const q = JSON.parse(gunzipSync(Buffer.from(m[2], 'base64url')).toString()) as Record<string, unknown>;
    assert.ok(q['stats'] && !q['query'] && !q['sort']);
    assert.ok(siteLiberado(u));
  }
});
test('preço médio do único: a base certa primeiro, as outras junto', () => {
  const l = { core: { primary: 'divine' }, lines: [{ name: 'A', baseType: 'Long', primaryValue: 0.02, listingCount: 1592, corrupted: false }, { name: 'A', baseType: 'Runeforged Long', primaryValue: 0.6, listingCount: 58, corrupted: false }, { name: 'B', baseType: 'Long', primaryValue: 9 }] };
  const m = escolheUnico(l, 'A', 'Runeforged Long', false)!;
  assert.deepEqual([m.divine, m.exata, m.outras.length], [0.6, true, 1]);
  assert.equal(escolheUnico(l, 'A', 'Outra', false)!.exata, false);
  assert.equal(escolheUnico(l, 'C', 'Long', false), null);
  assert.equal(escolheUnico({ core: { primary: 'exalted', rates: { divine: 0.005 } }, lines: [{ name: 'A', baseType: 'x', primaryValue: 200 }] }, 'A', 'x', false)!.divine, 1);
});
test('preços da tela: valor do meio, sem contar a conversa', () => {
  const m = { liga: '', ligas: [], quando: 0, porDivine: { divine: 1, exalted: 300 }, nomes: { divine: 'Divine Orb', exalted: 'Exalted Orb' } };
  const r = precosDaTela(['Viper Song', '2× Divine Orb', '30 Exalted Orb', '1x Divine Orb', '[12:48] $Fulano: WTS 8 Divine Orb', 'Divine Orb', '5 Divine Orb'], m)!;
  assert.deepEqual([r.vistos.length, r.mediana, r.vistos[0].divine], [4, 1.5, 0.1]);
  assert.equal(precosDaTela(['1x Divine Orb'], m), null);
});
test('números da peça viram filtros do site', () => {
  const p = propsDaPeca({ arma: { aps: 1.56, crit: 5, dps: 537.4, edps: 135.7, pdps: 401.7 }, linhas: [{ t: '+30% to Fire and Cold Resistances', pt: '', k: 'explicito' }, { t: '+17% to Chaos Resistance', pt: '', k: 'explicito' }, { t: '+92 to maximum Life', pt: '', k: 'explicito' }, { t: '92% increased Damage', pt: '', k: 'explicito' }] });
  assert.deepEqual(p.map((x) => [x.id, x.valor]), [['dps', 537.4], ['edps', 135.7], ['pdps', 401.7], ['aps', 1.56], ['crit', 5], ['pseudo_total_life', 92], ['pseudo_total_elemental_resistance', 60], ['pseudo_total_chaos_resistance', 17]]);
  const q = leLink(parecidos('S', { ...FILTRO, props: [{ id: 'pdps', min: 361, max: null }, { id: 'pseudo_total_life', min: 80, max: 120 }] }));
  assert.deepEqual(q.filters['equipment_filters'], { filters: { pdps: { min: 361 } } });
  assert.deepEqual(q.stats, [{ type: 'and', filters: [{ id: 'pseudo.pseudo_total_life', value: { min: 80, max: 120 }, disabled: false }] }]);
});
test('o link usa a compactação que o site abre: um bloco só, de tabela fixa', () => {
  const linhas = Array.from({ length: 12 }, (_, i) => ({ ids: [`explicit.stat_${4000000 + i * 7919}`, `desecrated.stat_${4000000 + i * 7919}`], min: i * 3.3, max: null }));
  const b = Buffer.from(parecidos('S', { ...FILTRO, linhas }).split('/').pop()!, 'base64url');
  assert.deepEqual([...b.subarray(0, 10)], [0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 0xff]);
  assert.equal(b[10] & 7, 0b011, 'último bloco, tabela fixa');
});
test('atributo que existe em mais de um tipo aceita qualquer um deles', () => {
  const q = leLink(parecidos('S', { ...FILTRO, linhas: [{ ids: ['crafted.stat_1', 'explicit.stat_1'], min: 5, max: null }, { ids: ['rune.stat_2'], min: null, max: null }], base: 'Greatsword' }));
  assert.deepEqual(q.stats.map((g) => [g.type, g.filters.length]), [['and', 1], ['count', 2]]);
  assert.ok(!('category' in q.filters['type_filters'].filters));
  assert.deepEqual(q.filters['misc_filters'].filters, { corrupted: { option: 'false' } });
});
test('cada prefixo ou sufixo a mais entra no mesmo grupo: a pesquisa não cresce em grupos', () => {
  const linha = (n: number) => ({ ids: [`explicit.stat_${n}`, `fractured.stat_${n}`, `desecrated.stat_${n}`, `crafted.stat_${n}`], min: n, max: null });
  for (const quantas of [1, 2, 4, 6]) {
    const q = leLink(parecidos('S', { ...FILTRO, linhas: Array.from({ length: quantas }, (_, i) => linha(i + 1)) }));
    assert.deepEqual(q.stats.map((g) => [g.type, (g as { value?: { min?: number } }).value?.min, g.filters.length]), [['and', undefined, 0], ['count', quantas, quantas * 4]]);
  }
  // com filtros demais, só o primeiro tipo de cada um, e sem grupo
  assert.deepEqual(leLink(parecidos('S', { ...FILTRO, linhas: Array.from({ length: 8 }, (_, i) => linha(i + 1)) })).stats.map((g) => [g.type, g.filters.length]), [['and', 8]]);
});
test('mínimo e máximo gastam mais do limite do site do que só o mínimo', () => {
  const linhas = (max: number | null) => Array.from({ length: 7 }, (_, i) => ({ ids: ['explicit', 'fractured', 'desecrated', 'crafted'].map((x) => `${x}.stat_${i}`), min: 1, max }));
  assert.equal(leLink(parecidos('S', { ...FILTRO, linhas: linhas(null) })).stats[1].filters.length, 28);
  assert.deepEqual(leLink(parecidos('S', { ...FILTRO, linhas: linhas(9) })).stats.map((g) => [g.type, g.filters.length]), [['and', 7]]);
});
test('linhas do item viram atributos do site, com a origem que o jogo escreve', () => {
  const l = (t: string, k: 'explicito' | 'runa' = 'explicito') => ({ t, pt: t, k });
  const r = linhasDeBusca([l('36% increased Physical Damage', 'runa'), l('46% increased Physical Damage'), l('Adds 45 to 77 Cold Damage'), l('Leeches 5.56% of Physical Damage as Mana'), l('Frase que não existe 3')], [], '36% increased Physical Damage (rune)\n46(40-49)% increased Physical Damage\nLeeches 5.56(5-5.9)% of Physical Damage as Mana (desecrated)');
  assert.deepEqual(r.slice(0, 2).map((x) => [x.origem, x.ids[0].split('.')[0], x.valor]), [['rune', 'rune', 36], ['', 'explicit', 46]]);
  assert.equal(r.find((x) => x.t.startsWith('Leeches'))?.ids[0].split('.')[0], 'desecrated');
  assert.ok(!r.some((x) => x.t.startsWith('Frase')));
});
test('nenhuma linha do item some dos filtros', () => {
  const l = (t: string) => ({ t, pt: t, k: 'explicito' as const });
  const linhas = [l('Grants Skill: Level 18 Impaling Blade'), l('Ambushing Hits with this weapon inflict Bleeding'), l('Trigger Impaling Blade when you Heavy Stun an enemy'), l('90% increased Physical Damage')];
  const busca = linhasDeBusca(linhas, [], '');
  // a chance cheia é escrita sem número; o site a procura como 100%, e só como implícito
  const sangra = busca.find((x) => x.t.startsWith('Ambushing'));
  assert.deepEqual([sangra?.valor, sangra?.ids], [100, ['implicit.stat_1811733220']]);
  // a habilidade concedida tem filtro próprio, com o nível
  assert.deepEqual([busca[0].valor, busca[0].ids], [18, ['skill.triggered_impaling_blade_on_stun']]);
  const link = parecidos('S', { ...FILTRO, linhas: [{ ids: busca[0].ids, min: 18, max: null }] });
  assert.ok(JSON.stringify(leLink(link).stats).includes('skill.triggered_impaling_blade_on_stun'));
  const pede = (id: string) => valida('preco.link', { filtro: { ...FILTRO, linhas: [{ ids: [id], min: 18, max: null }] } });
  assert.deepEqual((pede(busca[0].ids[0]) as { filtro: { linhas: unknown[] } }).filtro.linhas, [{ ids: busca[0].ids, min: 18, max: null }]);
  assert.throws(() => pede('skill.<x>'));
  // normal ou fraturado, os dois juntos
  assert.deepEqual(busca.find((x) => x.t.startsWith('Trigger'))?.ids, ['explicit.stat_3566888924', 'fractured.stat_3566888924']);
  const falta = ['CHAOS DAMAGE: 144-236', 'FORGED BY THE BETRAYAL OF ALDUR'];
  assert.deepEqual(semFiltro(linhas, busca, falta, false), ['FORGED BY THE BETRAYAL OF ALDUR']);
  assert.deepEqual(semFiltro([], [], ['Uma história do item', 'Algo com 3 cargas'], true), ['Algo com 3 cargas']);
});
test('Corrupted Blood dos golpes de emboscada usa o filtro "are Corrupting" do site, com o valor da linha', () => {
  const l = (t: string) => ({ t, pt: t, k: 'explicito' as const });
  const linhas = [l('Ambushing Hits with this Weapon inflict Corrupted Blood on'), l('Hit equal to 30% of Damage dealt'), l('Ambushing Hits inflict Corrupted Blood equal to 40% of Damage'), l('Ambushing Hits are Corrupting')];
  const busca = linhasDeBusca(linhas.slice(0, 3), [], '');
  assert.deepEqual(busca.map((x) => [x.ids, x.valor]), [[['implicit.stat_435806025'], 30], [['explicit.stat_2530234429', 'fractured.stat_2530234429'], 40]]);
  assert.deepEqual(semFiltro(linhas.slice(0, 3), busca, [], false), []);
  assert.deepEqual(linhasDeBusca([linhas[3]], [], '')[0].ids, ['explicit.stat_2530234429', 'fractured.stat_2530234429']);
});
test('peça única em outro conjunto de armas não é peça que falta', () => {
  const p = (slot: string, nome: string, rar = 'UNIQUE', base = nome) => ({ slot, nome, rar, base, basePt: base, linhas: [], pt: [], runas: 0 });
  const f = (...pecas: ReturnType<typeof p>[]) => ({ ...leBuild(XML).ativa, pecas });
  const d = diferencas(f(p('Weapon 1', 'x', 'RARE', 'Greatsword'), p('Weapon 1 Swap', 'Greentusk'), p('Ring 1', 'y', 'RARE', 'Ruby Ring')), f(p('Weapon 1 Set 3', 'Greentusk'), p('Weapon 2', 'Outra'), p('Ring 2', 'z', 'RARE', 'Ruby Ring')), null, 80);
  assert.deepEqual(d.pecas.map((x) => [x.igual, x.onde]), [[true, 'Weapon 1 Swap'], [false, ''], [true, 'Ring 1']]);
  assert.deepEqual(d.unicasFaltando.map((x) => x.nome), ['Outra']);
});
test('arrastar pelos painéis do jogo não mexe no desenho', () => {
  assert.deepEqual([[1200, 700], [2500, 300], [200, 1300], [2400, 1400], [1300, 1400]].map(([x, y]) => noPainelDoJogo(x, y, 2560, 1440)), [false, true, true, true, false]);
});
test('conjuntos salvos na build: lista e troca só o pedido', () => {
  assert.deepEqual(conjuntos(XML).gemas.map((x) => x.ativo), [false, true]);
  const y = comConjunto(XML, 'gemas', 0);
  assert.deepEqual(conjuntos(y).gemas.map((x) => x.ativo), [true, false]);
  assert.deepEqual(conjuntos(y).pecas, conjuntos(XML).pecas);
  assert.equal(leBuild(y).ativa.grupos[0].gemas[0].nivel, 5);
});
test('número que não existe nunca vira NaN na tela', () => {
  for (const v of [NaN, Infinity, -Infinity, null, undefined]) for (const f of [num, sinal, pct]) assert.equal(f(v), 'sem dado');
  assert.equal(tom(NaN), 'fraco');
  assert.equal(sinal(-0.01), '0');
  assert.deepEqual([entre('', 1, 9, 5), entre('abc', 1, 9, 5), entre('-3', 1, 9, 5), entre('99', 1, 9, 5), entre('2.5', 1, 9, 5)], [5, 5, 1, 9, 2.5]);
  assert.deepEqual([3840, 2560, 1920, 1366].map(escalaTela), [1.5, 1.15, 1, 1]);
});

// ---------- objetivos, veredito e categorias: nada aqui pode depender de uma classe ou habilidade ----------
const conta = (dps: number, ficha: Record<string, number> = {}, of: Record<string, number> = {}, outras?: Record<string, number>): Conta => ({ skill: 'X', dps, modo: 'dps', ficha: { Life: 1000, TotalEHP: 5000, FireResist: 75, ColdResist: 75, LightningResist: 75, ...ficha }, of, tipos: {}, nivel: 20, suportes: 5, ...(outras ? { outras } : {}) }) as unknown as Conta;
const REGUA = { excelente: 15, significativo: 7, upgrade: 2, marginal: 0.5, res_min: 75 };
const quer = (pesos: Objetivo['pesos'], minimos: Objetivo['minimos'] = {}): Objetivo => ({ id: 'proprio', pesos, minimos });
const ju = (a: Conta, n: Conta, objetivo: Objetivo, resist?: MinimosResist) => julga(a, n, { nivelItem: 1, nivelPersonagem: 90, perde: [], regua: REGUA, objetivo, resist });
test('perder dano não é piora quando o objetivo é outro', () => {
  const a = conta(1000), n = conta(900, { TotalEHP: 6000 });
  assert.equal(ju(a, n, quer({ dps: 1 })).selo, 'DowngradeSignificativo');
  assert.equal(ju(a, n, quer({ ehp: 1 })).selo, 'Excelente');
  assert.equal(ju(a, n, quer({ dps: 1, ehp: 1 })).selo, 'Upgrade');
  assert.equal(ju(a, conta(1000, { EffectiveLootRarityMod: 1.2 }), quer({ raridade: 1 })).pontos.toFixed(1), '20.0');
});
test('mínimo exigido reprova mesmo com ganho, e só avisa quando já faltava', () => {
  const o = quer({ dps: 1 }, { fogo: 75, vida: 900 }), a = conta(1000);
  const v = ju(a, conta(1500, { FireResist: 60 }), o);
  assert.equal(v.selo, 'Minimo');
  assert.ok(v.quebra.some((x) => x.includes('75%')));
  assert.equal(ju(conta(1000, { FireResist: 60 }), conta(1500, { FireResist: 60 }), o).selo, 'Excelente');
});
test('derrubar resistência abaixo de 75% reprova, por mais dano que a peça dê', () => {
  const o = quer({ dps: 1 }), v = ju(conta(1000), conta(2000, { ColdResist: 74 }), o);
  assert.deepEqual([v.selo, v.nome, v.resist, v.quebra.length], ['Minimo', 'Derruba resistência', true, 1]);
  // sobra acima do mínimo pode ser gasta, quem já estava abaixo só não pode piorar, e o caos fica fora da regra
  assert.equal(ju(conta(1000, { FireResist: 80 }), conta(2000, { FireResist: 75 }), o).selo, 'Excelente');
  assert.equal(ju(conta(1000, { FireResist: 40 }), conta(2000, { FireResist: 41 }), o).selo, 'Excelente');
  assert.equal(ju(conta(1000, { FireResist: 40 }), conta(2000, { FireResist: 39 }), o).selo, 'Minimo');
  assert.equal(ju(conta(1000, { ChaosResist: 69 }), conta(2000, { ChaosResist: 0 }), o).selo, 'Excelente');
  // o mesmo mínimo pedido no objetivo não vira dois avisos
  assert.equal(ju(conta(1000), conta(2000, { FireResist: 60 }), quer({ dps: 1 }, { fogo: 75 })).quebra.length, 1);
});
test('mínimos de resistência escolhidos na build: cada elemento por si, e o caos quando marcado', () => {
  const o = quer({ dps: 1 }), a = conta(1000, { ChaosResist: 69 }), so = (m: Partial<MinimosResist>): MinimosResist => ({ fire: null, cold: null, lightning: null, chaos: null, ...m });
  // desmarcado não reprova, mas a queda aparece
  const livre = ju(a, conta(2000, { FireResist: 40, ChaosResist: 69 }), o, so({}));
  assert.equal(livre.selo, 'Excelente'); assert.ok(livre.alertas.some((x) => x.includes('fogo cai de 75% para 40%')));
  assert.ok(ju(a, conta(2000, { ChaosResist: 50 }), o).alertas.some((x) => x.includes('caos cai de 69% para 50%')));
  assert.equal(ju(a, conta(2000, { ChaosResist: 68 }), o, so({ chaos: 69 })).selo, 'Minimo');
  assert.equal(ju(a, conta(2000, { ChaosResist: 69 }), o, so({ chaos: 69 })).selo, 'Excelente');
  assert.equal(ju(a, conta(2000, { ChaosResist: 61 }), o, so({ chaos: 60 })).selo, 'Excelente');
  assert.equal(ju(a, conta(2000, { ColdResist: 60, ChaosResist: 69 }), o, so({ cold: 60, fire: 75 })).selo, 'Excelente');
});
test('build sem dano ainda compara defesas', () => {
  assert.equal(ju(conta(0), conta(0, { TotalEHP: 5600 }), quer({ ehp: 1 })).selo, 'Significativo');
  assert.equal(ju(conta(0), conta(0, { TotalEHP: 5600 }), quer({ dps: 1 })).selo, 'SemDados');
});
test('objetivos combinados são a média com peso, e as outras habilidades contam', () => {
  const v = variacoes(conta(100, {}, {}, { a: 100, b: 50 }), conta(110, {}, {}, { a: 100, b: 100 }));
  assert.deepEqual([v.dps, v.outras], [10, 50]);
  assert.equal(pontos(v, quer({ dps: 3, outras: 1 })), 20);
  for (const o of OBJETIVOS) for (const k of Object.keys(o.pesos)) assert.ok(medida(k as (typeof MEDIDAS)[number]['id']), o.id + k);
});
test('nenhuma regra cita habilidade, classe ou tipo de arma', () => {
  assert.ok(new Set(OBJETIVOS.map((o) => o.id)).size === OBJETIVOS.length);
  // a lista de aumentos cobre os tipos de dano por igual
  for (const t of ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos', 'Spell', 'Attack', 'Minion', 'Totem', 'over Time', 'Bleeding', 'Poison', 'Ignite']) assert.ok(PASSOS.some((p) => p.includes(t)), t);
  assert.ok(!PASSOS.some((p) => /Melee|Sword|Bow|Eviscerate/.test(p)));
});
const linha = (t: string, tier: number, de: number, marcas: string[], origem: LinhaBusca['origem'] = ''): LinhaBusca => ({ id: '1', t, pt: t, valor: 1, origem, ids: ['explicit.stat_1'], marca: false, faixa: { tier, de, tipo: 'Prefix', r: [], marcas } });
const peca = (classe: string, mais: Partial<Peca> = {}): Peca => ({ nome: 'X', nomePt: 'X', base: 'B', basePt: 'B', rar: 'RARE', tipo: classe, classe, categoria: null, ilvl: 80, nivelReq: 1, q: 0, corrompido: false, linhas: [], naoLidas: [], concede: [], ...mais }) as Peca;
test('filtros automáticos: cada categoria marca o que é dela', () => {
  const vida = linha('+120 to maximum Life', 1, 10, ['life']), luz = linha('15% increased Light Radius', 1, 3, []), magia = linha('100% increased Spell Damage', 1, 8, ['caster', 'damage']);
  const m = (c: string, l: LinhaBusca[], p: Partial<Peca> = {}) => marca(peca(c, p), [], l, {}, true).linhas.filter((x) => x.marca).map((x) => x.t);
  assert.deepEqual(m('Body Armour', [vida, luz]), [vida.t]);
  assert.deepEqual(m('Wand', [magia, luz]), [magia.t]);
  assert.deepEqual(m('Relic', [luz]), [luz.t]);
  assert.deepEqual(m('Charm', [linha('x', 3, 5, [])]), []);
  assert.equal(marca(peca('Two Hand Mace', { arma: { dps: 1, edps: 0, pdps: 1, aps: 1, crit: 5 } as Peca['arma'] }), [{ id: 'dps', pt: '', en: '', valor: 1, marca: false }], [], {}, true).props[0].marca, true);
  // waystone: o tier exato
  assert.deepEqual(marca(peca('Map'), [], [], { map_tier: 15 }, true).numeros.filter((n) => n.marca).map((n) => [n.id, n.exato]), [['map_tier', true]]);
  // sem identificar, a base com o nível do item
  assert.deepEqual(marca(peca('Helmet'), [], [], {}, false).numeros.filter((n) => n.marca).map((n) => n.id), ['ilvl']);
  // tipo que ainda não existe: tudo à mão, sem quebrar
  assert.deepEqual(m('Categoria Nova', [vida]), []);
  assert.equal(categoria('Categoria Nova').base, true);
});
test('atributo "reduced" entra na busca como valor negativo', () => {
  const [l] = linhasDeBusca([{ t: 'Rerolling Favours at Ritual Altars in Map costs 27% reduced Tribute', pt: '', k: 'explicito' }], [], '');
  assert.deepEqual([l.valor, l.inverte], [-27, true]);
});
test('números, waystone e nome vão para o grupo certo do site', () => {
  const q = leLink(parecidos('S', { ...FILTRO, categoria: 'map.waystone', raridade: 'any', corrupted: '', numeros: [{ id: 'map_tier', min: 15, max: 15 }, { id: 'ilvl', min: 80, max: null }, { id: 'gem_level', min: 20, max: null }], props: [{ id: 'map_packsize', min: 10, max: null }], identificado: 'nao' }));
  assert.deepEqual(q.filters, { map_filters: { filters: { map_packsize: { min: 10 }, map_tier: { min: 15, max: 15 } } }, type_filters: { filters: { category: { option: 'map.waystone' }, ilvl: { min: 80 } } }, misc_filters: { filters: { gem_level: { min: 20 }, identified: { option: 'false' } } } });
});
test('as linhas que a pessoa quer manter são conferidas ao chegar da tela', () => {
  const f = (id: string) => ({ filtros: { teto: 0, moeda: 'divine', ganho: 3, lugares: {}, mantem: { 'Weapon 1': [id] } } });
  assert.deepEqual(valida('melhora.filtros', f('explicit.stat_4097332380')), f('explicit.stat_4097332380'));
  assert.throws(() => valida('melhora.filtros', f('https://exemplo.com')));
});
test('a ordem por pontos: só a busca com soma pede, e a página copiada diz se já está assim', () => {
  const o = (...n: number[]) => n.map((x) => `Doom Fist\nStocky Mitts\nSum: ${x}\nItem Level: 80`).join('\n');
  assert.deepEqual([leSomas(o(30, 22.5, 22.5, 8)).emOrdem, leSomas(o(8, 30, 22)).emOrdem, leSomas(o(8, 30)).emOrdem, leSomas('nada').emOrdem], [true, false, null, null]);
  assert.ok(!leSomas(o(30, 22, 8)).texto.includes('Sum'), 'a soma não é uma linha da peça');
  assert.equal(somaPontos('https://www.pathofexile.com/trade2/search/poe2/Standard'), false);
});
test('subir a média derrubando o que se pediu é troca, não melhora', () => {
  const o = quer({ dps: 1, ehp: 1 });
  assert.deepEqual(sacrifica({ dps: -57.8, ehp: 177.5 }, o).map((m) => m.id), ['dps']);
  assert.deepEqual([sacrifica({ dps: 12, ehp: -4 }, o), sacrifica({ dps: 5, vida: -30 }, o)], [[], []]);
});
test('objetivo que vem da tela é conferido', () => {
  assert.deepEqual(valida('build.ajusta', { objetivo: { id: 'proprio', pesos: { dps: 2 }, minimos: { fogo: 75 } } }), { objetivo: { id: 'proprio', pesos: { dps: 2 }, minimos: { fogo: 75 } } });
  assert.throws(() => valida('build.ajusta', { objetivo: { id: 'proprio', pesos: { inventada: 2 }, minimos: {} } }));
  assert.throws(() => valida('build.ajusta', { objetivo: { id: 'x', pesos: {}, minimos: {} } }));
});
test('atalho vira o código que o filtro de teclas espera', () => {
  assert.deepEqual(['Ctrl+D', 'Ctrl+Shift+C', 'Alt+T', 'F8', 'F11', 'Ctrl+1'].map(codigo), [[1, 68], [5, 67], [2, 84], [0, 0x77], [0, 0x7a], [1, 49]]);
});
test('a troca diz o que desliga por falta de atributo, o que vai junto e quanto falta', () => {
  const x = (de: 'peca' | 'gema' | 'suportes', nome: string, k: 'Dex' | 'Str', pede: number, tem: number, slot?: string) => ({ de, nome, k, pede, tem, slot }), S = { Str: 50, ReqStr: 40, Dex: 180, ReqDex: 175, Int: 0, ReqInt: 0 };
  const a = conta(1000, S), f = { ...S, Dex: 160, ReqDex: 175 };
  const n: Conta = { ...conta(1100, f), pede: [x('peca', 'Bota Boa', 'Dex', 165, 160, 'Boots'), x('gema', 'Ice Shot', 'Dex', 175, 160)],
    cadeia: { passos: [x('peca', 'Bota Boa', 'Dex', 165, 160, 'Boots')], dps: 900, ficha: { ...f, Life: 900, FireResist: 60, ColdResist: 75, LightningResist: 75, Str: 30 }, pede: [x('gema', 'Ice Shot', 'Dex', 175, 160), x('suportes', 'suportes', 'Str', 40, 30)] } };
  const v = ju(a, n, quer({ dps: 1 }));
  assert.equal(v.selo, 'Incompativel');
  assert.deepEqual(v.quebra, ['Botas (Bota Boa) e Ice Shot desligam: pede 175 de Destreza e você fica com 160. Resolve com +15 de Destreza em outra peça',
    'Efeito em cadeia, sem botas: Força vai de 50 para 30; fogo vai de 75% para 60%; também desliga parte dos suportes de Força']);
  // o que já não funcionava não é culpa da peça
  assert.deepEqual([semAtributo(a, n).length, semAtributo({ ...a, pede: n.pede }, n).length], [2, 0]);
  // pontos de atributo não conferidos: avisa, mas não reprova
  const t = julga(a, n, { nivelItem: 1, nivelPersonagem: 90, perde: [], regua: REGUA, objetivo: quer({ dps: 1 }), incerto: true });
  assert.deepEqual([t.quebra.length, t.alertas.filter((q) => q.startsWith('Confira, porque')).length], [0, 1]);
  // Espírito: a mais barata que cobre o que falta
  const e: Conta = { ...conta(1000, { ...S, SpiritUnreserved: -20 }), reserva: [{ nome: 'Herald of Ice', n: 30 }, { nome: 'Wind Dancer', n: 60 }, { nome: 'Pequena', n: 10 }] };
  assert.deepEqual(ju(a, e, quer({ dps: 1 })).quebra, ['Falta 20 de Espírito: um efeito persistente desliga. Reponha em outra peça ou desligue Herald of Ice (30)']);
  assert.deepEqual(quebrado(e).length, 1); assert.deepEqual(quebrado(a), []);
});
test('o quadro da troca mostra primeiro a resistência que cai, com quanto falta', () => {
  const R = { FireResistTotal: 99, ColdResistTotal: 85, LightningResistTotal: 106, ChaosResist: 0, ChaosResistTotal: 0 }, min = { fire: 75, cold: 75, lightning: 75, chaos: null }, a = conta(1000, { ...R, Life: 1000 });
  const i = impacto(a, conta(1100, { ...R, FireResist: 68, FireResistTotal: 68, ColdResistTotal: 78, ChaosResist: -12, ChaosResistTotal: -12, Life: 960 }), min), r = Object.fromEntries(i.resist.map((x) => [x.id, x]));
  assert.deepEqual([r['fire'].tom, r['fire'].falta, r['fire'].diz], ['perda', 7, 'faltam 7']);
  assert.deepEqual([r['cold'].tom, r['cold'].valor, r['cold'].sobra, r['cold'].dif], ['', 75, 3, -7], 'cai só no que sobrava: continua no limite');
  assert.equal(r['chaos'].tom, 'alerta', 'caos sem mínimo só avisa');
  assert.equal(i.aviso, 'Fogo fica em 68% (faltam 7). Reponha em outra peça antes de trocar.');
  assert.deepEqual(i.numeros.map((x) => [x.id, x.dif, x.tom]), [['dps', '+10%', 'ganho'], ['ehp', 'igual', ''], ['vida', '−40', 'perda']]);
  // já estava abaixo: melhorar sem chegar não é erro da peça, e chegar é boa notícia
  const b = conta(1000, { FireResist: 60, FireResistTotal: 60, ColdResist: 70 }), m = impacto(b, conta(1000, { FireResist: 66, FireResistTotal: 66 }), min);
  assert.deepEqual([m.resist[0].tom, m.resist[0].diz, m.aviso, m.bom], ['alerta', 'faltam 9', '', 'Frio chega ao mínimo.']);
  assert.ok(!jaDitoNoImpacto('Falta 3 de Destreza')); for (const q of ju(a, conta(1000, { FireResist: 40 }), quer({ dps: 1 })).quebra) assert.ok(jaDitoNoImpacto(q), q);
});
test('situações da luta passam com o nome certo e dentro do limite', () => {
  const v = (combate: unknown) => valida('build.ajusta', { combate } as never);
  assert.deepEqual(v({ rage: 999, s_pinned: 1, s_glory: 40 }), { combate: { rage: 999, s_pinned: 1, s_glory: 40 } });
  assert.throws(() => v({ s_pinned: 101 })); assert.throws(() => v({ s_pinned: 'sim' }));
  assert.deepEqual(v({ 's_A;x': 1, outra: 3 }), { combate: {} });
});
test('nível da gema copiada: o que as peças somam fica de fora', () => {
  const pt = 'Classe do Item: Gemas de Habilidade\r\nRaridade: Gema\r\nArauto Glacial\r\n--------\r\nBônus, Ataque\r\nNível: 19 (augmented)\r\n17 Níveis da Gema\r\nModificadores globais aumentam em 2 níveis (augmented)\r\nReserva: 30Espírito\r\nQualidade: +20% (augmented)\r\n--------\r\nRequer: Nível 72, 70 Des, 70 Int';
  assert.equal(nivelDaGema(pt), 17);
  assert.equal(nivelDaGema(pt.replace('aumentam em 2', 'aumentam em 3')), null, 'as partes não fecham: não adivinha');
  assert.equal(nivelDaGema('Raridade: Gema\nX\n--------\nNível: 19\nReserva: 30Espírito\nQualidade: +20% (augmented)\n--------'), null);
});

test('a pesquisa de uma peça só pede a base e os valores dela, e aceita uma linha que não bata', () => {
  const p = { nome: 'Brood Nails', base: 'Stocky Mitts', rar: 'RARE', ilvl: 70, corrompido: false }, l = [24, 16, 9, 120, -30].map((valor, i) => ({ ids: [`explicit.stat_${i}`], valor }));
  const q = leLink(soEsta('S', p, l)) as ReturnType<typeof leLink> & { type: string; name?: string }, g = q.stats[1] as { type: string; value: { min: number }; filters: { id: string; value: { min: number; max: number } }[] };
  assert.equal(q.type, 'Stocky Mitts'); assert.equal(q.name, undefined);
  assert.equal(g.type, 'count'); assert.equal(g.value.min, 4); assert.equal(g.filters.length, 5);
  // número pequeno só combina com ele mesmo; o negativo continua com o menor primeiro
  const de = (i: number) => g.filters[i].value;
  assert.ok(de(0).min > 23 && de(0).min < 24 && de(0).max > 24 && de(0).max < 25);
  assert.ok(de(4).min < -30 && de(4).max > -30);
  assert.deepEqual(q.filters.misc_filters.filters.corrupted, { option: 'false' }); assert.deepEqual(q.filters.type_filters.filters.ilvl, { min: 70, max: 70 });
  // 114 e 115 são peças diferentes
  assert.ok(de(3).min > 119 && de(3).max < 121);
  // com poucas linhas todas valem
  const poucas = leLink(soEsta('S', p, l.slice(0, 2)));
  assert.equal(poucas.stats[1].value!.min, 2); assert.deepEqual(poucas.filters.type_filters.filters.ilvl, { min: 70, max: 70 });
  // peça cheia de atributos: a pesquisa com 30 filtros de mínimo e máximo foi recusada pelo site
  const cheia = leLink(soEsta('S', p, Array.from({ length: 12 }, (_, i) => ({ ids: ['explicit', 'fractured', 'desecrated', 'crafted', 'rune', 'implicit', 'enchant'].map((x) => `${x}.stat_${i}`), valor: 5 })))).stats[1];
  assert.ok(cheia.filters.length <= 18 && cheia.value!.min === 2, 'cada linha entra inteira ou não entra');
  // a linha que só existe como implícito continua podendo ser pedida
  assert.equal(leLink(soEsta('S', p, [{ ids: ['implicit.stat_1'], valor: 5 }])).stats[1].filters.length, 1);
  assert.equal(leLink(soEsta('S', p, [])).stats.length, 1);
});

test('ver no mercado pede cada linha no tipo que ela tem na página, e não como atributo comum', () => {
  const textos = ['+21% to Cold Resistance', '+30% to Fire Resistance', '+92 to maximum Life', '25% increased Cast Speed', '+31% to Lightning Resistance', '12% reduced Attribute Requirements'];
  const busca = linhasDeBusca(textos.map((x) => ({ t: x, pt: x, k: 'explicito' as const })), [], ''), raw = `Rarity: RARE\nDoom Fist\nSapphire Ring\nImplicits: 0\n${textos.join('\n')}`;
  const num = (x: string) => busca.find((l) => l.t === x)!.id, tipos = ['rune', 'implicit', 'fractured', 'desecrated', 'explicit', 'explicit'], site = textos.map((x, i) => [`stat.${tipos[i]}.stat_${num(x)}`, x]);
  guardaOrigens([[['stat.explicit.stat_1', '+5 to Strength']], site, 'lixo', [['stat.explicit.stat_1"]', 'x'], [3, null]]]);
  assert.equal(origensDe(raw).length, 6); assert.equal(origensDe(raw.replace('+92', '+93').replace('25%', '26%')).length, 0, 'peça parecida não é a mesma');
  const certas = linhasDaPeca(busca, origensDe(raw));
  assert.deepEqual(certas.map((x) => x.ids[0].split('.')[0]), ['fractured', 'desecrated', 'explicit', 'explicit', 'rune', 'implicit']);
  assert.ok(certas.every((x) => x.ids.length === 1)); assert.deepEqual(certas.map((x) => x.valor), [92, 25, 31, -12, 21, 30]);
  // sem a página, a linha de cima pode ser runa ou implícito, e a pesquisa aceita os dois
  const soltas = linhasDaPeca(busca, []), de = (x: string) => soltas.find((l) => l.ids.some((id) => id.endsWith(`_${num(x)}`)))!.ids.map((id) => id.split('.')[0]);
  for (const k of ['rune', 'implicit', 'explicit', 'fractured']) assert.ok(de(textos[0]).includes(k), k);
  assert.ok(!de(textos[4]).includes('rune'));
});
