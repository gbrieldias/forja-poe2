// A rota para um objetivo: junta o que as regras da base dizem de cada mapa (estrategias.ts) com o que a foto mostra (atlas-rota.ts).
// O que é proibido não depende de nota: mapa fechado sem caminho visível, estado desconhecido e linha que não aparece nunca entram calados.
import { CERTA, comecos, MECANICAS, mecanicasDe, vizinhos, type Correcao, type FotoAtlas, type Mecanica, type Vizinhos } from './atlas-rota';
import { julga, limiteDe, objetivoDe, principal, PRIORIDADES, regrasDe, type BaseEstrategias, type Classe, type Juizo, type Objetivo, type PerfilNav, type Prioriza, type Regra, type Situacao } from './estrategias';

/** `motivo`: por que este mapa está na rota, em poucas palavras. */
export interface PassoRota { no: number; destino: boolean; mecanicas: Mecanica[]; motivo: string; classe: Classe }
export interface TrechoRota { a: number; b: number; linha: [number, number][]; incerto: boolean }
export interface ContaRota { mapas: number; alvos: number; /** mapas com chefe ou área corrompida */ risco: number; ouro: number; mec: { m: Mecanica; n: number }[] }
export interface Rota {
  ok: boolean; passos: PassoRota[]; trechos: TrechoRota[]; destino: number | null; conta: ContaRota;
  /** o ganho, em uma linha */ ganho: string; /** o que decidiu entre esta e as outras */ porque: string[]; avisos: string[];
  /** nada na foto serve ao objetivo: a rota abre mais do Atlas */ trocou: boolean;
}
export interface Alternativa { id: Prioriza; nome: string; rota: Rota; /** a diferença para a recomendada, em uma linha */ muda: string }
export interface Guardado { no: number; motivo: string; porque: string; classe: Classe }
export interface Plano { objetivo: Objetivo; rota: Rota; outras: Alternativa[]; guardados: Guardado[]; /** as regras que pesaram nos mapas da rota */ regras: Regra[]; classes: Classe[]; limite: number }

/** Dar por encerrado um caminho e continuar de outro mapa disponível custa, e só vale para os que estão perto: a rota tem que ser uma sequência que se entende de olhar. */
const SALTO = 0.75, LONGE = 330;
/** A distância acima vale para uma foto de 1080 de altura com o zoom de fábrica: uns três mapas. */
const longe = (f: FotoAtlas): number => LONGE * (f.a / 1080) * Math.max(0.5, Math.min(2, f.zoom || 1));
/** Recomeçar de outro ponto quebra a sequência. Um alvo sozinho ainda paga, uma ajuda não. */
const QUEBRA = 0.35;
/** O que um mapa da rota tem que render, em alvos, para valer a Waystone: um alvo a cada quatro mapas. No econômico, um a cada dois. */
const TROCO = 0.25, TROCO_ECONOMICO = 0.5;
const SOBRA = 0.05;
/** Um mapa que serve ao objetivo pesa menos no caminho: por ele, aceita-se pouco mais de meio mapa de desvio. */
const DESVIO = 0.6;
/** Quantos começos de rota são levados adiante em cada passo. Medido em docs/ATLAS.md. */
const FEIXE = 5;

interface Conta { f: FotoAtlas; v: Vizinhos; j: Juizo[]; limite: number; troco: number; desvio: number; destino: number | null; evita: Set<number>; longe?: Map<number, number> }
/** Começar fora da tela pesa um pouco: entre duas rotas parecidas, fica a que já está à vista. */
function partida(c: Conta): Map<number, number> { const o = comecos(c.f, c.v); for (const [i, e] of o) { const q = c.longe?.get(i); if (q != null) o.set(i, e + Math.min(0.9, 0.2 + 0.2 * q)); } return o; }
const pesa = (c: Conta, i: number): number => (c.f.nos[i].estado === 'feito' ? 0 : 1 + c.j[i].custo + (c.f.nos[i].estado === 'desconhecido' ? 1 : 0));
/** Nunca zero nem negativo: um mapa a mais sempre pesa. */
const passo = (c: Conta, i: number): number => (c.f.nos[i].estado === 'feito' ? 0.001 : pesa(c, i) - c.desvio * Math.min(1, c.j[i].valor));
/**
 * Dijkstra a partir de vários começos. Não precisa andar em linha reta: concluir um mapa abre os ligados a ele, então tudo o que já entrou na rota também é começo.
 * Custos iguais desempatam pelo número do mapa, para a mesma foto dar sempre a mesma rota.
 */
