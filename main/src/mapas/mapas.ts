// Tempo por mapa, Atlas e Rota do Atlas, a partir do registro do jogo. A Rota e o caminho do Atlas vêm de dados/mapas, ou da pasta do usuário quando lá houver um mais novo.
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import type { ArvoreAtlas, EscolhaAtlas, EstadoMapas, FocoAtlas, GuiaFarm, GuiasFarm, RegrasFarm, MapaFeito, NivelFarm, NoAtlas, RumoAtlas } from '../../../shared/tipos';
import { Genesis } from './genesis';
import { PASTA, vale } from './regras';
import { grava, le } from '../database/arquivo';
import type { BaseEstrategias } from '../../../shared/estrategias';
import type { GuiasPassos } from '../../../shared/jornada';
import type { PontoAtlas, RegistroMapas, Visita } from './registro';

/** começo da liga; o que veio antes é de outra */
export const INICIO = new Date(2026, 11, 11).getTime() / 1000;
interface Parada { id: string; ordem: number; nome: string; areas: string[]; tier_minimo?: number; depende_de?: string[]; texto: string }
interface Rota { revisao?: number; patch?: string; pontos_total?: number; paradas: Parada[]; prioridades?: string[]; avisos?: string[] }
interface NoRec { nome: string; porque?: string; opcao?: string; /** nas árvores de liga: o que o jogo pede para abrir */ requisito?: string; ordem?: number; /** basta uma destas paradas feita; sem isso, vale o da fase */ abre?: string[] }
interface Rec { revisao?: number; patch?: string; pesquisado_em?: string; regras?: { pontos_nucleo?: number }; fases: { requisito?: string; abre?: string[]; nos: NoRec[] }[]; liga_arvore?: { nome: string; primeiros?: NoRec[] };
  mestre?: { nome: string; opcao: string; porque: string; enquanto_nao_abre?: { nome: string; opcao: string } } }
interface No extends NoAtlas { id: string; liga: No[] }
const GRUPO: Record<string, string> = { Main: 'Árvore principal', Incursion: 'Temple' };
const LIGAS: [string, string][] = [
  ['Breach', 'Monastery of the Keepers, ao sul. Termine os mapas de Breach que sobraram em volta e repita Xesht: 300 Breach Splinters fazem outra Breachstone. Mapa dá 1 ponto, Xesht 3.'],
  ['Abyss', 'Well of Souls, ao leste. Siga uma Ravine até o fim, vença nas Abyssal Depths e use o Kulemak\'s Invitation. Vessel of Kulemak dá 3 pontos.'],
  ['Ritual', 'Caer Tarth, a oeste. Faça os mapas em volta e a cadeia de cinco mapas até o Bodach. Mapa dá 1 ponto, Bodach 3.'],
  ['Expedition', 'Ruins of Kingsmarch, a sudeste. Siga os chefes da missão até The Aberration, que dá 6 pontos.'],
  ['Delirium', 'The Withered Willow, a sudoeste. Termine os mapas em volta com o Mirror ativo e depois vença o Simulacrum e Tangmazu. Mapa dá 1 ponto, Tangmazu 3.'],
  ['Incursion', 'Lira Vaal, a nordeste. Faça os mapas da região e vença Atziri no templo.'],
];
/** Quantas passivas da ordem de uma liga a Forja pede antes de chamar de farm. É critério da Forja. */
const NUCLEO = 5;
const json = <T>(p: string): T | null => { try { return JSON.parse(readFileSync(p, 'utf8')) as T; } catch { return null; } };
const novo = <T extends { revisao?: number }>(a: T | null, b: T | null): T | null => (b && (!a || (b.revisao ?? 0) >= (a.revisao ?? 0)) ? b : a);
/** Arquivo de fora sem a lista principal não troca o que veio no programa. */
const valeAtlas = (r: Rec | null): Rec | null => (Array.isArray(r?.fases) ? r : null), valeRota = (r: Rota | null): Rota | null => (Array.isArray(r?.paradas) && r.paradas.length ? r : null);
/** O caminho mais curto, saindo do que já está pego, do começo ao alvo. `pode`: por onde ele passa. */
function caminho(tem: Set<No>, alvo: No, pode: (n: No) => boolean = () => true): No[] | null {
  const de = new Map<No, No>([[alvo, alvo]]), fila = [alvo];
  for (let i = 0; i < fila.length; i++) {
    let n = fila[i];
    if (tem.has(n)) { const c: No[] = []; do { n = de.get(n)!; c.push(n); } while (n !== alvo); return c; }
    for (const v of n.liga) if (!de.has(v) && (tem.has(v) || pode(v))) { de.set(v, n); fila.push(v); }
  }
  return null;
}

