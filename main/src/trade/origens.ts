// De que tipo é cada linha de um anúncio (comum, Fractured, runa, implícito...), como a página do site marca. O texto copiado dela não diz,
// e o mesmo atributo em outro tipo é outro filtro: pedir uma runa como atributo comum não acha a peça. Fica só na memória.
export interface LinhaDoSite { id: string; t: string }

const ID = /^(?:stat\.)?((?:explicit|implicit|fractured|enchant|rune|desecrated|crafted|sanctum)\.stat_\d{1,12}(?:\|\d{1,8})?|skill\.[a-z\d_]{1,70})$/;
const MAX = 2000;
const liso = (t: string): string => ` ${t.replace(/\[[^\]]*\]|\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()} `;
let pecas: LinhaDoSite[][] = [];

/** `v` vem da página: nada é usado sem conferir o formato. Os mais novos ficam na frente. */
export function guardaOrigens(v: unknown): void {
  const novas = (Array.isArray(v) ? v : []).slice(0, MAX).flatMap((p): LinhaDoSite[][] => {
    const l = (Array.isArray(p) ? p : []).slice(0, 40).flatMap((x): LinhaDoSite[] => {
      const id = Array.isArray(x) && typeof x[0] === 'string' ? ID.exec(x[0])?.[1] : undefined, t = Array.isArray(x) && typeof x[1] === 'string' ? x[1].slice(0, 400).trim() : '';
      return id && t ? [{ id, t }] : [];
    });
    return l.length ? [l] : [];
  });
  pecas = [...novas, ...pecas].slice(0, MAX);
}
/** As linhas do anúncio que é esta peça. Vale quando quase todas as dele estão no texto dela; na dúvida, nada. */
export function origensDe(raw: string): LinhaDoSite[] {
  const texto = liso(raw);
  let melhor: LinhaDoSite[] = [];
  for (const p of pecas) { const tem = p.filter((x) => texto.includes(liso(x.t))); if (tem.length >= p.length * 0.8 && tem.length > melhor.length) melhor = tem; }
  return melhor;
}
/** A mesma frase, com ou sem a quebra de linha do jogo. */
export const mesmaLinha = (a: string, b: string): boolean => liso(a) === liso(b);
