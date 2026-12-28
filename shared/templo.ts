// O Vaal Temple: que nível cada sala tem, o que o templo rende e onde pôr as cartas da vez.
// As regras vêm de dados/mapas/templo.json (fontes em docs/FEATURES.md). Aqui só há a conta; quem coloca cada sala no jogo é a pessoa.
import type { CasaTemplo, DadosTemplo, EstadoTemplo, ObjetivoTemplo, SalaTemplo } from './tipos';

export const LADO = 9;
/** `E9`: a letra é a coluna, o número é a linha. A linha 1 é a da Atziri; a 9, a da entrada. */
export const nomeCasa = (i: number): string => 'ABCDEFGHI'[i % LADO] + (Math.floor(i / LADO) + 1);
export const indice = (c: string): number => (/^[A-I][1-9]$/.test(c) ? c.charCodeAt(0) - 65 + (Number(c[1]) - 1) * LADO : -1);
const VIZINHAS = Array.from({ length: LADO * LADO }, (_, i) => { const c = i % LADO, r = Math.floor(i / LADO), v: number[] = []; if (r) v.push(i - LADO); if (c < LADO - 1) v.push(i + 1); if (r < LADO - 1) v.push(i + LADO); if (c) v.push(i - 1); return v; });
const dist = (a: number, b: number): number => Math.abs((a % LADO) - (b % LADO)) + Math.abs(Math.floor(a / LADO) - Math.floor(b / LADO));
/** As três que não são sala comum: abrem para tudo, menos entre as que só aceitam Path. */
export const FIXAS: Record<string, string> = { path: 'Path', architect: "Architect's Chamber", restrita: 'Sala restrita' };
/** Os lados de uma casa, na ordem de `VIZINHAS`: em cima à direita, embaixo à direita, embaixo à esquerda, em cima à esquerda. */
export const LADOS = [1, 2, 4, 8] as const;
const lado = (a: number, b: number): number => (b === a - LADO ? 1 : b === a + 1 ? 2 : b === a + LADO ? 4 : 8), oposto = (d: number): number => (d > 2 ? d >> 2 : d << 2);
/** `path6` é um Path com saída nos lados 2 e 4. Sem número, a forma não é conhecida, e ele serve em qualquer lado. */
export const daCarta = (c: string): CasaTemplo => { const m = /^path(\d+)$/.exec(c); return m ? { s: 'path', p: Number(m[1]) } : { s: c }; };
const passa = (s: string): boolean => s in FIXAS;

export interface Conta {
  /** a sala que está valendo: uma Garrison pode ter virado Legion ou Transcendent Barracks */
  sala: (string | null)[]; nivel: number[]; ligada: boolean[]; soma: Record<string, number>;
  /** chegou ao Architect; chegou à casa debaixo da Atziri */
  architect: boolean; atziri: boolean; pontos: number;
}
export interface Passo { carta: string; casa: string; porque: string[]; /** posição da carta na mão */ mao: number }
export interface Plano { passos: Passo[]; sobram: string[]; antes: Conta; depois: Conta }

interface Regra { s: SalaTemplo; abre: Set<string> }
export class Templo {
  private readonly por = new Map<string, Regra>();
  private readonly viram: SalaTemplo[];
  readonly entrada: number;
  readonly fim: number;
  constructor(readonly d: DadosTemplo) {
    for (const s of d.salas) this.por.set(s.id, { s, abre: new Set(s.abre) });
    this.viram = d.salas.filter((s) => s.vira);
    this.entrada = indice(d.entrada); this.fim = indice(d.atziri);
  }
  dados(id: string): SalaTemplo | null { return this.por.get(id)?.s ?? null; }
  /** O nome que aparece no jogo naquele nível. Legion e Transcendent Barracks só existem do nível II em diante. */
  nome(id: string, nivel = 1): string { id = daCarta(id).s; const s = this.dados(id); return s ? s.nomes[Math.min(s.nomes.length - 1, Math.max(0, nivel - (s.vira ? 2 : 1)))] : (FIXAS[id] ?? id); }
  curto(id: string): string { return this.dados(id)?.curto ?? ({ path: 'Path', architect: 'Architect', restrita: 'Restrita' }[id] ?? id); }
  objetivo(id: string): ObjetivoTemplo { return this.d.objetivos.find((o) => o.id === id) ?? this.d.objetivos[0]; }