/** O que o farm escolhido pede numa passiva. Com mais de uma opção, vão todas, cada uma com a condição dela. */
function doFarm(l: EscolhaAtlas[], nome: string): { opcao?: string; porque?: string } {
  const v = l.filter((x) => x.nome === nome && x.opcao);
  return v.length ? { opcao: v.map((x) => (x.quando ? `${x.opcao} (${x.quando[0].toLowerCase()}${x.quando.slice(1)})` : x.opcao)).join(', ou '), porque: v.map((x) => x.porque).join('. ') } : {};
}
/** O que a pessoa quer da árvore vale mais que o farm e que a ordem da Forja: a escolha é dela. */
function doFoco(f: FocoAtlas | undefined, x: NoRec): { opcao?: string; porque?: string } {
  const opcao = f?.opcoes[x.nome], motivo = f?.motivos?.[x.nome];
  if (!f || !(opcao || f.primeiro.includes(x.nome))) return {};
  // o motivo de antes explicava a opção de antes: com outra, ele sai
  return { ...(opcao ? { opcao } : {}), porque: [`Prioridade: ${f.nome}`, motivo ?? (!opcao || opcao === x.opcao ? x.porque : '')].filter(Boolean).join('. ') };
}
const comFoco = (f: FocoAtlas | undefined, x: NoRec): NoRec => ({ ...x, ...doFoco(f, x) });

