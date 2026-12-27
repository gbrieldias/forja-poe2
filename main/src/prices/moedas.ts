// Tela Currency: o preço de tudo o que se troca em pilha, com o histórico público da troca de moedas da GGG (Currency Exchange).
// Ele não pede cadastro e sai uma vez por hora. A conta e as regras estão em docs/API_GGG.md.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { EstadoMoedas, PrecoMoeda } from '../../../shared/tipos';
import { grava, le } from '../database/arquivo';
import { textoDaGema } from '../pob/gemas';
import { baixaJson, ErroSite } from '../services/rede';

const TROCA = 'https://web.poecdn.com/api/currency-exchange/poe2/';
const DIV = 'Metadata/Items/Currency/CurrencyModValues', EX = 'Metadata/Items/Currency/CurrencyAddModToRare', CH = 'Metadata/Items/Currency/CurrencyRerollRare';
const HORA = 3600, SEMANA = 7 * 86400;
/** Muito item quase não gira: uma hora só deixaria a maioria sem preço. */
const AGORA = 7, ANTES = 3;
/** Uma hora movimentada passa do limite comum das outras consultas. */
const GRANDE = { max: 60_000_000, ms: 60_000 };

export interface Mercado { league: string; market_id: string; volume_traded: Record<string, number> }
interface Precos { liga: string; quando: number; exalted: number; chaos: number; itens: PrecoMoeda[] }
interface Base { ids: Record<string, [nome: string, grupo: string]>; efeitos: Record<string, [onde: string, linhas: string[]][]>; precos: Precos | null }
interface Guardado { precos: Precos | null; favoritas: string[] }
type Soma = Map<string, Map<string, [dei: number, recebi: number]>>;

