// Onde os dados ficam, a mudança para lá, as cópias de segurança e os arquivos de personagem. Tudo inventado e em pastas temporárias.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { gravador, grava, le } from '../../main/src/database/arquivo';
import { abre, copias, empacota, fecha, juntaBancos, leCopia, perfilDeFora, perfilParaFora, repoe, salvaVidas } from '../../main/src/database/copias';
import { daPessoa, lugares, muda, separa, type Lugares } from '../../main/src/database/lugares';

let P = '', L: Lugares;
const ler = (f: string) => JSON.parse(readFileSync(f, 'utf8')), por = (f: string, v: unknown) => { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v)); };
const perfil = (id: string, nome = id) => ({ id, nome, codigo: `codigo-${id}`, origem: { tipo: 'codigo', ref: '' } });
const banco = (...ids: string[]) => ({ formato: 1, perfis: ids.map((i) => perfil(i)), ativo: ids[0] ?? null, refs: [], ajustes: { liga: 'Standard' }, historico: [], vigias: [] });
beforeEach(() => { P = mkdtempSync(path.join(tmpdir(), 'forja-d-')); L = { usuario: path.join(P, 'roaming', 'Forja PoE2'), cache: path.join(P, 'local', 'Forja PoE2'), antiga: path.join(P, 'prog', 'usuario') }; });
afterEach(() => rmSync(P, { recursive: true, force: true }));
const antiga = (b: unknown) => {
  por(path.join(L.antiga, 'forja.json'), b); por(path.join(L.antiga, 'moedas.json'), { favoritas: ['Divine Orb'] }); por(path.join(L.antiga, 'referencias', 'ref-0001.json'), { id: 'ref-0001', fases: [1] }); por(path.join(L.antiga, 'mapas', 'genesis.json'), { a: 1 });
  por(path.join(L.antiga, 'navegador', 'Local State'), '{}'); por(path.join(L.antiga, 'navegador', 'Cache', 'x'), 'lixo'); por(path.join(L.antiga, 'imagens', 'a.img'), 'desenho');
};
const foto = (d: string): string => readdirSync(d, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => { const f = path.join(x.parentPath, x.name); return `${path.relative(d, f)}=${readFileSync(f, 'utf8')}`; }).sort().join('\n');

