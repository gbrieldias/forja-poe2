// A Genesis Tree (Breach): a árvore, os focos sugeridos, de onde vêm os pontos e o que o registro do jogo já mostrou.
// Os dados vêm de dados/mapas/genesis.json (ferramentas/gera-genesis.mjs) e genesis-focos.json, escrito à mão a partir dos guias citados em docs/FEATURES.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { ArvoreGenesis, EstadoGenesis, FocoGenesis, NoGenesis, WombGenesis } from '../../../shared/tipos';
import type { RegistroMapas } from './registro';

interface Fonte { id: string; nome: string; onde: string; como: string; ganha: number; womb?: WombGenesis; atlas?: string }
interface Focos { patch: string; data: string; max: Record<WombGenesis, number>; fontes: Fonte[]; focos: FocoGenesis[] }
interface Marca { sim: boolean; quando: number }
interface Salvo { foco?: string; nos?: Record<string, Marca>; fontes?: Record<string, Marca> }
const FORTALEZA = 'ChayulaLeague_Tower', COLONIA = 'ChayulaLeague_TowerBoss', XESHT = 'BreachDomain_01';
/** quem chegou a uma área já passou pelas de antes */
const ANTES: Record<string, string[]> = { [FORTALEZA]: ['mapa', 'hive'], [COLONIA]: ['mapa', 'hive', 'fortaleza'], [XESHT]: ['mapa', 'hive', 'fortaleza', 'colonia'] };

export class Genesis {
  private readonly nos: (NoGenesis & { id: string })[];
  private readonly fios: ArvoreGenesis['fios'];
  private readonly f: Focos;
  private readonly arq: string;
  private readonly salvo: Salvo;
  /** o que a tela mostrou por último: o clique troca o contrário disso */
  private visto: { pegos: Set<number>; feitas: Set<string> } = { pegos: new Set(), feitas: new Set() };
  constructor(dados: string, usuario: string) {
    const le = <T>(n: string): T => JSON.parse(readFileSync(path.join(dados, 'mapas', n), 'utf8')) as T, a = le<{ nos: (NoGenesis & { id: string })[]; fios: ArvoreGenesis['fios'] }>('genesis.json');
    this.nos = a.nos; this.fios = a.fios; this.f = le('genesis-focos.json');
    this.arq = path.join(usuario, 'mapas', 'genesis.json');
    let s: Salvo = {};
    try { s = (JSON.parse(readFileSync(this.arq, 'utf8')) as Salvo | null) ?? {}; } catch { /* primeira vez, ou o arquivo se estragou */ }
    this.salvo = s;
  }
  arvore(): ArvoreGenesis { return { nos: this.nos.map(({ id: _, ...n }) => n), fios: this.fios, focos: this.f.focos, max: this.f.max, patch: this.f.patch, data: this.f.data }; }
  private guarda(): void { mkdirSync(path.dirname(this.arq), { recursive: true }); writeFileSync(this.arq, JSON.stringify(this.salvo)); }
  foco(id: string): void { if (this.f.focos.some((x) => x.id === id)) { this.salvo.foco = id; this.guarda(); } }
  marcaNo(i: number): void {
    const n = this.nos.find((x) => x.i === i);
    if (!n || n.t === 2) return;
    (this.salvo.nos ??= {})[n.id] = { sim: !this.visto.pegos.has(i), quando: Date.now() / 1000 }; this.guarda();
  }
  marcaFonte(id: string): void {
    if (!this.f.fontes.some((x) => x.id === id)) return;
    (this.salvo.fontes ??= {})[id] = { sim: !this.visto.feitas.has(id), quando: Date.now() / 1000 }; this.guarda();
  }

  /** `atlas`: nomes do que já está pego na árvore de Breach do Atlas; `inicio`: começo da liga */
  estado(r: RegistroMapas | null, atlas: Set<string>, inicio: number): EstadoGenesis {
    const pegos = new Set<number>(), nota = this.salvo.nos ?? {};
    for (const n of this.nos) {
      if (n.t === 2) continue;
      const l = r?.atlas.get(n.id), m = nota[n.id], doLog = l && l.t >= inicio ? l : null;
      // o clique da pessoa vale, até o jogo escrever de novo sobre o mesmo ponto
      if (m && (!doLog || m.quando > doLog.t) ? m.sim : doLog?.pego) pegos.add(n.i);
    }
    const feitas = new Map<string, string>(), quando = new Map<string, number>();
    const poe = (id: string, t: number, como: string): void => { if (!feitas.has(id)) feitas.set(id, como); quando.set(id, Math.max(quando.get(id) ?? 0, t)); };
    for (const e of r?.breach ?? []) {
      if (e.t < inicio) continue;
      for (const id of ANTES[e.id] ?? []) poe(id, e.t, 'O registro do jogo mostra que você já passou daqui');
      if (e.id === XESHT && e.saiu && !e.mortes.some((n) => r!.meu(n))) poe('xesht', e.t, 'Marcado pelo registro: você entrou no Twisted Domain e saiu sem morrer');
    }
    for (const f of this.f.fontes) if (f.atlas && atlas.has(f.atlas)) poe(f.id, 0, 'O registro do jogo mostra que você já pegou');
    for (const [id, m] of Object.entries(this.salvo.fontes ?? {})) if (m.sim) feitas.set(id, 'Marcado por você'); else if (!((quando.get(id) ?? 0) > m.quando)) feitas.delete(id);
    this.visto = { pegos, feitas: new Set(feitas.keys()) };
    const pontos = {} as EstadoGenesis['pontos'];
    for (const w of Object.keys(this.f.max) as WombGenesis[]) {
      const usados = this.nos.filter((n) => n.womb === w && pegos.has(n.i)).length;
      // ponto usado prova que foi ganho, mesmo que o registro não diga onde
      pontos[w] = { usados, ganhos: Math.max(usados, this.f.fontes.filter((f) => feitas.has(f.id) && (f.womb ?? w) === w).reduce((s, f) => s + f.ganha, 0)) };
    }
    return {
      foco: this.salvo.foco ?? this.f.focos[0].id, pegos: [...pegos], pontos,
      fontes: this.f.fontes.map((f) => ({ id: f.id, nome: f.nome, onde: f.onde, como: f.como, ganha: f.ganha, womb: f.womb ?? null, feita: feitas.has(f.id), marcou: feitas.get(f.id) ?? '' })),
    };
  }
}
