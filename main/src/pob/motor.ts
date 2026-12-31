// Mantém a build aberta no Path of Building e leva ele até o que foi pedido pelo caminho mais curto:
// trocar um cenário ou uma peça não recarrega a build. Segue processo.rs da versão 0.5.
import { createHash } from 'node:crypto';
import type { Combate, ParteSkill, Resumo } from '../../../shared/tipos';
import { PARADO, type Ajudante } from './ajudante';

export interface SkillSalva { en: string; nivel: number | null; base: number | null; qualidade: number | null; suportes: string[]; dentro?: { en: string; nivel: number; qualidade: number }[]; parte?: ParteSkill;
  /** troca de suportes feita na Forja, para uma habilidade só ("Nome#1"): a gema continua com o nível e a qualidade que tem */
  id?: string }
export interface Sessao {
  codigo: string; pecas: Record<string, string>; nivel: number | null; skills: SkillSalva[]; cenario: string; proprio: Record<string, unknown>; combate?: Combate; manual: string | null;
  /** sem o que a Forja acrescenta às contas: a build vai para o Path of Building puro */
  cru?: boolean;
}
export type ResumoBruto = Resumo & { bases?: Record<string, number> | null };
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** "Todas as peças" pede perto de dez contas por espaço: com menos que isso, uma volta pela tela refazia tudo. */
const GUARDA = 240;

export class Motor {
  private tem: Partial<Sessao> = {};
  private geracao = -1;
  private vez: Promise<unknown> = Promise.resolve();
  private guardado = new Map<string, unknown>();
  private ingles = false;
  private disse = '';
  /** muda a cada "Parar": quem entrou na fila antes disso não roda mais */
  private corte = 0;
  constructor(readonly aj: Ajudante) {}

  /** Idioma dos nomes de itens e habilidades nas respostas. */
  nomes(ingles: boolean): void { if (ingles === this.ingles) return; this.ingles = ingles; this.guardado.clear(); this.tem = {}; }
  private async idioma(): Promise<void> {
    const quer = () => `${this.aj.geracao} ${this.ingles}`;
    if (this.aj.pid && this.disse === quer()) return;
    await this.aj.pede('nomes', { ingles: this.ingles });
    this.disse = quer();
  }

  /** Interrompe a conta de agora e as que esperam a vez. */
  para(): void { this.corte++; this.aj.para(); }

  /** Pedido que não depende da build aberta, ou que abre outra (montar). */
  solto<T>(op: string, a: unknown, prazo?: number): Promise<T> {
    return this.emFila(async () => {
      if (op === 'montar') this.tem = {};
      return this.aj.pede<T>(op, a, prazo);
    });
  }
  /** Os níveis de gema que a build aberta descobriu a partir dos lidos no jogo. Só vêm ao abrir, e quem perguntar depois precisa deles. */
  private bases: Record<string, number> | undefined;
  conta<T>(s: Sessao, op: string, a: Record<string, unknown> = {}): Promise<T> {
    const chave = createHash('sha1').update(JSON.stringify([s, op, a, this.ingles])).digest('base64');
    const ja = this.guardado.get(chave) as T | undefined;
    if (ja !== undefined) { this.guardado.delete(chave); this.guardado.set(chave, ja); return Promise.resolve(ja); }
    return this.emFila(async () => {
      const r = await this.ajusta(s);
      const v = op === 'abrir' ? (r ?? (await this.aj.pede('resumo', { manual: s.manual }))) : await this.aj.pede(op, a);
      if (op === 'abrir' && this.bases && v && typeof v === 'object' && !('bases' in v)) Object.assign(v, { bases: this.bases });
      this.guardado.set(chave, v);
      if (this.guardado.size > GUARDA) this.guardado.delete(this.guardado.keys().next().value!);
      return v as T;
    });
  }
  private emFila<T>(f: () => Promise<T>): Promise<T> {
    const corte = this.corte, g = async () => { if (corte !== this.corte) throw new Error(PARADO); await this.idioma(); return f(); }, p = this.vez.then(g, g);
    this.vez = p.catch(() => undefined);
    return p;
  }
  private async ajusta(s: Sessao): Promise<unknown> {
    if (this.geracao !== this.aj.geracao || !this.aj.pid) this.tem = {};
    const t = this.tem;
    this.geracao = this.aj.geracao;
    const velhas = t.pecas ?? {};
    let r: unknown = null;
    if (t.codigo !== s.codigo || !!t.cru !== !!s.cru || !igual(t.skills, s.skills) || t.nivel !== s.nivel || Object.keys(velhas).some((k) => !(k in s.pecas)) || (s.skills.some((x) => x.nivel) && !igual(velhas, s.pecas))) {
      this.tem = {}; // se falhar no meio, a próxima tentativa recarrega
      this.bases = undefined;
      r = await this.aj.pede('abrir', s, 90_000);
      this.bases = (r as { bases?: Record<string, number> } | null)?.bases;
    } else {
      this.tem = {};
      if (t.cenario !== s.cenario || !igual(t.proprio, s.proprio) || !igual(t.combate, s.combate)) r = await this.aj.pede('cenario', { nome: s.cenario, proprio: s.proprio, combate: s.combate, manual: s.manual });
      for (const [slot, raw] of Object.entries(s.pecas)) if (velhas[slot] !== raw) r = await this.aj.pede('vestir', { slot, raw, manual: s.manual });
      if (r == null && t.manual !== s.manual) r = await this.aj.pede('resumo', { manual: s.manual });
    }
    this.tem = { ...s };
    return r;
  }
}