test('lugar: a pasta do Windows nos dois tipos, ao lado só para quem pede, e a de teste vence', () => {
  const o = { exeDir: path.join(P, 'prog'), roaming: 'R', local: 'C' }; mkdirSync(o.exeDir, { recursive: true });
  assert.deepEqual(lugares({ ...o, portatil: true }), { usuario: path.join('R', 'Forja PoE2'), cache: path.join('C', 'Forja PoE2'), antiga: path.join(o.exeDir, 'usuario') });
  assert.equal(lugares({ ...o, portatil: false }).antiga, '');
  writeFileSync(path.join(o.exeDir, 'dados-aqui.txt'), ''); assert.deepEqual(lugares({ ...o, portatil: true }), { usuario: path.join(o.exeDir, 'usuario'), cache: path.join(o.exeDir, 'usuario'), antiga: '' });
  assert.deepEqual(lugares({ ...o, portatil: true, env: 'T' }), { usuario: 'T', cache: 'T', antiga: '' });
});
test('mudança: tudo chega, a pasta antiga não muda em nada, e a segunda vez não faz nada', async () => {
  antiga(banco('a', 'b')); const antes = foto(L.antiga), r = muda(L);
  assert.deepEqual([r.erro, r.vieram, r.mudou], ['', 2, true]); assert.deepEqual(ler(path.join(L.usuario, 'forja.json')), banco('a', 'b'));
  assert.ok(existsSync(path.join(L.usuario, 'referencias', 'ref-0001.json')) && existsSync(path.join(L.usuario, 'mapas', 'genesis.json'))); assert.ok(!existsSync(path.join(L.usuario, '.mudando')));
  assert.ok(existsSync(path.join(L.cache, 'navegador', 'Local State')) && !existsSync(path.join(L.cache, 'navegador', 'Cache')));
  await r.depois(); assert.equal(readFileSync(path.join(L.cache, 'imagens', 'a.img'), 'utf8'), 'desenho');
  assert.equal(foto(L.antiga), antes); assert.equal(copias(L.usuario).length, 1);
  // o que a pessoa apagou depois não volta
  por(path.join(L.usuario, 'forja.json'), banco('b')); const s = muda(L); assert.deepEqual([s.erro, s.mudou], ['', false]); assert.equal(ler(path.join(L.usuario, 'forja.json')).perfis.length, 1);
});
test('mudança interrompida no meio recomeça, sem repetir nem perder', () => {
  antiga(banco('a')); por(path.join(L.usuario, '.mudando', 'forja.json'), '{"formato":1,"per'); por(path.join(L.usuario, 'moedas.json'), { favoritas: [] });
  assert.equal(muda(L).vieram, 1); assert.deepEqual(ler(path.join(L.usuario, 'forja.json')).perfis.map((x: { id: string }) => x.id), ['a']); assert.deepEqual(ler(path.join(L.usuario, 'moedas.json')).favoritas, ['Divine Orb']);
});
test('já havia personagens no lugar novo: entram os que faltam, e os de lá ficam como estão', () => {
  antiga({ ...banco('a', 'b'), historico: [{ id: 'h1', quando: 5 }] }); por(path.join(L.usuario, 'forja.json'), { ...banco('b'), perfis: [perfil('b', 'o de cá')], ajustes: { liga: 'Minha' }, historico: [{ id: 'h2', quando: 9 }] });
  const r = muda(L), b = ler(path.join(L.usuario, 'forja.json')); assert.equal(r.vieram, 1);
  assert.deepEqual(b.perfis.map((x: { nome: string }) => x.nome), ['o de cá', 'a']); assert.equal(b.ajustes.liga, 'Minha'); assert.deepEqual(b.historico.map((x: { id: string }) => x.id), ['h2', 'h1']);
  assert.deepEqual(copias(L.usuario).map((c) => c.motivo).sort(), ['antes-da-mudanca', 'mudanca']);
});
test('duas pastas do programa: cada uma é trazida uma vez', () => {
  antiga(banco('a')); muda(L); const outra = { ...L, antiga: path.join(P, 'outra', 'usuario') }; por(path.join(outra.antiga, 'forja.json'), banco('a', 'c'));
  assert.equal(muda(outra).vieram, 1); assert.equal(muda(outra).mudou, false); assert.equal(muda(L).mudou, false); assert.equal(ler(path.join(L.usuario, 'forja.json')).perfis.length, 2);
});
test('arquivo principal estragado: vale a cópia ao lado; os dois estragados: nada muda e o motivo é dito', () => {
  antiga('{"formato":1,"perf'); por(path.join(L.antiga, 'forja.json.bak'), banco('a')); assert.equal(muda(L).vieram, 1);
  const M = { ...L, usuario: path.join(P, 'r2'), antiga: path.join(P, 'p2', 'usuario') }; por(path.join(M.antiga, 'forja.json'), 'x'); por(path.join(M.antiga, 'forja.json.bak'), 'y');
  const r = muda(M); assert.match(r.erro, /estragados/); assert.equal(r.mudou, false); assert.ok(!existsSync(path.join(M.usuario, 'forja.json'))); assert.equal(readFileSync(path.join(M.antiga, 'forja.json'), 'utf8'), 'x');
});
test('sem permissão no lugar novo: o motivo volta, a pasta antiga fica inteira e dá para tentar de novo', () => {
  antiga(banco('a')); const antes = foto(L.antiga); por(path.join(P, 'roaming'), 'um arquivo no lugar da pasta');
  const r = muda(L); assert.ok(r.erro); assert.equal(foto(L.antiga), antes);
  rmSync(path.join(P, 'roaming')); assert.equal(muda(L).vieram, 1);
});
test('sem pasta antiga não há mudança', () => { assert.deepEqual([muda(L).erro, muda(L).mudou], ['', false]); assert.ok(!existsSync(L.usuario)); });
test('instalador: imagens e sessão do site saem de junto dos personagens', () => {
  por(path.join(L.usuario, 'imagens', 'a.img'), 'x'); por(path.join(L.usuario, 'navegador', 'Local State'), '{}'); por(path.join(L.usuario, 'forja.json'), banco('a')); mkdirSync(path.join(L.cache, 'navegador'), { recursive: true });
  separa(L); separa(L); assert.ok(existsSync(path.join(L.cache, 'imagens', 'a.img')) && existsSync(path.join(L.cache, 'navegador', 'Local State'))); assert.deepEqual(readdirSync(L.usuario), ['forja.json']);
});

