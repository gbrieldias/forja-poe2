// Monta a melhor rara possível para um espaço, a partir de uma peça lisa. A peça em uso entra só como referência: o ganho é sempre contra a
// build inteira de hoje, e nenhum atributo dela vira exigência por estar nela.
// Cada escolha é medida de novo com as anteriores já na peça, porque os atributos se multiplicam e têm retorno que cai.
import { falta, faltaToda, ganhoDe, mediaDe } from '../../../shared/otimiza';
import type { Conta, Exigencia, Objetivo, Sinergia, Sondado } from '../../../shared/tipos';

/** `c`: a build inteira com a peça e mais este atributo. `v`: quanto ele acrescenta, em % da build de hoje, para somar com os outros. */
export type Medida1 = Sondado & { c: Conta };
export interface Sonda { antes: Conta; l: Medida1[] }
export interface Escolha { m: Medida1; linhas: string[] }
export interface Montada { raw: string; usa: Escolha[]; c: Conta; ganho: number; falta: number; passos: { linhas: string[]; ganho: number; falta: number }[] }
export interface Pedido { slot: string; base: string; antes: Conta; o: Objetivo; exige: Exigencia[];
  /** ids que a pessoa quer sempre, e os que não quer */ quer?: string[]; fora?: string[];
  /** linhas da peça em uso que ela pediu para manter */ mantem?: { linhas: string[]; tipo: 'Prefix' | 'Suffix'; familia: string }[];
  /** tiers do meio, mais fáceis de achar e mais baratos */ meio?: boolean;
  /** sem a volta que tenta trocar cada escolha */ rapido?: boolean }