  /** Duas salas lado a lado só abrem uma para a outra quando uma muda a outra. */
  abre(a: string, b: string): boolean {
    if (a === 'vault' || b === 'vault') return a === 'path' || b === 'path';
    if (passa(a) || passa(b)) return true;
    return !!this.por.get(a)?.abre.has(b) || !!this.por.get(b)?.abre.has(a);
  }
  /** Duas casas vizinhas estão ligadas. Entre dois Paths, basta que um deles tenha saída para o outro. */
  private liga(casas: readonly (CasaTemplo | null)[], sala: readonly (string | null)[], a: number, b: number): boolean {
    if (!sala[a] || !sala[b]) return false;
    if (sala[a] !== 'path' || sala[b] !== 'path') return this.abre(sala[a], sala[b]);
    const d = lado(a, b);
    return !!((casas[a]?.p ?? 15) & d) || !!((casas[b]?.p ?? 15) & oposto(d));
  }
  /** Em que uma Garrison se transforma ao lado daquelas salas. */
  private virou(casas: readonly (CasaTemplo | null)[], i: number): string | null {
    const c = casas[i];
    if (!c) return null;
    for (const s of this.viram) if (s.vira!.de === c.s && VIZINHAS[i].some((v) => casas[v]?.s === s.vira!.com)) return s.id;
    return c.s;
  }

  conta(casas: readonly (CasaTemplo | null)[], o: ObjetivoTemplo, teto: 3 | 4 = 3): Conta {
    const n = casas.length, sala = casas.map((_, i) => this.virou(casas, i)), ligada = new Array<boolean>(n).fill(false), nivel = new Array<number>(n).fill(0), ocupadas: number[] = [];
    for (let i = 0; i < n; i++) if (sala[i]) { ocupadas.push(i); nivel[i] = 1; }
    if (sala[this.entrada]) {
      const fila = [this.entrada]; ligada[this.entrada] = true;
      for (let k = 0; k < fila.length; k++) for (const v of VIZINHAS[fila[k]]) if (!ligada[v] && this.liga(casas, sala, fila[k], v)) { ligada[v] = true; fila.push(v); }
    }
    const limita = (i: number, x: number): number => Math.min(teto, Math.max(x, casas[i]!.n ?? 0));
    // primeiro o que não depende do nível de ninguém: assim a energia já sai com o alcance certo
    const depois: number[] = [], comEnergia: number[] = [];
    for (const i of ocupadas) {
      const s = this.por.get(sala[i]!)?.s;
      if (!s) continue;
      const r = s.sobe, viz = VIZINHAS[i];
      let x = 1;
      for (const t of r.cada ?? []) if (viz.some((v) => sala[v] === t)) x++;
      if (r.conta) x += Math.max(0, viz.filter((v) => r.conta!.includes(sala[v] ?? '')).length - 1);
      if (r.soma) x += viz.filter((v) => sala[v] === r.soma).length;
      if (r.energia) comEnergia.push(i);
      if (r.copia) depois.push(i);
      nivel[i] = limita(i, x);
      if (r.energia) nivel[i] = x;
    }
    if (comEnergia.length) {
      const chega = new Map<number, number>();
      for (const g of ocupadas) {
        const alcance = this.por.get(sala[g]!)?.s.alcance;
        if (!alcance) continue;
        const max = alcance[nivel[g] - 1], visto = new Set<number>();
        let borda = VIZINHAS[g].filter((v) => sala[v] === 'path');
        for (let passo = 1; borda.length && passo <= max; passo++) { const mais: number[] = []; for (const p of borda) { if (visto.has(p)) continue; visto.add(p); for (const v of VIZINHAS[p]) if (sala[v] === 'path' && !visto.has(v) && this.liga(casas, sala, p, v)) mais.push(v); } borda = mais; }
        for (const i of comEnergia) if (VIZINHAS[i].some((v) => visto.has(v))) chega.set(i, (chega.get(i) ?? 0) + 1);
      }
      for (const i of comEnergia) nivel[i] = limita(i, nivel[i] + Math.min(this.por.get(sala[i]!)!.s.sobe.energia!, chega.get(i) ?? 0));
    }
    for (const i of depois) { const de = this.por.get(sala[i]!)!.s.sobe.copia!; nivel[i] = limita(i, Math.max(1, ...VIZINHAS[i].map((v) => (sala[v] === de ? nivel[v] : 1)))); }

    // o que rende: da quarta sala igual em diante cada uma vale menos, a começar pelas de nível mais baixo
    const lista = new Map<string, number[]>();
    for (const i of ocupadas) if (ligada[i] && this.por.has(sala[i]!)) { const l = lista.get(sala[i]!); if (l) l.push(nivel[i]); else lista.set(sala[i]!, [nivel[i]]); }
    const rep = this.d.repetida, peso = (k: number): number => rep[Math.min(k, rep.length - 1)] / (k >= rep.length ? 2 ** (k - rep.length + 1) : 1), reforco: Record<string, number> = {}, soma: Record<string, number> = {};
    for (const [id, l] of lista) { l.sort((a, b) => b - a); const r = this.por.get(id)!.s.reforca; if (r) { const v = l.reduce((s, x, k) => s + r.v[x - 1] * peso(k), 0); for (const t of r.salas) reforco[t] = (reforco[t] ?? 0) + v; } }
    for (const [id, l] of lista) for (const [e, v] of Object.entries(this.por.get(id)!.s.da)) soma[e] = (soma[e] ?? 0) + l.reduce((s, x, k) => s + v[x - 1] * peso(k), 0) * (1 + (reforco[id] ?? 0) / 100);
    let pontos = 0;
    for (const e in soma) pontos += soma[e] * (o.pesos[e] ?? 0);
    const arq = ocupadas.find((i) => sala[i] === 'architect'), architect = arq != null && ligada[arq], atziri = ligada[this.fim];
    return { sala, nivel, ligada, soma, architect, atziri, pontos };
  }

