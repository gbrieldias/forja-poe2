// Builds salvas pelo Path of Building neste PC. Só leitura, e só da pasta de builds: o arquivo de ajustes dele, que guarda o login, nunca é aberto.
import { existsSync, promises as fs, watch, type FSWatcher } from 'node:fs';
import path from 'node:path';
import type { ArquivoPob } from '../../../shared/tipos';

export const pasta = (documentos: string): string => process.env['FORJA_POB'] ?? path.join(documentos, 'Path of Building (PoE2)', 'Builds');
const vistas = new Map<string, { quando: number; r: Partial<ArquivoPob> }>();
/** Classe, ascendência e nível, lidos só do começo do arquivo e uma vez por versão dele. */
async function cabeca(c: string, quando: number): Promise<Partial<ArquivoPob>> {
  const era = vistas.get(c);
  if (era?.quando === quando) return era.r;
  let r: Partial<ArquivoPob> = {};
  const f = await fs.open(c, 'r').catch(() => null);
  if (f) try {
    const b = Buffer.alloc(4096), { bytesRead } = await f.read(b, 0, 4096, 0), t = /<Build\b[^>]*>/.exec(b.toString('utf8', 0, bytesRead))?.[0] ?? '', diz = (k: string) => new RegExp(`\\b${k}="([^"]{1,40})"`).exec(t)?.[1] ?? '';
    const asc = diz('ascendClassName');
    if (t) r = { classe: diz('className'), asc: asc === 'None' ? '' : asc, nivel: Number(diz('level')) || 0 };
  } finally { await f.close(); }
  vistas.set(c, { quando, r });
  return r;
}
export async function builds(raiz: string): Promise<ArquivoPob[]> {
  const r: ArquivoPob[] = [];
  const anda = async (d: string, fundo: number): Promise<void> => {
    for (const e of await fs.readdir(d, { withFileTypes: true }).catch(() => [])) {
      const c = path.join(d, e.name);
      if (e.isDirectory() && fundo) await anda(c, fundo - 1);
      else if (e.isFile() && /\.xml$/i.test(e.name)) {
        // o Path of Building pode estar trocando o arquivo neste instante
        const s = await fs.stat(c).catch(() => null);
        if (s) r.push({ caminho: c, nome: path.relative(raiz, c).replace(/\.xml$/i, ''), quando: s.mtimeMs, ...(await cabeca(c, s.mtimeMs)) });
      }
    }
  };
  await anda(raiz, 3);
  return r.sort((a, b) => b.quando - a.quando).slice(0, 200);
}
export async function abre(raiz: string, arquivo: string): Promise<string> {
  const c = path.resolve(arquivo);
  if (!c.toLowerCase().startsWith(path.resolve(raiz).toLowerCase() + path.sep) || !/\.xml$/i.test(c)) throw new Error('Só abro builds da pasta do Path of Building.');
  const s = await fs.stat(c).catch(() => null);
  if (!s) throw new Error('O arquivo dessa build não foi encontrado. Escolha-a de novo em Builds salvas.');
  if (s.size > 4_000_000) throw new Error('Esse arquivo é grande demais para ser uma build.');
  const x = await fs.readFile(c, 'utf8');
  if (!x.trimEnd().endsWith('</PathOfBuilding2>')) throw new Error('O Path of Building ainda está gravando esse arquivo, ou ele está incompleto.');
  return x;
}
/** O Windows avisa quando algo muda na pasta: nada fica verificando. */
export function vigia(raiz: string, f: (arquivo: string) => void): { tenta(): void; close(): void } {
  let w: FSWatcher | null = null;
  // a pasta só nasce quando a pessoa salva a primeira build: quem lista as builds tenta de novo
  const v = { tenta: () => { w ??= escuta(raiz, f, () => { w = null; }); }, close: () => { w?.close(); w = null; } };
  v.tenta();
  return v;
}
function escuta(raiz: string, f: (arquivo: string) => void, caiu: () => void): FSWatcher | null {
  if (!existsSync(raiz)) return null;
  const espera = new Map<string, NodeJS.Timeout>();
  try {
    const w = watch(raiz, { recursive: true }, (_, nome) => {
      if (!nome || !/\.xml$/i.test(nome)) return;
      clearTimeout(espera.get(nome));
      espera.set(nome, setTimeout(() => { espera.delete(nome); f(path.join(raiz, nome)); }, 700));
    });
    w.on('error', () => { w.close(); caiu(); });
    return w;
  } catch { return null; }
}