const NUM = /\d+(?:\.\d+)?/g;
export const molde = (t: string): string => t.replace(NUM, '#');
/** Sorteio que se repete com a mesma semente: a mesma build dá sempre a mesma resposta. */
export const sorteio = (semente: number) => (): number => { semente |= 0; semente = (semente + 0x6d2b79f5) | 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Raras que o jogo permite, de 4 a 6 atributos, cada uma como lista de linhas. `topo`: só os tantos melhores tiers. */
export function sorteia(mods: Pick<Sondado, 'tipo' | 'familia' | 'especial' | 'parte' | 'tiers'>[], n: number, r: () => number, topo = Infinity): string[][] {
  const um = <T>(l: T[]): T => l[Math.floor(r() * l.length)], pool = mods.filter((m) => !m.parte && !m.especial && m.tiers.length);
  if (!pool.length) return [];
  return Array.from({ length: n }, () => {
    const q = 4 + Math.floor(r() * 3), usa: typeof pool = [], fam = new Set<string>(), lado = { Prefix: 0, Suffix: 0 };
    for (let k = 0; k < 60 && usa.length < q; k++) { const m = um(pool); if (lado[m.tipo] >= 3 || fam.has(m.familia)) continue; fam.add(m.familia); lado[m.tipo]++; usa.push(m); }
    return usa.flatMap((m) => {
      const t = um(m.tiers.slice(0, topo)), p = r(), z = t.max.split(' / ');
      return t.min.split(' / ').map((l, j) => { const fim = (z[j].match(NUM) ?? []).map(Number); let x = 0; return l.replace(NUM, (v) => { const de = Number(v), ate = fim[x++] ?? de; return String(Number.isInteger(de) && Number.isInteger(ate) ? Math.round(de + (ate - de) * p) : Number((de + (ate - de) * p).toFixed(2))); }); });
    });
  });
}
/** O valor de cada atributo da peça como o site o soma, pelo id. Linha igual em dois atributos soma nos dois. */
export function valores(peca: string, mods: Pick<Sondado, 't' | 'ids'>[]): Record<string, number> {
  const ids = new Map(mods.filter((m) => m.ids.length === 1).map((m) => [molde(m.t), m.ids[0]])), r: Record<string, number> = {};
  for (const l of peca.split('\n')) { const h = ids.get(molde(l)); if (h) r[h] = (r[h] ?? 0) + mediaDe(l); }
  return r;
}
/** O total que o site chama de `pseudo_total_…`, lido do texto da peça em inglês: resistência ou atributo, somando as linhas que valem por mais de um. */
export function totalDe(peca: string, id: string): number {
  const m = /^pseudo_total_(\w+?)(_resistance)?$/.exec(id); if (!m) return 0;
  const q = m[1], ele = q !== 'chaos'; let s = 0;
  for (const l of peca.split('\n')) {
    const x = m[2] ? /^\+(\d+)% to (.+) Resistances?$/.exec(l) : /^\+(\d+) to (.+)$/.exec(l); if (!x) continue;
    const de = x[2].toLowerCase(); if (de.split(' and ').includes(q) || (m[2] ? ele && de === 'all elemental' : de === 'all attributes')) s += Number(x[1]);
  }
  return s;
}
/** Abaixo disto o ganho é arredondamento da conta. */
const NADA = 0.05;
const raw = (base: string, l: Escolha[], fixas: string[] = []): string => [base, ...fixas, ...l.flatMap((x) => x.linhas)].join('\n');
const texto = (m: Sondado, meio?: boolean): string[] => (m.tiers[meio ? Math.floor(m.tiers.length / 2) : 0]?.min ?? m.min).split(' / ');
/** Primeiro o que falta à build, depois o ganho. */
const melhor = (a: { falta: number; ganho: number }, b: { falta: number; ganho: number }): boolean => (Math.abs(a.falta - b.falta) > 1e-6 ? a.falta < b.falta : a.ganho > b.ganho + 1e-6);

export class Otimizador {
  private readonly ja = new Map<string, Promise<Sonda>>();
  sondas = 0;
  /** `mede`: todos os atributos possíveis, um por vez, em cima da peça. `segue`: lança quando a pessoa cancelou. */
  constructor(private readonly mede: (slot: string, raw: string) => Promise<Sonda>, private readonly segue: () => void = () => undefined) {}
  sonda(slot: string, peca: string): Promise<Sonda> {
    this.segue();
    const k = `${slot}|${peca}`; let r = this.ja.get(k);
    if (!r) { this.sondas++; r = this.mede(slot, peca); this.ja.set(k, r); r.catch(() => this.ja.delete(k)); }
    return r;
  }

  async monta(p: Pedido, comeco: Medida1[] = []): Promise<Montada> {
    const fixas = (p.mantem ?? []).flatMap((x) => x.linhas), presas = p.mantem ?? [];
    const cabe = (l: Escolha[], m: Medida1) => !m.parte && !m.especial && !p.fora?.includes(m.ids[0]) && !presas.some((x) => x.familia === m.familia) && !l.some((x) => x.m.familia === m.familia) && l.filter((x) => x.m.tipo === m.tipo).length + presas.filter((x) => x.tipo === m.tipo).length < 3;
    const nota = (c: Conta) => ({ falta: faltaToda(p.exige, c), ganho: ganhoDe(p.antes, c, p.o) });
    const usa: Escolha[] = comeco.map((m) => ({ m, linhas: texto(m, p.meio) })), passos: Montada['passos'] = [];
    const topo = (l: Medida1[], a: { falta: number; ganho: number }): Medida1 | null => {
      let bom: Medida1 | null = null, n = a;
      for (const m of l) { if (!cabe(usa, m)) continue; const x = nota(m.c); if (x.falta > a.falta + 1e-6) continue; if (a.falta > 1e-6 && x.falta < a.falta - 1e-6 ? !bom || melhor(x, n) : x.ganho > Math.max(n.ganho, a.ganho + NADA) && !(n.falta < a.falta - 1e-6)) { bom = m; n = x; } }
      return bom;
    };
    let s = await this.sonda(p.slot, raw(p.base, usa, fixas));
    for (const id of p.quer ?? []) { const m = s.l.find((x) => x.ids[0] === id && x.ids.length === 1 && cabe(usa, x)); if (m) usa.push({ m, linhas: texto(m, p.meio) }); }
    if (p.quer?.length) s = await this.sonda(p.slot, raw(p.base, usa, fixas));
    for (;;) {
      const a = nota(s.antes); passos.push({ linhas: usa.flatMap((x) => x.linhas), ...a });
      const m = topo(s.l, a); if (!m) break;
      usa.push({ m, linhas: texto(m, p.meio) });
      s = await this.sonda(p.slot, raw(p.base, usa, fixas));
    }
    // a primeira escolha foi feita sem saber das outras: cada uma volta a disputar o lugar com a peça já montada
    if (!p.rapido) for (let volta = 0, mudou = true; mudou && volta < 2; volta++) {
      mudou = false;
      for (let i = usa.length - 1; i >= 0; i--) {
        const era = usa[i]; if (p.quer?.includes(era.m.ids[0])) continue;
        const agora = nota(s.antes); usa.splice(i, 1);
        const t = await this.sonda(p.slot, raw(p.base, usa, fixas)), m = topo(t.l, nota(t.antes));
        if (!m || m.familia === era.m.familia) { usa.splice(i, 0, era); continue; }
        usa.splice(i, 0, { m, linhas: texto(m, p.meio) });
        const u = await this.sonda(p.slot, raw(p.base, usa, fixas));
        if (melhor(nota(u.antes), agora)) { s = u; mudou = true; } else usa[i] = era;
      }
    }
    const fim = nota(s.antes);
    return { raw: raw(p.base, usa, fixas), usa, c: s.antes, ...fim, passos };
  }
  /** O que falta à build coberto, e mais nada: é nesta peça que se mede quanto vale cada atributo livre. */
  coberta(m: Montada, p: Pedido, liso: Sonda): string {
    const so: Escolha[] = [];
    for (const x of m.usa) { const y = liso.l.find((z) => z.familia === x.m.familia && z.ids.join() === x.m.ids.join()); if (y && p.exige.some((e) => falta(e, y.c) < falta(e, liso.antes) - 1e-6)) so.push(x); }
    return raw(p.base, so, (p.mantem ?? []).flatMap((x) => x.linhas));
  }
  /** Na peça montada, quanto cada atributo vale como o último a entrar: o escolhido é medido sem ele, e os outros no lugar do mais fraco do mesmo lado. */
  async cheia(p: Pedido, m: Montada): Promise<Medida1[]> {
    const fixas = (p.mantem ?? []).flatMap((x) => x.linhas), out = new Map<string, Medida1>(), k = (x: Sondado) => x.familia + x.ids.join();
    const sem = await Promise.all(m.usa.map(async (x, i) => { const s = await this.sonda(p.slot, raw(p.base, m.usa.filter((_, j) => j !== i), fixas)); return { x, s, perde: m.ganho - ganhoDe(p.antes, s.antes, p.o) }; }));
    for (const lado of ['Prefix', 'Suffix'] as const) {
      const fraco = sem.filter((y) => y.x.m.tipo === lado).sort((a, b) => a.perde - b.perde)[0] ?? sem.sort((a, b) => a.perde - b.perde)[0], s = fraco?.s ?? (await this.sonda(p.slot, m.raw));
      for (const y of s.l) if (y.tipo === lado) out.set(k(y), y);
    }
    for (const { x, s } of sem) { const y = s.l.find((z) => k(z) === k(x.m)); if (y) out.set(k(y), y); }
    return [...out.values()];
  }
  /**
   * Atributos que rendem juntos mais do que a soma dos dois. `de` é a peça com o que falta coberto. Quem começa cada par são os que mais
   * rendem e também os que mexem em algum número sem render sozinhos: são esses que um teste isolado jogaria fora.
   */
  async sinergias(p: Pedido, de: string, mexe: (m: Medida1, antes: Conta) => number): Promise<{ l: Sinergia[]; par: Medida1[] | null }> {
    const s = await this.sonda(p.slot, de), g0 = ganhoDe(p.antes, s.antes, p.o), g = (c: Conta) => ganhoDe(p.antes, c, p.o) - g0;
    const vale = s.l.filter((m) => !m.parte && !m.especial && !p.fora?.includes(m.ids[0]));
    const fortes = [...vale].sort((a, b) => g(b.c) - g(a.c)).slice(0, 3), calados = vale.filter((m) => Math.abs(g(m.c)) < 0.1 && mexe(m, s.antes) > 0).sort((a, b) => mexe(b, s.antes) - mexe(a, s.antes)).slice(0, 2);
    const so = new Map(vale.map((m) => [m.familia + m.ids.join(), g(m.c)])), l: Sinergia[] = [], vistos = new Set<string>(); let par: Medida1[] | null = null, top = 0;
    for (const x of [...fortes, ...calados]) {
      const t = await this.sonda(p.slot, [de, ...texto(x)].join('\n')), gx = g(t.antes);
      for (const y of t.l) {
        if (y.parte || y.especial || y.familia === x.familia) continue;
        const gy = so.get(y.familia + y.ids.join()); if (gy == null) continue;
        const junto = g(y.c), extra = junto - gx - gy, chave = [x.familia, y.familia].sort().join('+');
        if (vistos.has(chave) || extra < 0.5 || extra < (Math.abs(gx) + Math.abs(gy)) * 0.1) continue;
        vistos.add(chave); l.push({ a: x.t, b: y.t, ids: [x.ids[0], y.ids[0]], soA: gx, soB: gy, junto });
        // para pesquisar o par, cada um precisa ter filtro próprio no site: híbrido não tem
        if (junto > top && x.ids.length === 1 && y.ids.length === 1) { top = junto; par = [x, y]; }
      }
    }
    return { l: l.sort((a, b) => b.junto - b.soA - b.soB - (a.junto - a.soA - a.soB)).slice(0, 8), par };
  }
}