  /** O que ainda não rende, mas deixa render na próxima vez: caminho andado até o Architect e a Atziri, e lugar vago para o que falta subir. Só ordena os planos; nunca aparece como ganho. */
  private futuro(casas: readonly (CasaTemplo | null)[], c: Conta, o: ObjetivoTemplo, teto: number): number {
    const arq = casas.findIndex((x) => x?.s === 'architect'), alvo = arq >= 0 && !c.architect ? arq : this.fim;
    let perto = 99, espera = 0;
    const vagas = new Map<number, number>();
    for (let i = 0; i < casas.length; i++) {
      const s = c.sala[i];
      if (!s || !c.ligada[i]) continue;
      const vazias = VIZINHAS[i].filter((v) => !casas[v]), livres = vazias.length, r = this.por.get(s)?.s;
      if (livres) perto = Math.min(perto, dist(i, alvo));
      // ao lado de um Path cabe qualquer sala; ao lado de outra sala, só as que combinam com ela
      for (const v of vazias) vagas.set(v, Math.max(vagas.get(v) ?? 0, s === 'path' ? 1 : 0.3));
      if (r && livres && c.nivel[i] < teto && !r.sobe.jogo) for (const e in r.da) espera += (r.da[e][Math.min(teto, c.nivel[i] + 1) - 1] - r.da[e][c.nivel[i] - 1]) * (o.pesos[e] ?? 0) * 0.12;
      // sala que reforça outras vale a pena mesmo antes de haver o que reforçar
      if (r?.reforca) espera += r.reforca.v[c.nivel[i] - 1] * 0.25;
    }
    return espera + Math.min(8, [...vagas.values()].reduce((a, b) => a + b, 0)) * 1.5 + (c.architect ? 12 * o.atziri : 0) + (c.atziri ? 12 * o.atziri : 0) - (perto < 99 ? perto : 18) * 1.5 * o.atziri;
  }

