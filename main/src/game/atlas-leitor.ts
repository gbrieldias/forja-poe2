// Uma foto do Atlas entra, os mapas e as linhas saem. Um processo por foto, que acaba junto com ela: parado, isto não ocupa memória.
import { readFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import type { FotoAtlas } from '../../../shared/atlas-rota';
import type { ModeloAtlas } from './atlas-visao';
import type { Foto } from './icones-tela';

const LIMITE = 30_000;
export function leFotoAtlas(f: Foto, modelo: ModeloAtlas, obreiro: string): Promise<FotoAtlas | null> {
  return new Promise((ok, ruim) => {
    // de dentro do pacote o Node não abre um obreiro pelo caminho; pelo texto, abre
    const w = new Worker(readFileSync(obreiro, 'utf8'), { eval: true, resourceLimits: { maxOldGenerationSizeMb: 512 } });
    let foi = false;
    const fim = (g: () => void): void => { if (foi) return; foi = true; clearTimeout(t); g(); void w.terminate(); };
    const t = setTimeout(() => fim(() => ruim(new Error('A leitura do Atlas demorou demais e foi cancelada.'))), LIMITE);
    w.once('message', (r: { ok: boolean; v: FotoAtlas | null; erro: string }) => fim(() => (r.ok ? ok(r.v) : ruim(new Error('A leitura do Atlas falhou. Tente de novo.')))));
    w.once('error', () => fim(() => ruim(new Error('A leitura do Atlas falhou. Tente de novo.'))));
    w.once('exit', () => fim(() => ruim(new Error('A leitura do Atlas parou antes do fim.'))));
    // uma cópia própria, passada sem copiar de novo
    const px = new Uint8Array(f.px);
    w.postMessage({ l: f.l, a: f.a, px, modelo }, [px.buffer]);
  });
}
