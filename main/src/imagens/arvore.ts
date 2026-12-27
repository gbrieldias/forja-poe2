// As imagens da árvore de passivas, na forma em que o Path of Building as publica no repositório dele. A arte é da Grinding Gear Games e não vem na Forja.
// Tudo é baixado uma vez, quando a árvore abre, sempre da mesma versão e conferido por SHA-256. A tela recebe as peças ainda comprimidas (BC1 e BC7) e a placa de vídeo as abre.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { zstdDecompress } from 'node:zlib';
import type { Lugar } from './servico';

const ORIGEM = 'https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/', PRAZO = 600_000, DESCANSO = 60_000, abre = promisify(zstdDecompress);
interface Indice { versao: string; pasta: string; arquivos: Record<string, [number, string]>; folhas: Record<string, { lado: number; mip: number; pecas: [string, number][] }> }
/** Um pedaço de um arquivo DDS com várias camadas: a redução `mip` da camada `n` (a primeira é 1). */
export function fatia(d: Buffer, n: number, mip: number): { l: number; a: number; fmt: number; b: Buffer } {
  if (d.toString('latin1', 0, 4) !== 'DDS ' || d.toString('latin1', 84, 88) !== 'DX10') throw new Error('não é a imagem esperada');
  const a = d.readUInt32LE(12), l = d.readUInt32LE(16), mips = d.readUInt32LE(28) || 1, fmt = d.readUInt32LE(128), bloco = fmt === 71 ? 8 : 16;
  const lado = (x: number, i: number) => Math.max(1, x >> i), tam = (i: number) => Math.ceil(lado(l, i) / 4) * Math.ceil(lado(a, i) / 4) * bloco;
  let camada = 0, antes = 0;
  for (let i = 0; i < mips; i++) { if (i < mip) antes += tam(i); camada += tam(i); }
  const de = 148 + (n - 1) * camada + antes, b = d.subarray(de, de + tam(mip));
  if (mip >= mips || b.length !== tam(mip)) throw new Error('a imagem veio cortada');
  return { l: lado(l, mip), a: lado(a, mip), fmt, b };
}
export class ImagensArvore {
  private ind: Promise<Indice> | null = null;
  private readonly pasta: string;
  private readonly indo = new Map<string, Promise<Buffer | null>>();
  private readonly falhou = new Map<string, number>();
  constructor(private readonly l: Lugar) { this.pasta = path.join(l.usuario, 'imagens', 'arvore'); }
  private indice(): Promise<Indice> { return (this.ind ??= readFile(path.join(this.l.dados, 'arte-arvore.json'), 'utf8').then((t) => JSON.parse(t) as Indice)); }
  /** `u`: forja://app/arte-arvore/<folha>, ou /arte-arvore/indice. Com `?guardada`, só responde o que já foi baixado. */
  async responde(u: URL): Promise<Response> {
    const nao = new Response('', { status: 404 }), nome = decodeURIComponent(u.pathname.split('/').pop() ?? '');
    if (!this.l.ligada()) return nao;
    const d = await this.indice();
    if (nome === 'indice') return Response.json(d);
    const f = Object.hasOwn(d.folhas, nome) ? d.folhas[nome] : null;
    if (!f) return nao;
    const abertos = new Map<string, Buffer>();
    for (const arq of new Set(f.pecas.map((p) => p[0]))) { const b = await this.pega(d, arq, u.searchParams.has('guardada')); if (!b) return nao; abertos.set(arq, await abre(b)); }
    // cada peça: largura, altura, formato e tamanho, em 4 bytes cada, e os dados
    const partes = f.pecas.flatMap(([arq, n]) => { const x = fatia(abertos.get(arq)!, n, f.mip), c = Buffer.alloc(16); [x.l, x.a, x.fmt, x.b.length].forEach((v, i) => c.writeUInt32LE(v, i * 4)); return [c, x.b]; });
    return new Response(Buffer.concat(partes) as Uint8Array<ArrayBuffer>, { headers: { 'content-type': 'application/octet-stream', 'x-content-type-options': 'nosniff' } });
  }
  /** Duas folhas do mesmo arquivo esperam o mesmo download. */
  private pega(d: Indice, arq: string, soGuardada: boolean): Promise<Buffer | null> {
    if (soGuardada) return this.uma(d, arq, true);
    let p = this.indo.get(arq);
    if (!p) { p = this.uma(d, arq, false).finally(() => this.indo.delete(arq)); this.indo.set(arq, p); }
    return p;
  }
  private async uma(d: Indice, arq: string, soGuardada: boolean): Promise<Buffer | null> {
    const [tamanho, soma] = d.arquivos[arq], ok = (b: Buffer) => b.length === tamanho && createHash('sha256').update(b).digest('hex') === soma, onde = path.join(this.pasta, soma.slice(0, 24) + '.zst');
    const tem = await readFile(onde).catch(() => null);
    if (tem && ok(tem)) return tem;
    if (soGuardada || (this.falhou.get(arq) ?? 0) > Date.now()) return null;
    try {
      const r = await (this.l.busca ?? fetch)(ORIGEM + d.versao + '/' + d.pasta + arq, { redirect: 'error', headers: { 'user-agent': 'forja-poe2' }, signal: AbortSignal.timeout(PRAZO) });
      if (!r.ok || Number(r.headers.get('content-length') ?? 0) > tamanho) { await r.body?.cancel(); throw new Error(String(r.status)); }
      const b = Buffer.from(await r.arrayBuffer());
      if (!ok(b)) throw new Error('não confere');
      await mkdir(this.pasta, { recursive: true }).then(() => writeFile(onde + '.novo', b)).then(() => rename(onde + '.novo', onde)).catch(() => undefined);
      return b;
    } catch { this.falhou.set(arq, Date.now() + DESCANSO); return null; }
  }
  async ocupa(): Promise<number> { return (await Promise.all((await readdir(this.pasta).catch(() => [])).map((f) => stat(path.join(this.pasta, f)).then((s) => s.size, () => 0)))).reduce((a, b) => a + b, 0); }
  async limpa(): Promise<void> { await rm(this.pasta, { recursive: true, force: true }); this.falhou.clear(); }
}
