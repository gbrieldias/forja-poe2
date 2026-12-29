// O que o Client.txt conta sobre os mapas: qual foi aberto, quando, quanto tempo a pessoa ficou dentro, quem morreu, e os pontos do Atlas.
// Só linhas escritas pelo próprio jogo são olhadas. O bate-papo passa pelo arquivo e é ignorado.
// Morte, AFK e a fala do Gateway são lidas com o jogo em inglês e em português; subir de nível, nos idiomas de registro-jogo.ts.
import { createReadStream, promises as fs } from 'node:fs';
import { StringDecoder } from 'node:string_decoder';
import { linhaNivel } from '../client-log/registro-jogo';

export interface Visita {
  id: string; nivel: number; seed: string; t: number;
  /** mortes desde a última entrada, e no mapa inteiro, por nome */
  agora: Map<string, number>; total: Map<string, number>;
  /** segundos dentro do mapa, sem contar a entrada de agora */
  tempo: number; vezes: number;
  /** a fala do jogo ao ativar o fim de um Gateway */
  falou: boolean;
}
/** Uma entrada na Hive Fortress, na Hive Colony ou no Twisted Domain. `mortes`: nomes de quem morreu lá */
export interface EntradaBreach { id: string; t: number; saiu: boolean; mortes: string[] }
export interface PontoAtlas { id: string; t: number; pego: boolean }
const PASSIVA = /^Successfully (un)?allocated passive skill id: (\S+), name:/, MORTE = /^: (\S+) (?:has been slain|morreu)\.$/;
const AREA = /^Generating level (\d+) area "(.*?)" with seed (\d+)/, AFK = /^: (?:AFK mode is now (?:(ON)|OFF)|Modo LDT (?:(ativado)|desativado))\./, LOGIN = /^Connected to \S*login\S* in/, ABRIU = /^\S+ \S+ \*+ LOG FILE OPENING/;
const INTERESSA = ['allocated passive skill', '] : ', 'Generating level', 'Doryani: ', 'Connected to', 'Closing game gracefully', 'LOG FILE OPENING'];
/** O fim de um Gateway, na fala do Doryani. O jogo em português põe marcas de estilo antes do texto. */
const FALA = /^Doryani: (?:<<set:\w+>>)*(?:Until next time|Até a próxima)\.$/;
const seg = (l: string): number => { const m = /^(\d+)\/(\d+)\/(\d+) (\d+):(\d+):(\d+) /.exec(l); return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000 : 0; };

/** Lê só o que chegou desde a última vez. */
export class RegistroMapas {
  visitas: Visita[] = [];
  atlas = new Map<string, PontoAtlas>();
  breach: EntradaBreach[] = [];
  aqui: Visita | null = null;
  /** desde quando o tempo corre; nulo fora de um mapa ou em AFK */
  desde: number | null = null;
  /** o jogo está em português? Vale a última linha que muda com o idioma */
  pt = false;
  /** alguma linha já disse em que idioma o jogo está */
  sabeIdioma = false;
  /** onde a pessoa está, seja mapa, campanha, cidade ou hideout; nulo na escolha de personagem */
  area: { id: string; nivel: number; t: number } | null = null;
  /** o último nível de cada nome visto; só o do dono sai daqui, em `eu` */
  private niveis = new Map<string, { classe: string; nivel: number; t: number }>();
  /** quando o jogo abriu pela última vez */
  abriu = 0;
  private arquivo = '';
  private pos = 0;
  private ultima = '';
  private sessao = new Map<string, number>();
  private donos = new Set<string>();
  private anterior = '';

