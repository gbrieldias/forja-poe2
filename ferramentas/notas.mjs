// Notas da versão: sem elas o pacote não é montado, os testes falham e o lançamento não sai.
// Uso: node ferramentas/notas.mjs            confere as notas da versão do package.json
//      node ferramentas/notas.mjs origin/main  confere também se a mudança desde ali veio com notas, numa versão ainda não lançada
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { confereNotas, leNotas } from '../shared/novidades.ts';
const PASTA = 'docs/lancamentos', arq = (v) => `${PASTA}/${v}.md`;
const versao = () => JSON.parse(readFileSync('package.json', 'utf8')).version;
/** a data de cada versão está no título dela em CHANGELOG.md */
const data = (v, mudancas) => mudancas.split(/\r?\n/).find((x) => x.startsWith(`## ${v} (`))?.match(/\((\d{2}\/\d{2}\/\d{4})\)/)?.[1] ?? '';

/** Todas as notas, da mais nova para a mais antiga. Falha com a lista do que falta. */
export function junta(atual = versao()) {
  const ruim = [], mudancas = readFileSync('CHANGELOG.md', 'utf8');
  if (!existsSync(arq(atual))) ruim.push(`Faltam as notas da versão ${atual}: copie ${PASTA}/MODELO.md para ${arq(atual)} e preencha.`);
  const l = readdirSync(PASTA).filter((f) => /^\d.*\.md$/.test(f)).map((f) => f.slice(0, -3)).sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  const notas = l.map((v) => { const md = readFileSync(arq(v), 'utf8'), d = data(v, mudancas); for (const x of confereNotas(md, v)) ruim.push(`${arq(v)}: ${x}`); if (!d) ruim.push(`CHANGELOG.md: falta "## ${v} (dia/mês/ano)"`); return leNotas(md, d); });
  if (ruim.length) throw new Error(`Notas da versão:\n- ${ruim.join('\n- ')}`);
  return notas;
}

const DO_PROGRAMA = /^(main|preload|renderer|shared|dados)\/|^ajudante\/crates\/.+\.(rs|lua)$/;
/** O que falta numa mudança: mexeu no programa, tem que mexer nas notas de uma versão ainda não lançada. */
export function confereMudanca({ arquivos, mensagens, atual, lancadas }) {
  if (!arquivos.some((f) => DO_PROGRAMA.test(f)) || /\[sem notas\]/i.test(mensagens)) return '';
  if (lancadas.includes(`v${atual}`)) return `A versão ${atual} já foi lançada. Suba a versão no package.json e escreva ${arq('<versão nova>')}.`;
  return arquivos.includes(arq(atual)) ? '' : `Esta mudança mexe no programa e não aparece nas novidades. Escreva em ${arq(atual)} o que muda para quem usa. Se quem usa não percebe nada, ponha [sem notas] na mensagem do commit.`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const l = junta(), base = process.argv[2];
    if (base) {
      const git = (...a) => execFileSync('git', a, { encoding: 'utf8' });
      const x = confereMudanca({ arquivos: git('diff', '--name-only', `${base}...HEAD`).split('\n').filter(Boolean), mensagens: git('log', '--format=%B', `${base}..HEAD`), atual: versao(), lancadas: git('tag').split('\n') });
      if (x) throw new Error(x);
    }
    console.log(`Notas da ${versao()} certas, e ${l.length} versões na tela de novidades.`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
