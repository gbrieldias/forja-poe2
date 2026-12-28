// O que uma troca desliga, por quê e quanto falta para resolver. As contas vêm do motor (quemNaoAtende e cadeia, em motor.lua); aqui só viram texto.
import { rotulo } from './constantes';
import type { Conta, SemAtributo } from './tipos';

const ATR = { Str: 'Força', Dex: 'Destreza', Int: 'Inteligência' } as const;
const GANHOS = [['Str', 'Força', ''], ['Dex', 'Destreza', ''], ['Int', 'Inteligência', ''], ['Spirit', 'Espírito', ''], ['FireResist', 'fogo', '%'], ['ColdResist', 'frio', '%'], ['LightningResist', 'raio', '%'], ['ChaosResist', 'caos', '%']] as const;
/** O Lua manda lista vazia como objeto. */
const li = <T>(l: T[] | undefined): T[] => (Array.isArray(l) ? l : []);
const junta = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
const chave = (x: SemAtributo): string => `${x.de}|${x.slot ?? x.nome}|${x.k}`;
const nome = (x: SemAtributo): string => (x.de === 'peca' ? `${rotulo(x.slot ?? '')} (${x.nome})` : x.de === 'gema' ? x.nome : `parte dos suportes de ${ATR[x.k]}`);
/** Com muita coisa de uma vez, as quatro primeiras já contam a história. */
const curta = (l: string[]): string => (l.length > 5 ? `${l.slice(0, 4).join(', ')} e mais ${l.length - 4}` : junta(l));
const unicos = (l: string[]): string[] => [...new Set(l)];

/** O que para de funcionar por falta de atributo e já funcionava antes da troca. */
export function semAtributo(a: Conta, n: Conta): SemAtributo[] {
  const ja = new Set(li(a.pede).map(chave));
  return li(n.pede).filter((x) => !ja.has(chave(x)));
}
/** Uma frase por atributo que falta: o que desliga e quanto repor. */
export function dizAtributo(l: SemAtributo[], k: 'Str' | 'Dex' | 'Int'): string {
  const q = l.filter((x) => x.k === k);
  if (!q.length) return '';
  const maior = q.reduce((x, y) => (y.pede - y.tem > x.pede - x.tem ? y : x)), falta = Math.ceil(maior.pede - maior.tem), nomes = unicos(q.map(nome));
  return `${curta(nomes)} ${nomes.length > 1 ? 'desligam' : 'desliga'}: pede ${maior.pede} de ${ATR[k]} e você fica com ${maior.tem}. Resolve com +${falta} de ${ATR[k]} em outra peça`;
}
/** A peça que desligou leva os bônus dela, e isso pode desligar mais coisa. */
export function dizCadeia(a: Conta, n: Conta): string {
  const c = n.cadeia;
  if (!c || !li(c.passos).length) return '';
  const f = (x: Record<string, number>, k: string) => Math.round(x[k] ?? 0), leva = GANHOS.flatMap(([k, t, u]) => (f(c.ficha, k) < f(n.ficha, k) ? [`${t} vai de ${f(n.ficha, k)}${u} para ${f(c.ficha, k)}${u}`] : []));
  const primeira = new Set(semAtributo(a, n).map(chave)), ja = new Set(li(a.pede).map(chave)), mais = unicos([...li(c.passos), ...li(c.pede)].filter((x) => !primeira.has(chave(x)) && !ja.has(chave(x))).map(nome));
  if (!leva.length && !mais.length) return '';
  return `Efeito em cadeia, sem ${junta(unicos(li(c.passos).filter((x) => primeira.has(chave(x))).map((x) => rotulo(x.slot ?? '').toLowerCase())))}: ${[...leva, ...(mais.length ? [`também ${mais.length > 1 ? 'desligam' : 'desliga'} ${curta(mais)}`] : [])].join('; ')}`;
}
/** Falta de Espírito: a habilidade mais barata que, desligada, já cobre o que falta. */
export function dizEspirito(n: Conta, falta: number): string {
  const l = [...li(n.reserva)].sort((x, y) => x.n - y.n), uma = l.find((x) => x.n >= falta);
  const como = uma ? `desligue ${uma.nome} (${uma.n})` : l.length ? `desligue mais de uma: ${l.map((x) => `${x.nome} (${x.n})`).join(', ')}` : '';
  return `Falta ${falta} de Espírito: um efeito persistente desliga. Reponha em outra peça${como ? ` ou ${como}` : ''}`;
}
/** O que já está desligado na build de agora, antes de qualquer troca. */
export function quebrado(c: Conta): string[] {
  const l = li(c.pede), livre = c.ficha['SpiritUnreserved'] ?? 0;
  return [...(['Str', 'Dex', 'Int'] as const).map((k) => dizAtributo(l, k).replace('você fica com', 'você tem')).filter(Boolean), ...(livre < 0 ? [dizEspirito(c, -livre)] : [])];
}
