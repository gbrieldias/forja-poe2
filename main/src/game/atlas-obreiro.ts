// Roda ao lado do programa: a conta da foto leva de um a poucos segundos, e o painel não pode travar enquanto isso.
import { parentPort } from 'node:worker_threads';
import { leAtlas, type ModeloAtlas } from './atlas-visao';

parentPort!.once('message', ({ l, a, px, modelo }: { l: number; a: number; px: Uint8Array; modelo: ModeloAtlas }) => {
  try { parentPort!.postMessage({ ok: true, v: leAtlas({ l, a, px }, modelo) }); } catch (e) { parentPort!.postMessage({ ok: false, erro: (e as Error).message }); }
});