  /** As casas em que a carta pode entrar agora: encostada em algo que abre para ela e que já chega à entrada. */
  lugares(casas: readonly (CasaTemplo | null)[], carta: string, c: Conta): number[] {
    const s = this.dados(carta), { s: id, p } = daCarta(carta), r: number[] = [];
    if (s?.max && casas.filter((x) => x?.s === carta).length >= s.max) return r;
    for (let i = 0; i < casas.length; i++) {
      if (casas[i]) continue;
      // um Path só entra onde uma saída dele encosta em outro Path, ou na entrada
      const porta = i === this.entrada && (id === 'path' ? !!((p ?? 15) & 4) : id !== 'vault');
      if (!porta && !VIZINHAS[i].some((v) => c.ligada[v] && (id === 'path' ? c.sala[v] === 'path' && !!((p ?? 15) & lado(i, v)) : this.abre(c.sala[v]!, id)))) continue;
      if (this.cabe(casas, i, id)) r.push(i);
    }
    return r;
  }
  /** Uma Garrison aceita um só Armoury, um só Spymaster e não serve ao mesmo tempo ao Spymaster e ao Synthflesh Lab: ela só se transforma uma vez. */
  private cabe(casas: readonly (CasaTemplo | null)[], i: number, carta: string): boolean {
    const s = (k: number): string => (k === i ? carta : (casas[k]?.s ?? ''));
    for (const g of [i, ...VIZINHAS[i]]) {
      if (s(g) !== 'garrison') continue;
      const v = VIZINHAS[g].map(s), q = (x: string): number => v.filter((y) => y === x).length;
      if (q('armoury') > 1 || q('spymaster') > 1 || (q('spymaster') && q('synthflesh'))) return false;
    }
    return true;
  }

  /** `nao`: o que o jogo recusou, como `depot@E8`. Busca em feixe: guarda os melhores tabuleiros a cada carta. */
  planeja(casas: readonly (CasaTemplo | null)[], cartas: readonly string[], o: ObjetivoTemplo, teto: 3 | 4 = 3, nao: ReadonlySet<string> = new Set(), largura = 40): Plano {
    interface Ramo { casas: (CasaTemplo | null)[]; c: Conta; v: number; resta: string[]; feito: [string, number][] }
    const antes = this.conta(casas, o, teto), nota = (x: readonly (CasaTemplo | null)[], c: Conta): number => c.pontos + this.futuro(x, c, o, teto);
    let feixe: Ramo[] = [{ casas: [...casas], c: antes, v: nota(casas, antes), resta: [...cartas], feito: [] }], melhor = feixe[0];
    for (let k = 0; k < cartas.length && feixe.length; k++) {
      const novos = new Map<string, Ramo>();
      for (const r of feixe) for (const carta of new Set(r.resta)) for (const i of this.lugares(r.casas, carta, r.c)) {
        if (nao.has(`${carta}@${nomeCasa(i)}`)) continue;
        const feito: [string, number][] = [...r.feito, [carta, i]], chave = feito.map((f) => f.join('@')).sort().join();
        if (novos.has(chave)) continue;
        const x = [...r.casas]; x[i] = daCarta(carta);
        const c = this.conta(x, o, teto), resta = [...r.resta]; resta.splice(resta.indexOf(carta), 1);
        novos.set(chave, { casas: x, c, v: nota(x, c), resta, feito });
      }
      feixe = [...novos.values()].sort((a, b) => b.v - a.v).slice(0, largura);
      if (feixe[0] && feixe[0].v > melhor.v + 1e-9) melhor = feixe[0];
    }
    // cada passo é contado por cima do anterior, na ordem em que se coloca
    const passos: Passo[] = [], x = [...casas], usadas = new Set<number>();
    let c = antes;
    for (const [carta, i] of melhor.feito) {
      x[i] = daCarta(carta);
      const d = this.conta(x, o, teto), mao = cartas.findIndex((q, k) => q === carta && !usadas.has(k)); usadas.add(mao);
      passos.push({ carta, casa: nomeCasa(i), porque: this.porque(c, d, i), mao }); c = d;
    }
    return { passos, sobram: cartas.filter((_, k) => !usadas.has(k)), antes, depois: melhor.c };
  }
  private porque(a: Conta, b: Conta, i: number): string[] {
    const r: string[] = [], s = b.sala[i]!, ROM = ['', 'I', 'II', 'III', 'IV'];
    for (let k = 0; k < b.sala.length; k++) {
      if (k === i || !b.sala[k] || !a.sala[k]) continue;
      if (a.sala[k] !== b.sala[k]) r.push(`Transforma a ${this.curto(a.sala[k]!)} em ${nomeCasa(k)} em ${this.curto(b.sala[k]!)}, nível ${ROM[b.nivel[k]]}`);
      else if (b.nivel[k] > a.nivel[k]) r.push(`Sobe ${this.curto(b.sala[k]!)} em ${nomeCasa(k)} para o nível ${ROM[b.nivel[k]]}`);
    }
    if (b.nivel[i] > 1) r.push(`Já entra no nível ${ROM[b.nivel[i]]}${s !== 'path' && this.dados(s)?.vira ? `, como ${this.curto(s)}` : ''}`);
    if (b.architect && !a.architect) r.push('Liga o caminho ao Architect');
    if (b.atziri && !a.atziri) r.push('Chega à porta da Atziri');
    if (!r.length) {
      const d = this.dados(s), e = d && Object.entries(d.da).find(([, v]) => v[b.nivel[i] - 1]);
      r.push(d?.reforca ? `Aumenta o efeito de ${d.reforca.salas.map((q) => this.curto(q)).join(', ')} em ${d.reforca.v[b.nivel[i] - 1]}%` : e ? `+${e[1][b.nivel[i] - 1]}% de ${this.d.efeitos[e[0]]}` : 'Abre caminho para as próximas');
    }
    return r;
  }

