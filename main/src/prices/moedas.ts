// As cotações da Forja. É o único lugar que diz quanto vale cada moeda e cada item de pilha: Currency, preço de um item, Upgrader e Conselheiro perguntam aqui.
// A fonte é o histórico público da troca de moedas da GGG (Currency Exchange): não pede cadastro e sai uma vez por hora. A conta está em shared/economia.ts, e as regras, em docs/API_GGG.md.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { cota, type HoraDaLiga, type Trocas } from '../../../shared/economia';
import type { EstadoMoedas, PrecoMoeda } from '../../../shared/tipos';
import { grava, le } from '../database/arquivo';
import { textoDaGema } from '../pob/gemas';
import { baixaJson, ErroSite } from '../services/rede';

const TROCA = 'https://web.poecdn.com/api/currency-exchange/poe2/';
const BASES = ['Metadata/Items/Currency/CurrencyModValues', 'Metadata/Items/Currency/CurrencyAddModToRare', 'Metadata/Items/Currency/CurrencyRerollRare'];
const HORA = 3600, SEMANA = 7 * 86400;
/** Muito item quase não gira: a conta pode voltar até sete horas. As três da semana anterior dão a variação. */
const AGORA = 7, ANTES = 3;
/** Uma hora movimentada passa do limite comum das outras consultas. */
const GRANDE = { max: 60_000_000, ms: 60_000 };
/** O arquivo de uma hora aparece logo depois que ela fecha. Cada PC espera um pouco diferente, para não pedirem todos juntos. */
const FOLGA_MS = 150_000;
/** Depois de uma falha: 2, 5, 15 e 30 minutos. A pausa que o site pedir vale sempre. */
const ESPERAS = [120_000, 300_000, 900_000, 1_800_000];

interface Mercado { league: string; market_id: string; volume_traded: Record<string, number> }
interface Precos { liga: string; quando: number; exalted: number; chaos: number; itens: PrecoMoeda[] }
interface Base { ids: Record<string, [nome: string, grupo: string]>; efeitos: Record<string, [onde: string, linhas: string[]][]>; precos: Precos | null; /** como um anúncio escreve a moeda, e o nome dela */ siglas?: Record<string, string> }
interface Guardado { precos: Precos | null; favoritas: string[] }
/** Uma hora já resumida, de todas as ligas: trocar de liga não baixa nada de novo, e uma liga nunca toca nos números da outra. */
interface Hora { h: number; ligas: Record<string, HoraDaLiga> }
interface Guardadas { formato: 1; horas: Hora[] }

