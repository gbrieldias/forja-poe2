// A base de estratégias: o que vai no programa é bem formado, e um arquivo baixado só entra inteiro.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Farming } from '../../main/src/mapas/farming';
import { vale } from '../../main/src/mapas/regras';
import { ICONES } from '../../shared/atlas-rota';
import { PERFIL, VISTA, type BaseEstrategias } from '../../shared/estrategias';
import { valida } from '../../shared/validadores';

const B = JSON.parse(readFileSync('dados/mapas/estrategias.json', 'utf8')) as BaseEstrategias, FARMS = JSON.parse(readFileSync('dados/mapas/farms.json', 'utf8')) as { farms: { id: string }[] };
const copia = (f: (b: any) => void): unknown => { const b = structuredClone(B); f(b); return b; };

test('a base que vai no programa passa na própria conferência, e tudo o que ela cita existe', () => {
  assert.ok(vale('estrategias.json', B));
  const modelo = new Set([...(JSON.parse(readFileSync('dados/atlas-visao.json', 'utf8')) as { icones: { id: string }[] }).icones.map((i) => i.id), 'especial']);
  for (const o of B.objetivos) {
    if (o.farm) assert.ok(FARMS.farms.some((f) => f.id === o.farm), o.id);
    assert.ok(o.regras.length || o.conselho || o.escolhe, o.id);
    for (const r of o.regras) for (const i of r.no.icone ?? []) assert.ok(ICONES[i] && modelo.has(i), `${o.id}/${r.id}: a leitura não reconhece ${i}`);
  }
  // toda regra que muda a rota por causa do jogo tem fonte; sem fonte, só o que é lógica do próprio grafo ou pedido da pessoa
  const livres = new Set(['seguro-chefe', 'seguro-corrompida', 'abre', 'fechado', 'ramo', 'qualquer', 'corrompida', 'chefe-forte', 'shrine', 'alvo', 'area', 'nexus']);
  for (const r of [...B.comuns, ...B.objetivos.flatMap((o) => o.regras)]) assert.ok(r.fontes.length || livres.has(r.id), r.id);
  for (const f of Object.values(B.fontes)) assert.match(f.patch, /^1\.0/, `${f.nome}: fonte de antes da 1.0`);
});
test('arquivo baixado com campo, ícone, condição ou endereço desconhecido é recusado inteiro', () => {
  const ruins: [string, (b: any) => void][] = [
    ['campo a mais na regra', (b) => { b.comuns[0].codigo = 'x'; }], ['ícone que não existe', (b) => { b.comuns[0].no.icone = ['nao-existe']; }], ['condição que não existe', (b) => { b.comuns[0].se = { lua: 'cheia' }; }],
    ['papel que não existe', (b) => { b.comuns[0].papel = 'manda'; }], ['fonte que não está na lista', (b) => { b.comuns[0].fontes = ['ninguem']; }], ['endereço fora da lista', (b) => { b.fontes.notas.url = 'https://exemplo.com/x'; }],
    ['endereço que não é https', (b) => { b.fontes.notas.url = 'javascript:alert(1)'; }], ['objetivo repetido', (b) => { b.objetivos.push(b.objetivos[0]); }], ['sem o objetivo de sempre', (b) => { b.objetivos = b.objetivos.filter((o: any) => o.id !== 'atlas'); }], ['sem objetivos', (b) => { b.objetivos = []; }], ['formato futuro', (b) => { b.formato = 2; }],
    ['nome herdado do JavaScript', (b) => { b.comuns[0].fontes = ['constructor']; }],
  ];
  for (const [n, f] of ruins) assert.equal(vale('estrategias.json', copia(f)), false, n);
  assert.ok(vale('estrategias.json', copia((b) => { b.revisao = 9; })));
});
test('o objetivo fica por personagem e liga, o jeito de mostrar vale para todos, e os dois voltam ao abrir', () => {
  const p = mkdtempSync(path.join(tmpdir(), 'forja-nav-')), a = { personagem: 'a', nome: 'A', liga: 'L', farm: '' }, b = { ...a, personagem: 'b' };
  try {
    let t = 50; const f = new Farming(p, () => t);
    assert.deepEqual(f.estado(a).nav, PERFIL);
    f.guardaNav(a, { ...PERFIL, objetivo: 'ritual', evitar: ['breach'], tempo: 60 }); f.guardaVista({ visao: 'completa', frente: 5, mini: true, junta: false });
    t = 90; f.guardaNav(a, { ...f.nav(a), mapas: 4 });
    const g = new Farming(p), n = g.estado(a).nav;
    assert.equal(n.objetivo, 'ritual'); assert.equal(n.mapas, 4); assert.deepEqual(n.evitar, ['breach']);
    assert.equal(n.comecou, 50, 'mudar um ajuste não recomeça o objetivo');
    assert.deepEqual(g.estado(b).nav, PERFIL); assert.deepEqual(g.estado({ ...a, liga: 'M' }).nav, PERFIL);
    assert.deepEqual(g.estado(b).vistaNav, { visao: 'completa', frente: 5, mini: true, junta: false });
    t = 120; f.guardaNav(a, { ...f.nav(a), objetivo: 'abyss' }); assert.equal(f.nav(a).comecou, 120);
  } finally { rmSync(p, { recursive: true, force: true }); }
});
test('pedidos da tela: objetivo, modo e áreas fora do combinado são recusados', () => {
  assert.ok(valida('atlas.perfil', PERFIL)); assert.ok(valida('atlas.vista', VISTA)); assert.ok(valida('atlas.mede', { areas: [{ x: 1, y: 2, l: 3, a: 4 }] }));
  for (const x of [{ ...PERFIL, prioridade: 'x' }, { ...PERFIL, mapas: 99 }, { ...PERFIL, evitar: ['x'] }, { ...PERFIL, investe: 'tudo' }]) assert.throws(() => valida('atlas.perfil', x));
  assert.throws(() => valida('atlas.vista', { ...VISTA, frente: 9 })); assert.throws(() => valida('atlas.ajusta', { pedido: { destino: -1 }, corr: {} }));
  // campo que não existe não passa adiante
  assert.deepEqual(valida('atlas.perfil', { ...PERFIL, extra: 1 }), PERFIL); assert.equal(valida('atlas.denovo', { x: 1 }), null);
});