export class Mapas {
  private readonly nomes: Record<string, string>;
  private readonly emPt: Record<string, string>;
  private pt = false;
  private readonly nos: No[] = [];
  private readonly fios: number[][] = [];
  private readonly porId = new Map<string, No>();
  private rota: Rota = { paradas: [] };
  private rec: Rec | null = null;
  /** a ordem de cada árvore de liga. Fica fora do atlas.json para valer também com um caminho próprio na pasta do usuário */
  private ligas: Record<string, NoRec[]> = {};
  private focos: Record<string, FocoAtlas[]> = {};
  private farm!: RegrasFarm;
  private guias!: GuiasFarm;
  private jornadas!: GuiasPassos;
  private navega!: BaseEstrategias;
  private lidos = '';
  readonly genesis: Genesis;
  private manual: Record<string, { feita: boolean; quando: number }> = {};
  private pontos: Record<string, { tem: boolean; quando: number }> = {};
  /** o que a pessoa marcou nas listas de O que fazer agora, e quando */
  private passos: Record<string, number> = {};
  constructor(private readonly dados: string, private readonly usuario: string) {
    this.genesis = new Genesis(dados, usuario);
    this.nomes = json(path.join(dados, 'mapas', 'nomes.json')) ?? {};
    this.emPt = json(path.join(dados, 'mapas', 'nomes-pt.json')) ?? {};
    for (const l of readFileSync(path.join(dados, 'mapas', 'atlas_arvore.txt'), 'utf8').split(/\r?\n/)) {
      const c = l.split('\t');
      if (c[0] === 'N') {
        const inicio = c[7] === '1', n: No = { i: this.nos.length, id: c[1], x: +c[2], y: +c[3], t: +c[4] as 0 | 1 | 2, g: +c[5], grupo: c[6], inicio, nome: inicio ? (GRUPO[c[6]] ?? c[6]) : c[8], e: inicio ? [] : c[9].split('|').filter(Boolean), op: (c[10] ?? '').split('|').filter(Boolean), liga: [] };
        this.nos.push(n); this.porId.set(n.id, n);
      } else if (c[0] === 'A') { const f = c.slice(1).map(Number), a = this.nos[f[0]], b = this.nos[f[1]]; a.liga.push(b); b.liga.push(a); this.fios.push(f); }
    }
    this.manual = le(this.meu('rota-marcada.json')) ?? {};
    this.pontos = le(this.meu('atlas-marcado.json')) ?? {};
    this.passos = le(this.meu('passos-marcados.json')) ?? {};
    this.carrega();
  }
  /** Nome em inglês de uma área de mapa, pelo código. */
  nomesDasAreas(): Record<string, string> { return this.nomes; }
  private meu(n: string): string { return path.join(this.usuario, 'mapas', n); }
  /** Pode haver um arquivo mais novo na pasta do usuário: ele vale sem abrir a Forja de novo. */
  carrega(): boolean {
    const baixado = (n: string): string => path.join(this.usuario, 'mapas', PASTA, n), de = (n: string): string[] => [baixado(n), this.meu(n)];
    const m = [...de('atlas.json'), ...de('rota.json'), baixado('atlas-ligas.json'), baixado('farm.json'), baixado('farms.json'), baixado('passos.json'), baixado('estrategias.json'), baixado('atlas-focos.json')].map((a) => { try { return statSync(a).mtimeMs; } catch { return 0; } }).join();
    if (this.lidos === m) return false;
    this.lidos = m;
    this.rec = de('atlas.json').reduce((a, x) => novo(a, valeAtlas(json<Rec>(x))), json<Rec>(path.join(this.dados, 'mapas', 'atlas.json')));
    this.rota = de('rota.json').reduce((a, x) => novo(a, valeRota(json<Rota>(x))), json<Rota>(path.join(this.dados, 'mapas', 'rota.json'))) ?? this.rota;
    // estes não se trocam à mão: só pelo programa ou pela revisão baixada
    const maisNovo = <T extends { revisao?: number }>(n: 'atlas-ligas.json' | 'farm.json' | 'farms.json' | 'passos.json' | 'estrategias.json' | 'atlas-focos.json'): T => { const b = json<T>(baixado(n)); return novo(json<T>(path.join(this.dados, 'mapas', n)), vale(n, b) ? b : null)!; };
    this.ligas = maisNovo<{ revisao?: number; ligas: Record<string, NoRec[]> }>('atlas-ligas.json').ligas;
    this.focos = maisNovo<{ revisao?: number; arvores: Record<string, FocoAtlas[]> }>('atlas-focos.json').arvores;
    const f = maisNovo<RegrasFarm & { revisao?: number; pesquisado_em: string }>('farm.json');
    this.farm = { patch: f.patch, data: f.pesquisado_em.replace(/^(\d+)-(\d+)-(\d+)$/, '$3/$2/$1'), raridade: f.raridade, rende: f.rende, comeco: f.comeco, ligas: f.ligas, outros: f.outros };
    const g = maisNovo<GuiasFarm & { revisao?: number; pesquisado_em: string }>('farms.json');
    this.guias = { patch: g.patch, data: g.pesquisado_em.replace(/^(\d+)-(\d+)-(\d+)$/, '$3/$2/$1'), fontes: g.fontes, farms: g.farms, ...(g.grupo ? { grupo: g.grupo } : {}) };
    this.jornadas = maisNovo<GuiasPassos>('passos.json');
    this.navega = maisNovo<BaseEstrategias>('estrategias.json');
    this.rota.paradas.sort((a, b) => a.ordem - b.ordem);
    return true;
  }
  farms(): GuiasFarm { return this.guias; }
  guiasPassos(): GuiasPassos { return this.jornadas; }
  estrategias(): BaseEstrategias { return this.navega; }
  /** O farm escolhido em Ajustes. A versão que o guia deixou de ter vira a mais próxima, e o farm que saiu da lista vira nenhum. */
  escolha(a: { id: string; nivel: NivelFarm }): EstadoMapas['escolha'] { const guia = this.guias.farms.find((f) => f.id === a.id); return guia ? { guia, versao: guia.niveis.find((v) => v.id === a.nivel) ?? guia.niveis[0] } : null; }
  /** O que a pessoa quer de cada árvore. Foco que saiu da lista vale como nenhum. */
  private quero(q: Record<string, string>): Record<string, FocoAtlas> { return Object.fromEntries(Object.entries(this.focos).flatMap(([g, l]) => { const f = l.find((x) => x.id === q[g]); return f ? [[g, f]] : []; })); }
  arvore(): ArvoreAtlas { return { nos: this.nos.map(({ id: _, liga: __, ...n }) => n), fios: this.fios }; }
  marca(id: string): void {
    if (!this.rota.paradas.some((p) => p.id === id)) return;
    this.manual[id] = { feita: !this.feitas.has(id), quando: Date.now() / 1000 };
    grava(this.meu('rota-marcada.json'), this.manual);
  }
  /** Um item da lista. Os mapas passam e deixam marcas que não servem mais: ficam as 300 últimas. */
  passo(chave: string, feito: boolean): void {
    const l = Object.entries(this.passos).filter(([k]) => k !== chave);
    if (feito) l.push([chave, Date.now() / 1000]);
    this.passos = Object.fromEntries(l.slice(-300));
    grava(this.meu('passos-marcados.json'), this.passos);
  }
  /** Pontos pegos fora deste registro, ou devolvidos sem ele ver. */
  ponto(nos: number[], tem: boolean): void {
    for (const no of nos) { const n = this.nos[no]; if (n && !n.inicio) this.pontos[n.id] = { tem, quando: Date.now() / 1000 }; }
    grava(this.meu('atlas-marcado.json'), this.pontos);
  }
  /** O registro com o que a pessoa corrigiu. O que o jogo escrever depois do clique vale mais que ele. */
  private comMeus(r: Map<string, PontoAtlas>): { pontos: Map<string, PontoAtlas>; meus: string[] } {
    const pontos = new Map(r), meus: string[] = [];
    for (const [id, x] of Object.entries(this.pontos)) { if (!this.porId.has(id) || (r.get(id)?.t ?? 0) > x.quando) continue; pontos.set(id, { id, t: x.quando, pego: x.tem }); if (x.tem) meus.push(id); }
    return { pontos, meus };
  }
  private feitas = new Map<string, string>();

