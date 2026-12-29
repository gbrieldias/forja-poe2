// O que os modificadores de uma Waystone fazem com esta build. Aqui ficam as regras; a conta é do motor (F.mapa, em motor.lua).
// A lista é a dos modificadores de mapa do jogo na 1.0.1. O que não está nela aparece como "não conheço", e nunca como inofensivo.
export type Efeito = 'dano' | 'critico' | 'danoCritico' | 'precisao' | 'resistencia' | 'maldicao' | 'criticoSofrido' | 'recarga' | 'fogo' | 'frio' | 'raio' | 'caos' | 'penetra' | 'maximo' | 'recupera';
/** `k`: o que entra na conta. `diz`: o que o jogo não diz em número, ou a conta não alcança. `vida`: quanto a mais de vida os monstros têm. */
export interface ModMapa { id: string; t: string; pt: string; k: Partial<Record<Efeito, number>>; vida: number; diz: string; peso: Nivel }
/** Do mais leve ao mais grave. `confira`: há algo que a Forja não conhece. */
export type Nivel = 'nada' | 'cuidado' | 'perigo';
export type SeloMapa = 'pode' | 'confira' | 'cuidado' | 'perigo';
export interface Medida { golpes: number; dps: number; regen: number; recarga: number; resist: number[] }
export interface ContaMapa { antes: Medida & { vida: number; escudo: number; armadura: number; evasao: number; soma: number[] }; cada: (Medida & { id: string })[]; todos: Medida }
export interface LinhaMapa { id: string; t: string; pt: string; nivel: Nivel; motivos: string[]; nunca: boolean }
export interface AvisoMapa {
  nome: string; tier: number | null; selo: SeloMapa; titulo: string;
  /** a conta com todos os modificadores juntos, em % contra a build fora do mapa; null sem build ou sem nada que entre na conta */
  golpes: number | null; dps: number | null; tempo: number | null;
  linhas: LinhaMapa[]; premios: string[]; desconhecidas: string[]; corrompida: boolean; semBuild: boolean;
}

/** Sugestão da Forja, e não regra do jogo: a partir de quanto a menos de golpes aguentados o aviso sobe. */
export const CORTES = { cuidado: 15, perigo: 35 };

