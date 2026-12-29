// As imagens do jogo na Forja: a tela pede pelo nome do item, este serviço acha o arquivo no catálogo, busca uma vez e guarda no PC.
// Nada é baixado antes de aparecer na tela. Direitos e fontes em docs/IMAGENS.md.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, unlink, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { InfoImagens } from '../../../shared/tipos';
import { ImagensArvore } from './arvore';
import { arquivosDoIndice, FONTES, monta, problema, resolve, tamanhos, type Catalogo, type Cru, type Pergunta } from './catalogo';

const VALE = 90 * 86_400_000, TETO = 120_000_000, MAIOR = 3_000_000, JUNTOS = 6, PRAZO = 15_000, DESCANSO = 60_000;
/** O arquivo tem que ser imagem de verdade, não uma página de erro com nome de imagem. */
export const tipoDe = (b: Uint8Array): string | null => {
  const t = Buffer.from(b.subarray(0, 12)).toString('latin1');
  return t.startsWith('RIFF') && t.endsWith('WEBP') ? 'image/webp' : t.startsWith('\x89PNG\r\n\x1a\n') ? 'image/png' : null;
};
export interface Lugar { dados: string; usuario: string; ligada: () => boolean; busca?: typeof fetch }

export class Imagens {
  private cat: Promise<Catalogo> | null = null;
  private readonly pasta: string;
  private readonly indo = new Map<string, Promise<Uint8Array | null>>();
  /** quando tentar de novo um arquivo que falhou */
  private readonly falhou = new Map<string, number>();
  private readonly faltam = new Set<string>();
  private readonly fila: (() => void)[] = [];
  private abertos = 0;
  private ocupa = -1;
  /** as da árvore de passivas, que vêm do Path of Building */
  readonly arvore: ImagensArvore;
  constructor(private readonly l: Lugar) { this.pasta = path.join(l.usuario, 'imagens'); this.arvore = new ImagensArvore(l); }