  /** `Matriarch Halls` está nos nomes do jogo como `The Matriarch Halls`. */
  private emP(nome: string): string { return this.pt ? (this.emPt[nome] ?? this.emPt['The ' + nome] ?? this.emPt[nome + ' Chamber'] ?? '') : ''; }
  /** Acampamento de NPC (Hilda, Jado, mercadores) fica fora da lista: o código dele começa como o de um mapa, mas não há o que terminar lá. */
  estado(r: RegistroMapas | null, texto: string, aberto = true, farm: { id: string; nivel: NivelFarm } = { id: '', nivel: 'barato' }, escolhidos: Record<string, string> = {}): EstadoMapas {
    this.pt = r?.pt ?? false;
    const v = (r?.visitas ?? []).filter((m) => m.t >= INICIO), { pontos, meus } = this.comMeus(r?.atlas ?? new Map<string, PontoAtlas>()), prox = this.acha(v, r, pontos), quer = this.quero(escolhidos), a = this.atlas(pontos, meus, quer, this.escolha(farm)?.guia);
    return { focos: this.focos, quer, farm: this.farm, escolha: this.escolha(farm), ligado: !!r, texto, marcados: Object.keys(this.passos).filter((k) => this.passos[k] >= INICIO), abriu: r?.abriu ?? 0, lista: v.filter((m) => m.nivel >= 65 && !/Campsite$/.test(this.nomes[m.id] ?? '')).map((m) => this.feito(m, r!, aberto)), atlas: a, rota: this.anda(prox, a),
      genesis: this.genesis.estado(r, new Set(a.pegos.flatMap((i) => (this.nos[i].grupo === 'Breach' && !this.nos[i].inicio ? [this.nos[i].nome] : []))), INICIO) };
  }
  /** Se o jogo caiu ou o PC desligou, o registro termina dentro do mapa. Sem o jogo aberto, a pessoa não está mais nele. */
  private feito(m: Visita, r: RegistroMapas, aberto: boolean): MapaFeito {
    let mortes = 0, morreu = false;
    for (const [n, q] of m.total) if (r.meu(n)) { mortes += q; morreu ||= (m.agora.get(n) ?? 0) > 0; }
    const ultimo = m === r.aqui, dentro = ultimo && aberto, tempo = m.tempo + (ultimo && !aberto && r.desde != null ? Math.max(0, r.visto - r.desde) : 0);
    return { id: m.id, nome: this.nomes[m.id] ?? m.id, pt: this.emP(this.nomes[m.id] ?? ''), nivel: m.nivel, t: m.t, tempo, vezes: m.vezes, mortes, parada: this.rota.paradas.find((p) => p.areas.includes(m.id))?.id ?? '', dentro, desde: dentro ? r.desde : null, morreu: morreu && !dentro, vale: !dentro && !morreu };
  }

