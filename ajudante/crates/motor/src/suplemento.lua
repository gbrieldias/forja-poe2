-- Efeitos da 1.0 que o Path of Building ainda não lê. Passa antes do leitor de modificadores dele: recebe a linha do jogo e devolve
-- os modificadores, ou nil para ele ler do jeito de sempre.
-- Ambush: ataque usado saindo do Stealth. Gasta toda a Darkness e causa 2% mais dano por ponto dela.
-- As regras vêm do texto do próprio jogo (Data/KeywordPopups.lua, Ambushing, Darkness e LunarisBoost).
local AMB = { type = "Condition", var = "Ambushing" }
local ESTA = { type = "Condition", var = "{Hand}Attack" } -- "with this weapon": só a mão que segura a arma
local function m(...) return { modLib.createMod(...) } end
local function pct(v, s) return tonumber(v) * (s == "reduced" and -1 or 1) end
local L = {
  { "^([%d%.]+)%% (%a+) Damage with Ambushing Skills$", function(n, s) return m("Damage", "INC", pct(n, s), "", ModFlag.Attack, AMB) end },
  { "^([%d%.]+)%% (%a+) Critical Hit chance with Ambushing Skills$", function(n, s) return m("CritChance", "INC", pct(n, s), "", ModFlag.Attack, AMB) end },
  { "^%+([%d%.]+)%% to Critical Hit chance with Ambushing Skills$", function(n) return m("CritChance", "BASE", tonumber(n), "", ModFlag.Attack, AMB) end },
  { "^([%d%.]+)%% (%a+) Critical Damage Bonus with Ambushing Skills$", function(n, s) return m("CritMultiplier", "INC", pct(n, s), "", ModFlag.Attack, AMB) end },
  { "^([%d%.]+)%% (%a+) Immobilisation Buildup with Ambushing Skills$", function(n, s) return m("EnemyImmobilisationBuildup", "INC", pct(n, s), "", ModFlag.Attack, AMB) end },
  { "^Damage of Ambushing Hits with this [Ww]eapon is Lucky$", function() return m("LuckyHitsChance", "BASE", 100, "", ModFlag.Attack, ESTA, AMB) end },
  { "^Ambushing Hits with this [Ww]eapon inflict Bleeding$", function() return m("BleedChance", "BASE", 100, "", ModFlag.Attack, ESTA, AMB) end },
  { "^Ambushing Hits with this [Ww]eapon have %+(%d+)%% chance to inflict Bleeding$", function(n) return m("BleedChance", "BASE", tonumber(n), "", ModFlag.Attack, ESTA, AMB) end },
  { "^Ambushing Hits inflict Poison$", function() return m("PoisonChance", "BASE", 100, "", ModFlag.Attack, AMB) end },
  -- o consumo extra do Freeze não entra
  { "^Ambushing Strikes are Lunaris Boosted$", function()
    local strike, k = { type = "SkillType", skillType = SkillType.Strike }, data.gameConstants
    return { modLib.createMod("PhysicalDamageConvertToCold", "BASE", k.LunarisBoostPhysicalDamagePercentToConvertToCold, "", ModFlag.Attack, AMB, strike),
      modLib.createMod("EnemyFreezeBuildup", "INC", k.LunarisBoostFreezeBuildupPluspercent, "", ModFlag.Attack, AMB, strike) }
  end },
  -- cada ponto de Darkness vale mais; não muda quantos pontos a pessoa tem
  { "^Skills that consume Darkness count as consuming ([%d%.]+)%% (%a+) amount of Darkness$", function(n, s) return m("Multiplier:ForjaDarkness", "BASE", pct(n, s), "") end },
  { "^%d+%% chance to Wither on Hit for %d+ seconds with Ambushing Dagger Skills$", function() return m("Condition:CanWither", "FLAG", true, "", AMB) end },
  { "^%+(%d+) to Maximum Darkness$", function(n) return m("Multiplier:MaximumDarkness", "BASE", tonumber(n), "") end },
  -- escritas pela própria Forja, pela situação de combate
  -- 2% por ponto, vezes o peso de cada ponto e o do suporte, os dois em centésimos
  { "^Ambushing Attacks deal 2%% more Damage per Darkness, up to (%d+)$", function(n)
    return { modLib.createMod("Damage", "MORE", 2 / 10000, "", ModFlag.Attack, AMB, { type = "Multiplier", var = "MaximumDarkness", limit = tonumber(n) }, { type = "Multiplier", var = "ForjaDarkness" }, { type = "Multiplier", var = "ForjaDarknessSuporte" }),
      modLib.createMod("Multiplier:ForjaDarkness", "BASE", 100, ""), modLib.createMod("Multiplier:ForjaDarknessSuporte", "BASE", 100, ""),
      modLib.createMod("Multiplier:ForjaDarknessGasta", "BASE", 1, "", { type = "Multiplier", var = "MaximumDarkness", limit = tonumber(n) }) }
  end },
  { "^(.+) does not reach this enemy$", function(n) return m("CurseEffect", "MORE", -100, "", { type = "SkillName", skillName = n }) end },
  { "^You are Ambushing$", function() return m("Condition:Ambushing", "FLAG", true, "") end },
}
-- Contas da 0.9.0: linhas da 1.0 com texto claro no jogo. O que depende da luta fica em zero até a pessoa dizer, em SITUACOES.
-- Cada situação: o nome na tela, o máximo, e de onde vem o valor. `cfg` é uma opção que o Path of Building já tem; as outras são nossas.
-- `painel = false`: o painel do jogo não tem como contar, porque depende do inimigo ou do que você fez no golpe.
SITUACOES = {
  { id = "s_boost", v = "Boost", nome = "Habilidade com Boost", max = 1 },
  { id = "s_empowered", cfg = "conditionEmpowered", c = "Empowered", nome = "Ataque Empowered", max = 1 },
  { id = "s_moving", cfg = "conditionMoving", c = "Moving", nome = "Você em movimento", max = 1 },
  { id = "s_andou", cfg = "momentumDamage", c = "Moved2m", painel = false, nome = "Você andou 2 m durante a habilidade", max = 1 },
  { id = "s_pinned", cfg = "conditionEnemyPinned", e = "Pinned", nome = "Inimigo Pinned", max = 1 },
  { id = "s_immobilised", cfg = "conditionEnemyImmobilised", e = "Immobilised", nome = "Inimigo Immobilised", max = 1 },
  { id = "s_ignitedground", v = "ChaoIgnited", painel = false, nome = "Inimigo em Ignited Ground", max = 1 },
  { id = "s_chilledground", v = "ChaoChilled", painel = false, nome = "Inimigo em Chilled Ground", max = 1 },
  { id = "s_shockedground", v = "ChaoShocked", painel = false, nome = "Inimigo em Shocked Ground", max = 1 },
  { id = "s_jagged", v = "ChaoJagged", painel = false, nome = "Inimigo no seu Jagged Ground", max = 1 },
  { id = "s_alerta", v = "Alerta", painel = false, nome = "Inimigo em High Alert", max = 1 },
  { id = "s_undead", v = "InimigoUndead", painel = false, nome = "Inimigo é Undead", max = 1 },
  { id = "s_demon", v = "InimigoDemon", painel = false, nome = "Inimigo é Demon", max = 1 },
  { id = "s_bloodboil", v = "BloodBoil", painel = false, nome = "Inimigo com Blood Boil", max = 1 },
  { id = "s_longe", v = "SemInimigoPerto", nome = "Nenhum inimigo a menos de 3 m", max = 1 },
  { id = "s_frenzygasta", v = "GastouFrenzy", nome = "Frenzy Charge gasta há pouco", max = 1 },
  { id = "s_powergasta", v = "GastaPower", nome = "Magia gastando Power Charge", max = 1 },
  { id = "s_bleedgasto", v = "GastouBleeding", nome = "Bleeding consumido há pouco", max = 1 },
  { id = "s_detonator", v = "Detonator", nome = "Detonada por um Detonator", max = 1 },
  { id = "s_parrymelee", v = "ParryMelee", nome = "Parry em golpe corpo a corpo", max = 1 },
  { id = "s_parryprojetil", v = "ParryProjetil", nome = "Parry em projétil", max = 1 },
  { id = "s_ailment", v = "AilmentRecente", nome = "Damaging Ailment causado há pouco", max = 1 },
  { id = "s_infusao", v = "Infusao", nome = "Com Infusion guardada", max = 1 },
  { id = "s_infcold", v = "InfusaoCold", nome = "Com Cold Infusion guardada", max = 1 },
  { id = "s_inffire", v = "InfusaoFire", nome = "Com Fire Infusion guardada", max = 1 },
  { id = "s_inflightning", v = "InfusaoLightning", nome = "Com Lightning Infusion guardada", max = 1 },
  { id = "s_corpse", v = "GastaCorpse", nome = "Habilidade consumindo um corpo", max = 1 },
  { id = "s_direcao", v = "Direcao", nome = "Tiro na direção indicada", max = 1 },
  { id = "s_overgrown", v = "Overgrown", nome = "Planta Overgrown", max = 1 },
  { id = "s_revived", v = "Revividos", nome = "Lacaios renascidos há pouco", max = 1 },
  { id = "s_magias", m = "Magias", nome = "Magias diferentes nos últimos 8 s", max = 10 },
  { id = "s_ataques", m = "Ataques", nome = "Ataques diferentes nos últimos 8 s", max = 10 },
  { id = "s_warcries", m = "Warcries", nome = "Warcries diferentes há pouco", max = 10 },
  { id = "s_cooldowns", m = "Cooldowns", nome = "Habilidades com recarga usadas nos últimos 8 s", max = 10 },
  { id = "s_ecos", m = "Ecos", nome = "Magias ecoadas há pouco", max = 30 },
  { id = "s_blinded", m = "Cegos", nome = "Inimigos Blinded por perto", max = 30 },
  { id = "s_glory", m = "Glory", nome = "Glory gasta há pouco", max = 100 },
  { id = "s_gloryusos", m = "UsosGlory", nome = "Habilidades de Glory nos últimos 6 s", max = 10 },
  { id = "s_pins", m = "Pins", nome = "Inimigos que você prendeu (Pin) nos últimos 8 s", max = 30 },
  { id = "s_ignites", m = "Ignites", nome = "Inimigos que você incendiou nos últimos 8 s", max = 30 },
  { id = "s_acertos", m = "Acertos", nome = "Acertos no inimigo há pouco", max = 50 },
  { id = "s_transformado", m = "Transformado", nome = "Segundos que você ficou transformado", max = 60 },
  { id = "s_criticos", m = "Criticos", nome = "Críticos com magia há pouco", max = 20 },
  { id = "s_minions", m = "Undead", nome = "Lacaios Undead vivos", max = 50 },
}
local function C(v) return { type = "Condition", var = "Forja" .. v } end
local function M(v, ate) return { type = "Multiplier", var = "Forja" .. v, limit = tonumber(ate), limitTotal = ate and true or nil } end
local function T(t) return { type = "SkillType", skillType = SkillType[t] } end
local function E(c) return { type = "ActorCondition", actor = "enemy", var = c } end
local function I(...) return { modLib.createMod(...) } end -- no inimigo
local function alto(t) return (t:gsub("^%l", string.upper)) end
local F, bor = setmetatable({}, { __index = function(_, k) return ModFlag[k] end }), bit.bor -- este arquivo abre antes do Path of Building
local N = "([%d%.]+)%% "
for _, x in ipairs({
  { "^" .. N .. "(%a+) [Dd]amage with Shades$", function(n, s) return m("Damage", "INC", pct(n, s), "", T "UsedByDemonShade") end },
  { "^Fragment Skills deal " .. N .. "(%a+) Damage$", function(n, s) return m("Damage", "INC", pct(n, s), "", T "Fragment") end },
  { "^Fragment Skills have " .. N .. "(%a+) Area of Effect$", function(n, s) return m("AreaOfEffect", "INC", pct(n, s), "", T "Fragment") end },
  { "^Fragment Skills have " .. N .. "(%a+) Freeze Buildup$", function(n, s) return m("EnemyFreezeBuildup", "INC", pct(n, s), "", T "Fragment") end },
  { "^Fragment Skills fire (%d+) additional Projectiles$", function(n) return m("ProjectileCount", "BASE", tonumber(n), "", T "Fragment") end },
  { "^Skills which create Fissures deal " .. N .. "(%a+) Damage$", function(n, s) return m("Damage", "INC", pct(n, s), "", T "CreatesFissure") end },
  { "^Skills which create Fissures have " .. N .. "(%a+) Duration$", function(n, s) return m("Duration", "INC", pct(n, s), "", T "CreatesFissure") end },
  { "^Boosted Skills deal " .. N .. "(%a+) Damage$", function(n, s) return m("Damage", "INC", pct(n, s), "", C "Boost") end },
  { "^Boosted Skills have " .. N .. "(%a+) Area of Effect$", function(n, s) return m("AreaOfEffect", "INC", pct(n, s), "", C "Boost") end },
  { "^Empowered Attacks Gain " .. N .. "of Damage as Extra (%a+) Damage$", function(n, t) return m("DamageGainAs" .. alto(t), "BASE", tonumber(n), "", F.Attack, { type = "Condition", var = "Empowered" }) end },
  { "^Empowered Attacks Gain " .. N .. "of Physical Damage as Extra (%a+) damage$", function(n, t) return m("PhysicalDamageGainAs" .. alto(t), "BASE", tonumber(n), "", F.Attack, { type = "Condition", var = "Empowered" }) end },
  { "^" .. N .. "(%a+) Freeze Buildup with Empowered Attacks$", function(n, s) return m("EnemyFreezeBuildup", "INC", pct(n, s), "", F.Attack, { type = "Condition", var = "Empowered" }) end },
  { "^Skills that have consumed a Frenzy Charge Gain " .. N .. "of Damage as Extra (%a+) Damage$", function(n, t) return m("DamageGainAs" .. alto(t), "BASE", tonumber(n), "", C "GastouFrenzy") end },
  { "^Enemies standing on (%a+) Ground take " .. N .. "increased (%a+) Damage$", function(g, n, t) return m("EnemyModifier", "LIST", { mod = I(alto(t) .. "DamageTaken", "INC", tonumber(n), "")[1] }, "", C("Chao" .. alto(g))) end },
  { "^Enemies in Jagged Ground you create take " .. N .. "increased Damage$", function(n) return m("EnemyModifier", "LIST", { mod = I("DamageTaken", "INC", tonumber(n), "")[1] }, "", C "ChaoJagged") end },
  { "^Withered also causes enemies to deal " .. N .. "reduced Damage$", function(n) return m("EnemyModifier", "LIST", { mod = I("Damage", "INC", -tonumber(n), "", { type = "Multiplier", var = "WitheredStack", limit = 10 })[1] }, "") end },
  { "^Enemies Pinned by you deal " .. N .. "reduced Damage$", function(n) return m("EnemyModifier", "LIST", { mod = I("Damage", "INC", -tonumber(n), "")[1] }, "", E "Pinned") end },
  { "^Enemies are Intimidated for ([%d%.]+) seconds when you Immobilise them$", function() return m("EnemyModifier", "LIST", { mod = I("Condition:Intimidated", "FLAG", true, "")[1] }, "", E "Immobilised") end },
  { "^Hits ignore Physical Damage Reduction of Pinned Enemy Monsters$", function() return m("IgnoreEnemyPhysicalDamageReduction", "FLAG", true, "", E "Pinned") end },
  { "^" .. N .. "(%a+) Damage against High Alert Enemies$", function(n, s) return m("Damage", "INC", pct(n, s), "", F.Hit, C "Alerta") end },
  { "^" .. N .. "(%a+) Critical Damage Bonus against High Alert Enemies$", function(n, s) return m("CritMultiplier", "INC", pct(n, s), "", C "Alerta") end },
  { "^" .. N .. "(%a+) [Dd]amage against Undead enemies$", function(n, s) return m("Damage", "INC", pct(n, s), "", F.Hit, C "InimigoUndead") end },
  { "^" .. N .. "(%a+) [Dd]amage against Demons$", function(n, s) return m("Damage", "INC", pct(n, s), "", F.Hit, C "InimigoDemon") end },
  { "^" .. N .. "more Damage against Enemies affected by Blood Boils$", function(n) return m("Damage", "MORE", tonumber(n), "", C "BloodBoil") end },
  { "^" .. N .. "(%a+) Projectile Damage with Spears while there are no Enemies within 3m$", function(n, s) return m("Damage", "INC", pct(n, s), "", bor(F.Projectile, F.Spear), C "SemInimigoPerto") end },
  { "^Skills detonated by Detonators deal " .. N .. "more Damage$", function(n) return m("Damage", "MORE", tonumber(n), "", C "Detonator") end },
  { "^Spells which do not already consume Power Charges consume a Power Charge if able to deal " .. N .. "more Damage$", function(n) return m("Damage", "MORE", tonumber(n), "", F.Spell, C "GastaPower") end },
  { "^Successfully Parrying a Melee Hit grants " .. N .. "increased damage to your next Projectile Attack$", function(n) return m("Damage", "INC", tonumber(n), "", bor(F.Projectile, F.Attack), C "ParryMelee") end },
  { "^Successfully Parrying a Projectile Hit grants " .. N .. "increased Damage to your next Melee Attack$", function(n) return m("Damage", "INC", tonumber(n), "", bor(F.Melee, F.Attack), C "ParryProjetil") end },
  { "^" .. N .. "(%a+) Damage if you've inflicted a Damaging Ailment in the past %d+ seconds$", function(n, s) return m("Damage", "INC", pct(n, s), "", C "AilmentRecente") end },
  { "^" .. N .. "(%a+) Magnitude of Bleeding you inflict if you have consumed Bleeding Recently$", function(n, s) return m("AilmentMagnitude", "INC", pct(n, s), "", 0, KeywordFlag.Bleed, C "GastouBleeding") end },
  -- por quantidade
  { "^" .. N .. "increased Attack Damage for each different Non%-Instant Spell you've used in the past 8 seconds$", function(n) return m("Damage", "INC", tonumber(n), "", F.Attack, M "Magias") end },
  { "^" .. N .. "increased Spell Damage for each different Non%-Instant Attack you've used in the past 8 seconds$", function(n) return m("Damage", "INC", tonumber(n), "", F.Spell, M "Ataques") end },
  { "^" .. N .. "increased Cast Speed for each different Spell you've Cast in the last eight seconds$", function(n) return m("Speed", "INC", tonumber(n), "", F.Cast, M "Magias") end },
  { "^" .. N .. "increased Damage for each different Warcry you've used Recently$", function(n) return m("Damage", "INC", tonumber(n), "", M "Warcries") end },
  { "^" .. N .. "increased Cast Speed per Spell Echoed Recently, up to ([%d%.]+)%%$", function(n, t) return m("Speed", "INC", tonumber(n), "", F.Cast, M("Ecos", t)) end },
  { "^" .. N .. "increased Physical Damage per Blinded Enemy in your Presence$", function(n) return m("PhysicalDamage", "INC", tonumber(n), "", M "Cegos") end },
  { "^Consuming Glory grants you " .. N .. "increased Attack damage per Glory consumed for %d+ seconds, up to ([%d%.]+)%%$", function(n, t) return m("Damage", "INC", tonumber(n), "", F.Attack, M("Glory", t)) end },
  { "^Damage Penetrates " .. N .. "Elemental Resistances for each time you've used a Skill that Requires Glory in the past 6 seconds$", function(n) return m("ElementalPenetration", "BASE", tonumber(n), "", M "UsosGlory") end },
  { "^" .. N .. "increased Critical Damage Bonus for each Enemy you've Pinned in the past 8 seconds, up to ([%d%.]+)%%$", function(n, t) return m("CritMultiplier", "INC", tonumber(n), "", M("Pins", t)) end },
  { "^" .. N .. "increased Area of Effect for Attacks per Enemy you've Ignited in the past 8 seconds, up to ([%d%.]+)%%$", function(n, t) return m("AreaOfEffect", "INC", tonumber(n), "", F.Attack, M("Ignites", t)) end },
  { "^" .. N .. "increased Magnitude of Bleeding for each time you have Hit an Enemy Recently, up to ([%d%.]+)%%$", function(n, t) return m("AilmentMagnitude", "INC", tonumber(n), "", 0, KeywordFlag.Bleed, M("Acertos", t)) end },
  { "^When you Shapeshift to Human form, gain " .. N .. "increased Spell Damage per second you were Shapeshifted, up to a maximum of ([%d%.]+)%%, for %d+ seconds$", function(n, t) return m("Damage", "INC", tonumber(n), "", F.Spell, M("Transformado", t)) end },
  { "^" .. N .. "reduced Critical Spell Damage Bonus per Critical Hit you've dealt with Spells Recently$", function(n) return m("CritMultiplier", "INC", -tonumber(n), "", F.Spell, M "Criticos") end },
  { "^%+(%d+) to Armour per Undead Minion$", function(n) return m("Armour", "BASE", tonumber(n), "", M "Undead") end },
  { "^%+([%d%.]+)%% Chance to Block per Undead Minion$", function(n) return m("BlockChance", "BASE", tonumber(n), "", M "Undead") end },
  { "^Gain " .. N .. "of Damage as Chaos Damage per Undead Minion$", function(n) return m("DamageGainAsChaos", "BASE", tonumber(n), "", M "Undead") end },
  { "^" .. N .. "increased Chaos Damage per Darkness spent in the last 8 seconds up to ([%d%.]+)%%$", function(n, t) return m("ChaosDamage", "INC", tonumber(n), "", M("DarknessGasta", t)) end },
  -- sem situação: valem sempre
  { "^" .. N .. "increased Chaos Damage over Time per 1%% Capped Chaos Resistance$", function(n) return m("ChaosDamage", "INC", tonumber(n), "", 0, KeywordFlag.ChaosDot, { type = "PerStat", stat = "ChaosResist" }) end },
  { "^" .. N .. "increased Spell Damage per 10 Unreserved Spirit$", function(n) return m("Damage", "INC", tonumber(n), "", F.Spell, { type = "PerStat", stat = "SpiritUnreserved", div = 10 }) end },
  { "^" .. N .. "increased Mana Regeneration Rate per 10 Reserved Spirit$", function(n) return m("ManaRegen", "INC", tonumber(n), "", { type = "PerStat", stat = "SpiritReserved", div = 10 }) end },
  { "^Convert " .. N .. "of Fire Damage with Mace Skills to Cold Damage$", function(n) return m("FireDamageConvertToCold", "BASE", tonumber(n), "", F.Mace) end },
  { "^Bow Attacks have %+" .. N .. "Surpassing chance to fire an additional Projectile$", function(n) return m("SurpassingProjectileChance", "BASE", tonumber(n), "", bor(F.Bow, F.Attack)) end },
  { "^Projectile Attacks have a " .. N .. "chance to fire two additional Projectiles while moving$", function(n) return m("TwoAdditionalProjectilesChance", "BASE", tonumber(n), "", bor(F.Projectile, F.Attack), { type = "Condition", var = "Moving" }) end },
  -- 60 é a penalidade do fim da campanha; em outra parte dela, a Forja escreve a diferença
  { "^(%a+) Resistance is unaffected by Area Penalties$", function(t) return { modLib.createMod(alto(t) .. "Resist", "BASE", 60, ""), modLib.createMod(alto(t) .. "Resist", "BASE", -1, "", { type = "Multiplier", var = "ForjaPenalidadeMenor" }) } end },
  { "^Area penalty lower by (%d+)$", function(n) return m("Multiplier:ForjaPenalidadeMenor", "BASE", tonumber(n), "") end },
  -- escrita pela própria Forja, com o que a pessoa disse
  { "^Forja: (s_%a+) (%d+)$", function(id, n)
    for _, s in ipairs(SITUACOES) do if s.id == id then
      if s.m then return m("Multiplier:Forja" .. s.m, "BASE", tonumber(n), "") end
      return m("Condition:Forja" .. s.v, "FLAG", true, "")
    end end
  end },
}) do L[#L + 1] = x end
-- O que vem de gema, e não de texto. Só preenche o que o Path of Building deixou sem leitura.
function SUPLEMENTO_GEMAS()
  local function falta(k, ...) if not data.skillStatMap[k] then data.skillStatMap[k] = { ... } end end
  local function mod(nome, tipo, ...) return { name = nome, type = tipo, value = nil, flags = 0, keywordFlags = 0, ... } end
  falta("skill_buff_grants_skills_count_as_consuming_darkness_amount_+%", mod("Multiplier:ForjaDarkness", "BASE", { type = "GlobalEffect", effectType = "Buff" }))
  falta("skill_count_as_consuming_darkness_amount_+%_final", mod("Multiplier:ForjaDarknessSuporte", "BASE"))
  local MORE = function(...) return mod("Damage", "MORE", ...) end
  local function com(t, x) for k, v in pairs(x) do t[k] = v end return t end
  falta("support_combo_finisher_damage_+%_final", MORE())
  falta("support_meginord_damage_+%_final", MORE())
  falta("support_multithrow_damage_+%_final", MORE())
  -- só a detonação: a parte da habilidade que acerta antes dela, ou que explode por outro motivo (Detonator), fica de fora
  if not data.skillStatMap["support_long_fuse_detonation_damage_+%_final"] then
    for nome, partes in pairs({ ToxicGrowthPlayer = { 1 }, ExplosiveSpearPlayer = { 1 }, EarthquakePlayer = { 1 }, GravenStakesPlayer = { 1 }, ToxicGrenadePlayer = { 2, 3 }, PestilentVolleyPlayer = { 1, 2, 3 } }) do
      for _, i in ipairs(partes) do
        local p = data.skills[nome] and data.skills[nome].statSets[i]
        if p then p.baseMods = p.baseMods or {}; table.insert(p.baseMods, modLib.createMod("Condition:ForjaSemDetonar", "FLAG", true, "Skill:" .. nome)) end
      end
    end
    falta("support_long_fuse_detonation_damage_+%_final", MORE({ type = "Condition", var = "ForjaSemDetonar", neg = true }))
  end
  falta("plant_skill_damage_+%_final_when_wet", MORE(C "Overgrown"))
  falta("support_called_shots_projectile_damage_+%_final_when_matching_direction", com(MORE(C "Direcao"), { flags = F.Projectile }))
  falta("support_infusion_inhibitor_damage_+%_final_if_you_have_infusion", MORE(C "Infusao"))
  local function dois(a, b, c) return com(MORE(C(c)), { name = a }), com(MORE(C(c)), { name = b }) end
  falta("support_cold_inhibitor_fire_and_lightning_damage_+%_final_if_you_have_a_cold_infusion", dois("FireDamage", "LightningDamage", "InfusaoCold"))
  falta("support_fire_inhibitor_cold_and_lightning_damage_+%_final_if_you_have_a_fire_infusion", dois("ColdDamage", "LightningDamage", "InfusaoFire"))
  falta("support_lightning_inhibitor_fire_and_cold_damage_+%_final_if_you_have_a_lightning_infusion", dois("FireDamage", "ColdDamage", "InfusaoLightning"))
  falta("support_chaos_damage_+%_final_if_corpse_consumed_on_use", com(MORE(C "GastaCorpse"), { name = "ChaosDamage" }))
  falta("support_uhtred_damage_+%_final_per_different_cooldown_skill_in_last_8_seconds", MORE(M "Cooldowns"))
  falta("active_skill_damage_+%_final_if_detonated_by_detonator", MORE(C "Detonator"))
  falta("active_skill_damage_+%_final_vs_fully_broken_armour", MORE(E "ArmourFullyBroken"))
  falta("active_skill_gain_%_of_damage_as_extra_chaos_per_curse_on_target", mod("DamageGainAsChaos", "BASE", { type = "Multiplier", var = "CurseOnEnemy" }))
  -- a marca de fora faz a opção aparecer; quem usa o valor é o lacaio
  falta("support_crazed_minions_minion_damage_+%_final_if_revived_recently", { name = "MinionModifier", type = "LIST", value = { mod = MORE() }, flags = 0, keywordFlags = 0, C "Revividos" })
  falta("active_skill_damage_+%_final_while_dual_wielding_when_ambushing", mod("Damage", "MORE", { type = "Condition", var = "DualWielding" }, AMB))
end
-- só as letras do texto: %a não pode virar outra classe, e as nossas já são minúsculas
local feitas = {}
local function minusculas(p) feitas[p] = feitas[p] or p:lower(); return feitas[p] end
return function(linha, dentro)
  if dentro then linha = linha:lower() end
  for _, x in ipairs(L) do local a, b, c = linha:match(dentro and minusculas(x[1]) or x[1]); if a then return x[2](a, b, c) end end
end
