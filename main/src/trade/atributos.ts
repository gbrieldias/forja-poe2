// Que atributos do item o site oficial sabe procurar, e em que tipos (dados/comercio.json, ver ferramentas/gera-comercio.mjs).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { mesmaLinha, type LinhaDoSite } from './origens';
import type { LinhaBusca, LinhaPeca, Origem } from '../../../shared/tipos';

const TIPO: Record<string, string> = { e: 'explicit', i: 'implicit', f: 'fractured', n: 'enchant', r: 'rune', d: 'desecrated', c: 'crafted', s: 'sanctum' };
const DA: Record<Exclude<Origem, ''>, string> = { rune: 'r', implicit: 'i', enchant: 'n', fractured: 'f', desecrated: 'd', crafted: 'c' };
/** `formas`: outra redação de um atributo que o site conhece por uma só, com o valor que ela quer dizer; sem valor, vale o número da linha. `habilidades`: "Grants Skill: Level # X", que no site tem um nome no lugar do número. `opcoes`: "Allocates Abasement", em que cada nome é uma opção com código próprio, e os que têm uma versão geral e uma da peça. */
let tab: { tipos: Record<string, string>; textos: Record<string, string[]>; formas: Record<string, [string, number | null]>; habilidades: Record<string, string[]>; opcoes: Record<string, [tipos: string, ...ids: string[]]> } = { tipos: {}, textos: {}, formas: {}, habilidades: {}, opcoes: {} };
export function abreAtributos(dados: string): void { tab = JSON.parse(readFileSync(path.join(dados, 'comercio.json'), 'utf8')) as typeof tab; porModelo = null; }

/**
 * O nome do atributo no site, para uma peça que ainda não existe. O dicionário não traz todos os comuns (faltam "Movement Speed" e "maximum Energy Shield"),
 * e nesses vale o número que o Path of Building usa na pesquisa dele. Um especial fora do dicionário fica vazio: nome errado derruba a pesquisa inteira.
 */
export function idDeBusca(h: string, especial = false): string { const t = tab.tipos[h] ?? (especial ? '' : 'e'), k = [...'ed'].find((x) => t.includes(x)); return k ? `${TIPO[k]}.stat_${h}` : ''; }
/** O mesmo atributo em todos os tipos em que uma peça à venda pode trazê-lo: comum, fraturado, dessecrado ou criado. O comum vem primeiro. */
export function idsDeBusca(h: string): string[] { const t = tab.tipos[h] ?? 'e'; return [...'efdc'].filter((x) => t.includes(x)).map((x) => `${TIPO[x]}.stat_${h}`); }

/** O mesmo atributo em todos os tipos do site, runa e implícito também: a página copiada não diz de onde cada linha veio. */
export function idsDaLinha(h: string): string[] { if (h.startsWith('skill.')) return [h]; const t = tab.tipos[h] ?? 'e'; return [...'efdcrin'].filter((x) => t.includes(x)).map((x) => `${TIPO[x]}.stat_${h}`); }

