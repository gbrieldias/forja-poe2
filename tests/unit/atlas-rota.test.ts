// O grafo do Atlas e as rotas por objetivo: só com mapas inventados aqui, e com a base de estratégias que vai no programa.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { comecos, corrige, mecanicasDe, vizinhos, type Correcao, type EstadoNo, type FotoAtlas } from '../../shared/atlas-rota';
import { dicasDe, etapaDe, limiteDe, nivelDe, objetivoDe, PERFIL, regrasDe, vale, type BaseEstrategias, type PerfilNav, type Situacao } from '../../shared/estrategias';
import { planejaRota, saldoCom, type Plano } from '../../shared/navegador';

const B = JSON.parse(readFileSync('dados/mapas/estrategias.json', 'utf8')) as BaseEstrategias;
type L = [number, number, number?];
const E: Record<string, EstadoNo> = { v: 'feito', a: 'aberto', c: 'apagado', '?': 'desconhecido' };
/** "a:ritual,mapboss" é um mapa disponível com dois ícones. */
function faz(nos: string[], linhas: L[]): FotoAtlas {
  return {
    l: 1920, a: 1080, zoom: 1, ms: {},
    nos: nos.map((t, i) => { const [e, ic] = t.split(':'); return { x: 100 + i * 60, y: 200, estado: E[e], nota: 1, icones: (ic ? ic.split(',') : []).map((id) => ({ id, nota: 1 })) }; }),
    arestas: linhas.map(([a, b, nota = 1]) => ({ a: Math.min(a, b), b: Math.max(a, b), nota, linha: [[100 + Math.min(a, b) * 60, 200], [100 + Math.max(a, b) * 60, 200]] })),
  };
}
const SEI: Situacao = { etapa: 'fim', tier: 15, atlas: { tem: 75, de: 75 }, falta: false, build: 'firme', porMapa: null, missao: null }, NADA: Situacao = { etapa: null, tier: null, atlas: null, falta: null, build: null, porMapa: null, missao: null };
const vai = (f: FotoAtlas, p: Partial<PerfilNav>, s: Partial<Situacao> = {}, destino: number | null = null, corr: Record<number, Correcao> = {}): Plano => planejaRota(B, f, { ...PERFIL, ...p }, { ...SEI, ...s }, { farm: '', destino, corr });
const nos = (p: Plano): number[] => p.rota.passos.map((x) => x.no);

