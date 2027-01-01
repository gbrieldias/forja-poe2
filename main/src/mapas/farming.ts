// O que a pessoa está fazendo nos guias: em que passo parou, o que gostaria de farmar e o que registrou de cada sessão.
// Tudo é dela e fica só no PC. Nada aqui é preenchido sozinho.
import path from 'node:path';
import type { AcaoFarming, EstadoFarming, PedidoSessao } from '../../../shared/tipos';
import { PREF, type PrefFarm } from '../../../shared/conselho-farm';
import { anda, chaveJornada, type AcaoJornada, type AndaJornada, type GuiasPassos, type Jornada } from '../../../shared/jornada';
import type { ItemRenda, Sessao } from '../../../shared/rendimento';
import { MECANICAS, type Mecanica } from '../../../shared/atlas-rota';
import { ETAPAS, INVESTE, PERFIL, PRIORIDADES, VISOES, VISTA, type Etapa, type Investe, type PerfilNav, type Prioriza, type VistaNav, type Visao } from '../../../shared/estrategias';
import type { NivelFarm } from '../../../shared/tipos';
import { grava, le } from '../database/arquivo';

interface Salvo { formato: 1; jornadas: Record<string, Jornada>; sessoes: Sessao[]; pref: PrefFarm; vistas: string[]; fixa: boolean; /** o objetivo de cada personagem e liga */ nav: Record<string, PerfilNav>; vistaNav: VistaNav }
const MAX_J = 60, MAX_S = 400, MAX_I = 80;
type O = Record<string, unknown>;
const o = (x: unknown): O => (x && typeof x === 'object' && !Array.isArray(x) ? (x as O) : {}), t = (x: unknown, max = 200): string => (typeof x === 'string' ? x.slice(0, max) : ''), n = (x: unknown, max = 1e9): number => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? Math.min(max, x) : 0);
const l = (x: unknown, max: number): unknown[] => (Array.isArray(x) ? x.slice(0, max) : []), textos = (x: unknown, max: number): string[] => l(x, max).map((y) => t(y)).filter(Boolean);
const um = <T extends string>(x: unknown, de: readonly T[], padrao: T): T => (de.includes(x as T) ? (x as T) : padrao);
const itens = (x: unknown): ItemRenda[] => l(x, MAX_I).map(o).filter((y) => t(y['nome'])).map((y) => ({ nome: t(y['nome'], 80), qt: n(y['qt'], 1e6), cada: n(y['cada'], 1e6), ...(y['raro'] === true ? { raro: true } : {}) }));
const chaves = <T extends string>(x: object): T[] => Object.keys(x) as T[];
function perfilNav(x: unknown): PerfilNav {
  const p = o(x), mec = (y: unknown): Mecanica | null => (typeof y === 'string' && Object.hasOwn(MECANICAS, y) ? (y as Mecanica) : null);
  return { objetivo: t(p['objetivo'], 24), mecanica: mec(p['mecanica']), investe: um<Investe>(p['investe'], chaves(INVESTE), ''), prioridade: um<Prioriza>(p['prioridade'], chaves(PRIORIDADES), PERFIL.prioridade), tempo: n(p['tempo'], 600), mapas: Math.max(1, Math.round(n(p['mapas'], 20)) || PERFIL.mapas),
    etapa: um<Etapa | ''>(p['etapa'], ['', ...chaves<Etapa>(ETAPAS)], ''), atlas: um(p['atlas'], ['', 'falta', 'cheio'], ''), evitar: l(p['evitar'], 12).map(mec).filter((y): y is Mecanica => !!y), guardar: p['guardar'] !== false, comecou: n(p['comecou'], 1e11) };
}
/** Arquivo antigo, pela metade ou mexido à mão: vale o que dá para entender, e o resto volta ao começo. */
export function arrumaFarming(bruto: unknown): Salvo {
  const b = o(bruto), p = o(b['pref']), jornadas: Record<string, Jornada> = {};
  for (const [k, v] of Object.entries(o(b['jornadas'])).slice(-MAX_J)) {
    const j = o(v);
    if (!t(j['farm']) || !t(j['passo'])) continue;
    jornadas[k.slice(0, 200)] = { farm: t(j['farm'], 40), nivel: um<NivelFarm>(j['nivel'], ['barato', 'eficiente', 'melhor'], 'barato'), estado: um<AndaJornada>(j['estado'], ['indo', 'pausada', 'parada'], 'pausada'), passo: t(j['passo'], 40), feitos: textos(j['feitos'], 40), mapas: n(j['mapas'], 1e6), comecou: n(j['comecou'], 1e11), mexeu: n(j['mexeu'], 1e11) };
  }
  const sessoes = l(b['sessoes'], MAX_S).map(o).filter((s) => t(s['id']) && t(s['farm'])).map((s): Sessao => ({ id: t(s['id'], 40), farm: t(s['farm'], 40), personagem: t(s['personagem'], 80), liga: t(s['liga'], 60), de: n(s['de'], 1e11), ate: s['ate'] == null ? null : n(s['ate'], 1e11), mapas: n(s['mapas'], 1e5), minutos: n(s['minutos'], 1e6), gastos: itens(s['gastos']), ganhos: itens(s['ganhos']) }));
  const dif = p['dificuldade'];
  return {
    formato: 1, jornadas, sessoes, vistas: textos(b['vistas'], 200), fixa: b['fixa'] === true, nav: Object.fromEntries(Object.entries(o(b['nav'])).slice(-MAX_J).map(([k, v]) => [k.slice(0, 200), perfilNav(v)])),
    vistaNav: { visao: um<Visao>(o(b['vistaNav'])['visao'], chaves(VISOES), VISTA.visao), frente: ([3, 4, 5] as const).find((x) => x === o(b['vistaNav'])['frente']) ?? VISTA.frente, mini: o(b['vistaNav'])['mini'] === true, junta: o(b['vistaNav'])['junta'] !== false },
    pref: { orcamento: um(p['orcamento'], ['', 'pouco', 'medio', 'alto'], ''), prioridade: um(p['prioridade'], ['', 'lucro', 'constancia', 'facil', 'rapido'], ''), dificuldade: dif === 1 || dif === 2 || dif === 3 ? dif : PREF.dificuldade, favoritas: textos(p['favoritas'], 20), evitar: textos(p['evitar'], 20), calar: textos(p['calar'], 4) as PrefFarm['calar'] },
  };
}
export class Farming {
  private readonly arquivo: string;
  private s: Salvo;
  constructor(usuario: string, private readonly agora: () => number = () => Math.floor(Date.now() / 1000)) { this.arquivo = path.join(usuario, 'mapas', 'farming.json'); this.s = arrumaFarming(le(this.arquivo)); }
  private guarda(): void { grava(this.arquivo, this.s); }
  nav(q: { personagem: string; liga: string }): PerfilNav { return this.s.nav[chaveJornada(q.personagem, q.liga, '')] ?? PERFIL; }
  /** Objetivo novo recomeça a contagem do que foi feito por ele. */
  guardaNav(q: { personagem: string; liga: string }, p: PerfilNav): void {
    const k = chaveJornada(q.personagem, q.liga, ''), antes = this.nav(q), novo = { ...p, comecou: p.objetivo !== antes.objetivo || p.mecanica !== antes.mecanica ? this.agora() : antes.comecou };
    delete this.s.nav[k]; this.s.nav[k] = novo; this.s.nav = Object.fromEntries(Object.entries(this.s.nav).slice(-MAX_J)); this.guarda();
  }
  guardaVista(v: VistaNav): void { this.s.vistaNav = v; this.guarda(); }
  estado(q: { personagem: string; nome: string; liga: string; farm: string }): EstadoFarming {
    const j = q.farm ? (this.s.jornadas[chaveJornada(q.personagem, q.liga, q.farm)] ?? null) : null, meu = chaveJornada(q.personagem, q.liga, '');
    return { personagem: q.personagem, nome: q.nome, liga: q.liga, jornada: j, outras: Object.entries(this.s.jornadas).filter(([k, x]) => k.startsWith(meu) && x.farm !== q.farm && x.estado !== 'parada').map(([, x]) => x).sort((a, b) => b.mexeu - a.mexeu), sessoes: this.s.sessoes, pref: this.s.pref, vistas: this.s.vistas, fixa: this.s.fixa, nav: this.nav(q), vistaNav: this.s.vistaNav };
  }
  anda(q: { personagem: string; liga: string }, g: GuiasPassos, farm: string, nivel: NivelFarm, a: AcaoJornada, id?: string): Jornada {
    const guia = g.guias[farm];
    if (!guia) throw new Error('Esta estratégia ainda não tem passo a passo.');
    const k = chaveJornada(q.personagem, q.liga, farm), antes = this.s.jornadas[k] ?? null;
    if (!antes && a !== 'comeca') throw new Error('Comece a estratégia antes.');
    const j = anda(antes, guia, farm, nivel, a, this.agora(), id), sobe = j.mapas - (antes?.mapas ?? 0);
    // a mexida por último fica no fim: é a ordem em que as antigas saem
    delete this.s.jornadas[k]; this.s.jornadas[k] = j;
    this.s.jornadas = Object.fromEntries(Object.entries(this.s.jornadas).slice(-MAX_J));
    const aberta = this.aberta(q, farm);
    if (aberta && sobe === 1) aberta.mapas++;
    this.guarda();
    return j;
  }
  private aberta(q: { personagem: string; liga: string }, farm: string): Sessao | undefined { return this.s.sessoes.find((s) => s.ate === null && s.farm === farm && s.personagem === q.personagem && s.liga === q.liga); }
  faz(a: AcaoFarming): void {
    if (a.pref) this.s.pref = a.pref;
    if (a.vista) this.s.vistas = [...this.s.vistas.filter((x) => x !== a.vista), a.vista].slice(-200);
    if (a.fixa !== undefined) this.s.fixa = a.fixa;
    this.guarda();
  }
  sessao(q: { personagem: string; liga: string }, p: PedidoSessao): void {
    const acha = (): Sessao => { const s = this.s.sessoes.find((x) => x.id === p.id); if (!s) throw new Error('Esta sessão não existe mais.'); return s; }, t0 = this.agora();
    switch (p.o) {
      case 'abre': {
        if (this.s.sessoes.some((s) => s.ate === null)) throw new Error('Já há uma sessão aberta. Encerre a atual antes de abrir outra.');
        let id = t0.toString(36); while (this.s.sessoes.some((s) => s.id === id)) id += 'x';
        this.s.sessoes = [{ id, farm: p.farm!, personagem: q.personagem, liga: q.liga, de: t0, ate: null, mapas: 0, minutos: 0, gastos: [], ganhos: [] }, ...this.s.sessoes].slice(0, MAX_S); break;
      }
      case 'fecha': { const s = acha(); s.ate = t0; s.minutos ||= Math.max(1, Math.round((t0 - s.de) / 60)); break; }
      case 'apaga': acha(); this.s.sessoes = this.s.sessoes.filter((x) => x.id !== p.id); break;
      case 'muda': { const s = acha(); if (p.mapas !== undefined) s.mapas = p.mapas; if (p.minutos !== undefined) s.minutos = p.minutos; break; }
      case 'poe': { const s = acha(), al = s[p.lado!]; if (al.length >= MAX_I) throw new Error(`Cabem ${MAX_I} itens de cada lado.`); al.push(p.item!); break; }
      case 'tira': acha()[p.lado!].splice(p.i!, 1); break;
    }
    this.guarda();
  }
}
