// Acompanha o Client.txt, que o próprio jogo grava, para saber o nível do personagem. Só liga se a pessoa quiser.
// Conversas e nomes de outras pessoas passam pelo arquivo e são ignorados: só a linha de subir de nível é usada.
// Frases por idioma vindas de log-watcher.cjs do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';

const FIM = [' is now level (\\d+)', ' chegou ao nível (\\d+)', ' es ahora nivel (\\d+)', ' ist jetzt Stufe (\\d+)', ' vient de passer au niveau (\\d+)', ' достигает (\\d+) уровня', 'は現在レベル(\\d+)です', '의 레벨이 (\\d+)이\\(가\\) 되었습니다', ' 現在等級 (\\d+)'];
const RE = new RegExp(`^[^\\]]*\\] : ([^\\s:]+) \\(([^)]+)\\)(?:${FIM.join('|')})`);
export const PASSIVA = /^[^\]]*\] Successfully (un)?allocated passive skill id: (\S+), name:/;
export interface Subiu { personagem: string; classe: string; nivel: number }
export function linhaNivel(l: string): Subiu | null {
  const m = RE.exec(l), n = m && Number(m.slice(3).find((x) => x != null));
  return m && n && n <= 100 ? { personagem: m[1], classe: m[2], nivel: n } : null;
}
/** De quem se sabe o nível: a build aberta. `personagem` só existe quando ela veio do poe.ninja. */
export interface Dono { personagem: string; classe: string; asc: string; nivel: number; classes: string[] }
/**
 * O registro também anota quem sobe de nível no grupo. Com o nome do personagem, só vale o nome. Sem ele, vale a classe, quando
 * o jogo a escreve em inglês; e nos outros idiomas, só um nível logo acima do da build. Ninguém perde nível: menos que o da build é de outro.
 */
export function daBuild(s: Subiu, d: Dono): boolean {
  if (s.nivel < d.nivel) return false;
  if (d.personagem) return s.personagem.toLowerCase() === d.personagem.toLowerCase();
  if (d.classes.includes(s.classe)) return s.classe === d.classe || s.classe === d.asc;
  return s.nivel - d.nivel <= 5;
}
export const nomeValido = (a: string): boolean => /(^|[\\/])(Latest|Kakao)?Client\.txt$/i.test(a) && !/^[\\/]{2}/.test(a) && path.isAbsolute(a);