function distancias(c: Conta, de: Map<number, number>): { d: number[]; ant: number[] } {
  const n = c.f.nos.length, d = Array<number>(n).fill(Infinity), ant = Array<number>(n).fill(-1), fim = new Uint8Array(n), m: number[] = [];
  // fila por custo e, no empate, pelo número: com muitas leituras juntas são centenas de mapas
  const antes = (a: number, b: number): boolean => d[a] < d[b] || (d[a] === d[b] && a < b), lugar = new Int32Array(n).fill(-1);
  const sobe = (i: number): void => { let p = lugar[i]; while (p > 0) { const q = (p - 1) >> 1; if (!antes(i, m[q])) break; m[p] = m[q]; lugar[m[p]] = p; p = q; } m[p] = i; lugar[i] = p; };
  const poe = (i: number): void => { if (lugar[i] < 0) { lugar[i] = m.length; m.push(i); } sobe(i); };
  const tira = (): number => { const u = m[0], x = m.pop()!; lugar[u] = -1; if (m.length) { let p = 0; for (;;) { let q = 2 * p + 1; if (q >= m.length) break; if (q + 1 < m.length && antes(m[q + 1], m[q])) q++; if (!antes(m[q], x)) break; m[p] = m[q]; lugar[m[p]] = p; p = q; } m[p] = x; lugar[x] = p; } return u; };
  for (const [i, extra] of de) if (!c.evita.has(i)) { d[i] = extra < 0 ? 0 : extra + passo(c, i); poe(i); }
  for (;;) {
    if (!m.length) return { d, ant };
    const u = tira();
    fim[u] = 1;
    // sem saber o estado, não dá para passar por ele
    if (c.f.nos[u].estado === 'desconhecido') continue;
    for (const { para, e } of c.v[u]) {
      if (c.evita.has(para)) continue;
      const q = d[u] + passo(c, para) + (e.nota < CERTA ? 2 : 0);
      if (!fim[para] && q < d[para] - 1e-9) { d[para] = q; ant[para] = u; poe(para); }
    }
  }
}
const caminho = (ant: number[], i: number): number[] => { const o = [i]; while (ant[i] >= 0) o.unshift((i = ant[i])); return o; };