  /** O que acontece quando a sala cai: ligando duas ou mais, vira Path; na ponta, some. Regra do jogo desde a 0.5. */
  cai(casas: readonly (CasaTemplo | null)[], i: number): (CasaTemplo | null)[] {
    const x = [...casas], sala = casas.map((_, k) => this.virou(casas, k)), s = sala[i];
    if (!s) return x;
    const juntas = VIZINHAS[i].filter((v) => sala[v] && this.abre(s, sala[v]!)).length + (i === this.entrada ? 1 : 0);
    x[i] = juntas > 1 && s !== 'path' ? { s: 'path' } : null;
    return x;
  }
  /** Onde gastar os dois Medallions que mudam uma sala: proteger a que faria mais falta, e subir um nível a que mais rende com isso. */
  medalhoes(casas: readonly (CasaTemplo | null)[], o: ObjetivoTemplo, teto: 3 | 4 = 3): { protege: number | null; sobe: number | null } {
    const c = this.conta(casas, o, teto);
    let protege: number | null = null, sobe: number | null = null, p = 0.5, q = 0.5;
    for (let i = 0; i < casas.length; i++) {
      if (!casas[i] || !c.ligada[i] || !this.por.has(c.sala[i]!)) continue;
      const perde = c.pontos - this.conta(this.cai(casas, i), o, teto).pontos;
      if (perde > p) { p = perde; protege = i; }
      if (c.nivel[i] >= teto || this.por.get(c.sala[i]!)!.s.nomes.length === 1) continue;
      const x = [...casas]; x[i] = { ...x[i]!, n: c.nivel[i] + 1 };
      const ganha = this.conta(x, o, teto).pontos - c.pontos;
      if (ganha > q) { q = ganha; sobe = i; }
    }
    return { protege, sobe };
  }
}
export const vazio = (): EstadoTemplo => ({ casas: {}, cartas: [], objetivo: 'itens', nivel4: false, nao: [] });
export const tabuleiro = (e: EstadoTemplo): (CasaTemplo | null)[] => { const r = new Array<CasaTemplo | null>(LADO * LADO).fill(null); for (const [k, v] of Object.entries(e.casas)) if (indice(k) >= 0) r[indice(k)] = v; return r; };
export const guardaCasas = (t: readonly (CasaTemplo | null)[]): EstadoTemplo['casas'] => Object.fromEntries(t.flatMap((x, i) => (x ? [[nomeCasa(i), x]] : [])));
