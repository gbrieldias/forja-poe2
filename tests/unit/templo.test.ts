import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { TemploSalvo } from '../../main/src/mapas/templo';
import { indice, LADO, nomeCasa, tabuleiro, Templo, vazio } from '../../shared/templo';
import type { DadosTemplo } from '../../shared/tipos';
import { valida } from '../../shared/validadores';

const D = JSON.parse(readFileSync('dados/mapas/templo.json', 'utf8')) as DadosTemplo, T = new Templo(D), O = T.objetivo('itens');
/** `E9 path, E8 garrison`: o número depois da sala é o nível visto no jogo */
const monta = (s: string) => tabuleiro({ ...vazio(), casas: Object.fromEntries(s.split(',').map((x) => { const [c, sala, n] = x.trim().split(' '); return [c, n ? { s: sala, n: +n } : { s: sala }]; })) });
const nivel = (s: string, casa: string, teto: 3 | 4 = 3) => T.conta(monta(s), O, teto).nivel[indice(casa)];

test('templo: os dados fecham entre si', () => {
  const ids = new Set(D.salas.map((s) => s.id));
  assert.equal(D.lado, LADO); assert.equal(D.salas.length, 16);
  for (const s of D.salas) {
    for (const x of [...s.abre, ...(s.sobe.cada ?? []), ...(s.sobe.conta ?? []), ...(s.reforca?.salas ?? [])]) assert.ok(ids.has(x), `${s.id}: ${x}`);
    for (const x of [...(s.sobe.cada ?? []), ...(s.sobe.conta ?? [])]) assert.ok(T.abre(s.id, x), `${s.id} sobe com ${x}, mas não abre para ela`);
    for (const [e, v] of Object.entries(s.da)) { assert.ok(D.efeitos[e], e); assert.equal(v.length, 4); }
  }
  for (const o of D.objetivos) for (const e of Object.keys(D.efeitos)) assert.ok(e in o.pesos, `${o.id}: ${e}`);
  assert.deepEqual([nomeCasa(indice('E9')), nomeCasa(indice('A1')), indice('J1')], ['E9', 'A1', -1]);
});
test('templo: níveis pelas vizinhas', () => {
  assert.equal(nivel('E9 path,E8 garrison,D8 armoury', 'E8'), 2);
  assert.equal(nivel('E9 path,E8 garrison,D8 armoury,E7 commander', 'E8'), 3);
  // o Commander só sobe da segunda Garrison em diante
  assert.equal(nivel('E9 path,E8 garrison,E7 commander', 'E7'), 1);
  assert.equal(nivel('E9 path,E8 garrison,E7 commander,D7 garrison', 'E7'), 2);
  assert.equal(nivel('E9 path,E8 garrison,E7 commander,D7 garrison,F7 garrison', 'E7'), 3);
  assert.equal(nivel('E8 garrison,E7 commander,D7 garrison,F7 garrison,E6 garrison', 'E7'), 3);
  assert.equal(nivel('E8 garrison,E7 commander,D7 garrison,F7 garrison,E6 garrison', 'E7', 4), 4);
  // copia o nível da vizinha, e o nível visto no jogo vale quando é maior
  assert.equal(nivel('E9 path,E8 sacrificial 3,E7 thaumaturge', 'E7'), 3);
  assert.equal(nivel('E9 path,E8 spymaster 2', 'E8'), 2);
});
test('templo: energia do Generator anda só pelos Paths, até o alcance', () => {
  const linha = 'A5 generator,B5 path,C5 path,D5 path';
  assert.equal(nivel(linha + ',D4 smithy', 'D4'), 2);
  assert.equal(nivel(linha + ',E5 path,E4 smithy', 'E4'), 1);
  assert.equal(nivel(linha + ',E5 path,E4 smithy,A4 thaumaturge', 'E4'), 2);
  assert.equal(nivel('A5 generator,A4 smithy', 'A4'), 1, 'sem Path no meio não há energia');
  assert.equal(nivel('A5 generator,B5 path,C5 generator,B4 golem', 'B4'), 3);
  assert.equal(nivel('A5 generator,B5 path,C5 generator,B4 smithy', 'B4'), 2);
});
test('templo: Garrison transformada, ligação e salas repetidas', () => {
  const c = T.conta(monta('E9 path,E8 garrison,D8 spymaster,F8 armoury'), O);
  assert.deepEqual([c.sala[indice('E8')], c.nivel[indice('E8')], T.nome('legion', 3)], ['legion', 3, 'Elite Legion']);
  // Smithy não abre para Garrison: encostada nela, fica de fora e não rende
  const d = T.conta(monta('E9 path,E8 garrison,E7 smithy'), O);
  assert.equal(d.ligada[indice('E7')], false); assert.equal(d.soma['bausItens'], undefined);
  const v = (n: number) => T.conta(monta(['E9 path', 'E8 path', 'E7 path', 'D9 vault', 'F9 vault', 'D8 vault', 'F8 vault', 'D7 vault'].slice(0, 3 + n).join()), O).soma['raridade'];
  assert.deepEqual([v(3), v(4), v(5)], [75, 87.5, 93.75]);
});
test('templo: o plano só usa lugar permitido, respeita a recusa e melhora o templo', () => {
  const casas = monta('E9 path,E8 garrison,F4 architect'), mao = ['commander', 'armoury', 'smithy', 'golem', 'path', 'garrison'];
  for (const o of D.objetivos) {
    const p = T.planeja(casas, mao, o), x = [...casas];
    let c = T.conta(x, o);
    for (const q of p.passos) { const i = indice(q.casa); assert.ok(T.lugares(x, q.carta, c).includes(i), `${o.id}: ${q.carta} em ${q.casa}`); assert.equal(mao[q.mao], q.carta); assert.ok(q.porque.length); x[i] = { s: q.carta }; c = T.conta(x, o); }
    assert.equal(p.passos.length + p.sobram.length, mao.length); assert.ok(c.pontos > p.antes.pontos, o.id); assert.equal(c.pontos, p.depois.pontos);
  }
  const um = T.planeja(casas, ['armoury'], O).passos[0], nao = new Set([`armoury@${um.casa}`]), dois = T.planeja(casas, ['armoury'], O, 3, nao).passos[0];
  assert.notEqual(um.casa, dois.casa);
  // um só Sacrificial Chamber, e uma só Armoury por Garrison
  assert.deepEqual(T.lugares(monta('E9 path,E8 sacrificial'), 'sacrificial', T.conta(monta('E9 path,E8 sacrificial'), O)), []);
  const g = monta('E9 path,E8 garrison,D8 armoury'); assert.ok(!T.lugares(g, 'armoury', T.conta(g, O)).includes(indice('F8')));
});
test('templo: a cadeia óbvia sai certa, e o objetivo Atziri anda para ela', () => {
  // duas Garrisons, um Commander e uma Armoury: o melhor é o Commander entre as Garrisons
  const p = T.planeja(monta('E9 path'), ['garrison', 'garrison', 'commander', 'armoury'], O), i = p.depois.sala.indexOf('commander');
  assert.equal(p.depois.nivel[i], 2); assert.equal(p.sobram.length, 0);
  const a = T.planeja(monta('E9 path'), ['path', 'path', 'path', 'path', 'path', 'path'], T.objetivo('atziri'));
  assert.deepEqual(a.passos.map((q) => q.casa), ['E8', 'E7', 'E6', 'E5', 'E4', 'E3']);
  assert.ok(T.planeja(monta('E9 path,E8 path,E7 path,E6 path,E5 path,E4 path,E3 path'), ['path', 'path'], T.objetivo('atziri')).depois.atziri);
});
test('templo: sala que cai vira Path no meio e some na ponta', () => {
  const m = monta('E9 path,E8 garrison,E7 commander');
  assert.equal(T.cai(m, indice('E8'))[indice('E8')]?.s, 'path'); assert.equal(T.cai(m, indice('E7'))[indice('E7')], null);
  assert.equal(T.medalhoes(monta('E9 path,E8 garrison,D8 armoury,E7 commander'), O).protege, indice('E8'));
});
test('templo: cheio, a busca não trava a tela', () => {
  const x = ['E9 path', 'E8 path', 'E7 path', 'E6 path', 'E5 path', 'D8 garrison', 'D7 commander', 'D6 garrison', 'C7 garrison', 'F8 smithy', 'G8 golem', 'F6 generator', 'F5 thaumaturge', 'G5 alchemy', 'C8 armoury', 'D5 synthflesh', 'C5 surgeon'];
  const t = Date.now(); T.planeja(monta(x.join()), ['garrison', 'path', 'smithy', 'corruption', 'vault', 'spymaster'], O); const ms = Date.now() - t;
  console.log('templo cheio:', ms, 'ms'); assert.ok(ms < 4000);
});
test('templo: o tabuleiro fica guardado, e lixo não entra', () => {
  const u = mkdtempSync(path.join(tmpdir(), 'forja-templo-')), e = { ...vazio(), casas: { E9: { s: 'path' }, E8: { s: 'spymaster', n: 2 } }, cartas: ['path'], nao: ['armoury@E8'] };
  new TemploSalvo(path.resolve('dados'), u).guarda(valida('templo.guarda', e) as typeof e);
  assert.deepEqual(new TemploSalvo(path.resolve('dados'), u).abre().estado, e);
  writeFileSync(path.join(u, 'mapas', 'templo.json'), '{"casas":{"Z9":{"s":"path"}}}'); assert.deepEqual(new TemploSalvo(path.resolve('dados'), u).abre().estado, vazio());
  assert.throws(() => valida('templo.guarda', { ...e, casas: { E10: { s: 'path' } } })); assert.throws(() => valida('templo.guarda', { ...e, cartas: ['<b>'] }));
  rmSync(u, { recursive: true, force: true });
});
