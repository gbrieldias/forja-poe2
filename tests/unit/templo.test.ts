import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import type { Foto } from '../../main/src/game/icones-tela';
import { abreIconesTemplo, leTemplo, naTela, tapado, type TemploLido } from '../../main/src/game/templo-tela';
import { TemploSalvo } from '../../main/src/mapas/templo';
import { daCarta, indice, LADO, nomeCasa, tabuleiro, Templo, vazio } from '../../shared/templo';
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

test('templo: carta Path só entra onde uma saída dela encosta em outro Path', () => {
  const casas = monta('E9 path'), c = T.conta(casas, O), onde = (carta: string) => T.lugares(casas, carta, c).map(nomeCasa).sort();
  assert.deepEqual(daCarta('path6'), { s: 'path', p: 6 }); assert.deepEqual(daCarta('garrison'), { s: 'garrison' });
  // 1 em cima à direita, 2 embaixo à direita, 4 embaixo à esquerda, 8 em cima à esquerda
  assert.deepEqual([onde('path1'), onde('path2'), onde('path4'), onde('path8'), onde('path')], [[], ['D9'], ['E8'], ['F9'], ['D9', 'E8', 'F9']]);
  // na entrada, só com saída para ela; sala entra sem depender de formato
  const nada = monta('A1 architect'), v = T.conta(nada, O);
  assert.deepEqual([T.lugares(nada, 'path3', v), T.lugares(nada, 'path5', v).map(nomeCasa)], [[], ['E9']]);
  // entre dois Paths basta um deles abrir; nenhum dos dois, não liga
  const liga = (a: number, b: number) => { const x = monta('E9 path,E8 path'); x[indice('E9')] = { s: 'path', p: a }; x[indice('E8')] = { s: 'path', p: b }; return T.conta(x, O).ligada[indice('E8')]; };
  assert.deepEqual([liga(5, 10), liga(6, 4), liga(6, 10)], [true, true, false]);
});

