// O personagem da pessoa, no modelo da Forja: nasce do registro do jogo ou da escolha dela, e muda uma parte de cada vez.
import type { AchadoLog, Conjunto, DadosArvore, HabilidadeJogo, Personagem } from '../../../shared/tipos';
import { anda, hora, type PersonagemLog } from '../client-log/historia';
import { caminho, classeDe, ligados, regrasDe, type Pontos } from '../pob/build-nova';

export const novo = (nome: string, classe: string, asc: string, nivel: number): Personagem => ({
  nome, classe, asc, nivel, nos: [], set1: [], set2: [], nosDe: 'mao', bonus: [], escolhas: [], atributos: null, pecas: {}, skills: [], ate: '', n: 0, bonusOk: false,
});
/** Do nome do jogo para o número do ponto. Passiva do Atlas não está na árvore do personagem e fica de fora. */
const numeros = (ids: Iterable<string>, p: Pontos): number[] => [...new Set([...ids].flatMap((x) => p.ids[x] ?? []))];

export function achado(l: PersonagemLog, d: DadosArvore, p: Pontos, perfil: string): AchadoLog {
  const nos = numeros(anda(new Set(), l.passos), p), c = classeDe(d, nos, l.classe);
  return { nome: l.nome, classe: c?.classe ?? l.classe, asc: c?.asc ?? '', nivel: l.nivel, desde: l.desde, pontos: nos.length, quando: hora(l.visto), perfil };
}
const SETS = ['set1', 'set2', 'set3'] as const;
/** Conjunto de armas só guarda ponto que ainda está marcado. */
const soTem = (j: Personagem): void => { for (const s of SETS) if (j[s]) j[s] = j[s].filter((n) => j.nos.includes(n)); };
const soNo = (j: Personagem, nos: number[], conjunto: Conjunto): void => { SETS.forEach((s, i) => { const l = (j[s] ?? []).filter((x) => !nos.includes(x)); if (i + 1 === conjunto) l.push(...nos); if (l.length || j[s]) j[s] = l; }); };
/** Leva o personagem até o que o registro já mostra. Só o que é mais novo que a última vez: o que a pessoa corrigiu à mão fica. Devolve o que mudou. */
export function segue(j: Personagem, l: PersonagemLog, d: DadosArvore, p: Pontos): string {
  const mesma = l.passos.filter((x) => x.t === j.ate), novos = [...mesma.slice(j.n), ...l.passos.filter((x) => x.t > j.ate)], era = new Set(j.nos), diz: string[] = [];
  if (novos.length) {
    const nos = new Set(j.nos);
    for (const x of novos) { const n = p.ids[x.id]; if (n != null) { if (x.mais) nos.add(n); else nos.delete(n); } }
    j.nos = [...nos];
    soTem(j);
    j.ate = l.passos.at(-1)!.t;
    j.n = l.passos.filter((x) => x.t === j.ate).length;
    const mais = j.nos.filter((n) => !era.has(n)).length, menos = [...era].filter((n) => !nos.has(n)).length;
    if (mais) diz.push(mais === 1 ? '1 passiva nova' : `${mais} passivas novas`);
    if (menos) diz.push(menos === 1 ? '1 passiva desmarcada' : `${menos} passivas desmarcadas`);
  }
  if (l.nivel > j.nivel) { j.nivel = l.nivel; diz.push(`nível ${l.nivel}`); }
  const c = classeDe(d, j.nos, l.classe);
  if (c && c.classe === j.classe && c.asc && c.asc !== j.asc) { j.asc = c.asc; diz.push(c.asc); }
  const voltou = religa(j, l, d, p);
  if (voltou) diz.push(voltou === 1 ? '1 passiva que ainda segura outras voltou' : `${voltou} passivas que ainda seguram outras voltaram`);
  return diz.join(', ');
}
/**
 * O registro anota a passiva tirada, mas não que a pessoa cancelou a retirada. A que ainda segura outra marcada continua com ela:
 * sem isso, tudo que vem depois ficaria solto. Devolve quantas voltaram.
 */