type Regra = [id: string, re: RegExp, k: (v: number) => ModMapa['k'], diz?: string, peso?: Nivel];
const N = '(?:\\+|-)?(\\d+(?:\\.\\d+)?)(?:\\(-?[\\d.]+--?[\\d.]+\\))?%', re = (s: string) => new RegExp(`^${s.replace(/#%/g, N)}$`, 'i'), nada = () => ({});
const REGRAS: Regra[] = [
  ['extra-fogo', re('Monsters deal #% of Damage as Extra Fire'), (v) => ({ fogo: v })],
  ['extra-frio', re('Monsters deal #% of Damage as Extra Cold'), (v) => ({ frio: v })],
  ['extra-raio', re('Monsters deal #% of Damage as Extra Lightning'), (v) => ({ raio: v })],
  ['extra-caos', re('Monsters deal #% of Damage as Extra Chaos'), (v) => ({ caos: v })],
  ['dano', re('#% increased Monster Damage'), (v) => ({ dano: v })],
  ['velocidade', re('Monsters have #% increased Attack, Cast and Movement Speed'), nada, 'Os golpes vêm mais depressa, e fica mais difícil fugir. Isso não aparece na conta de golpes.', 'cuidado'],
  ['critico', re('Monsters have #% increased Critical Hit Chance'), (v) => ({ critico: v })],
  ['dano-critico', re('Monsters have #% Critical Damage Bonus'), (v) => ({ danoCritico: v })],
  ['vida', re('#% more Monster Life'), nada],
  ['resistencia', re('#% Monster Elemental Resistances'), (v) => ({ resistencia: v })],
  ['armadura', re('Monsters are Armoured'), nada, 'Seu dano físico cai. O jogo não diz quanto.'],
  ['evasao', re('Monsters are Evasive'), nada, 'Seus ataques erram mais. O jogo não diz quanto.'],
  ['escudo', re('Monsters gain #% of maximum Life as Extra maximum Energy Shield'), nada],
  ['veneno', re('Monsters have #% chance to Poison on Hit'), nada, 'O veneno é dano de caos ao longo do tempo e fica fora da conta.'],
  ['sangramento', re('Monsters have #% chance to inflict Bleeding on Hit'), nada, 'O sangramento fica fora da conta.'],
  ['limiar-stun', re('Monsters have #% increased Stun Threshold'), nada, 'Mais difícil atordoar os monstros.'],
  ['limiar-ailment', re('Monsters have #% increased Ailment Threshold'), nada, 'Mais difícil congelar, eletrizar e incendiar os monstros.'],
  ['quebra-armadura', re('Monsters Break Armour equal to #% of Physical Damage dealt'), nada],
  ['precisao', re('Monsters have #% increased Accuracy Rating'), (v) => ({ precisao: v })],
  ['stun', re('Monsters have #% increased Stun Buildup'), nada, 'Você é atordoado com mais facilidade.'],
  ['ailment', re('Monsters? have #% increased Elemental Ailment Application'), nada, 'Você é congelado, eletrizado e incendiado com mais facilidade.'],
  ['projeteis', /^Monsters fire (\d+) additional Projectiles$/i, nada, 'Mais projéteis de cada vez: de perto, vários podem acertar juntos.', 'cuidado'],
  ['area', re('Monsters have #% increased Area of Effect'), nada, 'Mais difícil sair da área dos golpes.'],
  ['enfeeble', /^Players are periodically Cursed with Enfeeble$/i, nada, 'Seu dano cai enquanto a maldição dura. O jogo não diz quanto.'],
  ['temporal', /^Players are periodically Cursed with Temporal Chains$/i, nada, 'Você fica lento enquanto a maldição dura.', 'cuidado'],
  ['fraqueza', /^Players are periodically Cursed with Elemental Weakness$/i, nada],
  ['chao-fogo', /^Area has patches of Ignited Ground$/i, nada, 'Não fique parado no chão em chamas.'],
  ['chao-frio', /^Area has patches of Chilled Ground$/i, nada, 'Você fica lento em cima do gelo.'],
  ['chao-raio', /^Area has patches of Shocked Ground$/i, nada, 'Em cima do chão eletrizado você leva mais dano.', 'cuidado'],
  ['penetra', re('Monster Damage Penetrates #% (?:of )?Elemental Resistances'), (v) => ({ penetra: v })],
  ['maximo', re('#% maximum Player Resistances'), (v) => ({ maximo: v })],
  ['frascos', re('Players gain #% reduced Flask Charges'), nada, 'Os frascos enchem mais devagar.'],
  ['recupera', re('Players have #% less Recovery Rate of Life and Energy Shield'), (v) => ({ recupera: v })],
  ['recarga', re('Players have #% less Cooldown Recovery Rate'), (v) => ({ recarga: v })],
  ['critico-sofrido', re('Monsters take #% reduced Extra Damage from Critical Hits'), (v) => ({ criticoSofrido: v })],
  ['maldicao', re('#% less effect of Curses on Monsters'), (v) => ({ maldicao: v })],
  ['raro-extra', /^Rare Monsters have (\d+) additional Modifiers?$/i, nada, 'Monstro raro com um modificador a mais é o que mais surpreende.', 'cuidado'],
];
/** O que só melhora o que cai, ou põe mais monstros. */
const PREMIO = /^(?:\+?[\d.]+(?:\([\d.-]+\))?% (?:more|increased) (?:Waystones found|Rarity of Items|Pack size|Magic and Rare Monsters|Magic Monsters|number of|Quantity of|Gold found|Experience)|Rare Monsters have [\d.]+% more chance of|Monsters have [\d.]+% more Effectiveness|Area (?:contains|has [\d.]+% (?:increased )?chance)|Map (?:contains|has))/i;

type Linha = { t: string; pt?: string };
export function leMods(linhas: Linha[]): { mods: ModMapa[]; premios: string[]; desconhecidas: string[] } {
  const mods: ModMapa[] = [], premios: string[] = [], desconhecidas: string[] = [];
  const parte = (s: string) => s.split(/\s*\n\s*| \/ /).map((l) => l.replace(/ — .*$/, '').trim()).filter(Boolean);
  for (const [t, pt] of linhas.flatMap((l) => { const a = parte(l.t), b = parte(l.pt || l.t); return a.map((x, i) => [x, b.length === a.length ? b[i] : x] as const); })) {
    const r = REGRAS.find((x) => x[1].test(t));
    if (!r) { (PREMIO.test(t) ? premios : desconhecidas).push(pt); continue; }
    const v = Number(r[1].exec(t)?.[1] ?? 0);
    mods.push({ id: r[0], t, pt, k: r[2](v), vida: r[0] === 'vida' || r[0] === 'escudo' ? v : 0, diz: r[3] ?? '', peso: r[4] ?? 'nada' });
  }
  return { mods, premios, desconhecidas };
}

const pct = (novo: number, velho: number): number | null => (velho > 0 ? (novo / velho - 1) * 100 : null);
const inteiro = (v: number): string => String(Math.round(Math.abs(v)));
const NOMES = ['fogo', 'frio', 'raio', 'caos'], GRAU: Record<Nivel, number> = { nada: 0, cuidado: 1, perigo: 2 };
const maior = (a: Nivel, b: Nivel): Nivel => (GRAU[a] >= GRAU[b] ? a : b);
const porGolpes = (p: number | null): Nivel => (p == null ? 'nada' : -p >= CORTES.perigo ? 'perigo' : -p >= CORTES.cuidado ? 'cuidado' : 'nada');