  // ---------- rota ----------
  /** O registro não diz se um mapa foi completado: conta como feito quando a pessoa sai dele sem morrer e abre outro. */
  private acha(v: Visita[], r: RegistroMapas | null, pontos: Map<string, PontoAtlas>): string {
    const ps = this.rota.paradas, por = new Map(ps.map((p) => [p.id, p])), deArea = new Map(ps.flatMap((p) => p.areas.map((x) => [x, p] as const))), feitas = (this.feitas = new Map<string, string>()), quando = new Map<string, number>();
    // a última vez na versão de missão de cada parada: ela só existe enquanto a missão não foi feita
    const missao = new Map<string, number>();
    for (const m of v) if (m.id.endsWith('_Quest')) { const p = deArea.get(m.id); if (p) missao.set(p.id, m.t); }
    v.forEach((m, i) => {
      const p = deArea.get(m.id);
      if (!p) return;
      // dá para entrar no Monolith ou na Origin Tower só para olhar: se a parada anterior ainda foi feita depois, esta não terminou
      if (p.depende_de?.some((d) => (missao.get(d) ?? 0) > m.t)) return;
      quando.set(p.id, m.t);
      const morreu = [...m.agora].some(([n, q]) => q > 0 && r!.meu(n));
      if (m.falou || (i < v.length - 1 && !morreu)) feitas.set(p.id, 'Marcada pelo registro: você saiu sem morrer e foi para outro mapa');
    });
    // um ponto do Atlas que só abre depois de uma parada prova que ela foi feita, mesmo fora deste registro
    for (const f of this.rec?.fases ?? []) for (const x of f.nos) { const ab = x.abre ?? f.abre ?? []; if (ab.length === 1 && por.has(ab[0]) && !feitas.has(ab[0]) && [...pontos.values()].some((p) => p.pego && p.t >= INICIO && this.porId.get(p.id)?.nome === x.nome)) feitas.set(ab[0], `Marcada pelo Atlas: ${x.nome} só abre depois dela`); }
    const antes = (p: Parada): void => { for (const d of p.depende_de ?? []) { const q = por.get(d); if (q && !feitas.has(d)) feitas.set(d, 'Marcada pelo registro: você já chegou à parada seguinte'); if (q) antes(q); } };
    for (const p of ps) if (quando.has(p.id) || feitas.has(p.id)) antes(p);
    // o clique da pessoa vale, até ela voltar à parada
    for (const [id, x] of Object.entries(this.manual)) if (x.feita) feitas.set(id, 'Marcada por você'); else if (!((quando.get(id) ?? 0) > x.quando)) feitas.delete(id);
    return ps.find((p) => p.areas.length && !feitas.has(p.id) && (p.depende_de ?? []).every((d) => feitas.has(d)))?.id ?? '';
  }
  private anda(proxima: string, a: EstadoMapas['atlas']): EstadoMapas['rota'] {
    const ps = this.rota.paradas, feitas = this.feitas;
    return {
      patch: this.rota.patch ?? '', total: this.rota.pontos_total ?? 75, gastos: a.principal.tem, proxima,
      paradas: ps.map((p) => ({ id: p.id, nome: p.nome, pt: this.emP(p.nome), mao: !p.areas.length, tier: p.tier_minimo ?? 0, texto: p.texto, feita: feitas.has(p.id), como: feitas.get(p.id) ?? '', antes: p.depende_de ?? [] })),
      prioridades: this.rota.prioridades ?? [], avisos: this.rota.avisos ?? [],
      ligas: LIGAS.map(([g, t]) => ({ nome: GRUPO[g] ?? g, tem: a.grupos[g]?.tem ?? 0, de: a.grupos[g]?.de ?? 0, texto: t })).filter((x) => x.de),
    };
  }

