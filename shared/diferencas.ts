// O que separa a minha build da build de referência. Só compara; quem decide se importa é a pessoa.
import { rotulo } from './constantes';
import type { Fase, Gema, PecaRef, Resumo } from './tipos';
import { conta } from './texto';

export type Estado = 'igual' | 'falta' | 'menor' | 'maior' | 'extra';
export interface DifGema { gema: Gema; estado: Estado; tenho?: Gema }
export interface DifGrupo { skill: Gema; tem: boolean; linhas: DifGema[]; extras: Gema[]; nivelMeu: number | null }
/** `onde`: a mesma peça está na minha build, mas em outro espaço (outro conjunto de armas, o outro anel) */
export interface DifPeca { slot: string; ref: PecaRef; minha: PecaRef | null; igual: boolean; onde: string }
export interface Diferencas {
  grupos: DifGrupo[]; gemasFaltando: number; skillsAMais: Gema[];
  pecas: DifPeca[]; unicasFaltando: PecaRef[];
  passivas: { igual: number[]; falta: number[]; sobra: number[] } | null;
  nivel: { meu: number; ref: number | null };
  prioridades: { peso: number; tipo: 'gema' | 'peca' | 'passiva' | 'nivel' | 'atributo'; texto: string; porque: string;
    /** do que se fala, para a imagem */
    gema?: Gema; peca?: PecaRef }[];
}

const chave = (g: Gema) => g.familia || g.nome;

function comparaGema(r: Gema, minhas: Gema[]): DifGema {
  const t = minhas.find((m) => m.nome === r.nome) ?? minhas.find((m) => chave(m) === chave(r));
  if (!t) return { gema: r, estado: 'falta' };
  if (t.nome !== r.nome) return { gema: r, tenho: t, estado: t.grau < r.grau ? 'menor' : 'maior' };
  if (r.suporte || r.nivel == null || t.nivel == null || t.nivel === r.nivel) return { gema: r, tenho: t, estado: 'igual' };
  return { gema: r, tenho: t, estado: t.nivel < r.nivel ? 'menor' : 'maior' };
}

/** Grupos que a pessoa monta: skill dada por peça ou passiva não conta como gema que falta. */
const montados = (f: Fase) => f.grupos.filter((g) => !g.fonte && g.gemas.some((x) => !x.suporte && !x.dada));

