// Achar um atributo pelo nome que a pessoa usa. Os nomes vêm no idioma dos itens, que quase sempre é o inglês, e quem digita pode escrever em português.
const limpa = (t: string): string => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** Palavras soltas do português e como o jogo as escreve em inglês. Nenhuma tradução de linha inteira: isso é da tabela do jogo. */
const EM_INGLES: Record<string, string[]> = {
  vida: ['life'], mana: ['mana'], escudo: ['energy shield'], energia: ['energy'], armadura: ['armour'], evasao: ['evasion'], resistencia: ['resistance'], fogo: ['fire'], frio: ['cold'], gelo: ['cold'], raio: ['lightning'], caos: ['chaos'], fisico: ['physical'], elemental: ['elemental'], elementais: ['elemental'],
  dano: ['damage'], critico: ['critical'], acerto: ['accuracy'], precisao: ['accuracy'], velocidade: ['speed'], ataque: ['attack'], ataques: ['attacks'], conjuracao: ['cast'], movimento: ['movement'], forca: ['strength'], destreza: ['dexterity'], inteligencia: ['intelligence'], atributos: ['attributes'], espirito: ['spirit'], raridade: ['rarity'],
  nivel: ['level'], habilidades: ['skills'], projetil: ['projectile'], projeteis: ['projectile'], area: ['area'], lacaios: ['minion'], lacaio: ['minion'], totem: ['totem'], sangramento: ['bleed'], veneno: ['poison'], regeneracao: ['regeneration'], roubo: ['leech'], todas: ['all'], todos: ['all'], maximo: ['maximum'], maxima: ['maximum'], bloqueio: ['block'], atordoamento: ['stun'], duracao: ['duration'], recuperacao: ['recovery', 'recharge'], frasco: ['flask'], frascos: ['flask'],
};
/** Verdadeiro quando cada palavra digitada aparece no nome, como foi escrita ou como o jogo a escreve em inglês. */
export function combinaNome(nome: string, digitado: string): boolean {
  const n = limpa(nome);
  return limpa(digitado).split(/\s+/).filter((p) => p && !/^(?:de|da|do|a|o|e|com|em)$/.test(p)).every((p) => n.includes(p) || Object.entries(EM_INGLES).some(([k, l]) => (k === p || (p.length >= 4 && k.startsWith(p))) && l.some((x) => n.includes(x))));
}