test('um caminho só até o destino escolhido', () => {
  const r = vai(faz(['v', 'a', 'c', 'c'], [[0, 1], [1, 2], [2, 3]]), { objetivo: 'destino' }, {}, 3);
  assert.deepEqual(nos(r), [1, 2, 3]);
  assert.equal(r.rota.destino, 3);
  assert.deepEqual(r.rota.trechos.map((t) => [t.a, t.b]), [[1, 2], [2, 3]]);
  assert.match(r.rota.ganho, /3 mapas até o destino/);
  assert.match(vai(faz(['v', 'a'], [[0, 1]]), { objetivo: 'destino' }).rota.ganho, /Clique em um mapa/);
});
test('entre dois caminhos, o de menos mapas, e a linha segue de quem vem para quem vai', () => {
  const r = vai(faz(['v', 'a', 'c', 'c', 'a'], [[0, 1], [1, 2], [2, 3], [0, 4], [4, 3]]), { objetivo: 'destino' }, {}, 3);
  assert.deepEqual(nos(r), [4, 3]);
  assert.deepEqual(r.rota.trechos[0].linha, [[340, 200], [280, 200]]);
});
test('até um destino, o custo é o mesmo que olhar todos os caminhos, em cem grafos sorteados, com ciclos', () => {
  let s = 11;
  const R = (n: number): number => (s = (s * 48271) % 2147483647) % n;
  let achou = 0;
  for (let k = 0; k < 100; k++) {
    const n = 7, f = faz(Array.from({ length: n }, () => ['v', 'a', 'c', 'c', '?'][R(5)]), Array.from({ length: 11 }, (): L => { const a = R(n), b = (a + 1 + R(n - 1)) % n; return [a, b]; }));
    const v = vizinhos(f, 0.6), de = comecos(f, v), certo = Array<number>(n).fill(Infinity), c = (i: number): number => (f.nos[i].estado === 'feito' ? 0.001 : f.nos[i].estado === 'desconhecido' ? 2 : 1);
    const anda = (i: number, q: number, visto: number): void => { if (q < certo[i]) certo[i] = q; if (f.nos[i].estado === 'desconhecido') return; for (const x of v[i]) if (!(visto & (1 << x.para))) anda(x.para, q + c(x.para), visto | (1 << x.para)); };
    for (const [i, e] of de) anda(i, e + c(i), 1 << i);
    for (let i = 0; i < n; i++) {
      if (f.nos[i].estado === 'feito') continue;
      const r = vai(f, { objetivo: 'destino', prioridade: 'rapido' }, {}, i).rota;
      assert.equal(r.ok, certo[i] < Infinity, `grafo ${k}, mapa ${i}`);
      if (!r.ok) continue;
      achou++;
      const q = r.passos.reduce((t, x) => t + c(x.no), 0) + (de.get(r.passos[0].no) ?? 0);
      assert.ok(Math.abs(q - certo[i]) < 0.05, `grafo ${k}, mapa ${i}: ${q} e ${certo[i]}`);
    }
  }
  assert.ok(achou > 100);
});
test('destino ilhado, já concluído ou fora da foto: diz por quê e não inventa caminho', () => {
  const f = faz(['v', 'a', 'c', 'c'], [[0, 1], [2, 3]]), q = (d: number): Plano => vai(f, { objetivo: 'destino' }, {}, d);
  assert.equal(q(3).rota.ok, false);
  assert.deepEqual(q(3).rota.trechos, []);
  assert.match(q(3).rota.ganho, /Nenhum caminho visível/);
  assert.match(q(0).rota.ganho, /já está concluído/);
  assert.match(q(9).rota.ganho, /não está nesta captura/);
  assert.match(vai(faz(['v', 'c'], [[0, 1]]), {}).rota.ganho, /Nenhum mapa disponível/);
});
test('não passa por mapa de estado desconhecido', () => {
  assert.equal(vai(faz(['v', 'a', '?', 'c'], [[0, 1], [1, 2], [2, 3]]), { objetivo: 'destino' }, {}, 3).rota.ok, false);
});
test('linha duvidosa: prefere o caminho certo, mesmo maior; sem outro, usa e avisa', () => {
  const r = vai(faz(['v', 'a', 'c', 'c'], [[0, 1], [1, 2], [2, 3], [1, 3, 0.4]]), { objetivo: 'destino' }, {}, 3);
  assert.deepEqual(nos(r), [1, 2, 3]);
  assert.ok(r.rota.trechos.every((t) => !t.incerto));
  const q = vai(faz(['v', 'a', 'c'], [[0, 1], [1, 2, 0.4]]), { objetivo: 'destino' }, {}, 2).rota;
  assert.equal(q.trechos[0].incerto, true);
  assert.match(q.avisos.join(), /não ficou nítida/);
});
test('azul solto: prefere o ligado a um concluído; sendo o único, avisa para conferir', () => {
  const r = vai(faz(['v', 'a', 'a', 'c', 'c'], [[0, 1], [1, 4], [2, 4]]), { objetivo: 'destino' }, {}, 4);
  assert.deepEqual(nos(r), [1, 4]);
  assert.deepEqual(r.rota.avisos, []);
  assert.match(vai(faz(['a', 'c'], [[0, 1]]), { objetivo: 'destino' }, {}, 1).rota.avisos.join(), /Confira se ele abre/);
});
test('junta os mapas do objetivo em ordem, cada um depois de quem o abre, dentro do limite', () => {
  const f = faz(['v', 'a', 'c:ritual', 'a:ritual', 'c', 'c:ritual', 'a:breach'], [[0, 1], [1, 2], [0, 3], [3, 4], [4, 5], [0, 6]]), r = vai(f, { objetivo: 'ritual' });
  assert.equal(nos(r)[0], 3);
  assert.deepEqual([...nos(r)].sort(), [1, 2, 3, 4, 5]);
  assert.equal(r.rota.conta.alvos, 3);
  assert.deepEqual(nos(vai(f, { objetivo: 'ritual', mapas: 1 })), [3]);
  const feitos = new Set([0]);
  for (const p of r.rota.passos) { assert.ok(f.arestas.some((e) => (e.a === p.no && feitos.has(e.b)) || (e.b === p.no && feitos.has(e.a)))); feitos.add(p.no); }
});
test('a mesma foto dá sempre o mesmo plano, sem repetir mapa', () => {
  const f = faz(['v', 'a:ritual', 'a:ritual', 'c:ritual', 'c'], [[0, 1], [0, 2], [1, 3], [2, 3]]);
  assert.deepEqual(vai(f, { objetivo: 'ritual' }), vai(f, { objetivo: 'ritual' }));
  assert.equal(new Set(nos(vai(f, { objetivo: 'ritual' }))).size, nos(vai(f, { objetivo: 'ritual' })).length);
});
test('a rota não pula para um mapa longe só porque ele também serve', () => {
  const f = faz(['v', 'a:ritual', 'v', 'a:ritual', 'a:ritual'], [[0, 1], [2, 3]]); f.nos[4].x = 1700; f.nos[4].y = 900;
  assert.deepEqual(nos(vai(f, { objetivo: 'ritual' })), [1, 3]);
});
test('correção à mão vale mais que a leitura, não muda a original, e mapa evitado fica fora', () => {
  const f = faz(['v', 'a', 'c'], [[0, 1], [1, 2]]), g = corrige(f, { 1: { estado: 'feito', poe: ['ritual'] }, 2: { estado: 'aberto', poe: ['breach'] } });
  assert.equal(f.nos[1].estado, 'aberto');
  assert.deepEqual(mecanicasDe(g.nos[2]), ['breach']);
  assert.deepEqual(mecanicasDe(corrige(g, { 2: { tira: ['breach'] } }).nos[2]), []);
  assert.deepEqual(nos(vai(g, { objetivo: 'breach' })), [2]);
  assert.deepEqual(nos(vai(faz(['v', 'a', 'a', 'c', 'c'], [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4]]), { objetivo: 'destino' }, {}, 4, { 1: { evita: true } })), [2, 3, 4]);
});
test('sem nada do objetivo na tela, a rota abre o Atlas e diz isso; não finge que achou', () => {
  const r = vai(faz(['v', 'a', 'c', 'c'], [[0, 1], [1, 2], [2, 3]]), { objetivo: 'abyss' });
  assert.ok(r.rota.ok && r.rota.trocou);
  assert.match(r.rota.ganho, /Nenhum mapa com Abyss/);
  assert.match(r.rota.porque[0], /ainda não se sabe/);
  assert.match(vai(faz(['v', 'a'], [[0, 1]]), { objetivo: 'procurar' }).rota.ganho, /Escolha a mecânica/);
});

