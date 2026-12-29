// Transforma duas contas do Path of Building (antes e depois) em conclusão e avisos, para o objetivo que a pessoa escolheu.
import { dizAtributo, dizCadeia, dizEspirito, semAtributo } from './desliga';
import { casas, medida, MEDIDAS, pedeDano, pontos, variacoes } from './objetivos';
import type { Conta, Medida, MinimosResist, Objetivo, Regras, Regua, Selo, Veredito } from './tipos';

const NOME: Record<Selo, string> = {
  Excelente: 'Melhora muito', Significativo: 'Melhora bastante', Upgrade: 'Melhora', Marginal: 'Melhora pouco', Equivalente: 'Equivalente',
  Downgrade: 'Piora', DowngradeSignificativo: 'Piora bastante', Minimo: 'Fora do mínimo pedido', Incompativel: 'Não funciona na build', SemDados: 'Dados insuficientes',
};
const n0 = (v: number, c = 0): string => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: c, minimumFractionDigits: 0 }).format(v);
/** Resistências que uma troca não pode derrubar abaixo do mínimo. */
export const RESISTENCIAS = [['FireResist', 'fogo', 'fire'], ['ColdResist', 'frio', 'cold'], ['LightningResist', 'raio', 'lightning'], ['ChaosResist', 'caos', 'chaos']] as const;
/** Enquanto a pessoa não escolhe: fogo, frio e raio no mínimo de Ajustes. O caos só entra quando ela marca, porque quase nenhuma build chega aos 75% dele. */
export const minimosResist = (r: Regua, m?: MinimosResist): MinimosResist => m ?? { fire: r.res_min, cold: r.res_min, lightning: r.res_min, chaos: null };
export interface Contexto { nivelItem: number; nivelPersonagem: number; perde: string[]; regua: Regua; objetivo: Objetivo; resist?: MinimosResist;
  /** os pontos de atributo do personagem ainda não foram conferidos com o jogo */
  incerto?: boolean;
  /** o que a pessoa não deixa a troca tirar */
  regras?: Regras;
  /** a base da peça nova, quando ela é outra */
  outraBase?: string; unico?: boolean }

