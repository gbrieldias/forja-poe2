// Uma Forja só, e a mais nova: que cópia fica com a vez, e que atalho muda de destino.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { acertaAtalhos, anotada, anotaPrograma, EXE, maisNovaQue, versaoDe } from '../../main/src/services/programa';

const raiz = mkdtempSync(path.join(tmpdir(), 'forja-programa-'));
after(() => rmSync(raiz, { recursive: true, force: true }));
const copia = (pasta: string, version: string, name = 'forja-poe2'): string => {
  const d = path.join(raiz, pasta), asar = path.join(d, 'resources', 'app.asar');
  mkdirSync(asar, { recursive: true }); writeFileSync(path.join(asar, 'package.json'), JSON.stringify({ name, version })); writeFileSync(path.join(d, EXE), '');
  return path.join(d, EXE);
};
const velha = copia('velha', '0.28.0'), nova = copia('nova', '0.30.0'), eu = copia('eu', '0.29.1'), falsa = copia('falsa', '9.0.0', 'outro');

test('só passa a vez para uma cópia inteira e mais nova', () => {
  assert.equal(versaoDe(nova), '0.30.0'); assert.equal(maisNovaQue('0.29.1', eu, nova), nova);
  for (const x of [velha, eu, falsa, path.join(raiz, 'apagada', EXE), 'nova', '', null, 7, path.join(raiz, 'nova', 'outro.exe')]) assert.equal(maisNovaQue('0.29.1', eu, x), '', String(x));
  // mesma versão em outra pasta: ninguém fica passando a vez para sempre
  assert.equal(maisNovaQue('0.29.1', eu, copia('igual', '0.29.1')), '');
});
test('a cópia que abriu fica anotada', () => { const u = path.join(raiz, 'dados'); assert.equal(anotada(u), undefined); anotaPrograma(u, eu); assert.equal(anotada(u), eu); });
test('atalho de versão velha ou de pasta apagada muda; o de outro programa e o de versão mais nova, não', () => {
  const d = path.join(raiz, 'barra'); mkdirSync(d);
  const alvos: Record<string, string> = { 'a.lnk': velha, 'b.lnk': path.join(raiz, 'apagada', EXE), 'c.lnk': nova, 'd.lnk': 'C:/Outro/programa.exe', 'e.lnk': eu, 'f.lnk': falsa, 'ruim.lnk': '' }, mudou: string[] = [];
  for (const x of [...Object.keys(alvos), 'nota.txt']) writeFileSync(path.join(d, x), '');
  const n = acertaAtalhos([path.join(raiz, 'nao-existe'), d], eu, '0.29.1', { le: (l) => { const x = path.basename(l); if (x === 'ruim.lnk') throw new Error('estragado'); return alvos[x]; }, aponta: (l, exe) => { assert.equal(exe, eu); mudou.push(path.basename(l)); } });
  assert.deepEqual(mudou.sort(), ['a.lnk', 'b.lnk']); assert.equal(n, 2);
});
