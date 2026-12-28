// Notas de cada versão: um arquivo só, docs/lancamentos/<versão>.md, serve à tela "O que há de novo?", à página do lançamento e à conferência (ferramentas/notas.mjs).
export const SECOES = ['Novo', 'Melhorado', 'Corrigido'] as const;
export type Secao = (typeof SECOES)[number];
/** `passos`: o guia de como usar, na ordem, com a tecla e o lugar de cada coisa. */
export interface ItemNota { titulo: string; texto: string; passos?: string[] }
export interface Notas { versao: string; data: string; resumo: string; secoes: { nome: Secao; itens: ItemNota[] }[]; falta: string[] }
/** `nova`: saiu depois da última que a pessoa viu. `abre`: é a primeira vez que o programa abre depois de atualizar. */
export interface Novidades { atual: string; abre: boolean; versoes: (Notas & { nova: boolean })[] }

const FALTA = 'Ainda não conferido', LIMITE = { resumo: 200, titulo: 60, texto: 260, falta: 260, passo: 200 };
/** Desde esta versão, tudo que entra em "Novo" vem com o passo a passo. As de antes ficam como saíram. */
const COM_GUIA = [0, 10, 0], PASSOS = [2, 7] as const;
const pedeGuia = (v: string): boolean => { const p = v.split('.').map(Number); for (let i = 0; i < 3; i++) if (p[i] !== COM_GUIA[i]) return (p[i] ?? 0) > COM_GUIA[i]!; return true; };
const limpo = (t: string): string => t.replace(/`/g, '').trim();

export function leNotas(md: string, data = ''): Notas {
  const l = md.replace(/\r/g, '').split('\n'), n: Notas = { versao: /^# Forja PoE2 (\S+)\s*$/.exec(l[0] ?? '')?.[1] ?? '', data, resumo: '', secoes: [], falta: [] };
  let onde = '';
  for (const x of l.slice(1)) {
    if (x.startsWith('## ')) { onde = x.slice(3).trim(); continue; }
    if (!onde) { if (x.trim()) n.resumo = limpo(`${n.resumo} ${x}`); continue; }
    const passo = /^\s{2,}\d+\. (.+)$/.exec(x);
    if (passo) { const i = n.secoes.find((y) => y.nome === onde)?.itens.at(-1); if (i) (i.passos ??= []).push(limpo(passo[1]!)); continue; }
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
    const p = i.passos ?? [];
    if (s.nome === 'Novo' && !p.length && pedeGuia(versao)) ruim.push(`"${i.titulo}" precisa do guia de como usar: abaixo dele, uma linha por passo, como "  1. No jogo, ponha o mouse em cima do item."`);
    if (p.length && (p.length < PASSOS[0] || p.length > PASSOS[1])) ruim.push(`o guia de "${i.titulo}" tem ${p.length === 1 ? '1 passo' : p.length + ' passos'}, e precisa ter de ${PASSOS[0]} a ${PASSOS[1]}`);
    for (const t of p) { longo(t, LIMITE.passo, `um passo de "${i.titulo}"`); if (/\*\*|\]\(/.test(t)) ruim.push(`o guia de "${i.titulo}" não pode ter negrito nem link`); }
  }
  for (const t of n.falta) longo(t, LIMITE.falta, `um item de "${FALTA}"`);
  if (/<[^>\n]+>/.test([n.resumo, ...n.secoes.flatMap((s) => s.itens.flatMap((i) => [i.titulo, i.texto, ...(i.passos ?? [])])), ...n.falta].join('\n'))) ruim.push('sobrou texto do modelo, entre < e >');
  return ruim;
}