test('cópias: conferem, voltam iguais, e as antigas saem sem levar as que a pessoa pediu', () => {
  por(path.join(L.usuario, 'forja.json'), banco('a')); por(path.join(L.usuario, 'mapas', 'genesis.json'), { x: 1 }); const t = new Date(2027, 0, 5, 12).getTime();
  empacota(L.usuario, daPessoa(L.usuario), L.usuario, 'pedida', t - 1e9); for (let i = 0; i < 14; i++) empacota(L.usuario, daPessoa(L.usuario), L.usuario, 'dia', t + i * 1000);
  const l = copias(L.usuario); assert.equal(l.length, 11); assert.equal(l.at(-1)!.motivo, 'pedida'); assert.equal(l[0].quando, t + 13_000);
  por(path.join(L.usuario, 'forja.json'), banco('z')); repoe(L.usuario, leCopia(L.usuario, l[0].arquivo)); assert.deepEqual(ler(path.join(L.usuario, 'forja.json')), banco('a'));
  for (const x of ['../forja.json', 'x.forja', '2027-01-05-120000-dia.forja/../../a']) assert.throws(() => leCopia(L.usuario, x), /não existe mais/);
});
test('duas cópias no mesmo segundo não se apagam', () => { por(path.join(L.usuario, 'forja.json'), banco('a')); empacota(L.usuario, ['forja.json'], L.usuario, 'pedida', 1e12); empacota(L.usuario, ['forja.json'], L.usuario, 'pedida', 1e12); assert.equal(copias(L.usuario).length, 2); });
test('personagens estragados com a cópia ao lado estragada: vale a cópia de segurança mais nova que abre', () => {
  por(path.join(L.usuario, 'forja.json'), banco('a')); empacota(L.usuario, ['forja.json'], L.usuario, 'dia', 1e12); const ruim = empacota(L.usuario, ['forja.json'], L.usuario, 'dia', 1e12 + 9000); por(path.join(L.usuario, 'copias', ruim), 'xx');
  assert.deepEqual(salvaVidas(L.usuario), banco('a')); assert.equal(salvaVidas(P), null);
});
test('arquivo de fora: alterado, cortado, de outra versão, com nome estranho ou que não é da Forja é recusado', () => {
  const bom = fecha('forja-personagens', { 'forja.json': JSON.stringify(banco('a')) }, '1.0'); assert.equal(abre(bom).personagens, 1);
  const cru = (p: object) => gzipSync(JSON.stringify(p));
  assert.throws(() => abre(bom.subarray(0, 40)), /estragado/); assert.throws(() => abre(Buffer.from('oi')), /não é da Forja/); assert.throws(() => abre(cru({ tipo: 'outro' })), /não é da Forja/); assert.throws(() => abre(cru({ tipo: 'forja-dados', formato: 2, arquivos: {} })), /mais nova/);
  assert.throws(() => abre(cru({ tipo: 'forja-dados', formato: 1, soma: '', arquivos: { '../../x.json': '{}' } })), /não reconhece/); assert.throws(() => abre(cru({ tipo: 'forja-dados', formato: 1, soma: 'abc', arquivos: { 'forja.json': '{}' } })), /incompleto/);
});
test('personagem de fora: só os campos conhecidos, e nada do PC de quem mandou', () => {
  const x = { ...perfil('a'), nivel: 500, cenario: 'inventado', pecas: { 'Weapon 1': 'texto', 'Ring 1': 5 }, estranho: 'x', objetivo: { id: 'dano' } }, r = perfilDeFora(x)!;
  assert.deepEqual([r['nivel'], r['cenario'], r['pecas'], 'estranho' in r, 'id' in r], [null, 'build', { 'Weapon 1': 'texto' }, false, false]); assert.equal(perfilDeFora({ nome: 'x' }), null);
  const f = perfilParaFora({ ...x, origem: { tipo: 'arquivo', ref: 'C:\\Users\\alguem\\b.xml' }, naoLiga: ['C:\\x'], mudancas: [1] }); assert.ok(!JSON.stringify(f).includes('alguem') && !('naoLiga' in f) && !('mudancas' in f));
});
test('juntar não repete nem troca o que já existe', () => { const r = juntaBancos(banco('a'), banco('a', 'b')); assert.equal(r.vieram, 1); assert.equal(juntaBancos(r.banco, banco('a', 'b')).vieram, 0); });
test('depois de restaurar, nada do que estava aberto é gravado por cima', () => {
  const a = path.join(P, 'x.json'); grava(a, { v: 'cópia' }); const g = gravador(a, () => ({ v: 'velho' }), 1); g.marca(); g.para(); g.marca(); g.agora(); assert.deepEqual(le(a), { v: 'cópia' });
});
