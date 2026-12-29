// O personagem montado sem o Path of Building: o que se tira do registro do jogo, o que se corrige à mão e o que a tela diz que falta.
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { doRegistro, novo, ponto, segue } from '../../main/src/builds/personagem';
import { Historia, linhaHistoria } from '../../main/src/client-log/historia';
import { codifica, decodifica, leBuild, marksDe, semMark } from '../../main/src/pob/build-xml';
import { extrasDe, mexeNosPontos, pontosDe, saldoDe, xmlDoJogo } from '../../main/src/pob/build-nova';
import { acertaNiveis, completude } from '../../shared/completude';
import { valida } from '../../shared/validadores';
import type { DadosArvore } from '../../shared/tipos';
import { entrada, logFalso, nivel, passiva, relogio } from '../log-falso';
import { paraJogo } from '../personagem';

const dados = path.resolve('dados'), t = pontosDe(dados), d = JSON.parse(readFileSync(path.join(dados, 'arvore.json'), 'utf8')) as DadosArvore;
const B = JSON.parse(readFileSync(path.join(dados, 'builds.json'), 'utf8')) as Record<string, string>, um = paraJogo(decodifica(B['b16'])), outro = paraJogo(decodifica(B['b23']));
const por = new Map(Object.entries(t.ids).map(([id, n]) => [n, id]));
const arquivo = (texto: string): string => { const a = path.join(mkdtempSync(path.join(tmpdir(), 'forja-log-')), 'Client.txt'); writeFileSync(a, texto); return a; };
const igual = (a: number[], b: number[]): void => assert.deepEqual([...a].sort((x, y) => x - y), [...b].sort((x, y) => x - y));
const doLog = async (texto: string, nome = 'Heroi_Inventado') => doRegistro((await new Historia().personagens(arquivo(texto))).find((x) => x.nome === nome)!, d, t);
const heroi = (x = {}) => ({ nome: 'Heroi_Inventado', classe: um.asc, nivel: um.nivel, nos: um.nos, ...x });

