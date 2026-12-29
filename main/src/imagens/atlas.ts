// Os desenhos da árvore do Atlas, como o jogo os chama (passive_skill_trees/Atlas.json do RePoE). Só nomes: cada imagem é baixada do poe2db quando a tela abre.

const PASSIVAS = 'Art/2DArt/SkillIcons/passives/', TELA = 'Art/2DArt/UIImages/InGame/AtlasScreen/', P = 'AtlasPassiveSkillScreen';
/** Na ordem da coluna `g` de dados/mapas/atlas_arvore.txt. Com barra na frente, o ícone é da pasta comum às outras árvores. */
const ICONES = (
  'AbyssCrack AbyssMonstersSpawn AbyssNotable AbyssNotable1 AbyssNotable2 AbyssNotable3 AbyssNotable4 AbyssNotable5 AbyssNotable6 AbyssTo4 AlvaNode ' +
  'AlvaNode2 AlvaNotable1 AlvaNotable2 AlvaNotable3 AlvaNotable4 AnarchyNotable1 AnarchyNotable3 AtlassAbyssalNode AzmeriSpiritsNode BossMapDrops ' +
  'BossNotableDropMoreItems BossNotableGrantMoreExperience BreachBossClaspedHands BreachNode2 BreachNodeChaos BreachNotable1 BreachNotable2 ' +
  'BreachNotable3 BreachNotable4 BreachNotable5 BreachNotable6 BreachNotable7 BreachNotable8 CityBiome DeliriumNode1 DeliriumNotable1 DeliriumNotable2 ' +
  'DeliriumNotable3 DeliriumNotable4 DeliriumNotable5 DeliriumNotable6 DeliriumNotable7 DeliriumNotable8 DesertBiome DisablingMasterAlva EssenceNode1 ' +
  'ExpeditionDannig ExpeditionNode1 ExpeditionNotable1 ExpeditionNotable2 ExpeditionNotable3 ExpeditionNotable4 ExpeditionNotable5 ' +
  'ExpeditionSpawnMissingLife ExtremeArchaeology ForestBiome GrassBiome ItemQuantityandRarity KiracNotable4 MapsAdditionalBreaches ModifierTier ' +
  'MountainBiome RareBreachMonsterBlessing RareMonstersnode RareMonstersnotable Ritual RitualChanceBloodFilledVessel RitualNode1 RitualNotable ' +
  'RitualNotable1 RitualNotable2 RitualNotable3 RitualNotable4 RitualReduceRerollCost RitualReducedCostDeferRewards ShrinesNode StoneCircles ' +
  'StrongboxNotable1 SwampBiome WaterBiome WheelofDisablingBreach WheelofDisablingRitual /Blood2 /Gemling/GemlingSkillsAdditionalSupport MapDuplication ' +
  '/MasteryBlank /StreamOfConsciousnessKeystone'
).split(' ');
const estados = (n: string, arq: string): [string, string][] => [[n + '-0', arq + 'Normal'], [n + '-1', arq + 'CanAllocate'], [n + '-2', arq + 'Active']];
/** Molduras (fechada, dá para pegar, pega), o começo de cada árvore e o desenho atrás das de liga. */
const PECAS = new Map<string, string>([
  ...estados('comum', 'PassiveSkillScreenPassiveFrame'), ...estados('notavel', P + 'NotableFrame'), ...estados('chave', P + 'KeystoneFrame'), ['inicio-Main', P + 'Start'],
  ...['Abyss', 'Breach', 'Delirium', 'Expedition', 'Incursion', 'Ritual'].flatMap((l): [string, string][] => [['inicio-' + l, `StartingPoint${l}Active`], ['fundo-' + l, `PrecursorTheme/${l}SubTreeBG`]]),
]);
/** `nome`: o número do ícone ou o nome da peça. */
export function doAtlas(nome: string): string | null {
  const p = PECAS.get(nome);
  if (p) return 'p' + TELA + p;
  const i = /^\d{1,3}$/.test(nome) ? ICONES[Number(nome)] : undefined;
  return i ? 'p' + PASSIVAS + (i[0] === '/' ? i.slice(1) : 'AtlasTrees/' + i) : null;
}