// ---------- a pesquisa muda a recomendação ----------
/** Um Atlas só, com três regiões saindo do mapa concluído: dourados e chefes, Breach, e um atalho com chefe forte. */
const UM = faz(
  ['v', 'a', 'c:especial', 'c:mapboss', 'c:especial', 'a:breach', 'c:breach', 'c:delirium', 'c:breachhive', 'a:mapbossspecial', 'c', 'a:corruption', 'c:corruptionnexus', 'a:abyss', 'c:abyssaldepths'],
  [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [0, 9], [9, 10], [0, 11], [11, 12], [0, 13], [13, 14]]);
test('cenário 1, evoluir o Atlas: vai aos ícones dourados e, cedo, também aos chefes', () => {
  const r = vai(UM, { objetivo: 'atlas' }, { falta: true, etapa: 'inicio', atlas: { tem: 10, de: 75 } });
  // o 9 é um chefe ao lado do começo: cedo, também serve
  assert.deepEqual(nos(r).filter((x) => x !== 9).slice(0, 4), [1, 2, 3, 4]);
  const diz = (n: number): string => r.rota.passos.find((p) => p.no === n)!.motivo;
  assert.match(diz(2), /ponto do Atlas/);
  assert.match(diz(3), /Waystone mais alta/);
  // com T15 feito, chefe deixa de ser alvo; com a árvore cheia, dourado também
  const fim = vai(UM, { objetivo: 'atlas' }, { falta: true, etapa: 'fim' });
  assert.equal(fim.rota.passos.find((p) => p.no === 3)?.destino, false);
  assert.ok(vai(UM, { objetivo: 'atlas' }, { falta: false, etapa: 'fim' }).rota.trocou);
  assert.match(dicasDe(objetivoDe(B, { ...PERFIL, objetivo: 'atlas' }, ''), SEI, PERFIL).map((d) => d.t).join(), /escolher um farm/);
});
test('cenário 2, farmar Breach no mesmo Atlas: outra rota, pelos Breaches e pela Hive', () => {
  const r = vai(UM, { objetivo: 'breach' });
  assert.deepEqual(nos(r), [5, 6, 7, 8]);
  assert.match(r.rota.passos.at(-1)!.motivo, /Hive/);
  assert.ok(r.regras.every((x) => x.fontes.every((k) => B.fontes[k])));
});
test('o caminho mais rico ganha do mais curto, e o texto diz a troca; no mais rápido, o contrário', () => {
  // exemplo do pedido: três mapas com uma Breach, ou quatro com três
  const f = faz(['v', 'a', 'c', 'c:breach', 'a', 'c:breach', 'c:breach', 'c:breach'], [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 6], [6, 7]]);
  assert.deepEqual(nos(vai(f, { objetivo: 'breach', mapas: 4 })), [4, 5, 6, 7]);
  const g = faz(['v', 'a:breach', 'a', 'c:breach', 'c:breach', 'c:breach'], [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5]]);
  const r = vai(g, { objetivo: 'breach', mapas: 4 }), q = vai(g, { objetivo: 'breach', mapas: 4, prioridade: 'rapido' });
  assert.deepEqual(nos(q), [1]);
  assert.ok(r.rota.conta.alvos >= 3);
  assert.match(r.rota.porque[0], /A rota mais curta, de 1 mapa, faz 1/);
  const curta = r.outras.find((x) => x.id === 'rapido'); if (curta) assert.match(curta.muda, /a menos/);
});
test('cenário 3 e 4, o investimento escolhe a versão do guia; o econômico para antes', () => {
  assert.equal(nivelDe({ ...PERFIL }, { ...SEI, falta: true }, 'melhor'), 'barato');
  assert.equal(nivelDe({ ...PERFIL }, SEI, 'melhor'), 'eficiente');
  assert.equal(nivelDe({ ...PERFIL }, NADA, 'melhor'), 'barato');
  assert.equal(nivelDe({ ...PERFIL, investe: 'guia' }, SEI, 'melhor'), 'melhor');
  const f = faz(['v', 'a:breach', 'c', 'c', 'c:breach'], [[0, 1], [1, 2], [2, 3], [3, 4]]);
  assert.deepEqual(nos(vai(f, { objetivo: 'breach' })), [1, 2, 3, 4]);
  assert.deepEqual(nos(vai(f, { objetivo: 'breach', prioridade: 'economico' })), [1]);
  // o tempo da pessoa também limita, pelo ritmo dela; sem ritmo conhecido, não se inventa um
  assert.equal(limiteDe({ ...PERFIL, tempo: 30 }, { ...SEI, porMapa: 600 }), 3);
  assert.equal(limiteDe({ ...PERFIL, tempo: 30 }, SEI), 8);
});
test('cenário 6, guardar: desvia do que vale mais depois, diz por quê, e sem outro caminho avisa', () => {
  const f = faz(['v', 'a:corruption', 'a', 'c', 'c:breach'], [[0, 1], [1, 4], [0, 2], [2, 3], [3, 4]]), fraca = { build: 'fragil' as const };
  const r = vai(f, { objetivo: 'breach' }, fraca);
  assert.deepEqual(nos(r), [2, 3, 4]);
  assert.match(r.rota.porque.join(), /Desvia de 1 mapa/);
  assert.equal(r.guardados[0].no, 1); assert.equal(r.classes[1], 'preparo');
  assert.deepEqual(nos(vai(f, { objetivo: 'breach', guardar: false }, fraca)), [1, 4]);
  assert.match(vai(faz(['v', 'a:corruption', 'c:breach'], [[0, 1], [1, 2]]), { objetivo: 'breach' }, fraca).rota.porque.join(), /não há outro caminho/);
  // quem pede para evitar uma mecânica é atendido mesmo sem "guardar"
  assert.deepEqual(nos(vai(f, { objetivo: 'breach', evitar: ['corrupcao'], guardar: false })), [2, 3, 4]);
});
test('cenário 7, pouca informação: condição que a Forja não sabe não vira certeza', () => {
  const regra = { atlas: 'falta' as const };
  assert.equal(vale(regra, NADA, PERFIL), null); assert.equal(vale(regra, SEI, PERFIL), false); assert.equal(vale(regra, { ...SEI, falta: true }, PERFIL), true);
  assert.equal(vale({ build: ['fragil'] }, NADA, PERFIL), null);
  assert.ok(!regrasDe(B, objetivoDe(B, { ...PERFIL, objetivo: 'breach' }, ''), NADA, PERFIL).some((r) => r.se?.build));
  assert.equal(etapaDe(null), null); assert.equal(etapaDe(0), 'inicio'); assert.equal(etapaDe(15), 'fim');
});
test('cenário 8, build frágil e build forte no mesmo Atlas e no mesmo objetivo: as Abyssal Depths mudam de lado', () => {
  assert.deepEqual(nos(vai(UM, { objetivo: 'abyss' }, { build: 'forte' })), [13, 14]);
  const r = vai(UM, { objetivo: 'abyss' }, { build: 'fragil' });
  assert.deepEqual(nos(r), [13]);
  assert.match(r.guardados.find((g) => g.no === 14)!.motivo, /Abyssal Depths/);
});
test('as outras rotas são outras de verdade, no máximo duas', () => {
  assert.deepEqual(vai(faz(['v', 'a:breach'], [[0, 1]]), { objetivo: 'breach' }).outras, []);
  const r = vai(faz(['v', 'a:mapboss,breach', 'c:mapboss,breach', 'c:breach', 'a:breach', 'c', 'c:breach'], [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 6]]), { objetivo: 'breach' });
  assert.ok(r.outras.length <= 2);
  for (const x of r.outras) assert.notDeepEqual(new Set(x.rota.passos.map((p) => p.no)), new Set(nos(r)));
});
test('sem objetivo escolhido, segue o farm da pessoa; sem farm, a progressão', () => {
  assert.equal(objetivoDe(B, PERFIL, 'Breach').id, 'breach');
  assert.equal(objetivoDe(B, PERFIL, '').id, 'atlas');
  assert.equal(objetivoDe(B, { ...PERFIL, objetivo: 'ritual' }, 'Breach').id, 'ritual');
  assert.equal(objetivoDe(B, { ...PERFIL, objetivo: 'nao-existe' }, '').id, 'atlas');
});
test('olhar várias rotas ao mesmo tempo nunca é pior que escolher sempre a melhor da vez', () => {
  let s = 7, melhor = 0;
  const R = (n: number): number => (s = (s * 48271) % 2147483647) % n, regras = regrasDe(B, objetivoDe(B, { ...PERFIL, objetivo: 'breach' }, ''), SEI, PERFIL);
  for (let k = 0; k < 60; k++) {
    const n = 24, f = faz(Array.from({ length: n }, (_, i) => (i < 2 ? 'v' : ['a', 'c', 'c:breach', 'c', 'c:breach', 'c:delirium'][R(6)])), Array.from({ length: 34 }, (): L => { const a = R(n); return [a, (a + 1 + R(n - 1)) % n]; }));
    const um = saldoCom(f, regras, PERFIL, 8, 1), cinco = saldoCom(f, regras, PERFIL, 8, 5);
    assert.ok(cinco >= um - 1e-9); if (cinco > um + 1e-9) melhor++;
  }
  console.log(`feixe melhor em ${melhor} de 60`);
  assert.ok(melhor > 0);
});
