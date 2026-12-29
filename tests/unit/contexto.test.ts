// O que a Forja sabe do jogo: um registro inventado, com gente de grupo e conversa no meio, vira só o que é da pessoa.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { acha, lugares } from '../../main/src/client-log/registro-jogo';
import { RegistroMapas } from '../../main/src/mapas/registro';
import { atoDe, contexto, ehHideout, type Areas, type Sinais } from '../../shared/contexto';
import areasJson from '../../dados/mapas/campanha.json';

const A = areasJson as unknown as Areas, NOMES = { MapOvergrown: 'Overgrown' }, l = (h: string, t: string) => `2026/12/28 ${h} 123456 abc [INFO Client 1] ${t}`;
const LOG = [
  '2026/12/28 10:00:00 ***** LOG FILE OPENING *****',
  l('10:00:20', 'Connected to pc-login.example in 30ms.'),
  l('10:01:00', 'Generating level 2 area "g1_2" with seed 1'),
  l('10:02:00', ': Fulana (Mercenary) is now level 2'),
  l('10:02:10', '#alguem: Fulana is now level 99, você viu?'),
  l('10:03:00', ': Fulana (Mercenary) is now level 3'),
  l('10:03:30', ': Colega (Witch) is now level 3'),
];
const BASE: Sinais = { aberto: true, vista: true, naFrente: true, janela: { l: 2560, a: 1440 }, log: null, logTexto: 'Desligado em Ajustes.', build: null, guia: '', liga: null, painel: true, teclasRuins: 0 };
const le = (x: string[]) => { const r = new RegistroMapas(); x.forEach((y) => r.linha(y)); return r; };
const log = (r: RegistroMapas): Sinais['log'] => ({ erro: '', pt: r.pt, sabeIdioma: r.sabeIdioma, area: r.area, eu: r.eu, mapa: !!r.aqui });
const ve = (s: Partial<Sinais>) => Object.fromEntries(contexto({ ...BASE, ...s }, A, NOMES, 0).campos.map((c) => [c.id, `${c.valor} | ${c.origem}`]));

test('o registro dá área, ato, nível e classe; o personagem é deduzido, e o grupo e a conversa ficam de fora', () => {
  const v = ve({ log: log(le(LOG)) });
  assert.deepEqual([v.personagem, v.classe, v.nivel, v.area, v.ato, v.campanha, v.idioma], ['Fulana | deduzido', 'Mercenary | registro', '3 | registro', 'Clearfell, nível 2 | registro', '1 | registro', 'campanha | deduzido', 'inglês ou outro | deduzido']);
  assert.ok(!JSON.stringify(v).includes('Colega') && !JSON.stringify(v).includes('99'));
});
test('com o nome da build batendo, o personagem deixa de ser deduzido', () => {
  const b = { nome: 'Minha', personagem: 'fulana', classe: 'Mercenary', asc: 'None', nivel: 2 };
  assert.equal(ve({ log: log(le(LOG)), build: b }).personagem, 'Fulana | registro');
  assert.equal(ve({ vista: false, naFrente: false }).jogo, 'aberto, pelo registro escrito há pouco | deduzido');
  // sem o registro, o que vale é a build, e a tela diz isso
  assert.deepEqual([ve({ build: b }).nivel, ve({ build: b }).area], ['2 | build', undefined]);
});
test('mapa, hideout, volta à escolha de personagem e jogo fechado', () => {
  const r = le([...LOG, l('11:00:00', 'Generating level 79 area "MapOvergrown" with seed 5')]);
  assert.deepEqual([ve({ log: log(r) }).area, ve({ log: log(r) }).campanha, ve({ log: log(r) }).ato], ['Overgrown, nível 79 | registro', 'mapas | registro', undefined]);
  assert.equal(ve({ log: log(r), aberto: false }).area, undefined, 'jogo fechado: a pessoa não está em área nenhuma');
  r.linha(l('11:10:00', 'Generating level 65 area "HideoutFelled" with seed 1')); assert.equal(ve({ log: log(r) }).area, 'Hideout, nível 65 | registro');
  r.linha(l('11:20:00', 'Connected to pc-login.example in 30ms.')); assert.equal(r.area, null);
  // outro personagem: o de antes só sai quando o novo aparece
  r.linha(l('11:21:00', ': Beltrana (Witch) chegou ao nível 12')); assert.deepEqual([r.eu?.nome, r.eu?.nivel, r.pt], ['Beltrana', 12, true]);
});
test('ato pelo código, também de área que a tabela não tem', () => {
  assert.deepEqual([atoDe('g1_town', A), atoDe('g4_99_nova', A), atoDe('MapOvergrown', A), ehHideout('HideoutCanal'), ehHideout('MapHideoutCanal_Claimable')], [1, 4, null, true, false]);
});
test('a pasta do jogo aberto vale mais que um registro mais novo em outro lugar', async () => {
  const p = mkdtempSync(path.join(tmpdir(), 'forja-log-'));
  try { mkdirSync(path.join(p, 'logs')); writeFileSync(path.join(p, 'logs', 'Client.txt'), 'x'); assert.equal(await acha(p), path.join(p, 'logs', 'Client.txt')); } finally { rmSync(p, { recursive: true, force: true }); }
  assert.ok(lugares('F').includes('F:\\SteamLibrary\\steamapps\\common\\Path of Exile 2') && lugares('F').every((x) => x.startsWith('F:\\')));
});
