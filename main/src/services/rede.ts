// As únicas consultas pela internet. Só acontecem quando a pessoa importa algo, pede preço ou deixa a atualização ligada.
import { createHash } from 'node:crypto';
import { createWriteStream, rmSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

/** Endereço local no lugar do GitHub, só no pacote montado para testar a atualização (ver ferramentas/testa-atualiza.mjs). No programa de verdade é sempre vazio. */
declare const __GITHUB_TESTE__: string;
const TESTE = typeof __GITHUB_TESTE__ === 'string' ? __GITHUB_TESTE__ : '';
export const GITHUB = TESTE || 'https://api.github.com';
const LIBERADOS = new Set(['poe.ninja', 'pobb.in', 'pastebin.com', 'poe2db.tw', 'maxroll.gg', 'planners.maxroll.gg', 'api.github.com', 'web.poecdn.com', 'raw.githubusercontent.com']);
/** De onde o GitHub entrega os arquivos de um lançamento. */
const ENTREGA = new Set(['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com']);
const liberado = (u: URL, l: Set<string>): boolean => (u.protocol === 'https:' && !u.port && l.has(u.hostname)) || (!!TESTE && u.origin === TESTE);
const MAX = 12_000_000, PRAZO = 20_000;
/** Só a consulta que sabe que a resposta é grande pede mais. */
export interface Folga { max?: number; ms?: number }

/** `codigo`: a resposta do site; 1 quando a rede falhou antes dela. `volta`: quando o site disse que aceita consultas de novo. */
export class ErroSite extends Error { constructor(m: string, readonly codigo = 0, readonly volta = 0) { super(m); } }
/** O GitHub conta as consultas por endereço de internet e, no limite, diz a hora em que volta. Hora sem sentido não vale. */
function limite(r: Response): number {
  const t = Number(r.headers.get('x-ratelimit-reset')) * 1000, falta = t - Date.now();
  return [403, 429].includes(r.status) && r.headers.get('x-ratelimit-remaining') === '0' && falta > 0 && falta < 2 * 3600_000 ? t : 0;
}
/** "Retry-After": segundos, ou uma data. Zero quando o site não disse ou disse algo sem sentido. */
export function pausaPedida(v: string | null, agora = Date.now()): number {
  const s = Number(v?.trim() || NaN), t = Number.isFinite(s) ? agora + s * 1000 : Date.parse(v ?? '');
  return t > agora && t - agora < 24 * 3600_000 ? t : 0;
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** `oque` entra nas mensagens de erro. Uma queda rápida da rede, ou o site reiniciando, é tentada de novo uma vez; recusa do site, nunca. */
export async function baixa(url: string, oque = 'essa build', folga: Folga = {}): Promise<string> {
  const t0 = Date.now();
  try { return await umaVez(url, oque, folga); } catch (e) {
    if (!(e instanceof ErroSite) || ![1, 502, 503, 504].includes(e.codigo) || Date.now() - t0 > 6000) throw e;
    await espera(900);
    return umaVez(url, oque, folga);
  }
}
async function umaVez(url: string, oque: string, { max = MAX, ms = PRAZO }: Folga): Promise<string> {
  let u = new URL(url);
  for (let i = 0; i < 4; i++) {
    if (!liberado(u, LIBERADOS)) throw new ErroSite('Esse site não está na lista dos que a Forja consulta.');
    let r: Response;
    try { r = await fetch(u, { redirect: 'manual', headers: { 'user-agent': 'forja-poe2', accept: '*/*' }, signal: AbortSignal.timeout(ms) }); } catch { throw new ErroSite(`${u.hostname} não respondeu. Confira a internet e tente de novo.`, 1); }
    const para = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null;
    if (para) { u = new URL(para, u); continue; }
    if (r.status === 404) throw new ErroSite(`${u.hostname} não tem ${oque}.${oque === 'essa build' ? ' Confira o link.' : ''}`, 404);
    const volta = limite(r);
    if (volta) throw new ErroSite(`O GitHub só aceita um número de consultas por hora de cada internet, e a sua chegou ao limite. Volta às ${new Date(volta + 60_000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`, r.status, volta);
    if (r.status === 429) throw new ErroSite(`${u.hostname} pediu uma pausa: foram muitos pedidos seguidos. Espere alguns minutos.`, 429, pausaPedida(r.headers.get('retry-after')));
    if (!r.ok) throw new ErroSite(`${u.hostname} recusou o pedido (erro ${r.status}). Tente mais tarde${oque === 'essa build' ? ', ou copie o código da build e cole aqui' : ''}.`, r.status);
    const partes: Uint8Array[] = [];
    let n = 0;
    try {
      for await (const p of r.body as unknown as AsyncIterable<Uint8Array>) { if ((n += p.length) > max) throw new ErroSite(`${u.hostname} mandou uma resposta grande demais.`); partes.push(p); }
    } catch (e) { throw e instanceof ErroSite ? e : new ErroSite(`A resposta de ${u.hostname} parou no meio. Confira a internet e tente de novo.`, 1); }
    return Buffer.concat(partes).toString('utf8');
  }
  throw new ErroSite('O link ficou redirecionando sem parar.');
}
export async function baixaJson<T>(url: string, oque?: string, folga?: Folga): Promise<T> {
  const t = await baixa(url, oque, folga);
  try { return JSON.parse(t) as T; } catch { throw new ErroSite(`${new URL(url).hostname} deu uma resposta que não pôde ser lida.`); }
}
/** Arquivo grande, direto para o disco. Só fica se o tamanho e o SHA-256 forem os informados; sem dados por um minuto, desiste. */
export async function baixaArquivo(url: string, destino: string, o: { tamanho: number; sha256: string; anda: (parte: number) => void }): Promise<void> {
  const corta = new AbortController(), soma = createHash('sha256');
  let parado = setTimeout(() => corta.abort(), 60_000), u = new URL(url), r: Response | null = null, feito = 0;
  try {
    for (let i = 0; i < 4 && !r; i++) {
      if (!liberado(u, ENTREGA)) throw new ErroSite('O arquivo está num endereço que a Forja não aceita.');
      const x = await fetch(u, { redirect: 'manual', headers: { 'user-agent': 'forja-poe2' }, signal: corta.signal }), para = x.status >= 300 && x.status < 400 ? x.headers.get('location') : null;
      if (para) { u = new URL(para, u); continue; }
      if (!x.ok || !x.body) throw new ErroSite(`O GitHub não entregou o arquivo (erro ${x.status}). Tente mais tarde.`, x.status);
      r = x;
    }
    if (!r) throw new ErroSite('O link ficou redirecionando sem parar.');
    await pipeline(Readable.fromWeb(r.body as never), async function* (l: AsyncIterable<Buffer>) {
      for await (const p of l) {
        clearTimeout(parado); parado = setTimeout(() => corta.abort(), 60_000);
        if ((feito += p.length) > o.tamanho) throw new ErroSite('O arquivo veio maior do que o informado.');
        soma.update(p); o.anda(feito / o.tamanho);
        yield p;
      }
    }, createWriteStream(destino));
    if (feito !== o.tamanho) throw new ErroSite('O arquivo veio pela metade. Tente de novo.');
    if (soma.digest('hex') !== o.sha256.toLowerCase()) throw new ErroSite('O arquivo baixado não confere com o que foi publicado, então foi jogado fora.');
  } catch (e) {
    rmSync(destino, { force: true });
    throw e instanceof ErroSite ? e : new ErroSite('O download parou no meio. Confira a internet e tente de novo.', 1);
  } finally { clearTimeout(parado); }
}