const NUM = /-?\d+(?:\.\d+)?/g;
const molde = (t: string): string => t.replace(NUM, '#').replace(/\+(?=#)/g, '').toLowerCase();
/** O site só conhece "increased" e "more": o contrário é o mesmo atributo com valor negativo. */
const oposto = (t: string): string => t.replace(/\breduced\b/i, 'increased').replace(/\bless\b/i, 'more');
const valorDe = (t: string): number | null => { const n = (t.match(NUM) ?? []).map(Number); return n.length ? Math.round((n.reduce((a, b) => a + b, 0) / n.length) * 100) / 100 : null; };
/** O texto copiado do jogo em inglês diz de onde a linha veio: "(crafted)", "(desecrated)". Foto não diz. */
function marcas(texto: string): Map<string, Origem> {
  const m = new Map<string, Origem>();
  for (const l of texto.split(/\r?\n/)) { const x = /^(.*?)\s*\((rune|implicit|enchant|fractured|desecrated|crafted)\)\s*$/.exec(l.trim()); if (x) m.set(x[1].replace(/\(-?[\d.]+(?:-+[\d.]+)?\)/g, ''), x[2] as Origem); }
  return m;
}
/** O jogo parte algumas frases em duas linhas, e cada metade sozinha não diz nada. */
export function junta(linhas: LinhaPeca[]): LinhaPeca[] {
  const r: LinhaPeca[] = [], tem = (t: string) => !!(tab.textos[molde(t)] ?? tab.formas[molde(t)]);
  for (let i = 0; i < linhas.length; i++) {
    const a = linhas[i], b = linhas[i + 1], t = b && `${a.t}\n${b.t}`;
    if (t && !tem(a.t) && !tem(b.t) && tem(t)) { r.push({ ...a, t, pt: `${a.pt || a.t} ${b.pt || b.t}` }); i++; } else r.push(a);
  }
  return r;
}
/** `certos` são os que o Path of Building ligou ao atributo da base: resolvem texto igual em atributos diferentes. */
export function linhasDeBusca(linhas: LinhaPeca[], certos: { id: string; t: string }[], texto: string): LinhaBusca[] {
  const r: LinhaBusca[] = [], de = marcas(texto);
  for (const l of junta(linhas)) {
    const concede = tab.habilidades[molde(l.t)];
    if (concede) { r.push({ id: concede[0], t: l.t, pt: l.pt, valor: valorDe(l.t), origem: '', ids: concede, marca: false }); continue; }
    let origem: Origem = de.get(l.t) ?? (l.k === 'runa' ? 'rune' : l.k === 'implicito' ? 'implicit' : l.k === 'encanto' ? 'enchant' : '');
    const direto = tab.textos[molde(l.t)], outro = direto ? undefined : tab.textos[molde(oposto(l.t))];
    const cabem = direto ?? outro ?? [], certo = certos.find((c) => c.t === l.t)?.id ?? certos.find((c) => molde(c.t) === molde(l.t))?.id;
    const forma = certo || cabem.length ? undefined : tab.formas[molde(l.t)], h = certo ?? (cabem.length === 1 ? cabem[0] : forma?.[0]);
    if (!h) continue;
    const tem = tab.tipos[h] ?? (certo ? 'e' : '');
    // a foto e o Path of Building não dizem que a linha é implícita; quando o site só a conhece assim, não há dúvida
    if (!origem && tem.length === 1 && 'inr'.includes(tem)) origem = tem === 'i' ? 'implicit' : tem === 'n' ? 'enchant' : 'rune';
    const so = origem ? DA[origem] : 'e';
    const todos = [...'efdcs'].filter((x) => tem.includes(x));
    // runa, implícito e encanto só fazem sentido no próprio tipo; o resto a pessoa pode ter como comum, fraturado, profanado ou criado
    const ids = 'rin'.includes(so) ? (tem.includes(so) ? [so] : []) : [...new Set([...(tem.includes(so) ? [so] : []), ...todos])];
    if (!ids.length) continue;
    // na foto, a runa e o atributo do item têm o mesmo texto: o do item vem por último
    if (!origem) for (let i = r.length - 1; i >= 0; i--) if (!r[i].origem && r[i].id === h) r.splice(i, 1);
    r.push({ id: h, t: l.t, pt: l.pt, valor: forma?.[1] != null ? forma[1] : outro ? -(valorDe(l.t) ?? 0) : valorDe(l.t), origem, ...(outro ? { inverte: true } : {}), ids: ids.map((x) => `${TIPO[x]}.stat_${h}`), marca: false, ...(l.faixa ? { faixa: l.faixa } : {}), ...(l.varia ? { varia: l.varia } : {}) });
  }
  return r;
}
/** O texto de um modificador como modelo, com a faixa ou o valor no lugar: "+(1-2) to Level" e "+1 to Level" são o mesmo. */
const modelo = (t: string): string => t.replace(/\s+/g, ' ').trim().replace(/[+-]?\(-?[\d.]+-+[\d.]+\)|[+-]?\d+(?:\.\d+)?/g, '#').replace(/\+(?=#)/g, '').toLowerCase();
let porModelo: Map<string, string[]> | null = null;
/** Como o site conhece um modificador escrito com a faixa dele, como o poe.ninja escreve. Vazio: o site não sabe procurar. */
export function idsDoModelo(t: string): string[] {
  if (!porModelo) {
    porModelo = new Map(Object.entries(tab.textos).filter(([, h]) => h.length === 1).map(([k, h]) => [modelo(k), idsDaLinha(h[0])]));
    for (const [k, [tipos, ...ids]] of Object.entries(tab.opcoes)) porModelo.set(modelo(k), ids.flatMap((id) => [...'edn'].filter((x) => tipos.includes(x)).map((x) => `${TIPO[x]}.stat_${id}`)));
  }
  return porModelo.get(modelo(t)) ?? [];
}
/** As opções que um item pode trazer como modificador comum e que começam assim. */
export const opcoesCom = (inicio: string): string[] => Object.entries(tab.opcoes).filter(([k, [tipos]]) => k.startsWith(inicio) && tipos.includes('e')).map(([k]) => k);
/** O que a peça tem e o site não sabe procurar, ou a Forja não reconheceu. Aparece na lista mesmo assim: atributo que some parece leitura errada. */
export function semFiltro(linhas: LinhaPeca[], busca: LinhaBusca[], falta: string[], unico: boolean): string[] {
  const tem = new Set(busca.map((l) => l.t));
  // "Chaos Damage: 144-236" é o número da peça, que já vem do atributo dela.
  // frase longa com ponto final é explicação de uso; no único, frase sem número é a história dele
  return [...new Set([...junta(linhas).filter((l) => !tem.has(l.t)).map((l) => l.pt || l.t), ...falta.filter((t) => !/: \d[\d.,]* ?[-–] ?\d[\d.,]*$/.test(t) && !/^.{60,}[.。]$/.test(t) && (!unico || /\d/.test(t)))])];
}
/**
 * As linhas que acham uma peça à venda, da que mais a separa das outras para a que menos separa. Com o que a página disse, cada uma vai no tipo certo.
 * Sem isso, vai em todos os tipos em que pode estar. O site escreve encanto, runa e implícito antes dos atributos da peça, então as de baixo são dela.
 */
export function linhasDaPeca(linhas: LinhaBusca[], site: LinhaDoSite[]): { ids: string[]; valor: number | null }[] {
  const fixo = (id: string): number => (/^(?:rune|implicit|enchant)\./.test(id) ? 1 : 0), ordena = <T extends { ids: string[] }>(l: T[]): T[] => [...l].sort((a, b) => fixo(a.ids[0]) - fixo(b.ids[0]));
  // `|` é uma opção escolhida, como o nome de uma passiva: não tem valor
  if (site.length) return ordena(site.map((x) => ({ ids: [x.id], valor: x.id.includes('|') ? null : (linhas.find((l) => mesmaLinha(l.t, x.t)) ?? { valor: valorDe(x.t) }).valor })));
  const bonded = linhas.findLastIndex((l) => l.t.startsWith('Bonded:'));
  return ordena(linhas.map((l, n) => {
    if (n <= bonded) { const r = idsDaLinha(l.id).filter((x) => x.startsWith('rune.')); return { ids: r.length ? r : l.ids, valor: l.valor }; }
    const daPeca = linhas.length > 3 && n >= linhas.length - 3;
    return { ids: l.origem || daPeca || l.ids.some((x) => !x.includes('.stat_')) ? l.ids : [...new Set([...l.ids, ...idsDaLinha(l.id)])], valor: l.valor };
  }).reverse());
}