function religa(j: Personagem, l: PersonagemLog, d: DadosArvore, p: Pontos): number {
  const fim = new Map(l.passos.map((x) => [p.ids[x.id], x.mais])), tirada = new Set([...fim].filter(([n, mais]) => n != null && !mais).map(([n]) => n)), asc = new Map(d.nos.map((n) => [n.i, n.a]));
  let voltou = 0;
  for (;;) {
    const r = ligados(d, j.nos, j.classe, j.asc, regrasDe(d, j)), tem = new Set(r.nos);
    if (!r.soltos) return voltou;
    const solta = new Set(j.nos.filter((n) => !tem.has(n))), vizinhos = (n: number) => d.ligacoes.flatMap(([a, b]) => (a === n ? [b] : b === n ? [a] : []));
    const v = [...tirada].find((n) => !j.nos.includes(n) && vizinhos(n).some((x) => tem.has(x) && asc.get(x) === asc.get(n)) && vizinhos(n).some((x) => solta.has(x) && asc.get(x) === asc.get(n)));
    if (v == null) return voltou;
    j.nos.push(v); voltou++;
  }
}
export function doRegistro(l: PersonagemLog, d: DadosArvore, p: Pontos): Personagem {
  const c = classeDe(d, numeros(anda(new Set(), l.passos), p), l.classe);
  if (!c) throw new Error('O registro mostra esse personagem, mas não consegui descobrir a classe dele. Escolha a classe em "Meu personagem não está na lista".');
  const j = novo(l.nome, c.classe, c.asc, l.nivel);
  segue(j, l, d, p);
  j.nosDe = 'registro';
  // de fábrica valem os bônus sem escolha: quase todo personagem que passou da campanha tem, e a tela pede para conferir
  if (j.nivel >= 65) j.bonus = p.bonus.filter((b) => !b.op).map((b) => ({ no: b.no }));
  return j;
}
/** Marca o ponto com o caminho até ele, ou desmarca com tudo que dependia dele. */
export function ponto(j: Personagem, no: number, conjunto: Conjunto, d: DadosArvore): string {
  const n = d.nos.find((x) => x.i === no), tem = new Set(ligados(d, j.nos, j.classe, j.asc, regrasDe(d, j)).nos);
  if (!n || n.t === 'inicio' || n.t === 'asc') throw new Error('Esse ponto não se marca.');
  if (n.a && n.a !== j.asc) throw new Error('Esse ponto é de outra ascendência.');
  const nome = n.p || n.n;
  // o que o registro mostra e ainda não liga na árvore continua guardado até a pessoa marcar o caminho
  const fora = j.nos.filter((x) => !tem.has(x) && x !== no);
  if (tem.has(no)) {
    const era = SETS.findIndex((s) => j[s]?.includes(no)) + 1;
    if (conjunto && era !== conjunto) {
      // o que só se alcança por este ponto também só pode valer com o mesmo conjunto
      const fica = new Set(ligados(d, [...tem].filter((x) => x !== no), j.classe, j.asc, regrasDe(d, j)).nos), vai = n.a ? [no] : [...tem].filter((x) => x === no || (!fica.has(x) && !d.nos.find((y) => y.i === x)?.a));
      soNo(j, vai, conjunto);
      return vai.length > 1 ? `${nome} e ${vai.length - 1} que dependem dele: só no conjunto de armas ${conjunto}` : `${nome}: só no conjunto de armas ${conjunto}`;
    }
    const antes = tem.size;
    j.nos = [...ligados(d, [...tem].filter((x) => x !== no), j.classe, j.asc, regrasDe(d, j)).nos, ...fora];
    soTem(j);
    const foi = antes - (j.nos.length - fora.length);
    return foi > 1 ? `${nome} e mais ${foi - 1} que dependiam dele, desmarcados` : `${nome}, desmarcado`;
  }
  const l = caminho(d, [...tem], no);
  if (!l.length) throw new Error('Não achei caminho até esse ponto.');
  j.nos = [...new Set([...tem, ...l, ...fora])];
  if (conjunto) soNo(j, l, conjunto);
  return l.length > 1 ? `${nome} e ${l.length - 1} no caminho, marcados` : `${nome}, marcado`;
}
/** Uma habilidade por nome: a nova entra no lugar da antiga, e o que ela não trouxe continua como estava. */
export function poeSkill(j: Personagem, s: Pick<HabilidadeJogo, 'en' | 'nivel' | 'de'> & Partial<HabilidadeJogo>): void {
  const i = j.skills.findIndex((x) => x.en === s.en), era = j.skills[i];
  const n: HabilidadeJogo = { qualidade: era?.qualidade ?? 0, suportes: era?.suportes ?? [], conjunto: era?.conjunto ?? 0, ...(era?.dentro ? { dentro: era.dentro } : {}), ...(era?.parte ? { parte: era.parte } : {}), ...(era?.corr && s.de === 'foto' ? { corr: true } : {}), ...s };
  if (i < 0) j.skills.push(n); else j.skills[i] = n;
}