/** Resume o arquivo de uma hora: de cada item, por liga, o que foi trocado contra Divine, Exalted e Chaos. O que não tem nome no jogo fica de fora. */
export function resume(l: Mercado[], ids: Base['ids']): Hora['ligas'] {
  const r: Hora['ligas'] = {};
  const junta = (liga: string, a: string, qa: number, b: string, qb: number) => {
    const i = BASES.indexOf(b), nome = Object.hasOwn(ids, a) ? ids[a][0] : '';
    if (i < 0 || !nome) return;
    const t = ((r[liga] ??= {})[nome] ??= [0, 0, 0, 0, 0, 0] as Trocas);
    t[i * 2] += qa; t[i * 2 + 1] += qb;
  };
  for (const m of l) {
    const [a, b] = m.market_id.split('|'), qa = m.volume_traded[a], qb = m.volume_traded[b];
    if (typeof m.league === 'string' && m.league !== '__proto__' && qa > 0 && qb > 0) { junta(m.league, a, qa, b, qb); junta(m.league, b, qb, a, qa); }
  }
  return r;
}
const permanente = (n: string): boolean => /standard|hardcore|^hc |ssf|early access|\(PL\d+\)/i.test(n);
/** Sem liga escolhida, vale a mais movimentada que não é a permanente nem uma variação dela. */
function maisViva(h: Hora[]): string {
  const n = new Map<string, number>();
  for (const x of h) for (const [l, i] of Object.entries(x.ligas)) if (!permanente(l)) n.set(l, (n.get(l) ?? 0) + Object.keys(i).length);
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

export class Moedas {
  private readonly arquivo: string;
  private readonly arqHoras: string;
  private base: Base | null = null;
  private g: Guardado;
  private horas: Hora[];
  private indo: Promise<{ texto: string }> | null = null;
  /** a primeira hora do pedido em andamento: quem só quer a cotação não espera as outras */
  private primeira: Promise<void> | null = null;
  private relogio: NodeJS.Timeout | null = null;
  private falhas = 0;
  /** o site pediu para esperar até aqui */
  private pausa = 0;
  /** depois de uma falha, quem só precisa do preço não insiste antes disto */
  private tenta = 0;
  private consulta = 0;
  private erro = '';
  /** `liga`: a escolhida, ou vazio. `anda`: quantas horas já vieram, de quantas. `mudou`: há cotação nova. */
  constructor(private readonly dados: string, usuario: string, private readonly liga: () => string, private readonly anda: (feitas: number, total: number) => void, private readonly agora = () => Date.now(), private readonly mudou: () => void = () => undefined, cache = usuario) {
    this.arquivo = path.join(usuario, 'moedas.json');
    this.arqHoras = path.join(cache, 'trocas.json');
    const g = le<Partial<Guardado>>(this.arquivo), h = le<Partial<Guardadas>>(this.arqHoras);
    this.g = { precos: g?.precos ?? null, favoritas: Array.isArray(g?.favoritas) ? g.favoritas : [] };
    this.horas = h?.formato === 1 && Array.isArray(h.horas) ? h.horas.filter((x) => Number.isInteger(x?.h) && !!x.ligas) : [];
  }
  private le(): Base { return (this.base ??= JSON.parse(readFileSync(path.join(this.dados, 'moedas.json'), 'utf8')) as Base); }
  /** O mais novo entre o que veio com o programa e o que foi baixado, e só da liga em que se joga: o preço de outra engana. */
  private precos(): Precos | null {
    const liga = this.liga() || maisViva(this.horas), b = this.le().precos, l = [this.g.precos, b].filter((p): p is Precos => !!p && (!liga || p.liga === liga));
    return l.sort((x, y) => y.quando - x.quando)[0] ?? null;
  }
  estado(): EstadoMoedas {
    const p = this.precos();
    return { liga: p?.liga ?? this.liga(), quando: p?.quando ?? 0, consulta: this.consulta, erro: this.erro, exalted: p?.exalted ?? 0, chaos: p?.chaos ?? 0, itens: p?.itens ?? [], favoritas: this.g.favoritas };
  }
  /** Tudo o que se troca em pilha, com ou sem preço agora. */
  todosOsNomes(): string[] { return [...new Set(Object.values(this.le().ids).map(([n]) => n))]; }
  siglas(): Record<string, string> { return this.le().siglas ?? {}; }
  /** As ligas em que houve troca nas últimas horas. */
  ligas(): string[] { return [...new Set(this.horas.flatMap((x) => Object.keys(x.ligas)))].filter((l) => !/early access|\(PL\d+\)/i.test(l)); }
  /** O preço de um item pelo nome em inglês, em Divine Orb; nulo quando ninguém o trocou. */
  preco(nome: string): PrecoMoeda | null { const p = this.precos(); if (this.porNome?.de !== p) this.porNome = { de: p, m: new Map(p?.itens.map((x) => [x.nome, x])) }; return this.porNome!.m.get(nome) ?? null; }
  private porNome: { de: Precos | null; m: Map<string, PrecoMoeda> } | null = null;
  favorita(nome: string, sim: boolean): void {
    const f = this.g.favoritas.filter((n) => n !== nome);
    this.salva({ ...this.g, favoritas: sim ? [...f, nome].sort() : f });
  }
  efeito(nome: string): [string, string[]][] {
    const e = this.le().efeitos, t = Object.hasOwn(e, nome) ? null : textoDaGema(this.dados, nome)?.texto;
    return t ? [['', t.split('\n')]] : Object.hasOwn(e, nome) ? e[nome] : [];
  }

  // ---------- atualização ----------
  /** A última hora fechada, em segundos. */
  private fim(): number { return Math.floor(this.agora() / 1000 / HORA) * HORA; }
  private tem(h: number): boolean { return this.horas.some((x) => x.h === h); }
  /** Dois pedidos seguidos valem por um. */
  atualiza(): Promise<{ texto: string }> { return (this.indo ??= this.busca().finally(() => { this.indo = null; this.primeira = null; })); }
  /** Quem vai usar um preço chama antes. Com a última hora já aqui, ou o site em pausa, responde na hora; senão espera só a mais nova, e o resto vem depois. Nunca falha: sem internet, fica o último preço bom. */
  async garante(tudo = false): Promise<void> {
    const f = this.fim();
    if (!this.indo) {
      this.troca();
      if (this.tem(f - HORA) || this.agora() < Math.max(this.pausa, this.tenta, this.tem(f - 2 * HORA) ? f * 1000 + FOLGA_MS : 0)) return;
      this.atualiza().catch(() => undefined);
    }
    await (tudo ? this.indo : this.primeira)?.then(() => undefined, () => undefined);
  }
  /** A liga mudou e as horas dela já estão aqui: refaz a conta sem baixar nada. */
  troca(): void { const l = this.liga(); if (this.horas.length && l && this.g.precos?.liga !== l) this.conta(); }
  /** Mantém a cotação em dia com o programa aberto: uma consulta por hora, logo que a hora fecha. */
  comeca(): void { this.desliga(); this.marca(0); }
  desliga(): void { if (this.relogio) clearTimeout(this.relogio); this.relogio = null; }
  private marca(ms: number): void {
    if (this.relogio) clearTimeout(this.relogio);
    this.relogio = setTimeout(() => {
      this.relogio = null;
      const depois = () => {
        const a = this.agora(), prox = (this.fim() + HORA) * 1000 + FOLGA_MS + Math.random() * 60_000 - a;
        this.marca(this.tem(this.fim() - HORA) ? prox : Math.max(this.pausa - a, ESPERAS[Math.min(this.falhas, ESPERAS.length) - 1] ?? ESPERAS[0]));
      };
      (this.tem(this.fim() - HORA) ? Promise.resolve() : this.atualiza()).then(depois, depois);
    }, Math.max(0, ms));
    this.relogio.unref();
  }

  private async busca(): Promise<{ texto: string }> {
    const fim = this.fim(), quer = [...Array.from({ length: AGORA }, (_, k) => fim - HORA * (k + 1)), ...Array.from({ length: ANTES }, (_, k) => fim - SEMANA - HORA * (k + 1))];
    if (this.agora() < this.pausa) throw new Error(`O site das trocas pediu uma pausa. Volta às ${hora(this.pausa)}. ${this.precos() ? 'Os preços antigos continuam.' : ''}`.trim());
    this.horas = this.horas.filter((x) => quer.includes(x.h));
    const falta = quer.filter((h) => !this.tem(h));
    if (!falta.length && this.conta()) return { texto: `Estes já são os preços mais novos. A próxima hora de trocas fecha às ${hora((fim + HORA) * 1000)}.` };
    let quedas = 0, falha: Error | null = null, veio = 0, soltou = false, solta = (): void => undefined;
    this.primeira = new Promise((r) => { solta = r; });
    for (const [k, h] of falta.entries()) {
      this.anda(k, falta.length);
      try {
        const r = await baixaJson<{ markets?: Mercado[] }>(TROCA + h, 'as trocas dessa hora', GRANDE), l = Array.isArray(r.markets) ? r.markets.filter((m) => m && typeof m.market_id === 'string' && !!m.volume_traded) : [];
        quedas = 0;
        // a hora mais nova sem nenhuma troca é arquivo que ainda não saiu
        if (l.length || h < fim - HORA) { this.horas.push({ h, ligas: resume(l, this.le().ids) }); veio++; if (!soltou && this.conta()) { soltou = true; this.mudou(); solta(); } }
      } catch (e) {
        // uma hora que falta não estraga a conta; recusa, pausa ou duas quedas seguidas encerram
        const c = e instanceof ErroSite ? e.codigo : 0;
        falha = e as Error;
        if (c === 429 || c === 403) this.pausa = Math.max(e instanceof ErroSite ? e.volta : 0, this.agora() + 600_000);
        if (c === 429 || c === 403 || (c !== 404 && ++quedas > 1)) break;
      }
    }
    this.anda(falta.length, falta.length);
    solta();
    this.consulta = this.agora();
    if (veio) { this.horas.sort((a, b) => b.h - a.h); try { grava(this.arqHoras, { formato: 1, horas: this.horas } satisfies Guardadas); } catch (e) { console.error('trocas', (e as Error).message); } }
    const n = this.conta(), p = this.precos();
    if (this.tem(fim - HORA)) this.falhas = 0; else this.tenta = this.agora() + ESPERAS[Math.min(this.falhas++, ESPERAS.length - 1)];
    if (!n || (!veio && falha)) {
      const liga = this.liga();
      this.erro = `${falha && !veio ? falha.message : `A troca oficial não trouxe preços${liga ? ` da liga ${liga}` : ''}.`} ${p ? 'Os preços antigos continuam.' : ''}`.trim();
      this.mudou();
      throw new Error(this.erro);
    }
    this.erro = '';
    this.mudou();
    return { texto: `${n} de ${p!.itens.length} itens com o preço das trocas até ${hora(p!.quando)}.${n < p!.itens.length ? ' Os outros não foram trocados nas últimas horas e ficaram com o preço que tinham.' : ''}` };
  }
  /** Refaz os preços da liga com as horas que estão aqui. Devolve quantos itens ganharam preço; zero não apaga nada. */
  private conta(): number {
    const fim = this.fim(), recentes = this.horas.filter((x) => x.h >= fim - HORA * (AGORA + 1)).sort((a, b) => b.h - a.h), velhas = this.horas.filter((x) => x.h < fim - SEMANA + HORA);
    const liga = this.liga() || maisViva(recentes), da = (l: Hora[]): { h: number; i: HoraDaLiga }[] => l.flatMap((x) => (Object.hasOwn(x.ligas, liga) ? [{ h: x.h, i: x.ligas[liga] }] : []));
    const novas = da(recentes), r = cota(novas.map((x) => x.i));
    if (!liga || !r) return 0;
    const era = cota(da(velhas).map((x) => x.i))?.vale, quando = (novas[0].h + HORA) * 1000, antes = [this.g.precos, this.le().precos].filter((p) => p?.liga === liga).sort((a, b) => b!.quando - a!.quando)[0], grupo = this.grupos();
    // conta mais velha que a guardada não toma o lugar dela
    if (antes && antes.quando > quando) return 0;
    const itens = new Map((antes?.itens ?? []).map((p) => [p.nome, p]));
    for (const [nome, x] of r.vale) { const v = era?.get(nome); itens.set(nome, { nome, grupo: itens.get(nome)?.grupo ?? grupo.get(nome) ?? 'Currency', divine: x.divine, volume: x.volume, horas: x.horas, semana: v ? (x.divine / v.divine - 1) * 100 : null, quando, oficial: true }); }
    this.salva({ ...this.g, precos: { liga, quando, exalted: r.exalted, chaos: r.chaos, itens: [...itens.values()] } });
    return r.vale.size;
  }
  private nomeGrupo: Map<string, string> | null = null;
  private grupos(): Map<string, string> { return (this.nomeGrupo ??= new Map(Object.values(this.le().ids).map(([n, g]) => [n, g]))); }
  private salva(g: Guardado): void { grava(this.arquivo, g); this.g = g; }
}
const hora = (t: number): string => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