/** `nunca`: os modificadores que a pessoa marcou como "nunca faço". */
export function julga(o: { nome: string; tier: number | null; corrompida: boolean; linhas: Linha[]; nunca: readonly string[] }, c: ContaMapa | null): AvisoMapa {
  const { mods, premios, desconhecidas } = leMods(o.linhas), a = c?.antes;
  const linhas = mods.map((m): LinhaMapa => {
    const q = c?.cada.find((x) => x.id === m.id), motivos: string[] = [];
    let nivel = m.peso;
    if (a && q) {
      const g = pct(q.golpes, a.golpes), d = pct(q.dps, a.dps);
      if (g != null && g <= -0.5) { motivos.push(`Você aguenta ${inteiro(g)}% menos golpes.`); nivel = maior(nivel, porGolpes(g)); }
      if (d != null && d <= -0.5) motivos.push(`Seu dano cai ${inteiro(d)}%.`);
      if (m.k.maximo) motivos.push(`Resistências: ${q.resist.map((r, i) => `${NOMES[i]} ${Math.round(r)}%`).join(', ')}.`);
      if (m.k.recupera) {
        const l = [a.regen > 0 ? `vida por segundo de ${inteiro(a.regen)} para ${inteiro(q.regen)}` : '', a.escudo > 0 && a.recarga > 0 ? `recarga do escudo de ${inteiro(a.recarga)} para ${inteiro(q.recarga)}` : ''].filter(Boolean);
        motivos.push(l.length ? `${l.join(' e ')}.`.replace(/^./, (x) => x.toUpperCase()) : 'Você se recupera mais devagar, com roubo de vida também.');
        nivel = maior(nivel, 'cuidado');
      }
      if (!motivos.length && !m.diz) motivos.push('Não muda a conta desta build.');
    }
    if (m.id === 'vida') motivos.push(`Cada monstro leva ${inteiro(m.vida)}% mais dano para morrer.`);
    if (m.id === 'escudo') motivos.push(`Cada monstro ganha um escudo de ${inteiro(m.vida)}% da vida.`);
    if (m.id === 'quebra-armadura') { const usa = !!a && a.armadura > a.evasao && a.armadura > a.escudo; motivos.push(usa ? 'Sua defesa principal é a armadura, e ela cai a cada golpe físico.' : 'Sua armadura cai a cada golpe físico.'); if (usa) nivel = maior(nivel, 'cuidado'); }
    if (m.id === 'fraqueza') {
      // quanto a maldição tira não está escrito na Waystone: o que dá para dizer é a sobra acima do máximo
      const s = a ? a.soma.slice(0, 3).map((v, i) => Math.max(0, Math.round(v - a.resist[i]))) : [];
      motivos.push(a ? `Suas resistências elementais caem enquanto ela dura. O que você tem de sobra acima do máximo segura uma parte: ${s.map((v, i) => `${NOMES[i]} ${v}`).join(', ')}.` : 'Suas resistências elementais caem enquanto ela dura.');
      nivel = maior(nivel, 'cuidado');
    }
    if (m.diz) motivos.push(m.diz);
    const nunca = o.nunca.includes(m.id);
    return { id: m.id, t: m.t, pt: m.pt, nivel: nunca ? 'perigo' : nivel, motivos, nunca };
  }).sort((x, y) => GRAU[y.nivel] - GRAU[x.nivel]);
  const conta = !!c && c.cada.length > 0, golpes = conta ? pct(c.todos.golpes, a!.golpes) : null, dps = conta ? pct(c.todos.dps, a!.dps) : null;
  const vida = mods.reduce((s, m) => s + m.vida, 0), fator = (1 + vida / 100) / (dps == null ? 1 : Math.max(0.01, 1 + dps / 100));
  const nunca = linhas.filter((l) => l.nunca), pior = linhas.reduce<Nivel>((n, l) => maior(n, l.nivel), porGolpes(golpes));
  const selo: SeloMapa = pior === 'perigo' ? 'perigo' : desconhecidas.length || (!c && mods.length) ? 'confira' : pior === 'cuidado' ? 'cuidado' : 'pode';
  const titulo = nunca.length ? 'Tem um modificador que você nunca faz' : selo === 'perigo' ? 'Perigoso para a sua build' : selo === 'confira' ? (c ? 'Confira: há modificador que não conheço' : 'Carregue a sua build para eu medir') : selo === 'cuidado' ? 'Dá para fazer, com cuidado' : 'Pode fazer';
  return { nome: o.nome, tier: o.tier, selo, titulo, golpes, dps, tempo: c && (vida || dps) ? (fator - 1) * 100 : null, linhas, premios, desconhecidas, corrompida: o.corrompida, semBuild: !c };
}
