// Craft: a peça já tem o que a pessoa quer? Só fatos da peça. Chance não aparece aqui: o jogo não publica os pesos.
import type { AlvoGuardado, Craft } from './tipos';

export interface AlvoVisto extends AlvoGuardado { estado: 'saiu' | 'fraco' | 'falta'; texto: string }
export interface AvisoCraft {
  nome: string; base: string; selo: 'saiu' | 'continue' | 'semlugar' | 'fechada' | 'confira'; titulo: string; texto: string;
  alvos: AlvoVisto[]; precisa: number; livres: { Prefix: number; Suffix: number } | null; naoLidos: string[];
}
const molde = (t: string): string => t.replace(/\(-?[\d.]+--?[\d.]+\)/g, '#').replace(/\d+(?:\.\d+)?/g, '#').replace(/[+-]#/g, '#').trim().toLowerCase();
/** Dois modificadores diferentes podem ser da mesma família no jogo: o texto também tem de ser o mesmo. */
const mesmo = (alvo: string, linha: string): boolean => alvo.split(' / ').some((p) => molde(p) === molde(linha));

export function pronto(nome: string, base: string, c: Craft, alvos: AlvoGuardado[], precisa: number): AvisoCraft {
  const vistos = alvos.map((a): AlvoVisto => {
    const [grupo, lado] = a.id.split('|'), m = c.mods.filter((x) => x.familia === `${lado}|${grupo}` && mesmo(a.ate, x.t)).sort((x, y) => (y.nivel ?? 0) - (x.nivel ?? 0))[0];
    return { ...a, estado: !m ? 'falta' : (m.nivel ?? 0) >= a.nivel ? 'saiu' : 'fraco', texto: m ? `${m.pt || m.t} (T${m.tier})` : '' };
  });
  const quer = Math.min(Math.max(1, precisa), alvos.length), tem = vistos.filter((v) => v.estado === 'saiu').length, naoLidos = c.duvida ?? [];
  const max = c.rara ?? 0, livres = naoLidos.length ? null : { Prefix: Math.max(0, Math.max(c.limite.Prefix, max) - c.usados.Prefix), Suffix: Math.max(0, Math.max(c.limite.Suffix, max) - c.usados.Suffix) };
  const r = { nome, base, alvos: vistos, precisa: quer, livres, naoLidos };
  if (tem >= quer) return { ...r, selo: 'saiu', titulo: 'Pare, saiu', texto: alvos.length === 1 ? 'A peça tem o que você quer.' : `A peça tem ${tem} de ${alvos.length} do que você quer.` };
  if (c.corrompido) return { ...r, selo: 'fechada', titulo: 'Peça corrompida', texto: 'Ela não aceita mais currency, e ainda falta o que você quer.' };
  if (naoLidos.length) return { ...r, selo: 'confira', titulo: 'Confira na peça', texto: 'Não achei tudo o que você quer, mas há linha que não consegui ligar a um modificador só. Olhe as de baixo antes de gastar.' };
  // o que falta só entra sem tirar nada se houver espaço do lado certo; um tier fraco ocupa o lugar do forte
  const cabe = (['Prefix', 'Suffix'] as const).reduce((s, l) => s + Math.min(livres![l], vistos.filter((v) => v.estado === 'falta' && v.id.endsWith(`|${l}`)).length), 0);
  if (tem + cabe < quer) return { ...r, selo: 'semlugar', titulo: 'Continue, mas sem espaço livre', texto: 'O que falta não entra só adicionando: é preciso tirar ou trocar um modificador antes.' };
  return { ...r, selo: 'continue', titulo: 'Continue', texto: `Falta ${quer - tem === 1 ? 'um' : quer - tem} e ainda há espaço livre para adicionar.` };
}