export function julga(a: Conta, n: Conta, c: Contexto): Veredito {
  const quebra: string[] = [], alertas: string[] = [], motivos: string[] = [], faltam: string[] = [];
  const fi = (x: Conta, k: string) => x.ficha[k] ?? 0, of = (x: Conta, k: string) => x.of[k] ?? 0;
  if (n.desligada && !a.desligada) quebra.push(`A habilidade principal para de funcionar: ${n.desligada}`);
  if (c.nivelItem > c.nivelPersonagem) quebra.push(`A peça pede nível ${c.nivelItem}, e o personagem é ${c.nivelPersonagem}`);
  const desliga = semAtributo(a, n);
  // se já faltava antes, a peça não é a culpada: vira só um aviso quando piora
  for (const [k, t] of [['Str', 'Força'], ['Dex', 'Destreza'], ['Int', 'Inteligência']] as const) {
    const f = fi(n, `Req${k}`) - fi(n, k), f0 = fi(a, `Req${k}`) - fi(a, k);
    const diz = dizAtributo(desliga, k);
    const onde = c.incerto ? alertas : quebra;
    if (diz) onde.push((c.incerto ? 'Confira, porque seus pontos de atributo são um palpite na conta: ' : '') + diz);
    else if (f > 0 && f0 <= 0) onde.push(`Falta ${Math.ceil(f)} de ${t}: a build pede ${n0(fi(n, `Req${k}`))} e você fica com ${n0(fi(n, k))}. Alguma gema ou peça desliga`);
    else if (f > 0 && f > f0) alertas.push(`Já faltava ${t}, e agora falta mais (${Math.ceil(f)} no total)`);
  }
  const cadeia = dizCadeia(a, n); if (cadeia && !c.incerto) quebra.push(cadeia);
  const e = fi(n, 'SpiritUnreserved'), e0 = fi(a, 'SpiritUnreserved');
  if (e < 0 && e0 >= 0) quebra.push(dizEspirito(n, -e));
  else if (e < 0 && e < e0) alertas.push(`A build já reserva Espírito demais, e agora falta mais (${-e} no total)`);
  if (fi(n, 'ManaUnreserved') < of(n, 'ManaCost') && fi(a, 'ManaUnreserved') >= of(a, 'ManaCost')) quebra.push('A mana livre não paga mais um uso da habilidade');
  if (n.cai) alertas.push(`${n.cai} sai junto: sem essa combinação, a outra mão não pode ficar ocupada`);
  if (n.dps <= 0 && a.dps > 0 && !quebra.length) quebra.push('A habilidade principal deixa de causar dano');
  const g = c.regras;
  for (const p of c.perde) (g?.habilidades ? faltam : alertas).push(`Desliga ${p}`);
  if (g?.mesmaBase && c.outraBase) faltam.push(`É de outra base: ${c.outraBase}`);
  if (g && !g.unicos && c.unico) faltam.push('É um item único, e você pediu para não ver únicos');
  for (const [liga, k, t] of [[g?.vida, 'Life', 'A vida'], [g?.escudo, 'EnergyShield', 'O escudo de energia']] as const) if (liga && Math.round(fi(n, k)) < Math.round(fi(a, k))) faltam.push(`${t} cai de ${n0(fi(a, k))} para ${n0(fi(n, k))}`);
  if (g?.defesa != null && fi(n, 'TotalEHP') < fi(a, 'TotalEHP') * (1 - g.defesa / 100) - 1e-6) faltam.push(`A vida efetiva (EHP) cai ${n0((1 - fi(n, 'TotalEHP') / fi(a, 'TotalEHP')) * 100, 1)}%, e o limite pedido é ${n0(g.defesa, 1)}%`);
  // derrubar resistência reprova a peça, por mais dano que ela dê; quem já estava abaixo só não pode piorar
  const minimos = minimosResist(c.regua, c.resist);
  for (const [k, t, id] of RESISTENCIAS) {
    const min = minimos[id], cai = `Resistência a ${t} cai de ${fi(a, k)}% para ${fi(n, k)}%`;
    if (fi(n, k) >= fi(a, k)) continue;
    if (min == null) alertas.push(cai); else if (fi(n, k) < min) faltam.push(`${cai}, abaixo do mínimo de ${min}%`);
  }
  const resist = faltam.length > 0;
  if (n.suportes < a.suportes) alertas.push(`${a.suportes - n.suportes === 1 ? '1 suporte deixa' : `${a.suportes - n.suportes} suportes deixam`} de funcionar na habilidade`);
  const falta = (x: Conta) => of(x, 'ManaPerSecondCost') - fi(x, 'ManaRegenRecovery');
  if (falta(n) > 0 && falta(a) <= 0) alertas.push('Gasta mais mana por segundo do que recupera');
  // mínimos que a pessoa exigiu: cair abaixo reprova; continuar abaixo sem piorar só avisa
  for (const [k, min] of Object.entries(c.objetivo.minimos) as [Medida, number][]) {
    const m = medida(k); if (!m) continue;
    // o mínimo de dano foi pedido em cima da conta contra o inimigo
    const x = k === 'dps' ? a.dps : m.le(a), y = k === 'dps' ? n.dps : m.le(n);
    if (y >= min || (resist && y < x && RESISTENCIAS.some((q) => q[1] === k && min <= (minimos[q[2]] ?? -Infinity)))) continue;
    const t = `${m.nome}: ${casas(m, y)}, e o mínimo pedido é ${casas(m, min)}`;
    if (x >= min || y < x - 1e-9) faltam.push(t); else alertas.push(t);
  }

  const v = variacoes(a, n), dn = n.nivel - a.nivel;
  if (dn) motivos.push(`${dn > 0 ? 'Ganha' : 'Perde'} ${Math.abs(dn)} ${Math.abs(dn) === 1 ? 'nível' : 'níveis'} da habilidade (de ${a.nivel} para ${n.nivel})`);
  for (const m of MEDIDAS) {
    if (m.grupo !== 'Dano' || m.id === 'dps' || m.id === 'outras' || !v[m.id]) continue;
    const x = casas(m, m.le(a)), y = casas(m, m.le(n));
    if (x !== y) motivos.push(`${m.nome}: ${x} para ${y}`);
  }
  if (n0(of(a, 'HitChance')) !== n0(of(n, 'HitChance'))) motivos.push(`Chance de acertar: ${n0(of(a, 'HitChance'))}% para ${n0(of(n, 'HitChance'))}%`);
  const p = pontos(v, c.objetivo), r = c.regua;
  // sem dano na conta, um objetivo que só olha para dano não tem o que comparar
  const semDados = pedeDano(c.objetivo) && a.dps <= 0 && Math.abs(p) < 1e-9;
  const selo: Selo = quebra.length ? 'Incompativel' : faltam.length ? 'Minimo' : semDados ? 'SemDados'
    : p >= r.excelente ? 'Excelente' : p >= r.significativo ? 'Significativo' : p >= r.upgrade ? 'Upgrade' : p >= r.marginal ? 'Marginal'
      : p > -r.marginal ? 'Equivalente' : p > -r.significativo ? 'Downgrade' : 'DowngradeSignificativo';
  return { selo, nome: selo === 'Minimo' && resist ? 'Derruba resistência' : NOME[selo], ...(resist ? { resist } : {}), pontos: p, medidas: v, dif: n.dps - a.dps, pct: v.dps ?? 0, vida_pct: v.ehp ?? 0, quebra: [...quebra, ...faltam], alertas, motivos };
}