const ICONES = abreIconesTemplo('dados'), CRUS = new Map((JSON.parse(readFileSync('dados/icones-templo.json', 'utf8')) as { salas: [string, string][] }).salas.map(([id, b]) => [id, Buffer.from(b, 'base64')]));
/** Um console de mentira, desenhado com as amostras: as medidas são as do jogo, a arte não. O chão dos Paths é ladrilhado, como no jogo. */
function console1080(casas: Record<string, string>, cartas: string[], l = 1920, a = 1080): Foto {
  const k = a / 1080, px = new Uint8Array(l * a * 4).fill(12), f = { l, a, px };
  const ponto = (x: number, y: number, r: number, g: number, b: number) => { const p = (Math.round(y) * l + Math.round(x)) * 4; px[p] = b; px[p + 1] = g; px[p + 2] = r; };
  const icone = (id: string, cx: number, cy: number) => { const v = CRUS.get(id)!, m = 19.6 * k; for (let y = -m; y < m; y++) for (let x = -m; x < m; x++) { const q = (Math.floor(((y + m) / (2 * m)) * 12) * 12 + Math.floor(((x + m) / (2 * m)) * 12)) * 3; ponto(cx + x, cy + y, v[q], v[q + 1], v[q + 2]); } };
  const path = (p: number, cx: number, cy: number, mx: number, my: number) => [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(([sx, sy], i) => { if (!(p & (1 << i))) return; for (let t = 0; t <= 1; t += 0.01) for (let e = -7 * k; e <= 7 * k; e++) for (let d = -7 * k; d <= 7 * k; d++) { const x = cx + sx * mx * t + e, y = cy + sy * my * t + d, z = (Math.floor(x / (6 * k)) + Math.floor(y / (6 * k))) % 2 ? 1 : 0.55; ponto(x, y, 60 * z, 46 * z, 24 * z); } });
  const poe = (id: string, cx: number, cy: number, mx: number, my: number) => { const m = /^path(\d+)$/.exec(id); if (m) path(+m[1], cx, cy, mx, my); else icone(id, cx, cy); };
  for (const [c, id] of Object.entries({ ...casas })) { const i = indice(c), q = i % LADO, r = Math.floor(i / LADO); poe(id, l / 2 - 0.5 * k + (q - r) * 52 * k, (162.4 + (q + r) * 44.52) * k, 26 * k, 22.2 * k); }
  icone('atziri', l / 2 - 0.5 * k + 5 * 52 * k, (162.4 + 3 * 44.52) * k);
  cartas.forEach((id, i) => {
    const cx = 281.5 * k, cy = (521.5 + (i - (cartas.length - 1) / 2) * 108) * k;
    for (const [sx, sy] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) for (let t = 0; t <= 57; t += 0.2) for (const e of [-1, 0, 1]) ponto(cx + sx * t * k, cy + sy * (49 - t * 0.86) * k + e, 150, 120, 70);
    poe(id, cx, cy, 20 * k, 17 * k);
  });
  return f;
}
const TAB = { E9: 'path15', D9: 'path3', E8: 'path7', F9: 'garrison', D8: 'armoury', E7: 'spymaster', G3: 'architect' }, MAO = ['alchemy', 'path6', 'smithy', 'garrison', 'path15'];
test('templo: lê o console numa foto da janela, num print recortado e em telas de outro tamanho', () => {
  const lidas = (t: TemploLido | null) => t && [Object.fromEntries(Object.entries(t.casas).map(([c, x]) => [c, x.p ? `path${x.p}` : x.s])), t.cartas.map((c) => c.id), t.duvidas];
  const f = console1080(TAB, MAO), t = leTemplo(f, ICONES)!;
  assert.deepEqual(lidas(t), [TAB, MAO, []]);
  assert.deepEqual(lidas(leTemplo(console1080(TAB, MAO.slice(0, 2), 2560, 1440), ICONES)), [TAB, MAO.slice(0, 2), []]);
  // o recorte tira 90 pontos de cima e 60 da direita
  const l = f.l - 60, a = f.a - 90, px = new Uint8Array(l * a * 4);
  for (let y = 0; y < a; y++) px.set(f.px.subarray(((y + 90) * f.l) * 4, ((y + 90) * f.l + l) * 4), y * l * 4);
  assert.deepEqual(lidas(leTemplo({ l, a, px }, ICONES)), [TAB, MAO, []]);
  assert.equal(leTemplo({ l: 800, a: 600, px: new Uint8Array(800 * 600 * 4).fill(30) }, ICONES), null);
  // mouse em cima de carta ou de sala abre a descrição, que tapa o tabuleiro
  const [x, y] = naTela(t.lugar, indice('E8'));
  assert.deepEqual([tapado(t, x, y), tapado(t, 281, t.cartas[0].y), tapado(t, 1700, 900), tapado(t, ...naTela(t.lugar, indice('A1')))], [true, true, false, false]);
});
test('templo: o que a foto mostrou vira o tabuleiro, e os números caem nas casas certas', () => {
  const p = mkdtempSync(path.join(tmpdir(), 'templo-'));
  try {
    const s = new TemploSalvo('dados', p), f = console1080(TAB, MAO), t = leTemplo(f, ICONES)!;
    s.guarda({ ...vazio(), objetivo: 'atziri', casas: { A1: { s: 'garrison' } }, cartas: ['vault'], nao: ['vault@A2'] });
    const e = s.leu(t);
    assert.deepEqual([e.objetivo, e.cartas, e.nao, e.casas['A1']], ['atziri', MAO, [], undefined]);
    s.guarda({ ...e, nao: ['smithy@F8'] });
    // a mesma foto de novo não esquece a casa recusada
    assert.deepEqual(s.leu(t).nao, ['smithy@F8']);
    const m = s.marcas(t, f.l, f.a);
    assert.equal(m.passos.length + m.sobram.length, MAO.length);
    for (const q of m.passos) { assert.deepEqual([q.x, q.y], naTela(t.lugar, indice(q.casa))); assert.equal(MAO[t.cartas.findIndex((c) => c.y === q.carta)], q.id); }
  } finally { rmSync(p, { recursive: true, force: true }); }
});