test('registro inteiro: classe, ascendência, nível e todas as passivas', async () => {
  const j = await doLog(logFalso([heroi()], t));
  assert.deepEqual([j.classe, j.asc, j.nivel, j.nosDe], [um.classe, um.asc, um.nivel, 'registro']);
  igual(j.nos, um.nos);
});
test('dois personagens não se misturam, e quem é do grupo ou do bate-papo fica de fora', async () => {
  const l = await new Historia().personagens(arquivo(logFalso([heroi(), { nome: 'Outra_Inventada', classe: outro.asc, nivel: outro.nivel, nos: outro.nos, desde: 60 }], t)));
  assert.deepEqual(l.map((x) => x.nome).sort(), ['Heroi_Inventado', 'Outra_Inventada']);
  igual(doRegistro(l.find((x) => x.nome === 'Outra_Inventada')!, d, t).nos, outro.nos);
  igual(doRegistro(l.find((x) => x.nome === 'Heroi_Inventado')!, d, t).nos, um.nos);
});
test('conversa que imita o jogo nunca é lida', () => {
  const h = relogio();
  for (const x of [`${h()} 1 a [INFO Client 1] #Fulano: x (Warrior) is now level 9`, `${h()} 1 a [INFO Client 1] @From Fulano: Successfully allocated passive skill id: a, name: b`, `${h()} 1 a [INFO Client 1] $Fulano: oi`]) assert.equal(linhaHistoria(x), null);
});
test('registro que começou no meio: a parte que falta aparece como parcial', async () => {
  const j = await doLog(logFalso([heroi({ desde: 80, nos: um.nos.slice(0, 40) })], t)), x = extrasDe(j, d, t, true);
  assert.ok(x.faltam > 0 || x.soltos > 0);
  assert.equal(completude(j, x).find((f) => f.id === 'passivas')!.estado, 'parcial');
  // marcar um deles traz o caminho e não perde os outros
  const n = j.nos.length, no = x.fora[0];
  ponto(j, no, 0, d);
  assert.ok(j.nos.length > n && x.fora.every((y) => j.nos.includes(y)) && !extrasDe(j, d, t, true).fora.includes(no));
});
test('o que o jogo grava depois entra sozinho; arquivo apagado e refeito não apaga nada', async () => {
  const a = arquivo(logFalso([heroi({ nivel: 50, nos: um.nos.slice(0, 60) })], t)), s = new Historia(), nome = 'Heroi_Inventado';
  const le = async () => (await s.personagens(a)).find((x) => x.nome === nome)!;
  const j = doRegistro(await le(), d, t), era = j.nos.length, novo = um.nos[60], h = relogio();
  assert.equal(segue(j, await le(), d, t), '');
  for (let i = 0; i < 9000; i++) h(60);
  appendFileSync(a, [entrada(h), nivel(h, nome, um.asc, 51), passiva(h, por.get(novo)!)].join('\n') + '\n');
  assert.match(segue(j, await le(), d, t), /1 passiva nova, nível 51/);
  assert.equal(j.nos.length, era + 1);
  writeFileSync(a, [entrada(h), nivel(h, nome, um.asc, 52)].join('\n') + '\n');
  assert.equal(segue(j, await le(), d, t), 'nível 52');
  assert.equal(j.nos.length, era + 1);
});
test('linha pela metade só vale quando termina', async () => {
  const h = relogio(), a = arquivo(entrada(h) + '\n' + nivel(h, 'Meio', 'Warrior', 2) + '\n' + nivel(h, 'Meio', 'Warrior', 3).slice(0, -8)), s = new Historia();
  assert.equal((await s.personagens(a))[0].nivel, 2);
  appendFileSync(a, ' level 3\n');
  assert.equal((await s.personagens(a))[0].nivel, 3);
});
test('desmarcar um ponto do meio leva o que dependia dele, e marcar traz o caminho', () => {
  const j = structuredClone(um), n = j.nos.length, no = j.nos.find((x) => { const y = structuredClone(j); try { ponto(y, x, 0, d); } catch { return false; } return y.nos.length < n - 2; })!;
  ponto(j, no, 0, d);
  assert.ok(j.nos.length < n - 2);
  const longe = um.nos.find((x) => !j.nos.includes(x))!;
  ponto(j, longe, 1, d);
  assert.ok(j.nos.includes(longe) && j.set1.includes(longe));
  assert.throws(() => ponto(j, 1, 0, d));
});
test('a build feita aqui abre como qualquer outra, com peças, gemas e passivas', () => {
  const { xml } = xmlDoJogo(um, d, t), b = leBuild(xml);
  assert.deepEqual([b.classe, b.asc], [um.classe, um.asc]);
  assert.equal(b.ativa.pecas.length, Object.keys(um.pecas).filter((s) => !/Jewel/.test(s)).length);
  const tem = new Set(b.ativa.passivas!.nos);
  assert.deepEqual(um.nos.filter((n) => !tem.has(n)), []);
});
test('o que falta é dito sem porcentagem, e espaço vazio de propósito não conta como falta', () => {
  const j = { ...structuredClone(um), pecas: {}, skills: [], bonusOk: false }, x = extrasDe(j, d, t, true), l = completude(j, x), de = (id: string) => l.find((f) => f.id === id)!.estado;
  assert.deepEqual([de('pecas'), de('skills'), de('bonus')], ['pendente', 'pendente', 'conferir']);
  assert.ok(!l.some((f) => /%/.test(f.diz + f.efeito)));
  const { 'Ring 2': _, ...sem } = um.pecas;
  assert.equal(completude({ ...um, pecas: sem }, x).find((f) => f.id === 'pecas')!.estado, 'parcial');
  assert.equal(completude({ ...um, pecas: sem, vazios: ['Ring 2'] }, x).find((f) => f.id === 'pecas')!.estado, 'completo');
});
test('pedidos do personagem: só o combinado passa', () => {
  for (const slot of ['Ring 1', 'Jewel 62152', 'Gloves Jewel Socket 1', 'Leg 2', "Prospero's Coin 1"]) assert.ok(valida('jogo.registra', { texto: 'x', slot }));
  for (const [n, a] of [['jogo.registra', { texto: 'x', slot: 'Bolso' }], ['jogo.registra', { texto: '' }], ['jogo.muda', { nivel: 101 }], ['jogo.ponto', { no: 5, conjunto: 4 }], ['jogo.skills', { skills: [{ en: 'x' }] }]] as const) assert.throws(() => valida(n as never, a), JSON.stringify(a));
});

