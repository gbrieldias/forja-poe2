// Defeitos achados na revisão da 0.23.0. Cada teste falha com o código de antes.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { Forja } from '../../main/src/builds/forja';
import { gravador } from '../../main/src/database/arquivo';
import { semNome } from '../../main/src/database/registro';
import { Mapas } from '../../main/src/mapas/mapas';
import { novo } from '../../main/src/builds/personagem';
import type { Ajudante } from '../../main/src/pob/ajudante';
import { codifica, decodifica, marksDe, semMark } from '../../main/src/pob/build-xml';
import { Versao, type Onde } from '../../main/src/services/versao';
import { entre, inteiro, pct } from '../../renderer/src/app/core/formato';
import { conta, dobra, escreveNumero, junta, leNumero } from '../../shared/texto';
import type { Estado } from '../../shared/tipos';

const DADOS = path.resolve('dados'), real = globalThis.fetch;
let pasta = '';
beforeEach(() => { pasta = mkdtempSync(path.join(tmpdir(), 'forja-r-')); });
afterEach(() => { globalThis.fetch = real; rmSync(pasta, { recursive: true, force: true }); });
/** `pede` responde como o ajudante; o que não interessa ao teste fica sem resposta. */
const ajudante = (pede: (cmd: string) => unknown = () => ({})): Ajudante => ({ pid: null, geracao: 0, pede: async (cmd: string) => pede(cmd), para: () => undefined, desliga: () => undefined }) as unknown as Ajudante;
const abre = (banco?: object, a = ajudante()): Forja => {
  if (banco) writeFileSync(path.join(pasta, 'forja.json'), JSON.stringify(banco));
  return new Forja({ usuario: pasta, dados: DADOS, documentos: pasta, versao: '0' } as ConstructorParameters<typeof Forja>[0], a, ajudante());
};
const XML = codifica('<PathOfBuilding2><Build level="40" className="Mercenary" ascendClassName="None"/><Skills/></PathOfBuilding2>');
const perfil = (id: string): object => ({ id, nome: id, codigo: XML, recebida: XML, origem: { tipo: 'codigo', ref: '' }, skill: null, cenario: 'build', proprio: {}, nivel: null, pecas: {}, mudancas: [], skills: [], atualizado: 0 });