interface Ideia { ordem: number[]; liga: [number, number][]; de: Map<number, number>; alvos: Set<number>; saldo: number }
/** O que a rota junta menos o que ela gasta, tudo na unidade "um mapa". */
const saldoDe = (c: Conta, novos: number[], salto: number): number => novos.reduce((s, x) => s + c.j[x].valor - c.troco * pesa(c, x), 0) - (salto ? QUEBRA * salto : 0);
/** Busca em feixe: a cada passo, leva adiante os melhores começos e tenta juntar mais um alvo a cada um. */
function busca(c: Conta, feixe: number): Ideia | null {
  let fila: Ideia[] = [{ ordem: [], liga: [], de: partida(c), alvos: new Set(), saldo: 0 }], melhor: Ideia | null = null;
  const perto = longe(c.f);
  while (fila.length) {
    const novas: Ideia[] = [];
    for (const k of fila) {
      const { d, ant } = distancias(c, k.de), ja = new Set(k.ordem), op: { c: number[]; novos: number[]; i: number; saldo: number; por: number }[] = [];
      for (let i = 0; i < c.f.nos.length; i++) {
        if (ja.has(i) || d[i] === Infinity || c.f.nos[i].estado === 'feito' || (c.destino != null ? i !== c.destino : c.j[i].valor < 0.3)) continue;
        const cam = caminho(ant, i), novos = cam.filter((x) => !ja.has(x) && c.f.nos[x].estado !== 'feito');
        if (!novos.length || k.ordem.length + novos.length > c.limite) continue;
        const saldo = saldoDe(c, novos, Math.max(0, k.de.get(cam[0]) ?? 0));
        if (c.destino == null && saldo <= 1e-9) continue;
        op.push({ c: cam, novos, i, saldo, por: saldo / novos.length });
      }
      op.sort((a, b) => b.por - a.por || a.novos.length - b.novos.length || a.i - b.i);
      for (const q of op.slice(0, feixe)) {
        const ordem = [...k.ordem, ...q.novos], liga = [...k.liga], alvos = new Set(k.alvos).add(q.i), de = new Map(k.de), entrou = new Set(q.novos);
        q.c.forEach((x, n) => { if (n > 0 && entrou.has(x)) liga.push([q.c[n - 1], x]); });
        for (const x of q.novos) if (c.j[x].alvo) alvos.add(x);
        // o que entrou na rota já conta como concluído para o resto dela
        for (const x of q.c) de.set(x, -1);
        for (const [i, e] of [...de]) {
          if (e < 0) continue;
          const l = Math.min(...ordem.map((x) => Math.hypot(c.f.nos[x].x - c.f.nos[i].x, c.f.nos[x].y - c.f.nos[i].y)));
          if (l > perto) de.delete(i); else de.set(i, SALTO + l / perto);
        }
        novas.push({ ordem, liga, de, alvos, saldo: k.saldo + q.saldo });
      }
    }
    const visto = new Set<string>();
    fila = novas.sort((a, b) => b.saldo - a.saldo || a.ordem.length - b.ordem.length || a.ordem[0] - b.ordem[0]).filter((x) => { const q = [...x.ordem].sort((a, b) => a - b).join(); return !visto.has(q) && !!visto.add(q); }).slice(0, feixe);
    if (fila[0] && (!melhor || fila[0].saldo > melhor.saldo + 1e-9)) melhor = fila[0];
    if (c.destino != null) break;
  }
  return melhor;
}
/** O feixe pode largar cedo o começo que a escolha mais simples seguiria: valem as duas, e fica a melhor. Depois, a ordem: o que rende mais primeiro, para valer a pena mesmo parando no meio. */
function planeja(c: Conta, feixe = FEIXE): Ideia | null {
  const um = busca(c, 1), k = feixe > 1 && c.destino == null ? busca(c, feixe) : null, m = k && (!um || k.saldo > um.saldo + 1e-9) ? k : um;
  if (!m || c.destino != null) return m;
  const na = new Set(m.ordem), q = busca({ ...c, evita: new Set(c.f.nos.flatMap((n, i) => (na.has(i) || n.estado === 'feito' ? [] : [i]))) }, 1);
  return emOrdem(c, q && q.ordem.length === m.ordem.length ? q : m);
}
/** Os pedaços ligados ficam inteiros, e de cada um se vai ao mais perto: a rota se segue de olhar, sem ir e voltar. */
function emOrdem(c: Conta, k: Ideia): Ideia {
  const dono = new Map<number, number>(), grupos = new Map<number, number[]>();
  for (const x of k.ordem) { const de = k.liga.find((l) => l[1] === x)?.[0], g = (de != null ? dono.get(de) : undefined) ?? x; dono.set(x, g); grupos.set(g, [...(grupos.get(g) ?? []), x]); }
  const l = [...grupos.values()], ordem = l.shift() ?? [], longeDe = (g: number[]): number => Math.min(...ordem.map((x) => Math.hypot(c.f.nos[x].x - c.f.nos[g[0]].x, c.f.nos[x].y - c.f.nos[g[0]].y)));
  while (l.length) { const i = l.reduce((m, g, n) => (longeDe(g) < longeDe(l[m]) ? n : m), 0); ordem.push(...l.splice(i, 1)[0]); }
  return { ...k, ordem };
}
/** O mais rápido: poucos mapas até o primeiro alvo. Entre iguais, o que traz mais. */
function direto(c: Conta): Ideia | null {
  let melhor: Ideia | null = null;
  const so = { ...c, desvio: 0.05 }, { d, ant } = distancias(so, partida(c));
  for (let i = 0; i < c.f.nos.length; i++) {
    if (!c.j[i].alvo || d[i] === Infinity) continue;
    const cam = caminho(ant, i), ordem = cam.filter((x) => c.f.nos[x].estado !== 'feito');
    if (!ordem.length || ordem.length > c.limite) continue;
    const saldo = -d[i];
    if (!melhor || saldo > melhor.saldo + 1e-9) melhor = { ordem, liga: cam.slice(1).map((x, k) => [cam[k], x] as [number, number]).filter(([, b]) => c.f.nos[b].estado !== 'feito'), de: new Map(), alvos: new Set(ordem.filter((x) => c.j[x].alvo)), saldo };
  }
  return melhor;
}

