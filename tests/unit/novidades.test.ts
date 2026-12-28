import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import type { Ajudante } from '../../main/src/pob/ajudante';
import { Forja } from '../../main/src/builds/forja';
import { leGuardadas, novidades } from '../../main/src/services/novidades';
import { confereNotas, leNotas, type Notas } from '../../shared/novidades';

const MD = '# Forja PoE2 1.2.0\n\nUma frase.\n\n## Novo\n\n- **Tela nova.** Fica em Itens.\n- **O que muda?** Tudo.\n\n## Corrigido\n\n- **Erro:** não acontece mais.\n\n## Ainda não conferido\n\n- Com o jogo aberto.\n\n## Instalar\n\n- **Instalador:** dois cliques.\n';
test('notas: cada seção vira uma lista de título e texto, e a parte de instalar fica fora da tela', () => {
  const n = leNotas(MD.replaceAll('\n', '\r\n'), '28/12/2026');
  assert.deepEqual(n, { versao: '1.2.0', data: '28/12/2026', resumo: 'Uma frase.', falta: ['Com o jogo aberto.'], secoes: [{ nome: 'Novo', itens: [{ titulo: 'Tela nova', texto: 'Fica em Itens.' }, { titulo: 'O que muda?', texto: 'Tudo.' }] }, { nome: 'Corrigido', itens: [{ titulo: 'Erro', texto: 'não acontece mais.' }] }] });
  assert.deepEqual(confereNotas(MD.replace('Itens.', 'Itens.\n  1. Abra.\n  2. Veja.').replace('Tudo.', 'Tudo.\n  1. Abra.\n  2. Veja.'), '1.2.0'), []);
});
test('notas: o que está fora do formato é recusado, com o motivo', () => {
  for (const [md, diz] of [[MD.replace('1.2.0', '1.1.0'), /primeira linha/], [MD.replace('Uma frase.', ''), /falta uma frase/], [MD.replace('**Tela nova.** ', ''), /Título/], [MD.replace('## Novo', '## Novidade'), /não existe/], [MD.replace('Fica em Itens.', 'x'.repeat(261)), /limite/], [MD.replace('Uma frase.', '<Uma frase.>'), /modelo/], ['# Forja PoE2 1.2.0\n\nOi.\n', /pelo menos uma seção/]] as const) assert.match(confereNotas(md, '1.2.0').join('\n'), diz);
  const guia = (t: string) => MD.replace('Fica em Itens.', `Fica em Itens.\n${t}`), dois = guia('  1. Abra Itens.\n  2. Clique em Ver.');
  assert.deepEqual(leNotas(dois).secoes[0]!.itens.map((i) => i.passos), [['Abra Itens.', 'Clique em Ver.'], undefined]);
  assert.match(confereNotas(MD, '1.2.0').join('\n'), /"Tela nova" precisa do guia/); assert.match(confereNotas(guia('  1. Só um.'), '1.2.0').join('\n'), /tem 1 passo/);
  assert.doesNotMatch(confereNotas(MD, '1.2.0').join('\n'), /"Erro" precisa/, 'correção não pede guia');
  assert.deepEqual(confereNotas(MD.replace('1.2.0', '0.9.1'), '0.9.1'), [], 'as versões antigas ficam como saíram');
  assert.ok(confereNotas(readFileSync('docs/lancamentos/MODELO.md', 'utf8'), '1.2.0').length, 'o modelo sem preencher não passa');
});
test('a versão do projeto tem as notas prontas, e todas as antigas também', () => {
  const r = spawnSync(process.execPath, ['ferramentas/notas.mjs'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
test('mudança no programa pede notas numa versão ainda não lançada', async () => {
  const { confereMudanca } = (await import(pathToFileURL(path.resolve('ferramentas/notas.mjs')).href)) as { confereMudanca: (m: object) => string };
  const m = { arquivos: ['shared/tipos.ts'], mensagens: '', atual: '1.2.0', lancadas: ['v1.1.0'] };
  assert.match(confereMudanca(m), /novidades/); assert.match(confereMudanca({ ...m, lancadas: ['v1.2.0'] }), /já foi lançada/);
  assert.equal(confereMudanca({ ...m, arquivos: [...m.arquivos, 'docs/lancamentos/1.2.0.md'] }), '');
  assert.equal(confereMudanca({ ...m, mensagens: 'Arruma nomes [sem notas]' }), ''); assert.equal(confereMudanca({ ...m, arquivos: ['README.md', 'ajudante/crates/motor/Cargo.toml', 'package-lock.json'] }), '');
});

const n = (versao: string): Notas => ({ versao, data: '', resumo: '', secoes: [], falta: [] }), L = ['1.10.0', '1.3.0', '1.2.0', '1.1.0'].map(n);
const novas = (atual: string, vista: string) => { const r = novidades(L, atual, vista); return [r.abre, r.versoes.filter((v) => v.nova).map((v) => v.versao)]; };
test('novidades: abre uma vez por atualização, com todas as versões puladas', () => {
  assert.deepEqual(novas('1.3.0', '1.2.0'), [true, ['1.3.0']]); assert.deepEqual(novas('1.3.0', '1.1.0'), [true, ['1.3.0', '1.2.0']]);
  assert.deepEqual(novas('1.3.0', '1.3.0'), [false, []]); assert.deepEqual(novas('1.2.0', '1.3.0'), [false, []], 'voltou para uma versão antiga');
  assert.deepEqual(novas('1.10.0', '1.3.0'), [true, ['1.10.0']]); assert.deepEqual(novas('1.3.0', ''), [true, ['1.3.0']], 'já usava antes de a tela existir: só a atual');
  assert.ok(!novidades(L, '1.3.0', '').versoes.some((v) => v.versao === '1.10.0')); assert.deepEqual(leGuardadas('não existe.json'), []);
});
test('novidades: quem acabou de instalar não vê; quem atualizou vê até fechar', () => {
  const pasta = mkdtempSync(path.join(tmpdir(), 'forja-novidades-')), nada = { pid: null, geracao: 0, pede: async () => ({}), para: () => undefined, desliga: () => undefined } as unknown as Ajudante;
  const abre = (versao: string) => new Forja({ usuario: pasta, dados: path.resolve('dados'), documentos: pasta, versao } as ConstructorParameters<typeof Forja>[0], nada, nada);
  const f = abre('1.1.0'); f.fecha(); assert.equal(abre('1.2.0').novidadesVistas, '1.1.0', 'ficou no disco sem a pessoa fazer nada'); assert.equal(f.novidadesVistas, '1.1.0'); f.viuNovidades(); assert.ok(existsSync(path.join(pasta, 'forja.json')));
  const g = abre('1.2.0'); assert.equal(g.novidadesVistas, '1.1.0'); g.viuNovidades(); assert.equal(abre('1.2.0').novidadesVistas, '1.2.0');
  writeFileSync(path.join(pasta, 'forja.json'), JSON.stringify({ formato: 1, perfis: [] })); assert.equal(abre('1.2.0').novidadesVistas, '');
});