test('nível de gema: só muda o que não cabe no personagem, e o rebaixado pela 0.16.0 volta', () => {
  const luva = { Gloves: { raw: 'Rarity: RARE\nLuva\nCultist Gauntlets\n+13 to Level of all Melee Skills', de: 'copiado' as const, quando: 0 } }, s = (en: string, nivel: number, x = {}) => ({ en, nivel, qualidade: 0, suportes: [], conjunto: 0 as const, de: 'foto' as const, ...x });
  const jog = (nivel: number, skills: ReturnType<typeof s>[], pecas: object = luva) => ({ nivel, skills, pecas }) as unknown as Parameters<typeof acertaNiveis>[0], diz = (l: ReturnType<typeof acertaNiveis>) => l.map((x) => [x.en, x.nivel, !!x.exato]);
  // o caso de verdade: a Parry lida errada fazia a 0.16.0 tirar 13 níveis do Eviscerate, que estava certo
  const antes = jog(89, [s('Eviscerate', 19), s('Engage', 19), s('Parry', 21)]), estragada = jog(89, [s('Eviscerate', 6, { exato: true }), s('Engage', 6, { exato: true }), s('Parry', 21, { exato: true })]);
  assert.deepEqual(diz(acertaNiveis(antes)), [['Parry', 19, false]]);
  assert.deepEqual(diz(acertaNiveis(estragada, antes)), [['Eviscerate', 19, false], ['Engage', 19, false], ['Parry', 19, false]]);
  assert.deepEqual(diz(acertaNiveis(estragada)), [['Parry', 19, false]], 'sem a foto de antes não há o que devolver');
  assert.deepEqual(acertaNiveis(jog(90, [s('Eviscerate', 20)])), []); assert.deepEqual(acertaNiveis(jog(89, [s('Eviscerate', 21, { corr: true }), s('Dada', 30, { dada: true })])), []);
  assert.deepEqual(acertaNiveis(jog(89, [s('Eviscerate', 6, { exato: true })]), jog(89, [s('Eviscerate', 19, { exato: true })])), [], 'nível que já era certo e mudou foi a pessoa');
});
test('habilidade secundária sem suporte não deixa o personagem incompleto', () => {
  const s = (en: string, suportes: string[]) => ({ en, nivel: 1, qualidade: 0, suportes, conjunto: 0 as const, de: 'mao' as const }), j = { ...structuredClone(um), skills: [s('Eviscerate', ['Heft']), s('Parry', [])] }, x = extrasDe(j, d, t, true), de = (p?: string) => completude(j, x, p).find((f) => f.id === 'skills')!.estado;
  assert.equal(de('Eviscerate'), 'completo'); assert.equal(de('Parry'), 'parcial'); assert.equal(de(), 'parcial');
});
test('pontos de conjunto: a Manifold Master soma 6 aos 24 e abre o terceiro conjunto', () => {
  const de = (n: string) => d.nos.find((x) => x.a === 'Master at Arms' && x.n === n)!.i, asc = ['Manifold Master', 'Passive Points'].map(de), livres = d.nos.filter((n) => !n.a && n.t === 'comum').slice(0, 118).map((n) => n.i), j = { ...novo('X', 'Duelist', 'Master at Arms', 89) }, nos = [...asc, ...livres];
  const a = saldoDe(j, nos, d); assert.deepEqual([a.cabem, a.doConjunto, a.virou, a.conjuntos, a.passam], [113, 30, 6, 3, 5]);
  j.set3 = livres.slice(0, 5); assert.equal(saldoDe(j, nos, d).passam, 5, 'com o conjunto 3 na mão ainda valem todas');
  j.set1 = livres.slice(0, 5); j.set3 = livres.slice(5, 10); assert.equal(saldoDe(j, nos, d).passam, 0);
  // do jeito que o programa usa: sem o texto em inglês, só com a conta pronta
  const curta = { ...d, nos: d.nos.map(({ f, ...n }) => { const pts = n.a && f ? mexeNosPontos(f) : undefined; return pts ? { ...n, pts } : n; }) }; assert.deepEqual(saldoDe(j, nos, curta), saldoDe(j, nos, d)); assert.equal(saldoDe(j, nos, curta).conjuntos, 3);
  const b = saldoDe(novo('Y', 'Ranger', '', 89), livres, d); assert.deepEqual([b.cabem, b.doConjunto, b.conjuntos], [112, 24, 2]);
});
test('a Mark fica na build sem o efeito: a gema continua, e o Eternal Mark e as outras gemas não mudam', () => {
  const g = (n: string, x = '') => `<Gem nameSpec="${n}" level="1" enabled="true" enableGlobal1="true" enableGlobal2="true" count="1"${x}/>`, xml = `<PathOfBuilding2><Skills>${g('Ice Shot')}${g('Freezing Mark')}${g('Eternal Mark')}<Gem enabled="false" nameSpec="Voltaic Mark"/><Gem level="3" nameSpec="Sniper&apos;s Mark" enabled="true"><StatSetIndex index="1"/></Gem></Skills></PathOfBuilding2>`;
  assert.deepEqual(marksDe(xml), ['Freezing Mark', "Sniper's Mark"]);
  const y = decodifica(semMark(xml)); assert.ok(y.includes(g('Ice Shot')) && y.includes(g('Eternal Mark')));
  assert.match(y, /nameSpec="Freezing Mark" level="1" enabled="true" count="1" enableGlobal1="false" enableGlobal2="false"\/>/); assert.match(y, /nameSpec="Sniper&apos;s Mark" enabled="true" enableGlobal1="false" enableGlobal2="false"><StatSetIndex/);
  const sem = codifica('<PathOfBuilding2><Skills/></PathOfBuilding2>'); assert.equal(semMark(sem), sem); assert.deepEqual(marksDe('lixo'), []);
});