const plural = (n: number, um: string, mais: string): string => `${n} ${n === 1 ? um : mais}`;
const MAPAS = (n: number): string => plural(n, 'mapa', 'mapas');
const VAZIA: ContaRota = { mapas: 0, alvos: 0, risco: 0, ouro: 0, mec: [] };
const nada = (ganho: string): Rota => ({ ok: false, passos: [], trechos: [], destino: null, conta: VAZIA, ganho, porque: [], avisos: [], trocou: false });
const evitados = (corr: Record<number, Correcao>): Set<number> => new Set(Object.entries(corr).filter(([, c]) => c.evita).map(([i]) => +i));

interface Base { f: FotoAtlas; o: Objetivo; regras: Regra[]; p: PerfilNav; limite: number; destino: number | null; evita: Set<number>; longe?: Map<number, number> }
/** O nome do que se procura, para as frases. */
const nomeAlvo = (b: Base): [string, string] => (b.o.escolhe === 'mecanica' && b.p.mecanica ? [`mapa com ${MECANICAS[b.p.mecanica]}`, `mapas com ${MECANICAS[b.p.mecanica]}`] : b.o.alvo);
function traca(b: Base, prio: Prioriza): { r: Rota; j: Juizo[] } | null {
  const p = { ...b.p, prioridade: prio }, rapido = prio === 'rapido';
  const troco = prio === 'economico' ? TROCO_ECONOMICO : TROCO;
  // nada compensa? então vale o que houver, mesmo longe ou passando por um mapa que valeria guardar. Linha duvidosa, só por último
  for (const [corte, t] of [[CERTA, troco], [CERTA, SOBRA], [0, SOBRA]]) {
    const v = vizinhos(b.f, corte), j = julga(b.f, v, b.regras, p), c: Conta = { f: b.f, v, j, limite: b.destino != null ? 20 : b.limite, troco: t, desvio: rapido ? 0.05 : DESVIO, destino: b.destino, evita: b.evita, longe: b.longe };
    const k = rapido && b.destino == null ? direto(c) : planeja(c);
    // só ajuda no caminho não é o que a pessoa pediu
    if (!k || (b.destino == null && !k.ordem.some((x) => j[x].alvo))) continue;
    return { r: monta(b, c, k, corte === 0), j };
  }
  return null;
}
function monta(b: Base, c: Conta, k: Ideia, incerta: boolean): Rota {
  const { f, v, j } = c, [um, mais] = nomeAlvo(b);
  const passos = k.ordem.map((no, i): PassoRota => {
    const mecanicas = mecanicasDe(f.nos[no]), destino = no === b.destino || (b.destino == null && j[no].alvo), r = principal(j[no]), prox = k.ordem.findIndex((x, q) => q > i && (x === b.destino || j[x].alvo));
    return { no, destino, mecanicas, classe: 'agora', motivo: no === b.destino ? 'Seu destino' : r ? r.motivo || mecanicas.filter((m) => m !== 'outro').map((m) => MECANICAS[m]).join(' e ') : prox > 0 ? `Caminho para o ${prox + 1}` : 'Caminho' };
  });
  const trechos = k.liga.map(([a, d]) => { const e = v[a].find((x) => x.para === d)!.e; return { a, b: d, linha: e.a === a ? e.linha : [...e.linha].reverse() as [number, number][], incerto: e.nota < CERTA }; });
  const tem = (x: PassoRota, ids: string[]): boolean => f.nos[x.no].icones.some((i) => ids.includes(i.id)), n = passos.length, alvos = passos.filter((x) => x.destino).length;
  const conta: ContaRota = { mapas: n, alvos, risco: passos.filter((x) => x.mecanicas.includes('chefe') || x.mecanicas.includes('corrupcao')).length, ouro: passos.filter((x) => tem(x, ['especial'])).length,
    mec: (Object.keys(MECANICAS) as Mecanica[]).map((m) => ({ m, n: passos.filter((x) => x.mecanicas.includes(m)).length })).filter((x) => x.n && x.m !== 'outro') };
  const avisos: string[] = [];
  if (incerta || trechos.some((t) => t.incerto)) avisos.push('Parte do caminho não ficou nítida. Confira no jogo os trechos tracejados.');
  if ((comecos(f, v).get(k.ordem[0]) ?? 0) > 0) avisos.push('Nenhum mapa concluído ligado ao primeiro foi lido. Confira se ele abre.');
  if (passos.some((x) => f.nos[x.no].nota < 0.7)) avisos.push('Um dos mapas foi lido com pouca certeza.');
  const ganho = b.destino != null ? `${MAPAS(n)} até o destino que você escolheu.` : alvos === n ? (n === 1 ? `O próximo mapa já é o que você procura: ${um}.` : `Todos os ${n} são ${mais}.`) : `${plural(alvos, um, mais)}, em uma rota de ${n}.`;
  return { ok: true, passos, trechos, destino: b.destino ?? passos.filter((x) => x.destino).at(-1)?.no ?? null, conta, ganho, porque: [], avisos, trocou: false };
}
const mesmos = (a: Rota, b: Rota): boolean => { const x = new Set(a.passos.map((p) => p.no)), y = b.passos.map((p) => p.no), c = y.filter((n) => x.has(n)).length; return c / (x.size + y.length - c) > 0.7; };
/** O que muda de uma rota para a outra, só com o que se conta na foto. */
function diferenca(de: Rota, para: Rota, destino: boolean): string {
  const q = (n: number, a: string, b: string): string => `${Math.abs(n)} ${Math.abs(n) === 1 ? a : b} a ${n > 0 ? 'mais' : 'menos'}`, o: string[] = [];
  const m = para.conta.mapas - de.conta.mapas, a = para.conta.alvos - de.conta.alvos, r = para.conta.risco - de.conta.risco, g = para.conta.ouro - de.conta.ouro;
  if (m) o.push(q(m, 'mapa', 'mapas'));
  if (a && !destino) o.push(q(a, 'alvo', 'alvos'));
  if (r) o.push(q(r, 'mapa de risco', 'mapas de risco'));
  if (g && !a) o.push(q(g, 'ícone dourado', 'ícones dourados'));
  return o.length ? o.join(', ') : 'mesma quantidade, por outros mapas';
}