test('código de build feito para travar é lido na hora', () => {
  const t0 = performance.now(), x = `<PathOfBuilding2>${'<Gem '.repeat(300_000)}</PathOfBuilding2>`;
  assert.deepEqual(marksDe(x), []); assert.equal(semMark(x), x);
  assert.ok(performance.now() - t0 < 1500, 'levou ' + (performance.now() - t0) + ' ms');
});
test('o diário não leva o nome da pasta da pessoa', () => {
  const casa = 'C:\\Users\\Fulana de Tal';
  assert.equal(semNome('ENOENT: C:\\Users\\Fulana de Tal\\x.txt', casa), 'ENOENT: ~\\x.txt');
  assert.equal(semNome('c:/users/fulana de tal/x', casa), '~/x');
  assert.equal(semNome('{"p":"C:\\\\Users\\\\Fulana de Tal\\\\x"}', casa), '{"p":"~\\\\x"}');
});
test('marcas do Atlas, da Rota e da Genesis Tree: arquivo cortado no meio volta pela cópia', () => {
  const m = new Mapas(DADOS, pasta), i = m.arvore().nos.find((n) => !n.inicio)!.i, p = (n: string) => path.join(pasta, 'mapas', n);
  const tem = () => new Mapas(DADOS, pasta).estado(null, '').atlas.pegos.includes(i);
  m.ponto([i], true); m.ponto([i], true); assert.ok(tem());
  writeFileSync(p('atlas-marcado.json'), '{"At'); assert.ok(tem(), 'a cópia de antes vale');
  m.marca(m.estado(null, '').rota.paradas[0].id); m.genesis.marcaNo(m.genesis.arvore().nos.find((n) => n.t !== 2)!.i);
  for (const n of ['rota-marcada.json', 'genesis.json']) assert.ok(existsSync(p(n)) && !existsSync(p(n) + '.novo'), n);
});
test('gravação que não entra no disco avisa uma vez', async () => {
  const a = path.join(pasta, 'x.json'), erro = console.error; let avisos = 0; console.error = () => undefined; mkdirSync(a + '.novo');
  const g = gravador(a, () => 1, 1, (ruim) => { avisos += ruim ? 1 : 10; });
  try { g.marca(); await new Promise((r) => setTimeout(r, 3300)); assert.equal(avisos, 1); } finally { console.error = erro; rmSync(a + '.novo', { recursive: true }); g.agora(); }
  assert.equal(avisos, 11, 'e avisa quando volta a gravar');
  assert.equal(readFileSync(a, 'utf8'), '1');
});
test('dados de um formato que esta versão não conhece ficam guardados ao lado', () => {
  abre({ formato: 9, perfis: [{ id: 'a' }] });
  assert.equal(JSON.parse(readFileSync(path.join(pasta, 'forja.json.estragado'), 'utf8')).formato, 9);
});
test('trocar de build apaga da tela o nível do personagem anterior', () => {
  const f = abre({ formato: 1, revisao: 5, ativo: 'a', perfis: [perfil('a'), perfil('b')] }), l: Partial<Estado>[] = [];
  f.registro = { ...f.registro, nivel: 92, personagem: 'Alguém' };
  f.on('muda', (x) => { l.push(x); }); f.escolhe('b');
  assert.equal(l.find((x) => x.registro)?.registro?.nivel, null);
});
test('procura de versão que responde durante a instalação não mexe na barra', async () => {
  let solta = (_: Response): void => undefined; const v = new Versao({ atual: '0.1.0', repo: 'a/b', tipo: 'portatil', dir: pasta, exe: 'x.exe', ajudante: '', usuario: pasta, args: [], avisa: () => undefined, anota: () => undefined, sai: () => undefined } as Onde);
  globalThis.fetch = (() => new Promise<Response>((ok) => { solta = ok; })) as typeof fetch;
  const p = v.procura(true), i = v as unknown as { fazendo: boolean; poe(e: object): void; e: { etapa: string } };
  i.fazendo = true; i.poe({ etapa: 'baixando', progresso: 0.4 }); solta(new Response(JSON.stringify({ tag_name: 'v0.2.0' }))); await p;
  assert.equal(i.e.etapa, 'baixando');
});
const doJogo = (id: string): object => ({ ...perfil(id), origem: { tipo: 'jogo', ref: id }, jogo: { ...novo(id, 'Mercenary', '', 40), pecas: {} } });
test('gema lida enquanto a pessoa troca de personagem não entra no outro', async () => {
  let f: Forja | null = null;
  f = abre({ formato: 1, revisao: 5, ativo: 'a', perfis: [doJogo('a'), doJogo('b')] }, ajudante((cmd) => { if (cmd !== 'procuraveis') return {}; f!.escolhe('b'); return { info: { q: 0 }, lido: { gema: 'Fireball', extras: { gem_level: 9 } } }; }));
  await assert.rejects(f.registra('Fireball'), /Você abriu outra build/);
  assert.deepEqual(f.b.perfis.map((p) => p.jogo?.skills.length), [0, 0]);
});
test('a mesma cópia chegando por dois caminhos entra uma vez no histórico', async () => {
  const f = abre({ formato: 1, revisao: 5, ativo: null, perfis: [perfil('a')] }, ajudante((c) => (c === 'diferenca' ? { espacos: [], nivel: true, skills: false } : {})));
  const p = f.b.perfis[0], outra = codifica('<PathOfBuilding2><Build level="41" className="Mercenary" ascendClassName="None"/><Skills/></PathOfBuilding2>'), recebe = (f as unknown as { recebe(p: unknown, c: string, d: boolean): Promise<string> }).recebe.bind(f);
  const r = await Promise.all([recebe(p, outra, false), recebe(p, outra, false)]);
  assert.deepEqual([r.filter(Boolean).length, p.mudancas.length], [1, 1]);
});
test('texto: singular, lista e número digitado', () => {
  assert.deepEqual([conta(1, 'ponto', 'pontos'), conta(0, 'ponto', 'pontos'), conta(1200, 'ponto', 'pontos')], ['1 ponto', '0 pontos', '1.200 pontos']);
  assert.deepEqual([junta([]), junta(['a']), junta(['a', 'b']), junta(['a', 'b', 'c'])], ['', 'a', 'a e b', 'a, b e c']); assert.equal(dobra('Poção'), 'pocao');
  // o DPS copiado do painel: ponto e vírgula de milhar ficam, a casa decimal sai
  assert.deepEqual(['44.226', '44,226', '44226', '1234,5', '1.234,56', '1,234.5', ''].map(inteiro), [44226, 44226, 44226, 1234, 1234, 1234, 0]);
  assert.equal(entre('', 1, 40, 7), 7); assert.equal(pct(0.44), '+0,4%');
});

test('campo de filtro: digitar tecla por tecla dá o número escrito', () => {
  // o campo mostra `escreveNumero` depois de cada tecla, e a tecla seguinte entra no que ele mostra
  const digita = (t: string) => { let campo = '', n: number | null = null; for (const c of t) { campo += c; const x = leNumero(campo); if (x !== undefined) { n = x; campo = escreveNumero(n, campo); } } return [n, campo]; };
  assert.deepEqual(digita('1.200'), [1200, '1.200']); assert.deepEqual(digita('1,234'), [1.234, '1,234']);
  assert.deepEqual(digita('12,50'), [12.5, '12,50']); assert.deepEqual(digita('1.234,5'), [1234.5, '1.234,5']); assert.deepEqual(digita('-30'), [-30, '-30']);
  assert.equal(escreveNumero(1.5), '1,5'); assert.equal(escreveNumero(7, '1.200'), '7', 'mudou por fora: o texto antigo não vale');
});
test('build grande demais diz que é grande, e não que o código está errado', () => {
  assert.throws(() => decodifica(codifica(`<PathOfBuilding2>${' '.repeat(4_100_000)}</PathOfBuilding2>`)), /grande demais/);
});
