// O que fazer agora: a ordem dos passos, e o que a Forja não sabe não vira conselho.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Mapas } from '../../main/src/mapas/mapas';
import { agora, chaveDe, ciclo, etapas, listaDaEtapa, morrendo, teto, tierMaximo } from '../../shared/agora';
import type { EstadoMapas, MapaFeito } from '../../shared/tipos';

const vazio = (): EstadoMapas => ({ ...new Mapas(path.resolve('dados'), path.join(tmpdir(), 'forja-agora-nada')).estado(null, ''), ligado: true });
const mapa = (x: Partial<MapaFeito>): MapaFeito => ({ id: 'MapA', nome: 'A', pt: '', nivel: 79, t: 1, tempo: 60, vezes: 1, mortes: 0, parada: '', dentro: false, desde: null, morreu: false, vale: true, ...x });
const com = (l: Partial<MapaFeito>[]): EstadoMapas => ({ ...vazio(), lista: l.map(mapa) });
const ids = (m: EstadoMapas | null, d: Partial<Parameters<typeof agora>[0]> = {}): string[] => agora({ mapas: m, nivel: 85, resist: null, guia: '', ...d }).map((p) => p.id);

test('registro desligado: só pede para ligar', () => { assert.deepEqual(ids({ ...vazio(), ligado: false, texto: 'desligado' }, { guia: 'x' }), ['registro']); assert.deepEqual(ids(null), []); });
test('na campanha não fala de Atlas', () => { assert.deepEqual(ids(vazio(), { nivel: 40 }), ['campanha']); });
test('fora de mapa: resistência antes da parada, e o guia por último', () => {
  assert.deepEqual(ids(com([{}])), ['parada', 'atlas']);
  const l = agora({ mapas: com([{}]), nivel: 85, resist: [{ nome: 'fogo', tem: 60, min: 75 }, { nome: 'raio', tem: 70.4, min: 75 }], guia: 'Trocar X' });
  assert.deepEqual(l.map((p) => p.id), ['resist', 'parada', 'atlas', 'guia']);
  assert.equal(l[0].titulo, 'Suba a resistência a fogo e raio'); assert.match(l[0].porque, /fogo 60% de 75% e raio 70% de 75%/);
});
test('dentro de um mapa: terminar vem primeiro; na parada certa, ela é o passo', () => {
  assert.deepEqual(ids(com([{ dentro: true }])), ['mapa', 'parada', 'atlas']);
  const l = agora({ mapas: com([{ dentro: true, parada: 'torre' }]), nivel: 85, resist: null, guia: '' });
  assert.deepEqual(l.map((p) => p.id), ['parada', 'atlas']); assert.match(l[0].titulo, /^Você está na parada/);
});
test('mortes: só com cinco mapas do mesmo nível e duas com morte, sem contar o mapa aberto', () => {
  const m = (n: number[]): MapaFeito[] => n.map((mortes) => mapa({ mortes }));
  assert.equal(morrendo(m([1, 1, 0, 0])), null); assert.equal(morrendo(m([0, 0, 1, 0, 0])), null);
  assert.deepEqual(morrendo(m([0, 1, 0, 3, 0])), { nivel: 79, n: 2 });
  assert.equal(morrendo(m([1, 1, 0, 0, 0, 0, 0])), null, 'as mortes já ficaram para trás');
  assert.equal(morrendo([...m([1, 0, 0, 0]), mapa({ mortes: 1, dentro: true })]), null);
  assert.equal(morrendo([1, 1, 0, 0, 0].map((mortes) => mapa({ mortes, nivel: 65 }))), null, 'não há mapa abaixo do T1');
  assert.ok(ids(com([0, 1, 0, 3, 0].map((mortes) => ({ mortes })))).indexOf('mortes') === 0);
});
const passo = (m: EstadoMapas, id: string, d: Partial<Parameters<typeof agora>[0]> = {}) => agora({ mapas: m, nivel: 85, resist: null, guia: '', ...d }).find((p) => p.id === id)!;
/** Um jogador com as paradas até `ate` feitas. */
function perfil(ate: string, l: Partial<MapaFeito>[], pontos = 0): EstadoMapas {
  const e = com(l), ps = e.rota.paradas, k = ps.findIndex((p) => p.id === ate);
  ps.forEach((p, i) => { p.feita = i <= k; });
  e.rota.proxima = ps.find((p) => !p.mao && !p.feita)?.id ?? ''; e.atlas.principal.tem = pontos;
  return e;
}
const fim = (n: number, l: Partial<MapaFeito>[] = [{}]): EstadoMapas => perfil('div', l, n);

