// Notas de cada versão: um arquivo só, docs/lancamentos/<versão>.md, serve à tela "O que há de novo?", à página do lançamento e à conferência (ferramentas/notas.mjs).
export const SECOES = ['Novo', 'Melhorado', 'Corrigido'] as const;
export type Secao = (typeof SECOES)[number];
export interface ItemNota { titulo: string; texto: string }
export interface Notas { versao: string; data: string; resumo: string; secoes: { nome: Secao; itens: ItemNota[] }[]; falta: string[] }
/** `nova`: saiu depois da última que a pessoa viu. `abre`: é a primeira vez que o programa abre depois de atualizar. */
export interface Novidades { atual: string; abre: boolean; versoes: (Notas & { nova: boolean })[] }

const FALTA = 'Ainda não conferido', LIMITE = { resumo: 200, titulo: 60, texto: 260, falta: 260 };
const limpo = (t: string): string => t.replace(/`/g, '').trim();

export function leNotas(md: string, data = ''): Notas {
  const l = md.replace(/\r/g, '').split('\n'), n: Notas = { versao: /^# Forja PoE2 (\S+)\s*$/.exec(l[0] ?? '')?.[1] ?? '', data, resumo: '', secoes: [], falta: [] };
  let onde = '';
  for (const x of l.slice(1)) {
    if (x.startsWith('## ')) { onde = x.slice(3).trim(); continue; }
    if (!onde) { if (x.trim()) n.resumo = limpo(`${n.resumo} ${x}`); continue; }
    if (!x.startsWith('- ')) continue;
    if (onde === FALTA) { n.falta.push(limpo(x.slice(2))); continue; }
    const nome = SECOES.find((s) => s === onde);
    if (!nome) continue;
    const m = /^- \*\*(.+?)\*\*\s*(.*)$/.exec(x), item = m ? { titulo: limpo(m[1]!).replace(/[.:]$/, ''), texto: limpo(m[2]!) } : { titulo: '', texto: limpo(x.slice(2)) };
    const s = n.secoes.find((y) => y.nome === nome);
    if (s) s.itens.push(item); else n.secoes.push({ nome, itens: [item] });
  }
  return n;
}

/** O que falta para as notas poderem sair; vazio quando está tudo certo. */
export function confereNotas(md: string, versao: string): string[] {
  const n = leNotas(md), ruim: string[] = [], longo = (t: string, max: number, o: string) => { if (t.length > max) ruim.push(`${o} tem ${t.length} letras, e o limite é ${max}: "${t.slice(0, 40)}..."`); };
  if (n.versao !== versao) ruim.push(`a primeira linha precisa ser "# Forja PoE2 ${versao}"`);
  if (!n.resumo) ruim.push('falta uma frase com o principal da versão, logo abaixo do título'); longo(n.resumo, LIMITE.resumo, 'a frase do alto');
  if (!n.secoes.length) ruim.push(`falta pelo menos uma seção: ${SECOES.map((s) => `"## ${s}"`).join(', ')}`);
  if (n.secoes.some((s, i) => i && SECOES.indexOf(s.nome) < SECOES.indexOf(n.secoes[i - 1]!.nome))) ruim.push(`a ordem das seções é ${SECOES.join(', ')}`);
  for (const x of md.replace(/\r/g, '').split('\n')) if (x.startsWith('## ') && ![...SECOES, FALTA, 'Instalar'].includes(x.slice(3).trim())) ruim.push(`a seção "${x.slice(3).trim()}" não existe no modelo`);
  for (const s of n.secoes) for (const i of s.itens) {
    if (!i.titulo || !i.texto) ruim.push(`em ${s.nome}, escreva "- **Título.** O que muda para quem usa": "${(i.titulo || i.texto).slice(0, 40)}"`);
    longo(i.titulo, LIMITE.titulo, 'um título'); longo(i.texto, LIMITE.texto, `o texto de "${i.titulo}"`);
    if (/\*\*|\]\(/.test(i.texto)) ruim.push(`o texto de "${i.titulo}" não pode ter negrito nem link`);
  }
  for (const t of n.falta) longo(t, LIMITE.falta, `um item de "${FALTA}"`);
  if (/<[^>\n]+>/.test([n.resumo, ...n.secoes.flatMap((s) => s.itens.flatMap((i) => [i.titulo, i.texto])), ...n.falta].join('\n'))) ruim.push('sobrou texto do modelo, entre < e >');
  return ruim;
}
