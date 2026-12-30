// O que a tarefa que publica os preços (ferramentas/baixa-precos.mjs) e o programa precisam dizer igual.
/** As listas do poe.ninja: as de únicos vêm dos anúncios; as outras, das trocas em pilha. */
export const UNICOS = ['UniqueWeapons', 'UniqueArmours', 'UniqueAccessories', 'UniqueJewels', 'UniqueFlasks', 'UniqueCharms', 'UniqueTablets'];
export const TROCAS = ['Fragments', 'Runes', 'Essences', 'SoulCores', 'Idols', 'UncutGems', 'LineageSupportGems', 'Breach', 'Delirium', 'Ritual', 'Expedition', 'Abyss', 'Verisium'];
/** A pasta de uma liga no ramo `precos`: "HC Conquerors of Wraeclast" fica em "hc-conquerors-of-wraeclast". */
export const pastaDaLiga = (liga: string): string => liga.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
