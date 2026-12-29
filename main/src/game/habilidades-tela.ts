// Junta o que a leitura do texto achou no painel de Habilidades com o que só a imagem mostra: os suportes, e a habilidade que o texto pulou.
import type { SkillLida } from '../../../shared/tipos';
import { type Aprendido, type Encaixe, type Foto, type Icones, leSuportes } from './icones-tela';

const dobra = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const NIVEL = /^\p{L}+\s*[:;]\s*(\d{1,2})$/u;

interface Nome { en: string; pt: string }
/** Nome de habilidade inteiro numa linha, com o nível logo abaixo: é assim que o painel escreve. Sem o nível junto, pode ser conversa ou item. */
export function puladas(linhas: string[], lidas: SkillLida[], habilidades: Nome[]): SkillLida[] {
  const nomes = new Map(habilidades.flatMap((g) => [[dobra(g.pt), g], [dobra(g.en), g]] as const)), tem = new Set(lidas.map((s) => s.en)), r: SkillLida[] = [];
  linhas.forEach((l, i) => {
    const g = nomes.get(dobra(l)), n = Number(NIVEL.exec(linhas[i + 1]?.trim() ?? '')?.[1]);
    if (!g || !(n >= 1 && n <= 40) || tem.has(g.en)) return;
    tem.add(g.en);
    r.push({ nome: g.pt, en: g.en, suporte: false, certeza: 3, valores: { nivel: n }, suportes: [] });
  });
  return r;
}

export interface Junta { linhas: string[]; habilidades: Nome[]; foto: Foto | null; icones: Icones; serve: (en: string) => ReadonlySet<string> | null; atuais: (en: string) => string[]; aprendidos?: Aprendido[]; recorta?: (onde: Encaixe['onde']) => string }
/** O de número mais alto. Algumas famílias têm uma versão de nome próprio com o mesmo desenho, bem mais rara: ela só entra se a pessoa disser. */
const maior = (op: string[]): string => op.filter((n) => / [IV]+$/.test(n)).pop() ?? op[op.length - 1];
/** Quando o desenho serve para mais de um grau, vale o que já está na build e, sem ele, o maior. Desenho em dúvida fica sem escolha, para a pessoa dizer. */
export function juntaSkills(lidas: SkillLida[], x: Junta): SkillLida[] {
  const l = [...lidas, ...puladas(x.linhas, lidas, x.habilidades)].map((s) => ({ ...s })), minhas = l.filter((s) => !s.suporte);
  if (!x.foto) return l;
  const achou = leSuportes(x.foto, x.icones, minhas.map((s) => s.en), x.serve, x.aprendidos);
  for (const s of minhas) {
    const e = achou.get(s.en), usa = x.atuais(s.en);
    if (!e) continue;
    s.encaixes = e.map((z) => ({ op: z.op, certo: z.certo, igual: z.igual, ...(z.sabe ? { sabe: true } : {}), amostra: z.amostra, ...(z.certo && !z.sabe ? {} : { img: x.recorta?.(z.onde) }), usa: z.op.find((n) => usa.includes(n)) ?? z.sabe ?? (z.certo ? maior(z.op) : '') }));
    s.suportes = [...new Set(s.encaixes.map((z) => z.usa).filter(Boolean))];
  }
  return l;
}