  /** O catálogo atualizado pela pessoa, se estiver inteiro e for mais novo; senão, o que veio no programa. */
  private catalogo(): Promise<Catalogo> {
    return (this.cat ??= (async () => {
      const nosso = JSON.parse(await readFile(path.join(this.l.dados, 'imagens.json'), 'utf8')) as Catalogo;
      try { const dela = JSON.parse(await readFile(path.join(this.pasta, 'catalogo.json'), 'utf8')) as Catalogo; if (dela.gerado >= nosso.gerado && !problema(dela, nosso)) return dela; } catch { /* nunca atualizou, ou o arquivo se estragou */ }
      return nosso;
    })());
  }
  /** `u`: forja://app/arte-jogo/<tipo>?n=nome&b=base&r=raridade&s=1&d=dica */
  async responde(u: URL): Promise<Response> {
    if (u.pathname.startsWith('/arte-arvore/')) return this.arvore.responde(u);
    const nao = new Response('', { status: 404 }), g = (k: string) => (u.searchParams.get(k) ?? '').slice(0, 120);
    if (!this.l.ligada()) return nao;
    const q: Pergunta = { tipo: u.pathname.split('/').pop() ?? '', nome: g('n'), base: g('b'), rar: g('r'), sup: g('s') === '1', dica: g('d') };
    const a = resolve(await this.catalogo(), q);
    if (!a) { if (q.nome && this.faltam.size < 500) this.faltam.add([q.tipo, q.nome, q.base].filter(Boolean).join(' | ')); return nao; }
    const b = await this.pega(a);
    return b ? new Response(b as Uint8Array<ArrayBuffer>, { headers: { 'content-type': tipoDe(b)!, 'cache-control': 'max-age=604800', 'x-content-type-options': 'nosniff' } }) : nao;
  }
  /** Diz em cada passiva qual desenho é o dela, para a tela não buscar o mesmo duas vezes. */
  async marca(nos: { i: number; g?: number }[]): Promise<void> { const p = (await this.catalogo()).passivas; for (const n of nos) { const g = p[String(n.i)]; if (g != null) n.g = g; } }
  private arq(a: string): string { return path.join(this.pasta, createHash('sha1').update(a).digest('hex').slice(0, 24) + '.img'); }
  /** Duas telas pedindo a mesma imagem esperam a mesma busca. */
  private pega(a: string): Promise<Uint8Array | null> {
    let p = this.indo.get(a);
    if (!p) { p = this.uma(a).finally(() => this.indo.delete(a)); this.indo.set(a, p); }
    return p;
  }
  private async uma(a: string): Promise<Uint8Array | null> {
    const arq = this.arq(a), agora = Date.now();
    let velha: Uint8Array | null = null;
    try {
      const [b, s] = await Promise.all([readFile(arq), stat(arq)]);
      if (tipoDe(b)) {
        // a data de uso é o que decide quem sai quando a pasta enche; a de criação do arquivo, quando ele vence
        if (agora - s.atimeMs > 86_400_000) void utimes(arq, new Date(), s.mtime).catch(() => undefined);
        if (agora - s.mtimeMs < VALE) return b;
        velha = b;
      }
    } catch { /* ainda não foi guardada */ }
    if ((this.falhou.get(a) ?? 0) > agora) return velha;
    const b = await this.vez(() => this.baixa(a));
    if (!b) return velha;
    await this.guarda(arq, b);
    return b;
  }
  private async vez<T>(f: () => Promise<T>): Promise<T> {
    if (this.abertos >= JUNTOS) await new Promise<void>((r) => this.fila.push(r));
    this.abertos++;
    try { return await f(); } finally { this.abertos--; this.fila.shift()?.(); }
  }
  /** Só dos dois endereços do catálogo, sem seguir desvio. */
  private async baixa(a: string): Promise<Uint8Array | null> {
    const base = FONTES[a[0]], url = base + a.slice(1).split('/').map(encodeURIComponent).join('/') + '.webp';
    try {
      const r = await (this.l.busca ?? fetch)(url, { redirect: 'error', headers: { 'user-agent': 'forja-poe2', accept: 'image/webp,image/png' }, signal: AbortSignal.timeout(PRAZO) });
      if (!r.ok || Number(r.headers.get('content-length') ?? 0) > MAIOR) { await r.body?.cancel(); throw new Error(String(r.status)); }
      const partes: Uint8Array[] = [];
      let n = 0;
      for await (const p of r.body as unknown as AsyncIterable<Uint8Array>) { if ((n += p.length) > MAIOR) throw new Error('grande demais'); partes.push(p); }
      const b = new Uint8Array(Buffer.concat(partes));
      if (!tipoDe(b)) throw new Error('não é imagem');
      return b;
    } catch (e) {
      // não existe no site: só tenta de novo ao abrir o programa outra vez
      this.falhou.set(a, (e as Error).message === '404' ? Infinity : Date.now() + DESCANSO);
      return null;
    }
  }
  private async guarda(arq: string, b: Uint8Array): Promise<void> {
    try {
      await mkdir(this.pasta, { recursive: true });
      const t = arq + '.' + Math.random().toString(36).slice(2);
      await writeFile(t, b);
      await rename(t, arq);
      if (this.ocupa < 0) this.ocupa = await this.mede(); else this.ocupa += b.length;
      if (this.ocupa > TETO) await this.enxuga();
    } catch { /* disco cheio ou só leitura: a imagem aparece do mesmo jeito */ }
  }
  private async arquivos(): Promise<{ f: string; n: number; uso: number }[]> {
    const l = (await readdir(this.pasta).catch(() => [])).filter((f) => f.endsWith('.img'));
    return (await Promise.all(l.map(async (f) => { const s = await stat(path.join(this.pasta, f)).catch(() => null); return s && { f, n: s.size, uso: s.atimeMs }; }))).filter((x) => !!x);
  }
  private async mede(): Promise<number> { return (await this.arquivos()).reduce((a, x) => a + x.n, 0); }
  /** Passou do limite: saem as que ninguém vê há mais tempo, até sobrar um quinto de folga. */
  private async enxuga(): Promise<void> {
    const l = (await this.arquivos()).sort((a, b) => a.uso - b.uso);
    let t = l.reduce((a, x) => a + x.n, 0);
    for (const x of l) { if (t < TETO * 0.8) break; await unlink(path.join(this.pasta, x.f)).then(() => (t -= x.n), () => undefined); }
    this.ocupa = t;
  }
  async info(): Promise<InfoImagens> {
    const c = await this.catalogo(), l = await this.arquivos(), t = tamanhos(c);
    return { versao: c.versao, gerado: c.gerado, nomes: t.itens + t.unicos + t.gemas + t.passivas + t.classes, guardadas: l.length, ocupa: l.reduce((a, x) => a + x.n, await this.arvore.ocupa()), faltam: [...this.faltam].sort() };
  }
  async limpa(): Promise<InfoImagens> {
    for (const x of await this.arquivos()) await rm(path.join(this.pasta, x.f), { force: true });
    await this.arvore.limpa();
    this.ocupa = 0; this.falhou.clear();
    return this.info();
  }
  /** Traz o catálogo do site. Só troca o que está em uso se o novo vier inteiro. */
  async atualiza(): Promise<InfoImagens> {
    const velho = await this.catalogo(), texto = async (f: string): Promise<string> => {
      const r = await (this.l.busca ?? fetch)(FONTES['r'] + f, { redirect: 'error', headers: { 'user-agent': 'forja-poe2' }, signal: AbortSignal.timeout(60_000) }).catch(() => null);
      if (!r?.ok) throw new Error('O site das imagens não respondeu. O catálogo atual continua valendo.');
      const t = await r.text().catch(() => { throw new Error('A resposta do site das imagens parou no meio. O catálogo atual continua valendo.'); });
      if (t.length > 20_000_000) throw new Error('O site das imagens mandou uma resposta grande demais. O catálogo atual continua valendo.');
      return t;
    };
    const [pagina, ...j] = await Promise.all(['', 'index.json', 'base_items.min.json', 'uniques.min.json', 'skill_gems.min.json'].map(texto));
    let novo: Catalogo, erro: string;
    try {
      const [indice, bases, unicos, gemas] = j.map((t) => JSON.parse(t) as never), de = (m: Record<string, number>) => Object.fromEntries(Object.entries(m).map(([k, i]) => [k, velho.a[i].slice(1)]));
      novo = monta({ versao: /PoE2 version ([\d.]+)/.exec(pagina)?.[1] ?? velho.versao, hoje: new Date().toISOString().slice(0, 10), arquivos: arquivosDoIndice(indice), bases, unicos, gemas, aMais: Object.fromEntries(Object.entries(velho.unicos).filter(([, l]) => l.length === 1).map(([n, [[i, k]]]) => [n, [velho.a[i].slice(1), k]])), passivas: de(velho.passivas), classes: de(velho.classes) } satisfies Cru);
      erro = problema(novo, velho);
    } catch { erro = 'veio num formato desconhecido'; novo = velho; }
    if (erro) throw new Error(`O catálogo novo ${erro}. O atual continua valendo.`);
    await mkdir(this.pasta, { recursive: true });
    const alvo = path.join(this.pasta, 'catalogo.json');
    await writeFile(alvo + '.novo', JSON.stringify(novo));
    await rename(alvo + '.novo', alvo);
    this.cat = Promise.resolve(novo); this.falhou.clear(); this.faltam.clear();
    return this.info();
  }
}