  // ---------- atlas ----------
  private atlas(pontos: Map<string, PontoAtlas>, meus: string[], quer: Record<string, FocoAtlas>, guia?: GuiaFarm): EstadoMapas['atlas'] {
    const tem = new Set<No>(this.nos.filter((n) => n.inicio)), vistos: No[] = [], soltos: number[] = [];
    for (const p of pontos.values()) { const n = p.pego && p.t >= INICIO ? this.porId.get(p.id) : undefined; if (n) vistos.push(n); }
    vistos.sort((a, b) => a.i - b.i).forEach((n) => tem.add(n));
    // um ponto só existe ligado ao começo: o que falta no meio foi pego fora deste registro
    const ok = new Set<No>();
    const espalha = (fila: No[]): void => { for (let i = 0; i < fila.length; i++) for (const x of fila[i].liga) if (tem.has(x) && !ok.has(x)) { ok.add(x); fila.push(x); } };
    const raizes = this.nos.filter((n) => n.inicio);
    raizes.forEach((n) => ok.add(n)); espalha([...raizes]);
    for (const n of vistos) if (!ok.has(n)) { for (const p of caminho(ok, n) ?? []) if (!tem.has(p)) { tem.add(p); soltos.push(p.i); } espalha([...ok]); }
    const grupos: Record<string, { tem: number; de: number }> = {};
    for (const n of this.nos) if (!n.inicio) { const g = (grupos[n.grupo] ??= { tem: 0, de: 0 }); g.de++; if (tem.has(n)) g.tem++; }
    // antes do rumo: ele vai somando em `tem` o que ainda falta pegar
    const notaveis = [...tem].filter((n) => n.grupo === 'Main' && !n.inicio && n.t > 0).map((n) => n.nome);
    const pegos = [...tem].map((n) => n.i), rumo: RumoAtlas[] = [], dicas: Record<number, string> = {}, rec = this.rec;
    const poe = (lado: 1 | 2, x: NoRec, n: No, c: No[], requisito: string, aberto: boolean, doFoco = false): void => {
      c.forEach((p) => tem.add(p));
      rumo.push({ lado, liga: lado === 2 ? (GRUPO[n.grupo] ?? n.grupo) : '', no: n.i, nome: n.nome, pt: this.emP(n.nome), aberto, clica: c[0].nome, agora: c[0].i, opcao: x.opcao ?? '', porque: x.porque ?? '', requisito, nos: c.map((p) => p.i), quer: doFoco });
    };
    const segue = (l: NoRec[], g: string, foco?: FocoAtlas): void => {
      // o que a pessoa quer vem antes: primeiro o que já abre, depois o que espera algo no jogo, e só então o resto da ordem
      const fechado = new Set(l.filter((x) => x.requisito).map((x) => x.nome)), meus = (foco?.primeiro ?? []).flatMap((nome) => l.find((x) => x.nome === nome) ?? []), antes = meus.filter((x) => !x.requisito);
      for (const [k, x] of [...antes, ...meus, ...l].entries()) for (const n of this.nos) {
        if (n.inicio || n.grupo !== g || n.nome !== x.nome) continue;
        dicas[n.i] = [x.opcao && `Escolha: ${x.opcao}`, x.porque, x.requisito && !tem.has(n) && `Abre com: ${x.requisito}`].filter(Boolean).join('. ');
        // ponto da ordem que fica no meio do caminho entra na lista por conta própria: ele também tem escolha e motivo
        for (let foi = true; foi && !tem.has(n);) {
          foi = false;
          const c = caminho(tem, n, (p) => k >= antes.length || !fechado.has(p.nome)), i = c?.findIndex((p) => p === n || l.some((q) => q.nome === p.nome)) ?? -1;
          if (c && i >= 0) { const q = l.find((r) => r.nome === c[i].nome) ?? x; poe(2, q, c[i], c.slice(0, i + 1), q.requisito ?? '', true, k < antes.length + meus.length); foi = true; }
        }
      }
    };
    // a árvore principal: sempre o primeiro da ordem que já dá para pegar; o que espera uma parada da Rota volta quando ela for feita
    const doMain = (nome: string): No | undefined => this.nos.find((n) => !n.inicio && n.grupo === 'Main' && n.nome === nome);
    const vez = (x: NoRec): number => { const i = quer['Main']?.primeiro.indexOf(x.nome) ?? -1; return i < 0 ? (x.ordem ?? 999) : i - 1000; };
    // o foco pode pedir um ponto que a ordem não cita: ele entra sem espera, e só vale para os que o jogo abre desde o começo
    const fases = [...(rec?.fases ?? [])], citados = new Set(fases.flatMap((f) => (f.nos ?? []).map((x) => x.nome))), extras = (quer['Main']?.primeiro ?? []).filter((x) => !citados.has(x));
    if (extras.length) fases.push({ nos: extras.map((nome) => ({ nome })) });
    const lista = fases.flatMap((f) => (f.nos ?? []).flatMap((x) => { const n = doMain(x.nome); return n ? [{ x: comFoco(quer['Main'], { ...x, ...doFarm(guia?.atlas ?? [], x.nome) }), n, abre: x.abre ?? f.abre ?? [], requisito: (x.abre ?? f.abre ?? []).map((id) => this.rota.paradas.find((p) => p.id === id)?.nome ?? '').filter(Boolean).join(' ou ') }] : []; })).sort((a, b) => vez(a.x) - vez(b.x));
    const preso = new Set(lista.filter((y) => y.abre.length && !y.abre.some((id) => this.feitas.has(id))).map((y) => y.n));
    for (const { x, n, requisito } of lista) dicas[n.i] = [x.opcao && `Escolha: ${x.opcao}`, x.porque, preso.has(n) && !tem.has(n) && requisito && `Abre com: ${requisito}`].filter(Boolean).join('. ');
    // fora do caminho recomendado, a dica ainda diz a escolha
    for (const [nome, opcao] of Object.entries(quer['Main']?.opcoes ?? {})) { const n = doMain(nome); if (n && !dicas[n.i]) dicas[n.i] = `Escolha: ${opcao}. Prioridade: ${quer['Main'].nome}`; }
    // o caminho inteiro até o que a pessoa quer, como se nada estivesse fechado: ponto fora dele não é gasto em nome da escolha
    const precisa = new Set(tem), alvos = lista.filter((y) => quer['Main']?.primeiro.includes(y.x.nome)).map((y) => y.n);
    for (const n of [...alvos.filter((y) => !preso.has(y)), ...alvos.filter((y) => preso.has(y))]) if (!precisa.has(n)) for (const p of (preso.has(n) ? null : caminho(precisa, n, (q) => !preso.has(q))) ?? caminho(precisa, n) ?? []) precisa.add(p);
    for (const aberto of [true, false]) for (let foi = true; foi;) {
      foi = false;
      for (const alvo of lista) {
        if (tem.has(alvo.n)) continue;
        // o que a pessoa quer pode ainda estar fechado: até ele abrir, os pontos vão para o caminho até a porta
        const doFoco = alvos.includes(alvo.n), porta = aberto && preso.has(alvo.n);
        if (porta && !doFoco) continue;
        const todo = caminho(tem, alvo.n, (n) => (!doFoco || precisa.has(n)) && (porta || !aberto || !preso.has(n))), c = porta ? todo?.slice(0, todo.findIndex((p) => preso.has(p))) : todo;
        if (!c?.length) continue;
        // com um foco, o alvo pode estar longe: o que a ordem já recomenda no meio do caminho entra antes, com a escolha dele
        const i = quer['Main'] ? c.findIndex((p) => lista.some((q) => q.n === p)) : c.length - 1, y = lista.find((q) => q.n === c[i]), fim = y ? i : c.length - 1;
        poe(1, y?.x ?? { nome: c[fim].nome, porque: `Caminho até ${alvo.x.nome}` }, c[fim], c.slice(0, fim + 1), aberto ? '' : (y ?? alvo).requisito, aberto, doFoco); foi = true; break;
      }
    }
    const lg = rec?.liga_arvore?.nome ?? '', g = lg === 'Temple' ? 'Incursion' : lg;
    // a ordem é a da Forja; a escolha e o motivo de um caminho próprio valem na liga dele
    for (const [nome, l] of Object.entries(this.ligas)) {
      const meus = new Map((nome === lg ? (rec?.liga_arvore?.primeiros ?? []) : []).map((x) => [x.nome, x]));
      segue(l.map((x) => comFoco(quer[nome], { ...x, ...meus.get(x.nome), ...(guia?.liga === nome ? doFarm(guia.ligaAtlas, x.nome) : {}) })), nome === 'Temple' ? 'Incursion' : nome, quer[nome]);
    }
    const m = rec?.mestre, nucleo: Record<string, { falta: number; nomes: string[] }> = {};
    for (const [nome, l] of Object.entries(this.ligas)) {
      const livres = l.filter((x) => !x.requisito).map((x) => x.nome), nomes = [...new Set([...(quer[nome]?.primeiro ?? []).filter((x) => livres.includes(x)), ...livres])].slice(0, NUCLEO);
      nucleo[nome] = { nomes, falta: rumo.filter((r) => r.lado === 2 && r.liga === nome && nomes.includes(r.nome)).reduce((s, r) => s + r.nos.length, 0) };
    }
    return {
      notaveis, nucleo,
      data: (rec?.pesquisado_em ?? '').replace(/^(\d+)-(\d+)-(\d+)$/, '$3/$2/$1'), patch: rec?.patch ?? '', pegos, soltos, meus: meus.map((id) => this.porId.get(id)!.i), rumo, dicas, grupos,
      principal: { tem: grupos['Main']?.tem ?? 0, de: rec?.regras?.pontos_nucleo ?? grupos['Main']?.de ?? 0 }, liga: { nome: lg, tem: grupos[g]?.tem ?? 0, de: grupos[g]?.de ?? 0 },
      mestre: m ? { nome: m.nome, texto: `${m.opcao}. ${m.porque}${m.enquanto_nao_abre ? `. Até abrir: ${m.enquanto_nao_abre.nome}, ${m.enquanto_nao_abre.opcao}` : ''}` } : null,
    };
  }
}