export function diferencas(minha: Fase, ref: Fase, resumo: Resumo | null, nivelMeu: number): Diferencas {
  const meus = montados(minha);
  const grupos = montados(ref).map((g): DifGrupo => {
    const skill = g.gemas.find((x) => !x.suporte && !x.dada)!;
    const meu = meus.find((m) => m.gemas.some((x) => !x.suporte && x.nome === skill.nome));
    const linhas = g.gemas.map((x) => comparaGema(x, meu?.gemas ?? []));
    const usadas = new Set(linhas.map((l) => l.tenho?.nome));
    return { skill, tem: !!meu, linhas, extras: (meu?.gemas ?? []).filter((x) => !usadas.has(x.nome)), nivelMeu: meu?.gemas.find((x) => x.nome === skill.nome)?.nivel ?? null };
  });
  const naRef = new Set(grupos.map((g) => g.skill.nome));
  const skillsAMais = meus.map((g) => g.gemas.find((x) => !x.suporte && !x.dada)!).filter((s) => !naRef.has(s.nome));

  const mesma = (r: PecaRef, m: PecaRef) => (r.rar === 'UNIQUE' ? m.rar === 'UNIQUE' && m.nome === r.nome : m.rar !== 'UNIQUE' && m.base === r.base);
  // rara só conta em outro espaço do mesmo tipo, e se ela já não for o par do espaço em que está
  const par = (slot: string) => slot.replace(/ (Swap|Set 3)$/, '').replace(/ \d$/, '');
  const noLugar = (m: PecaRef) => ref.pecas.some((r) => r.slot === m.slot && mesma(r, m));
  const pecas = ref.pecas.filter((p) => !/Flask|Charm/.test(p.slot)).map((p): DifPeca => {
    const m = minha.pecas.find((x) => x.slot === p.slot) ?? null;
    if (m && mesma(p, m)) return { slot: p.slot, ref: p, minha: m, igual: true, onde: '' };
    const tem = minha.pecas.filter((x) => mesma(p, x) && (p.rar === 'UNIQUE' || (par(x.slot) === par(p.slot) && !noLugar(x))));
    // de preferência na mesma mão
    const o = tem.find((x) => x.slot.slice(0, 8) === p.slot.slice(0, 8)) ?? tem[0];
    return { slot: p.slot, ref: p, minha: o ?? m, igual: !!o, onde: o?.slot ?? '' };
  });
  const tenho = new Set(minha.pecas.map((p) => p.nome));
  const unicasFaltando = pecas.map((p) => p.ref).filter((p) => p.rar === 'UNIQUE' && !tenho.has(p.nome));

  let passivas: Diferencas['passivas'] = null;
  if (minha.passivas && ref.passivas) {
    const a = new Set(minha.passivas.nos), b = new Set(ref.passivas.nos);
    passivas = { igual: [...a].filter((n) => b.has(n)), falta: [...b].filter((n) => !a.has(n)), sobra: [...a].filter((n) => !b.has(n)) };
  }

  const prioridades: Diferencas['prioridades'] = [];
  const poe = (peso: number, tipo: Diferencas['prioridades'][number]['tipo'], texto: string, porque: string, de: { gema?: Gema; peca?: PecaRef } = {}) => prioridades.push({ peso, tipo, texto, porque, ...de });
  const f = resumo?.conta?.ficha;
  if (f) {
    for (const [k, n] of [['Str', 'Força'], ['Dex', 'Destreza'], ['Int', 'Inteligência']] as const) {
      const d = Math.ceil((f['Req' + k] ?? 0) - (f[k] ?? 0));
      if (d > 0) poe(100, 'atributo', `Falta ${d} de ${n}`, 'Alguma gema ou peça está desligada por isso');
    }
    for (const [k, n] of [['FireResist', 'fogo'], ['ColdResist', 'frio'], ['LightningResist', 'raio']] as const)
      if (nivelMeu >= 65 && (f[k] ?? 0) < 75) poe(80, 'atributo', `Resistência a ${n} em ${Math.round(f[k] ?? 0)}%`, 'O limite comum é 75%');
  }
  const principal = grupos[0];
  for (const g of grupos) {
    const peso = g === principal ? 90 : 55;
    if (!g.tem) { poe(peso, 'gema', `Pegar a habilidade ${g.skill.pt}`, 'A referência usa e você não tem', { gema: g.skill }); continue; }
    for (const l of g.linhas) {
      if (l.estado === 'falta') poe(peso - 5, 'gema', `Colocar ${l.gema.pt} em ${g.skill.pt}`, 'Suporte que a referência usa nessa habilidade', { gema: l.gema });
      else if (l.estado === 'menor' && l.tenho && l.tenho.nome !== l.gema.nome) poe(peso - 20, 'gema', `Trocar ${l.tenho.pt} por ${l.gema.pt}`, `Versão maior do mesmo suporte, em ${g.skill.pt}`, { gema: l.gema });
    }
  }
  for (const u of unicasFaltando) poe(60, 'peca', `Peça única: ${u.nome}`, `A referência usa em ${rotulo(u.slot)}`, { peca: u });
  if (passivas?.falta.length) poe(50, 'passiva', `${conta(passivas.falta.length, 'passiva', 'passivas')} da referência que você ainda não tem`, passivas.sobra.length ? passivas.sobra.length === 1 ? 'E uma sua que ela não usa' : `E ${passivas.sobra.length} suas que ela não usa` : 'Abra a árvore para ver o caminho');
  if (ref.nivel != null && ref.nivel > nivelMeu) poe(20, 'nivel', `Esta fase começa no nível ${ref.nivel}`, `Você está no ${nivelMeu}`);
  prioridades.sort((a, b) => b.peso - a.peso);

  return { grupos, gemasFaltando: grupos.flatMap((g) => g.linhas).filter((l) => l.estado === 'falta').length, skillsAMais, pecas, unicasFaltando, passivas, nivel: { meu: nivelMeu, ref: ref.nivel }, prioridades };
}
