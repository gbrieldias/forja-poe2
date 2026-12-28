// "O que há de novo?": as notas vêm prontas no pacote (dist/main/novidades.json, feito por ferramentas/monta-main.mjs). Nada é buscado na internet.
import { readFileSync } from 'node:fs';
import type { Notas, Novidades } from '../../../shared/novidades';
import { maisNova } from './versao';

export const leGuardadas = (arq: string): Notas[] => { try { const l: unknown = JSON.parse(readFileSync(arq, 'utf8')); return Array.isArray(l) ? (l as Notas[]) : []; } catch { return []; } };
/** `vista`: a última versão cujas novidades a pessoa viu; vazia para quem já usava antes de esta tela existir. */
export function novidades(notas: Notas[], atual: string, vista: string): Novidades {
  const versoes = notas.filter((n) => !maisNova(n.versao, atual)).map((n) => ({ ...n, nova: vista ? maisNova(n.versao, vista) : n.versao === atual }));
  return { atual, abre: versoes.some((n) => n.nova), versoes };
}
