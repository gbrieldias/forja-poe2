import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { zstdCompressSync } from 'node:zlib';
import { fatia, ImagensArvore } from '../../main/src/imagens/arvore';

/** Duas camadas BC1 de 8x8, com uma redução de 4x4: cada bloco tem o número da camada e da redução. */
const dds = () => {
  const c = Buffer.alloc(148); c.write('DDS '); c.writeUInt32LE(8, 12); c.writeUInt32LE(8, 16); c.writeUInt32LE(2, 28); c.write('DX10', 84); c.writeUInt32LE(71, 128); c.writeUInt32LE(2, 140);
  return Buffer.concat([c, ...[1, 2].flatMap((n) => [Buffer.alloc(32, n * 10), Buffer.alloc(8, n * 10 + 1)])]);
};
test('árvore: cada camada e cada redução saem do lugar certo', () => {
  assert.deepEqual(fatia(dds(), 1, 0), { l: 8, a: 8, fmt: 71, b: Buffer.alloc(32, 10) });
  assert.deepEqual(fatia(dds(), 2, 1), { l: 4, a: 4, fmt: 71, b: Buffer.alloc(8, 21) });
  assert.throws(() => fatia(dds(), 3, 0)); assert.throws(() => fatia(dds(), 1, 2)); assert.throws(() => fatia(Buffer.from('<html>'.repeat(40)), 1, 0));
});
test('árvore: baixa uma vez, confere, e sem permissão não busca nada', async () => {
  const raiz = mkdtempSync(path.join(tmpdir(), 'forja-arv-')), dados = path.join(raiz, 'd'), z = zstdCompressSync(dds()), vistas: string[] = [];
  let ligada = true, veio: Buffer = Buffer.from('<html>');
  mkdirSync(dados); writeFileSync(path.join(dados, 'arte-arvore.json'), JSON.stringify({ versao: 'abc', pasta: 'x/', arquivos: { 'a.zst': [z.length, createHash('sha256').update(z).digest('hex')] }, folhas: { f: { lado: 8, mip: 0, pecas: [['a.zst', 2]] } } }));
  const novo = () => new ImagensArvore({ dados, usuario: raiz, ligada: () => ligada, busca: ((u: string) => { vistas.push(u); return Promise.resolve(new Response(veio as never)); }) as never }), pede = (s: ImagensArvore, x: string) => s.responde(new URL('forja://app/arte-arvore/' + x));
  try {
    let s = novo();
    assert.equal((await pede(s, 'f?guardada')).status, 404); assert.equal((await pede(s, 'constructor')).status, 404); assert.equal((await pede(s, '..%2Fa.zst')).status, 404);
    assert.equal(vistas.length, 0);
    assert.equal((await pede(s, 'f')).status, 404, 'arquivo que não confere é recusado'); assert.equal(await s.ocupa(), 0);
    veio = z; s = novo();
    const [a, b] = await Promise.all([pede(s, 'f'), pede(s, 'f')]);
    assert.equal(a.status, 200); assert.equal(b.status, 200);
    assert.deepEqual(vistas, Array(2).fill('https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/abc/x/a.zst'));
    const c = Buffer.from(await a.arrayBuffer()); assert.deepEqual([0, 4, 8, 12].map((i) => c.readUInt32LE(i)), [8, 8, 71, 32]); assert.equal(c[16], 20);
    assert.equal((await pede(novo(), 'f?guardada')).status, 200); assert.equal(vistas.length, 2);
    ligada = false; assert.equal((await pede(s, 'f')).status, 404);
    await s.limpa(); assert.equal(await s.ocupa(), 0);
  } finally { rmSync(raiz, { recursive: true, force: true }); }
});
test('árvore: o índice cobre todas as passivas e é da versão do motor', () => {
  const d = JSON.parse(readFileSync('dados/arte-arvore.json', 'utf8')) as { icone: Record<string, number>; asc: Record<string, unknown>; folhas: Record<string, { pecas: [string, number][] }>; arquivos: Record<string, unknown> }, arv = JSON.parse(readFileSync('dados/arvore.json', 'utf8')) as { nos: { i: number; t: string; n: string }[]; classes: { nome: string; asc: { id: string; nome: string }[] }[] };
  assert.deepEqual(arv.nos.filter((n) => !['joia', 'inicio', 'asc'].includes(n.t) && !(n.i in d.icone)).map((n) => n.n), []);
  for (const c of arv.classes) for (const a of c.asc) { assert.ok(d.asc[a.id], a.id); assert.ok(d.folhas['classe-' + a.nome.replaceAll(' ', '-')], a.nome); }
  for (const f of Object.values(d.folhas)) for (const p of f.pecas) assert.ok(p[0] in d.arquivos);
});
