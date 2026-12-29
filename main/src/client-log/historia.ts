// Os personagens da pessoa, pelo Client.txt que o próprio jogo grava: nome, classe, nível e cada passiva marcada ou desmarcada.
// Só três tipos de linha são usados: subir de nível, passiva e entrada no servidor. O bate-papo passa pelo arquivo e é ignorado.
import { createReadStream, promises as fs } from 'node:fs';
import { StringDecoder } from 'node:string_decoder';
import { linhaNivel, PASSIVA } from './registro-jogo';

const ENTRADA = /^[^\]]*\] connected to [^ ]*\.login\.|^[\d/: ]*\*{5} LOG FILE OPENING/i;
const QUANDO = /^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}/;
interface Evento { t: string; k: 'nivel' | 'mais' | 'menos' | 'entrada'; a: string; classe: string; n: number }
/** Um ponto marcado (`mais`) ou desmarcado. `t`: hora do registro, que em texto já fica em ordem. */
export interface Passo { t: string; mais: boolean; id: string }
export interface PersonagemLog {
  nome: string; classe: string; nivel: number;
  /** o primeiro nível visto: bem acima do começo, o registro não tem a história inteira */
  desde: number; passos: Passo[]; visto: string;
}
export function linhaHistoria(l: string): Evento | null {
  const t = QUANDO.exec(l)?.[0];
  if (!t) return null;
  if (l.includes('llocated passive skill id: ')) { const m = PASSIVA.exec(l); return m && { t, k: m[1] ? 'menos' : 'mais', a: m[2], classe: '', n: 0 }; }
  if (l.includes('.login.') || l.includes('LOG FILE OPENING')) return ENTRADA.test(l) ? { t, k: 'entrada', a: '', classe: '', n: 0 } : null;
  if (!l.includes('] : ')) return null;
  const s = linhaNivel(l);
  return s && { t, k: 'nivel', a: s.personagem, classe: s.classe, n: s.nivel };
}
export const anda = (nos: Set<string>, l: Passo[]): Set<string> => { for (const p of l) if (p.mais) nos.add(p.id); else nos.delete(p.id); return nos; };

/**
 * A linha da passiva não diz de quem ela é. Entre uma entrada no servidor e a próxima só um personagem é jogado; quem é ele,
 * dizem os níveis que subiram ali. Alguém do grupo também aparece subindo de nível: o da pessoa é o que sobe sem pular nenhum e marca pontos logo depois.
 */
export function personagens(ev: Evento[]): PersonagemLog[] {
  const partes: Evento[][] = [[]];
  for (const e of ev) if (e.k === 'entrada') { if (partes.at(-1)!.length) partes.push([]); } else partes.at(-1)!.push(e);
  const nota = new Map<string, { niveis: number[]; partes: number; marcou: number; classe: string; visto: string }>();
  for (const p of partes) {
    const aqui = new Set<string>();
    let ultimo = '';
    for (const e of p) {
      if (e.k === 'nivel') {
        const x = nota.get(e.a) ?? nota.set(e.a, { niveis: [], partes: 0, marcou: 0, classe: '', visto: '' }).get(e.a)!;
        x.niveis.push(e.n); x.classe = e.classe; x.visto = e.t; aqui.add(ultimo = e.a);
      } else if (ultimo) { nota.get(ultimo)!.marcou++; ultimo = ''; }
    }
    for (const n of aqui) nota.get(n)!.partes++;
  }
  const valor = (n: string): number => { const x = nota.get(n)!; return x.partes * 2 + x.marcou - 3 * x.niveis.filter((v, i) => i && v !== x.niveis[i - 1] + 1).length; };
  const dono = partes.map((p) => [...new Set(p.filter((e) => e.k === 'nivel').map((e) => e.a))].sort((a, b) => valor(b) - valor(a))[0] ?? '');
  const passos = new Map<string, Passo[]>(), tem = new Map<string, Set<string>>();
  partes.forEach((p, i) => {
    const l = p.filter((e) => e.k !== 'nivel').map((e) => ({ t: e.t, mais: e.k === 'mais', id: e.a }));
    let quem = dono[i];
    if (!quem && l.length) {
      // ninguém subiu de nível nesta parte: é de quem a história combina, sem marcar o que já tem nem tirar o que não tem
      const erros = (n: string): number => { const s = new Set(tem.get(n)); let e = 0; for (const x of l) { if (s.has(x.id) === x.mais) e++; if (x.mais) s.add(x.id); else s.delete(x.id); } return e; };
      const antes = dono.slice(0, i).findLast(Boolean), depois = dono.slice(i).find(Boolean);
      quem = [...new Set([antes, depois, ...tem.keys()])].filter((x) => x != null).map((n) => ({ n, e: erros(n) })).sort((a, b) => a.e - b.e)[0]?.n ?? '';
    }
    if (!quem) return;
    dono[i] = quem;
    if (!l.length) return;
    passos.set(quem, [...(passos.get(quem) ?? []), ...l]);
    tem.set(quem, anda(tem.get(quem) ?? new Set(), l));
    const x = nota.get(quem)!;
    if (l.at(-1)!.t > x.visto) x.visto = l.at(-1)!.t;
  });
  return [...new Set(dono.filter(Boolean))].map((nome) => { const x = nota.get(nome)!; return { nome, classe: x.classe, nivel: Math.max(...x.niveis), desde: x.niveis[0], passos: passos.get(nome) ?? [], visto: x.visto }; }).sort((a, b) => (a.visto < b.visto ? 1 : -1));
}
export const hora = (t: string): number => new Date(t.replaceAll('/', '-').replace(' ', 'T')).getTime() || 0;

/** O que já leu fica: a próxima leitura começa de onde esta parou. */
export class Historia {
  private arquivo = '';
  private pos = 0;
  private ev: Evento[] = [];
  private vez: Promise<unknown> = Promise.resolve();
  personagens(arquivo: string): Promise<PersonagemLog[]> {
    const r = this.vez.then(() => this.le(arquivo));
    this.vez = r.catch(() => undefined);
    return r;
  }
  private async le(arquivo: string): Promise<PersonagemLog[]> {
    const { size } = await fs.stat(arquivo);
    if (arquivo !== this.arquivo || size < this.pos) { this.arquivo = arquivo; this.pos = 0; this.ev = []; }
    if (size > this.pos) {
      const dec = new StringDecoder('utf8');
      // só entra na história quando o trecho inteiro foi lido: uma leitura cortada no meio seria contada de novo
      const novos: Evento[] = [];
      let resto = '', lido = this.pos;
      for await (const b of createReadStream(arquivo, { start: this.pos, end: size - 1, highWaterMark: 1 << 20 }) as AsyncIterable<Buffer>) {
        lido += b.length;
        const l = (resto + dec.write(b)).split('\n');
        resto = l.pop()!;
        for (const x of l) { const e = linhaHistoria(x); if (e) novos.push(e); }
      }
      for (const e of novos) this.ev.push(e);
      // o jogo pode estar no meio de uma linha: ela é lida inteira da próxima vez
      this.pos = lido - Buffer.byteLength(resto + dec.end());
    }
    return personagens(this.ev);
  }
}
