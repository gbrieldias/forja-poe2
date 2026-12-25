// Nível e ato escritos no título de uma fase. Só o que está escrito: nenhuma fase é inventada.
// Regras adaptadas de follow-model.cjs do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
import type { Fase } from './tipos';

const dobra = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const limpaTitulo = (t: string) => t.replace(/\{[^{}]*\}/g, ' ').replace(/\^x[0-9a-f]{6}|\^\d/gi, '').replace(/\s+/g, ' ').trim();
const vale = (n: number) => (Number.isInteger(n) && n >= 1 && n <= 100 ? n : null);

export function pistas(titulo: string): { nivel: number | null; ato: number | null } {
  const t = dobra(limpaTitulo(titulo));
  const ato = /\b(?:acts?|atos?)\s*(\d)\b/.exec(t);
  const l = t.replace(/\b(?:acts?|atos?)\s*\d(?:\s*(?:-|–|ao|a|to)\s*\d\b)?\s*\+?/g, ' ');
  const faixa = /(?:^|[^\d])(\d{1,3})\s*(?:-|–|ao|a|to)\s*(\d{1,3})(?!\d)/.exec(l);
  const dito = /\b(?:level|lvl|lv|nivel|nv)\.?\s*(\d{1,3})\b/.exec(l);
  const mais = /(?:^|[^\d])(\d{1,3})\s*\+/.exec(l);
  let nivel: number | null = null;
  if (faixa && Number(faixa[1]) < Number(faixa[2])) nivel = vale(Number(faixa[1]));
  else if (/\b(?:ate|up to|until|till)\s+(?:o\s+)?(?:level|lvl|lv|nivel|nv)?\.?\s*\d{1,3}\b/.test(l)) nivel = 1;
  else if (dito) nivel = vale(Number(dito[1]));
  else if (mais) nivel = vale(Number(mais[1]));
  return { nivel, ato: ato ? Number(ato[1]) : /\binterl(?:ude|udio)s?\b/.test(t) ? 5 : null };
}

/** A fase que combina com o nível: a última que já começou. Sem níveis escritos, não há sugestão. */
export function faseDoNivel(fases: Pick<Fase, 'nivel'>[], nivel: number): number | null {
  let r: number | null = null;
  fases.forEach((f, i) => { if (f.nivel != null && f.nivel <= nivel && (r == null || f.nivel >= fases[r].nivel!)) r = i; });
  return r;
}
export const tituloFase = (t: string): Pick<Fase, 'titulo' | 'nivel' | 'ato'> => ({ titulo: limpaTitulo(t), ...pistas(t) });