/** Quanto se deu de um item por outro, somado nas horas todas, nos dois sentidos. */
function soma(l: Mercado[]): Soma {
  const s: Soma = new Map();
  const junta = (a: string, qa: number, b: string, qb: number) => {
    const m = s.get(a) ?? new Map<string, [number, number]>(), x = m.get(b) ?? [0, 0];
    s.set(a, m); m.set(b, [x[0] + qa, x[1] + qb]);
  };
  for (const m of l) {
    const [a, b] = m.market_id.split('|'), qa = m.volume_traded[a], qb = m.volume_traded[b];
    if (qa > 0 && qb > 0) { junta(a, qa, b, qb); junta(b, qb, a, qa); }
  }
  return s;
}
/** O valor de cada item em Divine Orb, pela média do que trocou de mão contra Divine, Exalted e Chaos, e quanto girou. */
export function contaPrecos(l: Mercado[]): { exalted: number; chaos: number; vale: Map<string, { divine: number; volume: number }> } | null {
  const s = soma(l), par = (a: string, b: string): number => { const x = s.get(a)?.get(b); return x ? x[1] / x[0] : 0; };
  let ex = par(DIV, EX), ch = par(DIV, CH);
  ex ||= ch * par(CH, EX);
  ch ||= ex * par(EX, CH);
  if (!ex || !ch) return null;
  const base = new Map([[DIV, 1], [EX, 1 / ex], [CH, 1 / ch]]), vale = new Map<string, { divine: number; volume: number }>();
  for (const [id, m] of s) {
    let q = 0, d = 0;
    for (const [b, [dei, recebi]] of m) { const v = base.get(b); if (v) { q += dei; d += recebi * v; } }
    if (q > 0) vale.set(id, { divine: base.get(id) ?? d / q, volume: d });
  }
  return { exalted: ex, chaos: ch, vale };
}
/** Sem liga escolhida, vale a mais movimentada que não é a permanente nem uma variação dela. */
function maisViva(l: Mercado[]): string {
  const n = new Map<string, number>();
  for (const m of l) if (!/standard|hardcore|^hc |ssf/i.test(m.league)) n.set(m.league, (n.get(m.league) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

export class Moedas {
  private readonly arquivo: string;
  private base: Base | null = null;
  private g: Guardado;
  private indo: Promise<{ texto: string }> | null = null;
  /** `liga`: a escolhida em Preços e moedas, ou vazio. `anda`: quantas horas já vieram, de quantas. */
  constructor(private readonly dados: string, usuario: string, private readonly liga: () => string, private readonly anda: (feitas: number, total: number) => void, private readonly agora = () => Date.now()) {
    this.arquivo = path.join(usuario, 'moedas.json');
    const g = le<Partial<Guardado>>(this.arquivo);
    this.g = { precos: g?.precos ?? null, favoritas: Array.isArray(g?.favoritas) ? g.favoritas : [] };
  }
  private le(): Base { return (this.base ??= JSON.parse(readFileSync(path.join(this.dados, 'moedas.json'), 'utf8')) as Base); }
  /** O mais novo entre o que veio com o programa e o que foi baixado, e só da liga em que se joga: o preço de outra engana. */
  private precos(): Precos | null {
    const liga = this.liga(), b = this.le().precos, l = [this.g.precos, b].filter((p): p is Precos => !!p && (!liga || p.liga === liga));
    return l.sort((x, y) => y.quando - x.quando)[0] ?? null;
  }
  estado(): EstadoMoedas {
    const p = this.precos();
    return { liga: p?.liga ?? this.liga(), quando: p?.quando ?? 0, exalted: p?.exalted ?? 0, chaos: p?.chaos ?? 0, itens: p?.itens ?? [], favoritas: this.g.favoritas };
  }
  favorita(nome: string, sim: boolean): void {
    const f = this.g.favoritas.filter((n) => n !== nome);
    this.salva({ ...this.g, favoritas: sim ? [...f, nome].sort() : f });
  }
  efeito(nome: string): [string, string[]][] {
    const e = this.le().efeitos, t = Object.hasOwn(e, nome) ? null : textoDaGema(this.dados, nome)?.texto;
    return t ? [['', t.split('\n')]] : Object.hasOwn(e, nome) ? e[nome] : [];
  }
  /** Dois cliques seguidos valem por um. */
  atualiza(): Promise<{ texto: string }> { return (this.indo ??= this.busca().finally(() => { this.indo = null; })); }

  private async busca(): Promise<{ texto: string }> {
    const fim = Math.floor(this.agora() / 1000 / HORA) * HORA, antes = this.precos();
    if (antes && antes.quando >= fim * 1000) return { texto: `Estes já são os preços mais novos. A troca oficial fecha a próxima hora às ${hora((fim + HORA) * 1000)}.` };
    const horas = [...Array.from({ length: AGORA }, (_, k) => fim - HORA * (k + 1)), ...Array.from({ length: ANTES }, (_, k) => fim - SEMANA - HORA * (k + 1))];
    const novas: Mercado[] = [], velhas: Mercado[] = [];
    let liga = this.liga() || antes?.liga || '', ultima = 0, quedas = 0, falha: Error | null = null;
    for (const [k, h] of horas.entries()) {
      this.anda(k, horas.length);
      try {
        const r = await baixaJson<{ markets?: Mercado[] }>(TROCA + h, 'as trocas dessa hora', GRANDE), todos = Array.isArray(r.markets) ? r.markets.filter((m) => m && typeof m.market_id === 'string' && !!m.volume_traded) : [];
        quedas = 0;
        liga ||= maisViva(todos);
        const l = todos.filter((m) => m.league === liga);
        if (k >= AGORA) velhas.push(...l);
        else if (l.length) { novas.push(...l); ultima = Math.max(ultima, h + HORA); }
      } catch (e) {
        // uma hora que falta não estraga a conta; recusa, pausa ou duas quedas seguidas encerram
        const c = e instanceof ErroSite ? e.codigo : 0;
        falha = e as Error;
        if (c === 429 || c === 403 || (c !== 404 && ++quedas > 1)) break;
      }
    }
    const r = contaPrecos(novas);
    if (!r) throw new Error(`${falha && !novas.length ? falha.message : `A troca oficial não trouxe preços${liga ? ` da liga ${liga}` : ''}.`} ${antes ? 'Os preços antigos continuam.' : ''}`.trim());
    const era = contaPrecos(velhas)?.vale, ids = this.le().ids, quando = ultima * 1000, itens = new Map((antes?.liga === liga ? antes.itens : []).map((p) => [p.nome, p])), feitos = new Map<string, PrecoMoeda>();
    for (const [id, x] of r.vale) {
      if (!Object.hasOwn(ids, id)) continue;
      const [nome, grupo] = ids[id], v = era?.get(id), p: PrecoMoeda = { nome, grupo: itens.get(nome)?.grupo ?? grupo, divine: x.divine, volume: x.volume, semana: v ? (x.divine / v.divine - 1) * 100 : null, quando, oficial: true };
      // dois códigos com o mesmo nome: vale o que mais gira
      if (!((feitos.get(nome)?.volume ?? -1) >= p.volume)) feitos.set(nome, p);
    }
    for (const [n, p] of feitos) itens.set(n, p);
    this.salva({ ...this.g, precos: { liga, quando, exalted: r.exalted, chaos: r.chaos, itens: [...itens.values()] } });
    return { texto: `${feitos.size} de ${itens.size} itens com o preço das trocas até ${hora(quando)}.${feitos.size < itens.size ? ' Os outros não foram trocados nas últimas horas e ficaram com o preço que tinham.' : ''}` };
  }
  private salva(g: Guardado): void { grava(this.arquivo, g); this.g = g; }
}
const hora = (t: number): string => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