/** O plano inteiro: a rota recomendada, o que a explica, as outras que valem comparar e o que é melhor guardar. */
export function planejaRota(base: BaseEstrategias, f: FotoAtlas, perfil: PerfilNav, s: Situacao, q: { farm: string; destino: number | null; corr: Record<number, Correcao>; /** mapas de leituras anteriores, fora desta tela, e a quantas telas estão do meio dela */ longe?: Map<number, number>; /** a rota fica só no que está na tela */ soTela?: boolean }): Plano {
  const o = objetivoDe(base, perfil, q.farm), limite = limiteDe(perfil, s), regras = regrasDe(base, o, s, perfil), evita = evitados(q.corr), varias = !!q.longe?.size && !q.soTela;
  if (q.soTela) for (const i of q.longe?.keys() ?? []) evita.add(i);
  if (q.destino != null) evita.delete(q.destino);
  const b: Base = { f, o, regras, p: perfil, limite, destino: q.destino, evita, longe: q.longe }, v = vizinhos(f, CERTA), juizos = julga(f, v, regras, perfil);
  const plano = (rota: Rota, outras: Alternativa[] = [], regrasUsadas: Regra[] = []): Plano => {
    const na = new Set(rota.passos.map((p) => p.no));
    return { objetivo: o, rota, outras, regras: regrasUsadas, limite, classes: juizos.map((j, i) => (na.has(i) ? 'agora' : j.classe)),
      guardados: juizos.flatMap((j, i) => { const r = j.guarda && !na.has(i) ? principal(j) : null; return r ? [{ no: i, motivo: r.motivo, porque: r.porque, classe: j.classe }] : []; }) };
  };
  if (!f.nos.some((n) => n.estado === 'aberto')) return plano(nada('Nenhum mapa disponível aparece nesta captura. Mova o Atlas até os mapas com o centro azul e leia de novo.'));
  if (q.destino != null && !f.nos[q.destino]) return plano(nada('O destino escolhido não está nesta captura.'));
  if (q.destino != null && f.nos[q.destino].estado === 'feito') return plano(nada('O destino escolhido já está concluído.'));
  if (o.escolhe === 'destino' && q.destino == null) return plano(nada('Clique em um mapa na imagem, aqui na Forja, e escolha "Ir até ele".'));
  if (o.escolhe === 'mecanica' && !perfil.mecanica && q.destino == null) return plano(nada('Escolha a mecânica que você procura.'));
  const [um, mais] = nomeAlvo(b), achou = traca(b, perfil.prioridade);
  if (!achou) {
    if (q.destino != null) return plano(nada('Nenhum caminho visível leva a esse mapa. Mova o Atlas para o caminho aparecer inteiro e leia de novo.'));
    const quantos = juizos.filter((j, i) => j.alvo && !evita.has(i)).length, onde = varias ? 'no que já foi lido' : 'nesta tela', falta = quantos ? `${quantos === 1 ? `Há ${um}` : `Há ${quantos} ${mais}`} ${onde}, mas nenhum ao alcance de ${MAPAS(limite)}.` : `Nenhum ${um} para fazer ${onde}.`;
    // sem o que o objetivo pede, a rota abre o Atlas. É outra coisa, e a tela diz
    const abre = base.objetivos.find((x) => x.id === 'abrir'), t = abre && o.id !== 'abrir' ? traca({ ...b, o: abre, regras: [...regrasDe(base, abre, s, perfil), ...regras.filter((r) => r.papel === 'guarda')] }, perfil.prioridade) : null;
    return plano(t ? { ...t.r, trocou: true, ganho: `${falta} Enquanto isso, a rota abre mais mapas.`, porque: [`${t.r.ganho.replace(/\.$/, '')}: é onde podem aparecer mais do que você procura. O que há lá ainda não se sabe.`] } : nada(`${falta} Mova o Atlas para outra região e leia de novo.`));
  }
  const r = achou.r, na = new Set(r.passos.map((p) => p.no));
  // as outras só entram se forem outro caminho de verdade
  const outras: Alternativa[] = [];
  let curta: Rota | null = null;
  for (const id of ['rapido', 'lucrativo', 'seguro', 'economico', 'equilibrado'] as Prioriza[]) {
    if (id === perfil.prioridade || outras.length === 2) continue;
    const t = traca(id === 'seguro' ? { ...b, regras: regrasDe(base, o, s, { ...perfil, prioridade: id }) } : b, id)?.r;
    if (id === 'rapido') curta = t ?? null;
    // parar antes na mesma rota não é outra rota
    if (!t || t.passos.every((x) => na.has(x.no)) || mesmos(r, t) || outras.some((x) => mesmos(x.rota, t)) || (id === 'seguro' && t.conta.risco >= r.conta.risco)) continue;
    outras.push({ id, nome: PRIORIDADES[id].nome, rota: t, muda: diferenca(r, t, q.destino != null) });
  }
  const usadas = [...new Set(r.passos.flatMap((p) => achou.j[p.no].regras.filter((x) => x.papel !== 'desempate')))];
  r.porque = porques(b, r, achou.j, curta, na, um, mais);
  return plano(r, outras, usadas);
}
/** Os motivos, tirados do que pesou na conta: nada aqui é frase pronta sem um número ou uma regra atrás. */
function porques(b: Base, r: Rota, j: Juizo[], curta: Rota | null, na: Set<number>, um: string, mais: string): string[] {
  const o: string[] = [];
  if (b.p.prioridade === 'rapido' && b.destino == null) o.push(`É o ${um} mais perto: ${MAPAS(r.conta.mapas)}.`);
  if (curta && b.destino == null && curta.conta.mapas < r.conta.mapas && curta.conta.alvos < r.conta.alvos) o.push(`A rota mais curta, de ${MAPAS(curta.conta.mapas)}, faz ${curta.conta.alvos}. Com mais ${MAPAS(r.conta.mapas - curta.conta.mapas)}, esta faz ${r.conta.alvos}.`);
  const ajuda = r.passos.map((p) => j[p.no].regras.find((x) => x.papel === 'ajuda')).filter((x): x is Regra => !!x), por = new Map<Regra, number>();
  for (const x of ajuda) por.set(x, (por.get(x) ?? 0) + 1);
  for (const [x, n] of [...por].slice(0, 2)) o.push(`${n === 1 ? 'Um dos mapas' : `${n} dos mapas`} também ${n === 1 ? 'ajuda' : 'ajudam'}: ${x.motivo.charAt(0).toLowerCase()}${x.motivo.slice(1)}.`);
  // sem as restrições, a rota passaria por eles? então foi a restrição que mudou o caminho
  const livre = traca({ ...b, regras: b.regras.filter((x) => x.papel !== 'guarda' && x.papel !== 'evita') }, b.p.prioridade)?.r, desviou = livre?.passos.filter((p) => !na.has(p.no) && j[p.no].custo > 0) ?? [];
  if (desviou.length) { const x = principal(j[desviou[0].no]); if (x) o.push(`Desvia de ${MAPAS(desviou.length)}. ${x.porque}`); }
  const usou = r.passos.filter((p) => j[p.no].guarda && p.no !== b.destino).length;
  if (usou) o.push(`Passa por ${MAPAS(usou)} que valeria guardar: não há outro caminho visível.`);
  // a região: o que ainda sobra perto do fim da rota
  const fim = r.passos.at(-1), perto = fim && b.destino == null ? j.filter((x, i) => x.alvo && !na.has(i) && Math.hypot(b.f.nos[i].x - b.f.nos[fim.no].x, b.f.nos[i].y - b.f.nos[fim.no].y) < longe(b.f)).length : 0;
  if (perto >= 2) o.push(`Termina perto de mais ${perto} ${mais}, para a próxima leitura.`);
  return o;
}
/** Para medir o ganho do feixe contra a escolha gulosa (ferramentas e testes). */
export const saldoCom = (f: FotoAtlas, regras: Regra[], p: PerfilNav, limite: number, feixe: number): number => { const v = vizinhos(f, CERTA); return planeja({ f, v, j: julga(f, v, regras, p), limite, troco: TROCO, desvio: DESVIO, destino: null, evita: new Set() }, feixe)?.saldo ?? 0; };
