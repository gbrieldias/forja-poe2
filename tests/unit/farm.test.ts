// Vale parar? A resposta sai do momento do Atlas, das passivas que a pessoa tem e do ritmo dela; e as regras se atualizam sem versão nova.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Mapas } from '../../main/src/mapas/mapas';
import { ARQUIVOS, buscaRegras, vale } from '../../main/src/mapas/regras';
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