const PASSO = 2000, ATRAS = 2 * 1024 * 1024;
export class RegistroJogo {
  private t: NodeJS.Timeout | null = null;
  private pos = -1;
  private resto = '';
  private dec = new StringDecoder('utf8');
  private lendo = false;
  arquivo = '';
  /** o arquivo em que `pos` parou: ao voltar para o jogo a leitura continua dali */
  private ultimo = '';
  /** `passiva`: apareceu ponto marcado ou desmarcado; quem lê de quem é o ponto é a história */
  constructor(private subiu: (s: Subiu[]) => void, private estado: (ok: boolean) => void, private passiva: () => void = () => undefined) {}
  liga(arquivo: string): void {
    this.desliga();
    if (!nomeValido(arquivo)) return this.estado(false);
    if (arquivo !== this.ultimo) { this.pos = -1; this.resto = ''; this.dec = new StringDecoder('utf8'); }
    this.arquivo = this.ultimo = arquivo;
    this.t = setInterval(() => void this.olha(), PASSO);
    void this.olha();
  }
  desliga(): void { if (this.t) clearInterval(this.t); this.t = null; this.arquivo = ''; }
  async olha(): Promise<void> {
    if (this.lendo || !this.arquivo) return;
    this.lendo = true;
    const a = this.arquivo;
    try {
      const { size } = await fs.stat(a);
      // muito texto novo de uma vez: só o fim interessa
      if (this.pos < 0 || size - this.pos > ATRAS) { this.pos = Math.max(0, size - ATRAS); this.resto = ''; }
      if (size < this.pos) { this.pos = 0; this.resto = ''; }
      this.estado(true);
      if (size === this.pos) return;
      const h = await fs.open(a, 'r');
      try {
        const b = Buffer.alloc(size - this.pos), { bytesRead } = await h.read(b, 0, b.length, this.pos);
        if (a !== this.arquivo) return;
        this.pos += bytesRead;
        const l = (this.resto + this.dec.write(b.subarray(0, bytesRead))).split(/\r?\n/);
        this.resto = l.pop() ?? '';
        const u = l.map(linhaNivel).filter((x) => x != null);
        if (u.length) this.subiu(u);
        if (l.some((x) => PASSIVA.test(x))) this.passiva();
      } finally { await h.close(); }
    } catch { this.estado(false); } finally { this.lendo = false; }
  }
}
const NOMES = ['Client.txt', 'KakaoClient.txt', 'LatestClient.txt'], JOGO = 'Path of Exile 2';
/** Um disco de rede desligado demora a responder: ele não segura a procura. */
const comPrazo = <T>(p: Promise<T>, ms: number): Promise<T | null> => new Promise((ok) => { const t = setTimeout(() => ok(null), ms); p.then((v) => { clearTimeout(t); ok(v); }, () => { clearTimeout(t); ok(null); }); });
async function maisNovo(pastas: string[]): Promise<string> {
  const v = (await Promise.all(pastas.flatMap((p) => NOMES.map(async (n) => {
    const a = path.join(p, 'logs', n), s = await comPrazo(fs.stat(a), 2500);
    // o LatestClient.txt só tem a sessão de agora: vale quando o outro foi abandonado há mais de um dia
    return s ? [{ a, m: s.mtimeMs - (n.startsWith('Latest') ? 86_400_000 : 0) }] : [];
  })))).flat();
  return v.sort((x, y) => y.m - x.m)[0]?.a ?? '';
}
/** As pastas em que o jogo costuma estar num disco. */
export const lugares = (disco: string): string[] => ['', 'Program Files (x86)\\', 'Program Files\\', 'Games\\', 'Jogos\\'].flatMap((b) => [`${b}Grinding Gear Games\\${JOGO}`, `${b}Steam\\steamapps\\common\\${JOGO}`, `${b}SteamLibrary\\steamapps\\common\\${JOGO}`, `${b}Epic Games\\PathOfExile2`, `${b}${JOGO}`]).map((p) => `${disco}:\\${p}`);
const bibliotecas = (t: string): string[] => [...t.matchAll(/"path"\s+"([^"]+)"/g)].map((m) => `${m[1].replace(/\\\\/g, '\\')}\\steamapps\\common\\${JOGO}`);
let guardado = { a: '', ate: 0 };
/** A pasta do jogo aberto vem primeiro. Sem ela, os lugares comuns de instalação em todos os discos, sem varrer nenhum. */
export async function acha(pastaJogo: string): Promise<string> {
  const aberto = pastaJogo ? await maisNovo([pastaJogo]) : '';
  if (aberto || Date.now() < guardado.ate) return aberto || guardado.a;
  const discos = (await Promise.all([...'CDEFGHIJKLMNOPQRSTUVWXYZ'].map(async (d) => ((await comPrazo(fs.stat(`${d}:\\`), 2500)) ? [d] : [])))).flat();
  const libs = (await Promise.all(discos.flatMap((d) => ['Program Files (x86)\\Steam', 'Steam', 'Program Files\\Steam'].map((p) => comPrazo(fs.readFile(`${d}:\\${p}\\steamapps\\libraryfolders.vdf`, 'utf8'), 2500))))).flatMap((t) => (t ? bibliotecas(t) : []));
  const a = await maisNovo([...new Set([...discos.flatMap(lugares), ...libs])]);
  // o arquivo não muda de lugar com o jogo aberto; sem achar, tenta de novo logo
  guardado = { a, ate: Date.now() + (a ? 600_000 : 30_000) };
  return a;
}