test('acabou de chegar nos mapas: a parada pede mais tier, e o passo antes dela é subir a Waystone', () => {
  const e = perfil('entrada', [{ nivel: 66 }, { nivel: 67 }]);
  assert.deepEqual(ids(e), ['tier', 'parada', 'atlas']);
  const t = passo(e, 'tier'); assert.equal(t.titulo, 'Suba a Waystone até T6'); assert.match(t.porque, /no máximo, T3/); assert.match(t.faz.join(' '), /um tier abaixo da mais alta que você terminou/);
  assert.ok(!ids(perfil('entrada', [{ nivel: 70 }])).includes('tier'));
});
test('Arbiter não pede Waystone e a tentativa é livre: mortes nos mapas não adiam', () => {
  const l = [1, 1, 0, 0, 0].map((mortes) => ({ mortes })), e = perfil('ce', l);
  assert.equal(e.rota.proxima, 'ash'); assert.deepEqual(ids(e), ['parada', 'atlas']); assert.match(passo(e, 'parada').faz[0], /tentativa é livre/);
  assert.equal(ids(perfil('ash', l))[0], 'mortes', 'nos Halls uma morte perde a tentativa');
});
test('Halls: diz com os números da pessoa se ela está pronta', () => {
  const l = (n: number, m: number) => Array.from({ length: n }, (_, i) => ({ mortes: +(i < m) }));
  assert.match(passo(perfil('ash', l(10, 3)), 'parada').faz.join(' '), /últimos 10 mapas de nível 79 ou mais, você morreu em 3/);
  assert.match(passo(perfil('ash', l(10, 0)), 'parada').faz.join(' '), /sem morrer: bom sinal/);
  assert.doesNotMatch(passo(perfil('ash', l(4, 1)), 'parada').faz.join(' '), /de nível 79 ou mais/, 'com poucos mapas não opina');
});
test('missão terminada: Conquerors, encher o Atlas, a liga e por último os Masters', () => {
  assert.deepEqual(ids(fim(60)), ['conq', 'encher', 'liga', 'mestres', 'atlas']);
  const e = fim(60); e.rota.paradas.find((p) => p.id === 'conq')!.feita = true;
  assert.deepEqual(ids(e), ['encher', 'liga', 'mestres', 'atlas']); assert.equal(passo(e, 'encher').titulo, 'Encha o Atlas: faltam 15 pontos');
  assert.equal(passo(fim(74), 'encher').titulo, 'Encha o Atlas: falta 1 ponto'); assert.ok(!ids(fim(75)).includes('encher'));
  assert.equal(passo(fim(60), 'conq').marca, 'conq'); assert.equal(passo(fim(60), 'mestres').marca, 'mestres');
  assert.match(passo(fim(60), 'encher', { entrada: '2 Divine Orb' }).faz.join(' '), /custa 2 Divine Orb hoje/); assert.doesNotMatch(passo(fim(60), 'encher').faz.join(' '), /custa/);
});
test('a liga: a que a pessoa já começou; sem nenhuma, a de começo; todas cheias, some', () => {
  const e = fim(75);
  assert.equal(passo(e, 'liga').titulo, 'Abra Abyss: rende a partir de ' + e.atlas.nucleo['Abyss'].falta + ' pontos');
  e.rota.ligas.find((x) => x.nome === 'Ritual')!.tem = 2; assert.equal(passo(e, 'liga').titulo, 'Abra Ritual: rende a partir de ' + e.atlas.nucleo['Ritual'].falta + ' pontos');
  for (const x of e.rota.ligas) x.tem = x.de; assert.ok(!ids(e).includes('liga'));
});
test('dentro do mapa: passa reto na missão, a liga primeiro no farm', () => {
  const em = { dentro: true, tempo: 10 };
  assert.match(passo(perfil('entrada', [em]), 'mapa').faz.join(' '), /^Passe reto: .*Ritual.*Muda com a missão da Fortress feita/);
  const e = fim(75, [em]); e.rota.ligas.find((x) => x.nome === 'Ritual')!.tem = 2;
  assert.match(passo(e, 'mapa').faz[0], /^Pare em Ritual/); assert.match(passo(fim(60, [{ ...em, id: 'MapPrecursorTowerForest' }]), 'mapa').faz[0], /2 pontos/);
});
test('as etapas: uma só é a de agora, e a feita fora de ordem conta', () => {
  assert.deepEqual(etapas(perfil('ash', [{}], 30)).map((x) => x.estado), ['agora', 'depois', 'depois', 'depois', 'depois']);
  const e = fim(75); assert.deepEqual(etapas(e).map((x) => [x.id, x.estado]), [['missao', 'feita'], ['conq', 'agora'], ['atlas', 'feita'], ['liga', 'depois'], ['mestres', 'depois']]);
  assert.deepEqual([etapas(e)[0].tem, etapas(e)[0].de], [10, 10]);
});
test('maior tier possível: só mapa terminado, e para no T15; ritmo: pausa longa e poucos mapas ficam fora', () => {
  assert.equal(teto([mapa({ nivel: 73 }), mapa({ nivel: 76, vale: false })]), 9); assert.equal(teto([mapa({ nivel: 80 })]), 15);
  const l = (d: number[]): MapaFeito[] => d.reduce((v, x) => [...v, mapa({ t: v.at(-1)!.t + x })], [mapa({ t: 1 })]);
  assert.equal(ciclo(l([300, 300, 9000])), null); assert.equal(ciclo(l([300, 400, 9000, 500, 600])), 500);
});
test('no jogo em português, o nome da tela vem junto do inglês', () => {
  const e = perfil('ash', [{}]); e.rota.paradas.find((p) => p.id === 'ph')!.pt = 'Salões Patriarcais';
  assert.match(passo(e, 'parada').titulo, /Patriarch Halls \(Salões Patriarcais\)/);
});
test('nível 80 não vira T16: um T15 irradiado também abre nele', () => {
  const l = agora({ mapas: perfil('ash', [0, 1, 0, 3, 0].map((mortes) => ({ mortes, nivel: 80 }))), nivel: 85, resist: null, guia: '' });
  assert.match(l.find((p) => p.id === 'mortes')!.porque, /2 dos últimos 5 mapas de nível 80/);
  assert.doesNotMatch(JSON.stringify(l), /T16/);
  assert.equal(tierMaximo(79), 15); assert.equal(tierMaximo(60), 0);
});
test('toda etapa abre de novo, também depois de feita, e a marca vale entre mapas', () => {
  const e = fim(32), l = agora({ mapas: e, nivel: 85, resist: null, guia: '' }), missao = listaDaEtapa(e, 'missao', l);
  assert.equal(etapas(e)[0].estado, 'feita'); assert.equal(missao.itens.length, 10); assert.ok(missao.itens.every((x) => x.feito && x.parada));
  for (const x of etapas(e)) assert.ok(listaDaEtapa(e, x.id, l).itens.length, x.id);
  const conq = listaDaEtapa(e, 'conq', l); assert.equal(conq.parada, 'conq'); assert.ok(conq.itens.every((x) => !x.feito));
  e.marcados = [conq.itens[0].chave]; assert.deepEqual(listaDaEtapa(e, 'conq', l).itens.map((x) => x.feito), [true, false, false]);
  assert.equal(chaveDe('conq', passo(e, 'conq').faz[0]), conq.itens[0].chave, 'a marca é a mesma nos dois lugares');
  // o número muda a cada mapa, e o passo é o mesmo
  assert.equal(chaveDe('encher', 'Você levou 46 s; três levam 35 min 24 s.'), chaveDe('encher', 'Você levou 1 min 2 s; três levam 36 min.'));
  const c = (ate: string) => { const p = passo(perfil(ate, [{ nivel: 79 }]), 'parada'); return p.faz.map((f) => chaveDe(p.id, f, p.vez)); };
  assert.deepEqual(c('entrada').filter((x) => c('gw').includes(x)), [], 'uma parada não marca a outra');
  assert.ok(listaDaEtapa(vazio(), 'atlas', []).itens.length, 'antes da vez dela, a etapa já tem lista');
  assert.notEqual(chaveDe('mapa', 'Pare em Abyss.', 'MapA.1'), chaveDe('mapa', 'Pare em Abyss.', 'MapA.2'), 'cada mapa começa sem marca');
});
test('as marcas ficam no disco, com limite, e saem ao desmarcar', () => {
  const pasta = mkdtempSync(path.join(tmpdir(), 'forja-passos-')), m = () => new Mapas(path.resolve('dados'), pasta), a = m();
  a.passo('conq|x', true); a.passo('conq|y', true); a.passo('conq|x', false);
  assert.deepEqual(m().estado(null, '').marcados, ['conq|y']);
  for (let i = 0; i < 320; i++) a.passo('mapa|' + i, true);
  assert.equal(m().estado(null, '').marcados.length, 300); rmSync(pasta, { recursive: true, force: true });
});