  /** Um nome é da pessoa quando é o que mais sobe de nível ou morre entre duas entradas no servidor. */
  private dono(): string { let d = this.anterior, n = this.sessao.get(d) ?? 0; for (const [k, v] of this.sessao) if (v > n) { d = k; n = v; } return d; }
  /** O personagem em uso, pelo que o registro mostra. O jogo não escreve com quem a pessoa entrou. */
  get eu(): { nome: string; classe: string; nivel: number; t: number } | null { const n = this.dono(), x = this.niveis.get(n); return x ? { nome: n, ...x } : null; }
  meu(nome: string): boolean { return this.donos.has(nome) || this.dono() === nome; }
  private viu(nome: string): void { this.sessao.set(nome, (this.sessao.get(nome) ?? 0) + 1); }
  private para(t: number): void { if (this.aqui && this.desde != null) this.aqui.tempo += Math.max(0, t - this.desde); this.desde = null; }
  linha(l: string): boolean {
    const antes = this.ultima;
    this.ultima = l;
    if (!INTERESSA.some((x) => l.includes(x))) return false;
    if (ABRIU.test(l)) { this.para(seg(antes) || (this.desde ?? 0)); this.aqui = null; this.area = null; this.abriu = seg(l); return true; } // se o jogo caiu, vale a última linha escrita
    const k = l.indexOf('] '), c = k < 0 ? '' : l.slice(k + 2);
    if (!c) return false;
    const t = seg(l);
    let m: RegExpExecArray | null;
    if ((m = PASSIVA.exec(c))) { this.atlas.set(m[2], { id: m[2], t, pego: !m[1] }); return /^(Atlas|Brequel)/.test(m[2]); }
    const s = c.startsWith(': ') ? linhaNivel(l) : null;
    if (s) { this.viu(s.personagem); this.niveis.set(s.personagem, { classe: s.classe, nivel: s.nivel, t }); this.sabeIdioma = true; this.pt = / chegou ao nível \d+/.test(c); return false; }
    if ((m = MORTE.exec(c))) { this.viu(m[1]); this.sabeIdioma = true; this.pt = c.endsWith(' morreu.'); const b = this.breach.at(-1); if (b && !b.saiu) { b.mortes.push(m[1]); return true; } const a = this.aqui; if (!a) return false; a.agora.set(m[1], (a.agora.get(m[1]) ?? 0) + 1); a.total.set(m[1], (a.total.get(m[1]) ?? 0) + 1); return true; }
    if (FALA.test(c)) { if (this.aqui) this.aqui.falou = true; return !!this.aqui; }
    if ((m = AREA.exec(c))) {
      this.area = { id: m[2], nivel: +m[1], t };
      const b = this.breach.at(-1), saiu = !!this.aqui || (!!b && !b.saiu);
      if (b) b.saiu = true;
      if (/^(ChayulaLeague_Tower|BreachDomain_)/.test(m[2])) { this.breach.push({ id: m[2], t, saiu: false, mortes: [] }); this.para(t); this.aqui = null; return true; }
      this.para(t);
      this.aqui = null;
      if (!m[2].startsWith('Map')) return saiu;
      // voltar ao mesmo mapa repete o seed
      const v = this.visitas.slice(-6).find((x) => x.seed === m![3] && x.id === m![2]);
      if (v) { v.agora.clear(); v.vezes++; this.aqui = v; } else this.visitas.push(this.aqui = { id: m[2], nivel: +m[1], seed: m[3], t, agora: new Map(), total: new Map(), tempo: 0, vezes: 1, falou: false });
      this.desde = t;
      return true;
    }
    if ((m = AFK.exec(c))) { this.pt = c.startsWith(': Modo LDT'); if (!this.aqui) return false; if (m[1] || m[2]) this.para(t); else this.desde ??= t; return true; }
    if (c === 'Closing game gracefully') { this.para(t); this.aqui = null; this.area = null; return true; }
    if (LOGIN.test(c)) { this.para(t); this.aqui = null; this.area = null; const d = this.dono(); if (d) { this.donos.add(d); this.anterior = d; } this.sessao.clear(); return true; }
    return false;
  }
  /** A hora da última linha escrita: com o jogo fechado sem avisar, o mapa parou aí. */
  get visto(): number { return seg(this.ultima) || (this.desde ?? 0); }
  /** Devolve se algo mudou. */
  async segue(arquivo: string): Promise<boolean> {
    const { size } = await fs.stat(arquivo);
    let mudou = false;
    if (arquivo !== this.arquivo || size < this.pos) { Object.assign(this, new RegistroMapas()); this.arquivo = arquivo; mudou = true; }
    if (size === this.pos) return mudou;
    const dec = new StringDecoder('utf8');
    let resto = '', lido = this.pos;
    // leitura cortada no meio: da próxima vez começa do zero, para nada ser contado duas vezes
    try { for await (const b of createReadStream(arquivo, { start: this.pos, end: size - 1, highWaterMark: 1 << 20 }) as AsyncIterable<Buffer>) {
      lido += b.length;
      const l = (resto + dec.write(b)).split('\n');
      resto = l.pop()!;
      for (const x of l) if (this.linha(x.endsWith('\r') ? x.slice(0, -1) : x)) mudou = true;
    } } catch (e) { this.arquivo = ''; throw e; }
    this.pos = lido - Buffer.byteLength(resto + dec.end());
    return mudou;
  }
}
