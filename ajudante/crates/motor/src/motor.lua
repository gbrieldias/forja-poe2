-- Camada fina sobre o Path of Building. Toda conta de dano vem dele; aqui só se escolhe o que calcular.
local J = require("dkjson")
F = {}
local cache, versao = {}, 0          -- cache de simulações; qualquer mudança na build o esvazia
local base_cfg = {}                  -- opções de combate como vieram na build
local function limpa() cache = {}; versao = versao + 1 end
-- O único de relíquia (foil) tem raridade própria no Path of Building; para tudo aqui ele é um único.
local function raridade(it) return it.rarity == "RELIC" and "UNIQUE" or it.rarity end
-- Quem aguenta qualquer golpe recebe "infinito" do Path of Building: vira um número muito alto, e não zero, que pareceria perda total.
local function n(v) if v == math.huge then return 1e9 end if type(v) == "number" and v == v and math.abs(v) < 1e15 then return v end return 0 end
local comChayula, poeNosso
local function calcs() return comChayula(build.calcsTab.calcs) end
-- Peça que concede habilidade com nome igual ao de um suporte derruba o Path of Building, que lê os tipos dela sem ver se existem (CalcSetup).
for _, s in pairs(data.skills) do if s.support and not s.skillTypes then s.skillTypes = {} end end

local FICHA = { "Life", "EnergyShield", "Mana", "Evasion", "Armour", "TotalEHP", "FireResist", "ColdResist", "LightningResist", "ChaosResist",
  "Str", "Dex", "Int", "ReqStr", "ReqDex", "ReqInt", "Spirit", "SpiritUnreserved", "ManaUnreserved", "ManaRegenRecovery", "LifeRegenRecovery",
  "EffectiveMovementSpeedMod", "EffectiveLootRarityMod", "BlockChance", "Ward", "SecondMinimalMaximumHitTaken",
  "PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken", "LightningMaximumHitTaken", "ChaosMaximumHitTaken",
  -- a soma antes do máximo: é ela que diz quanto dá para perder numa troca de peça
  "FireResistTotal", "ColdResistTotal", "LightningResistTotal", "ChaosResistTotal" }
local OFENSA = { "TotalDPS", "AverageDamage", "AverageBurstDamage", "Speed", "CritChance", "CritMultiplier", "HitChance", "TotalDotDPS",
  "BleedDPS", "PoisonDPS", "IgniteDPS", "Cooldown", "Duration", "ManaCost", "ManaPerSecondCost", "LifePerSecondCost" }
local TIPOS = { "Physical", "Fire", "Cold", "Lightning", "Chaos" }

SUPLEMENTO_GEMAS()
-- O que é nosso, por cima do Path of Building: Ambush, Darkness, maldição que não alcança o inimigo, e a estimativa de Herald e Archon of Chayula.
local ACERTOS = 10 -- com dez acertos o jogo já mostra o inimigo cheio de Decay (skill_show_decay_indicator_when_enemies_have_X_decay)
local nosso = { ambush = false, darkness = nil, curtas = {}, acertos = ACERTOS, archon = false, cru = false, sit = {} }
local falhas = {}                    -- contas que o Path of Building não conseguiu fazer desde que a build mudou
local MOTIVO = { ["This skill requires a Shield"] = "pede escudo", ["Main Hand weapon is not usable with this skill"] = "não funciona com a arma primária",
  ["Off Hand weapon is not usable with this skill"] = "não funciona com a arma da mão secundária", ["No usable weapon equipped"] = "não funciona com nenhuma das suas armas",
  ["Weapon Types Need to be Different"] = "pede dois tipos de arma diferentes", ["Skills of this type are disabled"] = "está desligada por uma passiva ou peça" }
local function limpaErro(e) return (tostring(e):gsub("%^%d", ""):gsub("%^x%x%x%x%x%x%x", ""):gsub("^%s*Error:?%s*", ""):gsub("\n.*", ""):sub(1, 200)) end
local function falhou(onde, e) if not falhas[onde] then falhas[onde] = limpaErro(e); falhas[#falhas + 1] = onde end end

-- desde o 0.28 as marcas da habilidade ficam no conjunto de números dela
local function marcas(s) return s.skillFlags or s.activeEffect and s.activeEffect.statSet and s.activeEffect.statSet.skillFlags or {} end
local function nomeSkill(s) return s and s.activeEffect and s.activeEffect.grantedEffect and s.activeEffect.grantedEffect.name or "?" end

-- Herald e Archon of Chayula: o Path of Building não lê "1 Chaos damage per Decay Consumed" nem os 20% de dano físico e de caos do Archon.
-- Os números entram na conta dele logo antes do dano, então nível, peças, suportes e inimigo valem como em qualquer habilidade.
local HERALD, ARCHON, TORNADO = "HeraldOfChayulaPlayer", "ArchonOfChayulaPlayer", "ArchonOfChayulaTornadoPlayer"
local function idDe(s) return s and s.activeEffect and s.activeEffect.grantedEffect and s.activeEffect.grantedEffect.id end
local function numeroDaGema(s, conjunto, nome)
  local e = s.activeEffect
  return n(calcLib.buildSkillInstanceStats({ level = e.level or 1, quality = e.quality or 0 }, e.grantedEffect, e.grantedEffect.statSets[conjunto])[nome])
end
-- As linhas da peça com os valores dela, e não a faixa: "(30-50)%" vira o número da posição em que rolou.
local function linhasDe(it)
  local l = {}
  for _, k in ipairs(it and { "enchantModLines", "runeModLines", "implicitModLines", "explicitModLines" } or {}) do for _, m in ipairs(it[k] or {}) do
    if not m.disabled and it:CheckModLineVariant(m) then l[#l + 1] = itemLib.applyRange(m.line, m.range or main.defaultItemAffixQuality or 1, m.valueScalar or 1, m.corruptedRange) end
  end end
  return (table.concat(l, " "):gsub("{[^}]*}", ""):gsub("%s+", " "))
end
-- O Engulf que vem de um suffix de arma conta só com ela: a outra mão sai do golpe (escolha do usuário, 28/12/2026; a tela do jogo faz a média das duas).
-- O que vem de uma gema, como Blade of Night, tem outro id e fica com as duas.
local ENGULF_DA_ARMA = "EngulfedInDarknessFromHitWithChaosSkillsPlayer"
local function soArmaDoEngulf(env, s, parte)
  local m = parte and parte.skillFlags or marcas(s)
  if not m.bothWeaponAttack then return end
  local tem = {}
  for i = 1, 2 do
    local it = env.player.itemList["Weapon " .. i]
    tem[i] = it and linhasDe(it):match("Trigger Engulf [Ii]n Darkness") and it or false
  end
  if not tem[1] == not tem[2] then return end
  m["weapon" .. (tem[1] and 2 or 1) .. "Attack"], m.bothWeaponAttack = nil, nil
  s.soArma = (tem[1] or tem[2]).title or (tem[1] or tem[2]).baseName
end
local function poeChayula(env, s)
  local id, l = idDe(s), s.skillModList
  -- na lista de base: quando o mesmo dado aparece duas vezes, vale o último, e ela é lida depois
  local function dado(k, v) (s.baseSkillModList or l):NewMod("SkillData", "LIST", { key = k, value = v }, "Forja") end
  local e = s.activeEffect
  local parte = env.mode == "CALCS" and e.statSetCalcs or e.statSet
  if id == HERALD and parte and parte.index == 2 then
    local por = numeroDaGema(s, 1, "skill_grants_apply_X_decay_on_hit_with_non_herald_attacks") * calcLib.mod(l, s.skillCfg, "DecayInflicted")
    local dano = por * nosso.acertos * numeroDaGema(s, 2, "skill_deal_X_chaos_damage_per_decay_consumed")
    dado("ChaosMin", dano); dado("ChaosMax", dano)
    s.estimativa = { tipo = "herald", acertos = nosso.acertos, porAcerto = por, decay = por * nosso.acertos }
  elseif id == TORNADO then
    -- acerta a cada 0,2 s; o Path of Building só mostra o dano de um acerto
    dado("showAverage", false)
    s.estimativa = { tipo = "tornado" }
  elseif (id or ""):match("^EngulfedInDarkness") then
    -- explode quando o efeito é consumido, e não a cada ataque: vale o dano de uma explosão, como na tela do jogo
    dado("showAverage", true)
    if id == ENGULF_DA_ARMA then soArmaDoEngulf(env, s, parte) end
  end
  if id ~= TORNADO and not nosso.archon then return end
  for _, x in ipairs(env.player.activeSkillList or {}) do
    if idDe(x) == ARCHON then
      local mais = numeroDaGema(x, 1, "archon_of_chayula_physical_and_chaos_damage_+%_final")
      for _, t in ipairs({ "PhysicalDamage", "ChaosDamage" }) do l:NewMod(t, "MORE", mais, "Forja") end
      s.estimativa = s.estimativa or { tipo = "archon" }
      s.estimativa.mais = mais
      return
    end
  end
end
-- "Increases and Reductions to Projectile Speed also apply to Damage with Bows": o Path of Building procura a velocidade sem dizer que é flecha,
-- e "increased Arrow Speed" fica de fora do dano. Conferido no jogo em 29/12/2026 com duas aljavas.
local function poeFlecha(s)
  local l = s.skillModList
  if not l:Flag(nil, "ProjectileSpeedAppliesToBowDamage") then return end
  for _, v in ipairs(l:Tabulate("INC", { flags = ModFlag.Bow, keywordFlags = KeywordFlag.Arrow }, "ProjectileSpeed")) do
    local m = v.mod
    if bit.band(m.keywordFlags or 0, KeywordFlag.Arrow) ~= 0 then l:NewMod("Damage", "INC", m.value, m.source, bit.bor(ModFlag.Bow, ModFlag.Hit), m.keywordFlags, unpack(m)) end
  end
end
-- O painel do jogo não soma a velocidade que o Crescendo só dá aos golpes que não são o final. Conferido no jogo em 29/12/2026 com Shadow Assault:
-- sem ela a conta fica a 0,3% do painel; com ela, 14% acima. No DPS da Forja a velocidade continua valendo.
local function semCrescendo(s)
  local l = s.skillModList
  for _, v in ipairs(l:Tabulate("INC", s.skillCfg, "Speed")) do
    for _, t in ipairs(v.mod) do if t.type == "Condition" and t.var == "FinalStrike" and t.neg then
      s.foraDoPainel = true
      if nosso.painel then l:NewMod("Speed", "INC", -v.value, "Forja", v.mod.flags) end
    end end
  end
end
function comChayula(c)
  if c.daForja then return c end
  c.daForja = true
  local dele = c.offence
  function c.offence(env, ator, s)
    if not nosso.cru and ator == env.player and s and not s.daForja then s.daForja = true; poeChayula(env, s); poeFlecha(s); semCrescendo(s) end
    return dele(env, ator, s)
  end
  return c
end

-- A segunda mão pode depender de outra peça (ex.: a que deixa usar arma de duas mãos com escudo).
-- Devolve o espaço que não pode mais ficar ocupado com esta troca.
local PERMISSOES = { giantsBlood = "GiantsBlood", instrumentsOfPower = "InstrumentsOfPower", lordOfTheWilds = "LordOfTheWilds", arcaneArchery = "ArcaneArchery" }
local function maoQueCai(env, slot, novo)
  local tab, fl = build.itemsTab, {}
  for k, v in pairs(PERMISSOES) do fl[k] = env.modDB:Flag(nil, v) or false end
  for _, p in ipairs({ { "Weapon 1", "Weapon 2" }, { "Weapon 1 Swap", "Weapon 2 Swap" }, { "Weapon 1 Set 3", "Weapon 2 Set 3" } }) do
    local function em(s) if s == slot then return novo end return tab.slots[s] and tab.items[tab.slots[s].selItemId] end
    local a, b = em(p[1]), em(p[2])
    if a and b and p[2] ~= slot then
      tab.items[-1] = a
      local ok, vale = pcall(tab.IsItemValidForSlot, tab, b, p[2], { [p[1]] = { selItemId = -1 } }, fl)
      tab.items[-1] = nil
      if ok and not vale then return p[2], b end
    end
  end
end

-- Uma passada de cálculo, sem tocar na build. ov = substituições (peça, skill, nós retirados).
-- O CombinedDPS do Path of Building vira "dano médio por uso" em habilidades sem frequência própria (showAverage).
-- modo: "dps" = número por segundo; "dot" = só o dano contínuo, quando ele é o que conta; "uso" = dano de um uso, que não é DPS.
local function metrica(r, d, media, modo)
  modo = modo or (not media and "dps") or (n(d.TotalDotDPS) > n(d.AverageDamage) and "dot") or "uso"
  r.modo, r.bruto = modo, n(d.CombinedDPS)
  if modo == "dot" then r.dps = n(d.TotalDotDPS)
  elseif modo == "uso" then r.dps = media and r.bruto or n(d.AverageDamage)
  else r.dps = media and n(d.TotalDPS) + n(d.TotalDotDPS) or r.bruto end
end

-- Arma nova entra no espaço de verdade durante a conta, e sai depois. Pelo caminho das substituições o Path of Building
-- tira também a segunda mão do OUTRO conjunto de armas, e trata cetro como arma de duas mãos (CalcSetup.lua, overrideTwoHand).
local function noEspaco(slot, novo, f)
  local tab, sl = build.itemsTab, build.itemsTab.slots[slot]
  local id = sl.selItemId
  tab.items[-2], sl.selItemId = novo, -2
  local ok, e = pcall(f)
  sl.selItemId, tab.items[-2] = id, nil
  if not ok then error(e, 0) end
  return e
end

-- A peça que sai leva as habilidades que ela concedia, e a que entra traz as dela. O Path of Building só acerta isso quando a peça
-- é vestida de verdade; numa simulação o bônus da antiga continuaria na conta. Aqui os grupos são trocados só durante a conta.
-- gi: a habilidade calculada fica, mesmo que venha da peça que sai; quem compara avisa que ela se perde.
local function comConcedidas(slot, novo, gi, f)
  local st, volta, novos, tem = build.skillsTab, {}, {}, {}
  local l = st.socketGroupList
  -- a mesma habilidade em duas linhas da peça é uma só: vale a última, como no Path of Building
  local dadas, vista = {}, {}
  for _, s in ipairs(novo and novo.grantedSkills or {}) do
    if vista[s.skillId] then dadas[vista[s.skillId]] = s else dadas[#dadas + 1] = s vista[s.skillId] = #dadas end
  end
  local function troca(t, k, v) volta[#volta + 1] = { t, k, t[k] }; t[k] = v end
  for i, g in ipairs(l) do
    local x = g.gemList[1]
    if g.slot == slot and x and x.fromItem and g.source ~= "Default Attack" then
      local q
      for _, s in ipairs(dadas) do if s.skillId == x.skillId and not tem[s] then q = s break end end
      if q then
        tem[q] = true
        if x.level ~= q.level then troca(x, "level", q.level) troca(x, "sourceLevel", q.level) end
      elseif i ~= gi then troca(g, "enabled", false) end
    end
  end
  local ok, e = pcall(function()
    for _, s in ipairs(dadas) do
      local d = data.skills[s.skillId]
      if d and not tem[s] then
        local g = { label = "", enabled = true, source = s.source, slot = slot, sourceItem = novo, noSupports = s.noSupports, gemList = { {
          skillId = s.skillId, nameSpec = d.name, fromItem = true, fromTree = false, sourceLevel = s.level, level = s.level, quality = 0, enabled = true, count = 1, corrupted = false, corruptLevel = 0,
          enableGlobal1 = true, enableGlobal2 = true, noSupports = s.noSupports, noReservation = s.noReservation, triggered = s.triggered, triggerChance = s.triggerChance } } }
        st:ProcessSocketGroup(g)
        l[#l + 1] = g; novos[#novos + 1] = g
      end
    end
    return f()
  end)
  for _ = 1, #novos do l[#l] = nil end
  for i = #volta, 1, -1 do local x = volta[i]; x[1][x[2]] = x[3] end
  if not ok then error(e, 0) end
  return e
end

local passaCom
local passaTroca
local function passa(ov, semEHP, modo)
  if ov and ov.repSlotName and ov.repItem then return comConcedidas(ov.repSlotName, ov.repItem, ov.mainSocketGroup, function() return passaTroca(ov, semEHP, modo) end) end
  return passaTroca(ov, semEHP, modo)
end
function passaTroca(ov, semEHP, modo)
  if ov and ov.repSlotName and ov.repItem and ov.repSlotName:match("^Weapon") then
    local slot, novo, resto = ov.repSlotName, ov.repItem, {}
    for k, v in pairs(ov) do if k ~= "repSlotName" and k ~= "repItem" then resto[k] = v end end
    return noEspaco(slot, novo, function() return passaCom(resto, slot, novo, semEHP, modo) end)
  end
  return passaCom(ov, ov and ov.repSlotName, ov and ov.repItem, semEHP, modo)
end
-- Quem pede mais Força, Destreza ou Inteligência do que o personagem tem: é o que o jogo desliga. As mesmas regras da conta do
-- Path of Building (CalcPerform.lua, "Process attribute requirements"), que só devolve o maior pedido, sem dizer de quem é.
local function quemNaoAtende(env)
  local o, m, l = env.player.output, env.player.modDB, {}
  if m:Flag(nil, "IgnoreAttributeRequirements") then return l end
  local maior = m:Flag(nil, "GemAttributeRequirementsSatisfiedByHighestAttribute") and math.max(n(o.Str), n(o.Dex), n(o.Int))
  local forca, semMao = m:Flag(nil, "StrengthSatisfiesMeleeWeaponsAndSkills"), m:Flag(nil, "IgnoreMainHandStrRequirement")
  for _, q in ipairs(env.requirementsTable or {}) do
    for _, k in ipairs({ "Str", "Dex", "Int" }) do
      local v, tem, x = n(q[k]), n(o[k]), nil
      if v > 0 and q.source == "Item" then
        local arma = q.sourceItem.base.weapon
        v = math.floor(v * n(arma and o.GlobalWeaponAttributeRequirements or o.GlobalItemAttributeRequirements))
        if arma and semMao and k == "Str" and q.sourceSlot == "Weapon 1" then v = 0 end
        if arma and forca and (env.data.weaponTypeInfo[q.sourceItem.base.type] or {}).melee then tem = math.max(tem, n(o.Str)) end
        x = { de = "peca", nome = q.sourceItem.nomeLido or q.sourceItem.title or q.sourceItem.name, slot = q.sourceSlot }
      elseif v > 0 and q.source == "Gem" then
        v = math.floor(v * n(o.GlobalGemAttributeRequirements))
        if maior then tem = maior end
        if forca and q.sourceGem.gemData.tags.melee then tem = math.max(tem, n(o.Str)) end
        x = { de = "gema", nome = q.sourceGem.gemData.name or q.sourceGem.nameSpec }
      elseif v > 0 then x = { de = "suportes", nome = "suportes" } end
      if x and v > tem then x.k, x.pede, x.tem = k, v, tem; l[#l + 1] = x end
    end
  end
  return l
end
-- O que reserva Espírito, para dizer o que desligar quando ele não chega.
local function quemReserva(env)
  local l = {}
  for _, s in ipairs(env.player.activeSkillList or {}) do
    local v = n(s.skillData and s.skillData.SpiritReservedBase)
    if v > 0 then l[#l + 1] = { nome = nomeSkill(s), n = v } end
  end
  return l
end

function passaCom(ov, slotNovo, novo, semEHP, modo)
  local function conta()
    local env = calcs().initEnv(build, "CALCULATOR", ov or {})
    env.triggerSourceCache = {}
    calcs().perform(env, semEHP)
    return env
  end
  local env, cai, r_vazio = conta(), nil, nil
  if slotNovo then
    local s, p = maoQueCai(env, slotNovo, novo)
    if s then
      local sl = build.itemsTab.slots[s]
      local id = sl.selItemId
      sl.selItemId = 0
      local ok, e = pcall(comConcedidas, s, nil, ov and ov.mainSocketGroup, conta)
      sl.selItemId = id
      if not ok then error(e, 0) end
      env, cai, r_vazio = e, p.title or p.name, s
    end
  end
  local o, m = env.player.output, env.player.mainSkill
  local r = { ficha = {}, of = {}, tipos = {}, cai = cai, vazio = r_vazio }
  for _, k in ipairs(FICHA) do r.ficha[k] = n(o[k]) end
  local lac = o.Minion and n(o.Minion.CombinedDPS) > n(o.CombinedDPS)
  local d = lac and o.Minion or o
  r.lacaio = lac or false
  r.conjunto = env.weaponSet or 1
  -- as passivas que valem nesta conta, com as que um item concede
  for _, no in pairs(nosso.ambush and env.allocNodes or {}) do
    if (no.allocMode or 0) == 0 or no.allocMode == r.conjunto then for _, l in ipairs(no.sd or {}) do
      r.sanguePassivas = (r.sanguePassivas or 0) + (tonumber(l:match("^Ambushing Hits inflict Corrupted Blood equal to ([%d%.]+)%% of Damage$")) or 0)
    end end
  end
  local ms = m
  if lac and env.minion and env.minion.mainSkill then ms = env.minion.mainSkill end
  metrica(r, d, ms and ms.skillData and ms.skillData.showAverage, modo)
  local mh = d.MainHand or {}
  for _, k in ipairs(OFENSA) do r.of[k] = n(d[k] or mh[k]) end
  -- fora de habilidade de rajada, este campo só repete o dano médio
  r.maos = { n(mh.AverageDamage), n((d.OffHand or {}).AverageDamage) }
  if not (d.ShowBurst or mh.ShowBurst) then r.of.AverageBurstDamage = 0 end
  for _, t in ipairs(TIPOS) do r.tipos[t] = n(d[t .. "HitAverage"] or mh[t .. "HitAverage"]) end
  if m then
    r.skill = nomeSkill(m)
    r.nivel = n(m.activeEffect.level)
    r.suportes = m.supportList and #m.supportList or 0
    r.desligada = marcas(m).disable and r.skill .. " " .. (MOTIVO[m.disableReason] or m.disableReason and "foi desligada pelo Path of Building: " .. tostring(m.disableReason) or "fica desligada") or nil
    r.aviso = m.infoMessage and tostring(m.infoMessage) or nil
    r.estimativa, r.soArma = m.estimativa, m.soArma
  end
  -- o que o painel do jogo não multiplica: só o que esta habilidade tem de verdade
  local f, al = ms and marcas(ms) or {}, {}
  local function poe(k, v, min) v = n(v); if v > min then al[k] = v end end
  -- corpo a corpo ou movimento que também solta projétil: o golpe não se repete por projétil. E o que o Path of Building já multiplicou não se multiplica de novo
  local tp = ms and ms.skillTypes or {}
  if f.projectile and not f.melee and not tp[SkillType.Travel] and not tp[SkillType.Movement] and n(ms.skillData and ms.skillData.dpsMultiplier or 1) <= 1 then poe("projeteis", d.ProjectileCount, 1) end
  if f.projectile then poe("atravessa", d.PierceCount, 0); poe("divide", d.ForkCountMax, 0); poe("separa", d.SplitCount, 0) end
  if f.chaining then poe("corrente", d.ChainMax, 0) end
  if f.area then poe("raio", d.AreaOfEffectRadiusMetres, 0) end
  if f.totem then poe("totens", o.ActiveTotemLimit, 1) end
  if lac then poe("lacaios", o.ActiveMinionLimit, 1) end
  if next(al) then r.alcance = al end
  r.golpes, r.recarga = n(o.TotalNumberOfHits), n(o.EnergyShieldRecharge)
  r.rage = { max = n(o.MaximumRage), atual = n(o.Rage) }
  r.cargas = { power = { max = n(o.PowerChargesMax) }, frenzy = { max = n(o.FrenzyChargesMax) }, endurance = { max = n(o.EnduranceChargesMax) } }
  local falta = quemNaoAtende(env)
  if #falta > 0 then r.pede = falta end
  if n(o.SpiritUnreserved) < 0 then r.reserva = quemReserva(env) end
  r.ligadas = {}
  for _, s in ipairs(env.player.activeSkillList or {}) do
    if not marcas(s).disable then r.ligadas[nomeSkill(s)] = true end
  end
  return r
end

-- O painel do jogo só conta o que está ativo na hora: aura, herald e passiva entram; carga, Rage, banner no chão e "recentemente" que
-- vieram ligados na build importada, não. O que a pessoa escolheu na Forja fica (F.cenario anota em nosso.escolhidas).
local FICA = { conditionFullLife = true, conditionLowLife = true, conditionFullMana = true, conditionLowMana = true, conditionFullEnergyShield = true }
local function deLuta(k)
  if FICA[k] then return false end
  return (k:match("^condition") or k:match("^multiplier") or k:match("^buff%u") or k:match("^banner%u") or k:match("^use%a+Charges$") or k:match("^override%a+Charges$")) and true or false
end
local function emRepouso(f)
  local tab, era = build.configTab, {}
  for k, v in pairs(tab.input) do if deLuta(k) and not (nosso.escolhidas or {})[k] or k:match("^conditionEnemy") or k:match("^multiplierNearby") then era[k] = v end end
  if not next(era) then return f(), era end
  for k in pairs(era) do tab.input[k] = nil end
  local ok, r = pcall(function() tab:BuildModList(); return f() end)
  for k, v in pairs(era) do tab.input[k] = v end
  tab:BuildModList()
  if not ok then error(r, 0) end
  return r, era
end
local LUTA = { multiplierRage = "Rage", usePowerCharges = "Power Charges", useFrenzyCharges = "Frenzy Charges", useEnduranceCharges = "Endurance Charges", bannerPlanted = "banner" }

-- O número que a tela do jogo mostra: sem inimigo, com os bônus que estão ativos fora de luta e o que a pessoa escolheu.
-- É o modo "em combate" da aba Calcs do Path of Building. Essa aba guarda as próprias escolhas (parte da habilidade,
-- estágios, lacaio), então durante a conta elas repetem as da conta principal.
local ABA = { "skillPart", "skillStageCount", "skillMineCount", "skillMinion", "skillMinionItemSet", "skillMinionSkill", "statSet" }
local function noJogo(gi, modo, slot, novo, vazio, luta)
  local g, inp, volta = build.skillsTab.socketGroupList[gi], build.calcsTab.input, {}
  if not g then return nil end
  local function troca(t, k, v) volta[#volta + 1] = { t, k, t[k] }; t[k] = v end
  if vazio then troca(build.itemsTab.slots[vazio], "selItemId", 0) end
  troca(inp, "misc_buffMode", "COMBAT")
  troca(g, "mainActiveSkillCalcs", g.mainActiveSkill)
  for _, x in ipairs(g.gemList) do for _, k in ipairs(ABA) do troca(x, k .. "Calcs", x[k]) end end
  local function conta(ov)
    ov.mainSocketGroup = gi
    local env = calcs().initEnv(build, "CALCS", ov)
    env.triggerSourceCache = {}
    calcs().perform(env, true)
    local o, m = env.player.output, env.player.mainSkill
    local lac = o.Minion and n(o.Minion.CombinedDPS) > n(o.CombinedDPS)
    local d, ms = lac and o.Minion or o, lac and env.minion and env.minion.mainSkill or m
    local mh, r = d.MainHand or {}, {}
    metrica(r, d, ms and ms.skillData and ms.skillData.showAverage, modo)
    -- a tela do jogo soma só os golpes: o dano contínuo fica fora do número dela
    -- quando cada uso bate com as duas armas, o Path of Building conta os dois golpes; a tela do jogo mostra a média deles (conferido com Eviscerate)
    local lado = ms and ms.activeEffect and ms.activeEffect.statSetCalcs
    local duas = lado and (lado.skillFlags or {}).bothWeaponAttack and ms.skillData and ms.skillData.doubleHitsWhenDualWielding and 2 or 1
    local v = { dps = r.modo == "dps" and n(d.TotalDPS) > 0 and n(d.TotalDPS) / duas or r.dps, medio = n(d.AverageDamage or mh.AverageDamage), velocidade = n(d.Speed or mh.Speed), critico = n(d.CritChance or mh.CritChance), multi = n(d.CritMultiplier or mh.CritMultiplier) }
    if duas == 2 then v.golpes = 2 end
    -- há habilidade em que o painel escreve o dano de um uso, e não por segundo (Shroud): é o próprio jogo que marca
    local set = lado and ms.activeEffect.grantedEffect.statSets[lado.index or 1]
    for _, k in ipairs(set and set.stats or {}) do if k == "base_skill_show_average_damage_instead_of_dps" then v.porUso = true end end
    v.outro = v.porUso or ms and ms.foraDoPainel or nil
    -- com duas armas batendo, cada mão tem a sua faixa, e o painel do jogo não mostra uma só
    if not d.OffHand or not next(d.OffHand) then
      v.faixa = {}
      for _, t in ipairs(TIPOS) do local a, b = n(d[t .. "Min"] or mh[t .. "Min"]), n(d[t .. "Max"] or mh[t .. "Max"]); if b > 0 then v.faixa[#v.faixa + 1] = { t = t, min = a, max = b } end end
    end
    return v
  end
  local function tudo()
    if not slot then return conta({}) end
    return comConcedidas(slot, novo, gi, function()
      if slot:match("^Weapon") then return noEspaco(slot, novo, function() return conta({}) end) end
      return conta({ repSlotName = slot, repItem = novo })
    end)
  end
  local ok, r, fora = pcall(function() if luta then return tudo() end; return emRepouso(tudo) end)
  if ok and r and fora then r.fora = fora end
  for i = #volta, 1, -1 do local x = volta[i]; x[1][x[2]] = x[3] end
  return ok and r or nil
end

-- O que o painel do jogo escreve, quando não é o DPS da Forja: ele não conta o Ambush nem o estado do inimigo, e em algumas habilidades
-- mostra o dano de um uso. `l`: { grupo, modo, jogo }. Devolve um { v, uso, j } por habilidade, com `j` a conta inteira que o painel mostra, ou false quando os dois são o mesmo número.
local function noPainel(l)
  local tab, era, sit, muda, volta = build.configTab, { nosso.ambush, nosso.sit }, {}, nosso.ambush, {}
  for k, v in pairs(nosso.sit) do sit[k] = v end
  for _, s in ipairs(SITUACOES) do if s.painel == false then
    if n(sit[s.id]) > 0 then sit[s.id], muda = nil, true end
    if s.cfg and tab.input[s.cfg] then volta[s.cfg], muda = tab.input[s.cfg], true end
  end end
  if nosso.ambush then volta.conditionInStealth = tab.input.conditionInStealth end
  local alguma = muda
  for _, x in ipairs(l) do alguma = alguma or x[3].outro end
  local r = {}
  for i = 1, #l do r[i] = false end
  if not alguma then return r end
  if muda then
    nosso.ambush, nosso.sit = false, sit
    for k in pairs(volta) do tab.input[k] = nil end
    poeNosso(); tab:BuildModList()
  end
  nosso.painel = true
  local ok, e = pcall(function()
    for i, x in ipairs(l) do if muda or x[3].outro then
      local j = noJogo(x[1], x[2])
      if j then
        local v = j.porUso and j.medio or j.dps
        if v > 0 and (j.porUso or math.abs(v / x[3].dps - 1) > 0.001) then r[i] = { v = v, uso = j.porUso, j = j } end
      end
    end end
  end)
  nosso.painel = nil
  if muda then
    nosso.ambush, nosso.sit = era[1], era[2]
    for k, v in pairs(volta) do tab.input[k] = v end
    poeNosso(); tab:BuildModList()
  end
  if not ok then falhou("Painel do jogo", e) end
  return r
end

-- Ambush completo: o golpe que sai do Stealth, o Corrupted Blood que ele deixa e a explosão do Engulf in Darkness. O Path of Building
-- não lê o segundo e trata a terceira como outra habilidade.
local function golpeAmbush(ge) for i, s in ipairs(ge and ge.statSets or {}) do if s.label == "Ambushing" then return i end end end
-- "Ambushing Hits inflict Corrupted Blood": quanto cada mão deixa, em %, e se a explosão do Engulf entra.
local function marcasAmbush(fim, slot, novo, vazio, passivas)
  local r = { mao = { 0, 0 }, todas = 0, engulf = false }
  local function le(t, mao)
    for v in t:gmatch("Ambushing Hits with this [Ww]eapon inflict Corrupted Blood on Hit equal to ([%d%.]+)%%") do if mao then r.mao[mao] = r.mao[mao] + tonumber(v) end end
    for v in t:gmatch("Ambushing Hits inflict Corrupted Blood equal to ([%d%.]+)%%") do r.todas = r.todas + tonumber(v) end
    if t:match("Trigger Engulf [Ii]n Darkness") then r.engulf = true end
  end
  for s, sl in pairs(build.itemsTab.slots) do
    local mao = s == "Weapon 1" .. fim and 1 or s == "Weapon 2" .. fim and 2 or nil
    local vale = mao or not (s:match("^Weapon") or s:match("^Flask") or s:match("^Charm")) and not (sl.nodeId and not build.spec.allocNodes[sl.nodeId])
    local it = build.itemsTab.items[sl.selItemId]
    if s == slot then it = novo elseif s == vazio then it = nil end
    if vale and it then le(linhasDe(it), mao) end
  end
  r.todas = r.todas + (passivas or 0)
  return r
end
local function linhaNossa(l) return nosso.ambush and (l:match("^Ambushing Hits.* inflict Corrupted Blood") or l:match("^Hit equal to .* of Damage dealt") or l:match("^Trigger Engulf [Ii]n Darkness on Hit")) and true or false end
local function ambushDe(gi, slot, novo)
  local st = build.skillsTab
  local g = st.socketGroupList[gi]
  local x = g and g.gemList[1]
  local ge = x and x.gemData and x.gemData.grantedEffect
  if not nosso.ambush or not ge or not ge.skillTypes or not ge.skillTypes[SkillType.Attack] then return nil end
  -- o golpe em Ambush: algumas habilidades têm um próprio, e outras pulam direto para o Final Strike
  local golpe = golpeAmbush(ge)
  for i, q in ipairs(ge.statSets or {}) do for _, k in ipairs(not golpe and q.stats or {}) do if k == "is_final_strike" then golpe = i end end end
  local era = x.statSet
  if golpe then x.statSet = {}; for k, v in pairs(era or {}) do x.statSet[k] = v end; x.statSet[ge.id] = golpe end
  local function ov(i, set) return { mainSocketGroup = i, repSlotName = slot, repItem = novo, weaponSet = set } end
  local ok, p = pcall(passa, ov(gi), true)
  x.statSet = era
  if not ok then falhou("Ambush completo", p) return nil end
  local dano = p.of.AverageDamage
  if dano <= 0 then return nil end
  local fim = p.conjunto == 2 and " Swap" or p.conjunto == 3 and " Set 3" or ""
  local soma, r = p.maos[1] + p.maos[2], { golpe = dano, sangue = 0, engulf = 0 }
  local q = marcasAmbush(fim, slot, novo, p.vazio, p.sanguePassivas)
  r.sangue = dano * q.todas / 100
  for i = 1, 2 do r.sangue = r.sangue + (soma > 0 and dano / soma * p.maos[i] * q.mao[i] / 100 or 0) end
  if q.engulf then
    local function explosao()
      for i, q in ipairs(st.socketGroupList) do
        local y = q.gemList[1]
        if q.enabled and q.source and y and y.nameSpec == "Engulf in Darkness" then return passaTroca(ov(i, p.conjunto), true).of.AverageDamage end
      end
    end
    local ok2, e = pcall(function() if slot and novo then return comConcedidas(slot, novo, gi, explosao) end return explosao() end)
    if not ok2 then falhou("Engulf in Darkness", e) end
    r.engulf = ok2 and n(e) or 0
    r.semEngulf = r.engulf == 0 or nil
  end
  r.total = r.golpe + r.sangue + r.engulf
  return r
end

-- Para medir um atributo por vez, quando o objetivo é o Ambush. Sem golpe é zero, e não "não mudou". Só a pedido: são mais duas contas por atributo.
local function ambushSe(a, gi, slot, novo)
  if a.ambush and nosso.ambush then return ambushDe(gi, slot, novo) or { total = 0, golpe = 0, sangue = 0, engulf = 0 } end
end

-- Cada maldição só pega em inimigos até certo nível, conforme o nível da gema. O Path of Building mostra isso no texto, mas conta sempre.
local function maldicoesCurtas()
  local env, r = build.calcsTab.mainEnv, {}
  local alvo = env and env.enemyLevel or math.min(build.characterLevel, 84)
  for _, g in ipairs(build.skillsTab.socketGroupList) do
    local x = g.gemList[1]
    local ge = x and x.gemData and x.gemData.grantedEffect
    local s, tem = ge and ge.statSets and ge.statSets[1], false
    for _, k in ipairs(s and s.stats or {}) do if k == "skill_curses_cannot_apply_to_targets_above_level" then tem = true end end
    if tem and g.enabled then
      local at = g.displaySkillList and g.displaySkillList[1]
      local v = calcLib.buildSkillInstanceStats({ level = at and at.activeEffect.level or x.level or 1, quality = 0 }, ge, s).skill_curses_cannot_apply_to_targets_above_level
      if v and v > 0 and v < alvo then r[#r + 1] = { nome = ge.name, ate = v, alvo = alvo } end -- 0 é sem limite
    end
  end
  return r
end
-- Escreve a situação nos modificadores próprios da build. Devolve se mudou alguma coisa.
local TITULO = { ["Forja: Ambush"] = true, ["Forja: maldição"] = true, ["Forja: situação"] = true, ["Forja: penalidade"] = true }
function poeNosso()
  local ct, sim = build.configTab, nosso.ambush
  local set = ct.configSets and ct.configSets[ct.activeConfigSetId]
  if not set then return false end
  set.customModsList = set.customModsList or {}
  local l, velho, novos = set.customModsList, {}, {}
  for i = #l, 1, -1 do if TITULO[l[i].title] then table.insert(velho, 1, l[i].text); table.remove(l, i) end end
  for _, c in ipairs(nosso.curtas) do novos[#novos + 1] = { "Forja: maldição", c.nome .. " does not reach this enemy" } end
  if sim then novos[#novos + 1] = { "Forja: Ambush", "You are Ambushing\n+30 to Maximum Darkness\nAmbushing Attacks deal 2% more Damage per Darkness, up to " .. math.floor(nosso.darkness or 999) } end
  for _, s in ipairs(SITUACOES) do local v = nosso.sit[s.id]; if v and v > 0 and not s.cfg then novos[#novos + 1] = { "Forja: situação", ("Forja: %s %d"):format(s.id, math.min(v, s.max)) } end end
  local pena = 60 + (tonumber(ct.input.resistancePenalty) or -60)
  if pena > 0 then novos[#novos + 1] = { "Forja: penalidade", "Area penalty lower by " .. pena } end
  local mudou = #velho ~= #novos
  for i, x in ipairs(novos) do if velho[i] ~= x[2] then mudou = true end; l[#l + 1] = { title = x[1], enabled = true, text = x[2] } end
  -- habilidades com um golpe próprio de Ambush
  for _, g in ipairs(build.skillsTab.socketGroupList) do for _, x in ipairs(g.gemList) do
    local ge = x.gemData and x.gemData.grantedEffect
    local i = golpeAmbush(ge)
    if i and sim and (x.statSet or {})[ge.id] ~= i then
      x.statSet = x.statSet or {}
      x.semAmbush = x.statSet[ge.id] or 1
      x.statSet[ge.id] = i; mudou = true
    elseif i and not sim and x.semAmbush then
      if x.statSet[ge.id] == i then x.statSet[ge.id] = x.semAmbush end
      x.semAmbush = nil; mudou = true
    end
  end end
  return mudou
end
-- Skill dada por passiva ou peça: o Path of Building cria um grupo só dela, sem suportes, e desliga o que a pessoa montou com o mesmo
-- nome. Leva os suportes dela para o grupo que vale. Devolve se mudou alguma coisa, e os grupos da pessoa que já foram atendidos.
local function ligaSuportes()
  local meus, mudou, feitos = {}, false, {}
  local function nome(g) local x = g.gemList[1]; return x and (x.nameSpec or x.gemData and x.gemData.name) end
  for _, g in ipairs(build.skillsTab.socketGroupList) do if not g.source and g.enabled and #g.gemList > 1 and g.gemList[1].errMsg then meus[nome(g) or ""] = g end end
  for _, g in ipairs(build.skillsTab.socketGroupList) do
    local m = g.source and meus[nome(g) or ""]
    if m then
      feitos[m] = true
      local igual = #g.gemList == #m.gemList
      for i = 2, #m.gemList do local x = g.gemList[i]; if not x or x.nameSpec ~= m.gemList[i].nameSpec or x.enabled ~= m.gemList[i].enabled then igual = false end end
      if not igual then
        for i = #g.gemList, 2, -1 do g.gemList[i] = nil end
        for i = 2, #m.gemList do g.gemList[i] = copyTable(m.gemList[i], true) end
        build.skillsTab:ProcessSocketGroup(g); mudou = true
      end
    end
  end
  return mudou, feitos
end
-- A cópia da pessoa de uma skill que uma peça ou passiva já concede: o Path of Building a desliga, e os suportes dela já foram para a que vale.
local function repetida(g)
  local x = not g.source and g.gemList[1]
  if not x or not x.errMsg then return false end
  for _, d in ipairs(build.skillsTab.socketGroupList) do if d.source and d.enabled and d.gemList[1] and d.gemList[1].nameSpec == x.nameSpec then return true end end
  return false
end
-- Herald e Archon começam na parte que não causa dano: aqui valem a explosão e o tornado.
local function parteQueBate()
  local mudou = false
  for _, g in ipairs(nosso.cru and {} or build.skillsTab.socketGroupList) do
    local x, l = g.gemList[1], g.displaySkillList or {}
    if idDe(l[1]) == HERALD and x and (x.statSet or {})[HERALD] ~= 2 then
      x.statSet = x.statSet or {}; x.statSet[HERALD] = 2; mudou = true
    elseif idDe(l[1]) == ARCHON and (g.mainActiveSkill or 1) == 1 then
      for i, s in ipairs(l) do if idDe(s) == TORNADO then g.mainActiveSkill = i; mudou = true end end
    end
  end
  return mudou
end
local function darkness() local e = build.calcsTab.mainEnv; return e and n(e.modDB:Sum("BASE", nil, "Multiplier:MaximumDarkness")) or 0 end

-- id vazio: a build não tem skill que causa dano; vale o grupo principal dela, e as defesas saem certas
local function grupoDe(id)
  if id == "" then return math.max(1, n(build.mainSocketGroup)), nil end
  local c = {}
  for i, g in ipairs(build.skillsTab.socketGroupList) do
    if g.enabled and g.gemList[1] then
      local k = g.gemList[1].nameSpec or "?"
      c[k] = (c[k] or 0) + 1
      if k .. "#" .. c[k] == id then return i, g end
    end
  end
end

-- A mesma conta com outra Rage, sem mexer no resto.
local function comRage(q, f)
  local tab = build.configTab
  local era, esc = tab.input.multiplierRage, nosso.escolhidas
  nosso.escolhidas = setmetatable({ multiplierRage = true }, { __index = esc })
  local ok, r = pcall(function() tab.input.multiplierRage = q; tab:BuildModList(); return f() end)
  nosso.escolhidas = esc
  tab.input.multiplierRage = era; tab:BuildModList()
  if not ok then error(r, 0) end
  return r
end

local SLOTS = { "Weapon 1", "Weapon 2", "Weapon 1 Swap", "Weapon 2 Swap", "Helmet", "Body Armour", "Gloves", "Boots", "Belt", "Amulet", "Ring 1", "Ring 2", "Ring 3", "Weapon 1 Set 3", "Weapon 2 Set 3" }
local function itemCru(raw)
  local i = new("Item"):Item(raw)
  if not i.base then error("BASE", 0) end
  -- o Path of Building troca letra com acento por "?"; o nome só serve para mostrar, então vale o que veio escrito
  local nome = raw:match("^%s*[Rr]arity: %a+\r?\n([^\r\n]+)")
  if nome and nome:find("[\128-\255]") then i.nomeLido = nome end
  i:BuildModList()
  return i
end

local function tetoDeEncaixes(it) return math.max(n(it.itemSocketCount), n(it.base.socketLimit)) end
-- A mesma peça com outras runas: quem refaz as linhas e o efeito delas é o Path of Building.
local function comRunas(raw, runas)
  local it = itemCru(raw)
  it.sockets, it.runes, it.itemSocketCount = {}, {}, #runas
  for i, r in ipairs(runas) do it.sockets[i] = { group = i - 1 }; it.runes[i] = r end
  it:UpdateRunes()
  it:BuildModList()
  return it:BuildRaw()
end

-- Peça copiada do jogo traz as linhas das runas sem o nome delas, e às vezes nem diz que são de runa. O nome sai das linhas:
-- o menor grupo de runas que cabe na peça e dá exatamente aqueles números. Sem marca de runa, a prova é a linha "Bonded",
-- que só runa tem. Se nada fecha a conta, a peça fica como veio.
local nomeadas = {}
local function molde(t)
  local v = {}
  t = t:gsub("%d+%.?%d*", function(x) v[#v + 1] = tonumber(x); return "#" end)
  return t, v
end
local function achaRunas(it, alvo, bonded)
  local l, teto = {}, tetoDeEncaixes(it)
  for _, x in ipairs(build.itemsTab:GetValidRunesForItem(it)) do
    if x.name ~= "None" then
      local r, serve = { nome = x.name, tipo = x.type, l = {} }, false
      -- a peça pode aumentar o efeito do que está encaixado, e o número copiado já vem aumentado
      local f = 1 + n(it.socketedAugmentItemEffectModifier) + (x.type == "Rune" and n(it.socketedRuneEffectModifier) or x.type == "SoulCore" and n(it.socketedSoulCoreEffectModifier) or 0)
      for _, q in ipairs(x.modLines) do
        if not q.bonded or bonded then
          local m, v = molde((q.bonded and not q.line:match("^Bonded: ") and "Bonded: " or "") .. q.line)
          if not alvo[m] then serve = false; break end
          r.l[#r.l + 1], serve = { m = m, v = v, f = f }, true
        end
      end
      if serve then l[#l + 1] = r end
    end
  end
  table.sort(l, function(x, y) if (x.tipo == "Rune") ~= (y.tipo == "Rune") then return x.tipo == "Rune" end return x.nome < y.nome end)
  local function fecha(e)
    local soma, folga = {}, {}
    for _, r in ipairs(e) do for _, q in ipairs(r.l) do
      local s = soma[q.m] or {}
      for k, v in ipairs(q.v) do s[k] = (s[k] or 0) + v * q.f end
      soma[q.m], folga[q.m] = s, q.f ~= 1 and 1 or 1e-6
    end end
    for m, a in pairs(alvo) do
      if soma[m] then for k, v in ipairs(a.v) do if math.abs(v - (soma[m][k] or 0)) >= folga[m] then return false end end
      else return false end
    end
    return true
  end
  local function busca(e, de, falta)
    if falta == 0 then return fecha(e) end
    for k = de, #l do
      e[#e + 1] = l[k]
      if busca(e, k, falta - 1) then return true end
      e[#e] = nil
    end
  end
  -- peça rara pode ter encaixes além do normal da base, e a cópia antiga não diz quantos
  for q = 1, math.max(teto + 2, 6) do local e = {}; if busca(e, 1, q) then return e end end
end
local function nomeiaRunas(it, raw)
  for _, r in ipairs(it.runes or {}) do if r ~= "None" then return nil end end
  if not (raw:find("{rune}", 1, true) or raw:find("\n[^\n]*Bonded: ")) or tetoDeEncaixes(it) == 0 then return nil end
  local ls, ini = {}, nil
  for l in (raw .. "\n"):gmatch("(.-)\r?\n") do ls[#ls + 1] = l; if not ini and l:match("^Implicits:") then ini = #ls end end
  if not ini then return nil end
  local imp, marcada, fim = tonumber(ls[ini]:match("%d+")) or 0, false, 0
  local t = {}
  for i = ini + 1, #ls do
    t[i] = ls[i]:gsub("{[^}]*}", "")
    if ls[i]:find("{rune}", 1, true) then marcada = true end
    if t[i]:match("^Bonded: ") then fim = i end
  end
  -- quais linhas têm de sair de alguma runa. O jogo escreve as runas antes dos atributos, com as "Bonded" por último
  local function tenta(precisa)
    local alvo = {}
    for i = ini + 1, #ls do
      if t[i] ~= "" and precisa(i) then local m, v = molde(t[i]); if not alvo[m] then alvo[m] = { v = v, i = i } end end
    end
    local e = achaRunas(it, alvo, fim > 0)
    if not e then return nil end
    local sai, c, novo, runas = {}, {}, imp, {}
    for _, r in ipairs(e) do for _, q in ipairs(r.l) do sai[alvo[q.m].i] = true end end
    for i, l in ipairs(ls) do
      if sai[i] then if i <= ini + imp then novo = novo - 1 end
      elseif not l:match("^Sockets:") and not l:match("^Rune:") then c[#c + 1] = l end
    end
    for i, l in ipairs(c) do if l:match("^Implicits:") then c[i] = "Implicits: " .. novo; break end end
    for i = 1, math.max(#e, n(it.itemSocketCount)) do runas[i] = e[i] and e[i].nome or "None" end
    local ok, r = pcall(comRunas, table.concat(c, "\n"), runas)
    return ok and r or nil
  end
  return tenta(marcada and function(i) return ls[i]:find("{rune}", 1, true) ~= nil or t[i]:match("^Bonded: ") ~= nil end or function(i) return i > ini + imp and i <= fim end)
end
local function item(raw)
  local i = itemCru(raw)
  if nomeadas[raw] == nil then nomeadas[raw] = nomeiaRunas(i, raw) or false end
  if not nomeadas[raw] then return i end
  local r = itemCru(nomeadas[raw])
  r.nomeLido = i.nomeLido
  return r
end

local function guarda(chave, f)
  local r = cache[chave]
  if not r then r = f(); cache[chave] = r end
  return r
end
local function antes(gi) return guarda("A" .. gi, function() return passa({ mainSocketGroup = gi }) end) end
local function com(gi, slot, raw)
  return guarda("N" .. gi .. "|" .. slot .. "|" .. raw, function() return passa({ mainSocketGroup = gi, repSlotName = slot, repItem = item(raw) }, false, antes(gi).modo) end)
end

-- Peça sem o atributo que pede desliga, e o que ela dava some junto, o que pode desligar outra. Cada passo é a conta inteira sem as que
-- caíram. Só entra o que ainda funcionava antes da troca. `fim`: a build com tudo que caiu fora dela.
local function semPecas(l, gi, f, i)
  i = i or 1
  local s = l[i]
  if not s then return f() end
  local sl = build.itemsTab.slots[s]
  local id = sl.selItemId
  sl.selItemId = 0
  local ok, e = pcall(comConcedidas, s, nil, gi, function() return semPecas(l, gi, f, i + 1) end)
  sl.selItemId = id
  if not ok then error(e, 0) end
  return e
end
local function cadeia(gi, slot, raw, A, N)
  local ja, fora, passos, fim = {}, {}, {}, N
  for _, x in ipairs(A.pede or {}) do if x.slot then ja[x.slot] = true end end
  for _ = 1, 12 do
    local novas = {}
    for _, x in ipairs(fim.pede or {}) do
      -- a própria peça nova sem atributo nem chega a ser vestida: não há o que seguir
      if x.slot == slot then return nil end
      if x.slot and not ja[x.slot] and build.itemsTab.slots[x.slot] then ja[x.slot] = true; novas[#novas + 1] = x end
    end
    if #novas == 0 then break end
    for _, x in ipairs(novas) do passos[#passos + 1] = x; fora[#fora + 1] = x.slot end
    fim = semPecas(fora, gi, function() return passa({ mainSocketGroup = gi, repSlotName = slot, repItem = item(raw) }, false, A.modo) end)
  end
  if #passos == 0 then return nil end
  return { passos = passos, ficha = fim.ficha, dps = fim.dps, pede = fim.pede, reserva = fim.reserva }
end

local function mao() local t = {} for _, s in ipairs({ "Weapon 2", "Weapon 2 Swap", "Weapon 2 Set 3" }) do t[#t + 1] = build.itemsTab.slots[s] and build.itemsTab.slots[s].selItemId or 0 end return table.concat(t, ",") end
local function atualiza()
  falhas = {}
  if launch then launch.promptMsg = nil end
  poeNosso()
  for _ = 1, 4 do
    build.configTab:BuildModList(); build.buildFlag = true; runCallback("OnFrame")
    local m = mao()
    build.itemsTab:PopulateSlots()  -- só agora as permissões refletem a peça nova
    nosso.curtas = maldicoesCurtas()
    local a, b, c = poeNosso(), ligaSuportes(), parteQueBate()
    if not a and not b and not c and mao() == m then break end
  end
  if launch and launch.promptMsg then falhou("Personagem", launch.promptMsg); launch.promptMsg = nil end
  limpa()
end

local function gemaDe(nome)
  for _, g in pairs(data.gems) do if g.name == nome or (g.grantedEffect and g.grantedEffect.name == nome) then return g end end
end
local function gemaNova(d) return { nameSpec = d.name, level = 1, quality = 0, count = 1, enabled = true, enableGlobal1 = true, enableGlobal2 = true, statSet = {}, skillMinionSkillStatSetIndexLookup = {} } end
local function ehSuporte(x) return x.gemData and x.gemData.grantedEffect and x.gemData.grantedEffect.support or false end
local function nomeGema(x) return x.gemData and x.gemData.name or x.nameSpec end
-- Os suportes ligados no grupo, na ordem dele.
local function suportesDe(g)
  local l = {}
  for i = 2, #g.gemList do local x = g.gemList[i]; if x.enabled ~= false and ehSuporte(x) then l[#l + 1] = nomeGema(x) end end
  return l
end
-- A lista de gemas do grupo com outros suportes. O que não é suporte fica, e o suporte que já estava mantém o nível e a qualidade dele.
local function listaCom(g, nomes)
  local l, tinha = {}, {}
  for i, x in ipairs(g.gemList) do
    if i > 1 and ehSuporte(x) then tinha[nomeGema(x)] = tinha[nomeGema(x)] or x else l[#l + 1] = copyTable(x, true) end
  end
  for _, nome in ipairs(nomes) do
    local x, d = tinha[nome], nil
    if x then x = copyTable(x, true); x.enabled = true else d = gemaDe(nome); x = d and d.grantedEffect and d.grantedEffect.support and gemaNova(d) or nil end
    if not x then error("SUPORTE", 0) end
    l[#l + 1] = x
  end
  return l
end
-- Skills lidas do jogo. O nível da tela já soma os bônus das peças; aqui se acha o nível da gema que dá esse total.
local function aplicaSkills(l)
  local notas, st, bases = {}, build.skillsTab, {}
  local function nova(g, d) g.gemList[#g.gemList + 1] = gemaNova(d) end
  local alvo, confirma = {}, {}
  for _, s in ipairs(l) do
    local g = s.id and select(2, grupoDe(s.id)) or nil
    if s.id then
      -- troca de suportes feita na Forja: vale para aquela habilidade, e só mexe nos suportes dela
      if g then g.gemList = listaCom(g, s.suportes); st:ProcessSocketGroup(g) else notas[#notas + 1] = "Habilidade que não está mais na build: " .. s.en end
      goto proxima
    end
    for _, x in ipairs(st.socketGroupList) do local p = x.gemList[1]; if p and (p.nameSpec == s.en or (p.gemData and p.gemData.name == s.en)) then g = x; break end end
    if not g then
      local d = gemaDe(s.en)
      if d then g = { label = "", enabled = true, gemList = {}, set1 = true, set2 = true, set3 = true }; nova(g, d); st.socketGroupList[#st.socketGroupList + 1] = g
      else notas[#notas + 1] = "Habilidade que o Path of Building não conhece: " .. s.en end
    end
    if g then
      if (s.suportes and s.suportes[1]) or (s.dentro and s.dentro[1]) then
        for i = #g.gemList, 2, -1 do table.remove(g.gemList, i) end
        for _, n in ipairs(s.suportes) do local d = gemaDe(n); if d then nova(g, d) else notas[#notas + 1] = "Suporte que o Path of Building não conhece: " .. n end end
        -- habilidades ligadas numa gema de ativação
        for _, x in ipairs(s.dentro or {}) do local d = gemaDe(x.en); if d then nova(g, d); local m = g.gemList[#g.gemList]; m.level, m.quality = x.nivel, x.qualidade end end
      end
      if s.parte then g.mainActiveSkill = s.parte.i; for _, m in ipairs(g.gemList) do m.statSet = m.statSet or {}; m.statSet[s.parte.id] = s.parte.s end end
      if s.qualidade then g.gemList[1].quality = s.qualidade end
      st:ProcessSocketGroup(g)
      -- com o nível da gema já descoberto, peça nova não mexe mais nele
      if s.base then
        local daBuild = g.gemList[1].level
        g.gemList[1].level = s.base; st:ProcessSocketGroup(g)
        if s.nivel and daBuild ~= s.base then confirma[#confirma + 1] = { g = g, n = s.nivel, nome = s.en, build = daBuild, base = s.base } end
      elseif s.nivel then alvo[#alvo + 1] = { g = g, n = s.nivel, nome = s.en } end
    end
    ::proxima::
  end
  atualiza()
  -- numa gema que ativa outra, a escolhida para o dano é a de dentro, mas o nível que o jogo mostra na linha é o da gema de fora
  local function efetivo(g)
    local era = g.mainActiveSkill
    local function propria(i) local s = (g.displaySkillList or {})[i]; return s and s.activeEffect and s.activeEffect.srcInstance == g.gemList[1] end
    if era and not propria(era) then for i = 1, #(g.displaySkillList or {}) do if propria(i) then g.mainActiveSkill = i; break end end end
    local r
    for i, x in ipairs(st.socketGroupList) do if x == g then local ok, v = pcall(passa, { mainSocketGroup = i }, true); r = ok and n(v.nivel) or nil end end
    if g.mainActiveSkill ~= era then g.mainActiveSkill = era; limpa() end
    return r
  end
  for _, a in ipairs(alvo) do
    local m = a.g.gemList[1]
    -- o Path of Building para no nível 40: com bônus alto a primeira conta erra, então repete até o total ser o do jogo.
    -- Começa numa gema que existe: no teto, qualquer nível daria o mesmo total
    if m.level > 21 then m.level = 21; st:ProcessSocketGroup(a.g); limpa() end
    local ef = efetivo(a.g)
    for _ = 1, 4 do
      if not ef or ef <= 0 or ef == a.n then break end
      local q = math.max(1, math.min(40, m.level + a.n - ef))
      if q == m.level then break end
      m.level = q; st:ProcessSocketGroup(a.g); limpa()
      ef = efetivo(a.g)
    end
    local falta = m.level > 21
    if falta then notas[#notas + 1] = a.nome .. ": o jogo mostra nível " .. a.n .. " e as peças da build não chegam nele. Registre as peças que dão nível. Até lá, a conta usa o nível do jogo."
    elseif ef and ef > 0 and ef ~= a.n then notas[#notas + 1] = a.nome .. ": o jogo mostra nível " .. a.n .. " e as peças da build dão mais do que isso. Confira as peças que dão nível." end
    -- nível que só fecharia com peça que a build ainda não tem: a conta usa o do jogo, e vai negativo para a Forja saber que falta a peça
    bases[a.nome] = falta and -m.level or m.level
  end
  -- A leitura pode ter sido feita com peças que a build ainda não tinha. Se, com as peças de agora, o nível que a gema tem
  -- na build é que dá o nível lido no jogo, ele é o certo: são duas fontes dizendo o mesmo.
  for _, a in ipairs(confirma) do
    local m = a.g.gemList[1]
    if efetivo(a.g) ~= a.n then
      m.level = a.build; st:ProcessSocketGroup(a.g)
      limpa()
      if efetivo(a.g) == a.n then
        bases[a.nome] = a.build
        notas[#notas + 1] = a.nome .. ": nível da gema acertado de " .. a.base .. " para " .. a.build .. ". Com as peças de agora, é o que dá o nível " .. a.n .. " que o jogo mostrou."
      else m.level = a.base; st:ProcessSocketGroup(a.g); limpa() end
    end
  end
  atualiza()
  return notas, bases
end

-- Classes e ascensões, para começar uma build do zero.
function F.classes()
  local tree, r = __mainObject__.main:LoadTree(latestTreeVersion), {}
  for _, c in pairs(tree.classes) do
    for i, a in pairs(c.classes or {}) do if i ~= 0 and a.name and a.name ~= "None" then r[#r + 1] = { classe = c.name, asc = a.name } end end
  end
  table.sort(r, function(a, b) return a.classe .. a.asc < b.classe .. b.asc end)
  return r
end

function F.carregar(a)
  if launch then launch.promptMsg = nil end -- um erro da build anterior não pode barrar esta
  loadBuildFromXML(a.xml, "forja")
  if not build.calcsTab or not build.calcsTab.mainOutput then error("A build não carregou. " .. tostring(launch and launch.promptMsg or ""):gsub("%^%d", ""):gsub("%s+", " "):sub(1, 300), 0) end
  -- "Companion: Fulano" diz o monstro no nome; o Path of Building guarda isso à parte
  for _, g in ipairs(build.skillsTab.socketGroupList) do local m = g.gemList[1]; local q, nome = (m and m.nameSpec or ""):match("^(%a+): (.+)$")
    if (q == "Companion" or q == "Spectre") and not (m.skillMinion and data.spectres[m.skillMinion] and data.spectres[m.skillMinion].name == nome) then
      local ids = {}
      for id, s in pairs(data.spectres) do if s.name == nome then ids[#ids + 1] = id end end
      table.sort(ids)
      if ids[1] then local l = q == "Companion" and build.beastList or build.spectreList; if not isValueInArray(l, ids[1]) then table.insert(l, ids[1]) end; m.skillMinion, m.skillMinionCalcs = ids[1], ids[1] end
    end
  end
  local ruins = {}
  for slot, raw in pairs(a.pecas or {}) do
    local ok, i = pcall(item, raw)
    local s = build.itemsTab.slots[slot]
    if ok and s then build.itemsTab:AddItem(i, true); s:SetSelItemId(i.id) else ruins[#ruins + 1] = slot end
  end
  -- peça guardada sem o nome das runas: acha agora, para a conta e a tela de runas partirem da mesma peça
  if not a.cru then
    for _, slot in ipairs(SLOTS) do
      local s = build.itemsTab.slots[slot]
      local x = s and build.itemsTab.items[s.selItemId]
      if x and x.raw and x.runeModLines and nomeiaRunas(x, x.raw) then local i = item(x.raw); build.itemsTab:AddItem(i, true); s:SetSelItemId(i.id) end
    end
  end
  if a.nivel and a.nivel >= 1 and a.nivel <= 100 then build.characterLevelAutoMode = false; build.characterLevel = a.nivel end
  nosso.curtas, nosso.cru = {}, a.cru == true
  base_cfg = {}
  for k, v in pairs(build.configTab.input) do base_cfg[k] = v end
  -- o padrão do Path of Building é o golpe máximo com grito de guerra; aqui interessa o ritmo contínuo (modo médio dele)
  if not a.cru then base_cfg.warcryMode = "AVERAGE" end
  F.cenario({ valores = a.cenario or {} })
  local notas, bases = {}, nil
  if a.skills and a.skills[1] then notas, bases = aplicaSkills(a.skills) end
  return { ruins = ruins, notas = notas, bases = bases and next(bases) and bases or nil, versao = versao }
end

-- valores = opções do Path of Building que o cenário impõe; o resto fica como veio na build
function F.cenario(a)
  local inp = build.configTab.input
  for k in pairs(inp) do inp[k] = nil end
  for k, v in pairs(base_cfg) do inp[k] = v end
  -- false num "override": a pessoa quer o máximo da build, então o número que veio nela sai
  local v = a.valores or {}
  nosso.ambush, nosso.darkness = v.forjaAmbush == true, type(v.forjaDarkness) == "number" and v.forjaDarkness or nil
  nosso.acertos, nosso.archon = type(v.forjaAcertos) == "number" and v.forjaAcertos or ACERTOS, v.forjaArchon == true
  v.forjaAmbush, v.forjaDarkness, v.forjaAcertos, v.forjaArchon = nil, nil, nil, nil
  nosso.sit, nosso.escolhidas = {}, {}
  for _, s in ipairs(SITUACOES) do local k = "forja:" .. s.id; local q = v[k]; v[k] = nil
    if type(q) == "number" then if s.cfg then inp[s.cfg] = q > 0; nosso.escolhidas[s.cfg] = true else nosso.sit[s.id] = q end end
  end
  if nosso.ambush then inp.conditionInStealth = true; nosso.escolhidas.conditionInStealth = true end
  for k, v in pairs(v) do nosso.escolhidas[k] = true; if v == false and k:match("^override") then inp[k] = nil else inp[k] = v end end
  atualiza()
  return { versao = versao }
end

-- O que muda com a luta e o Path of Building deixa zerado até alguém dizer: Rage e cargas.
local CARGAS = { { "power", "Power" }, { "frenzy", "Frenzy" }, { "endurance", "Endurance" } }
local function estados(r)
  local inp, l = build.configTab.input, {}
  if r.rage and r.rage.max > 0 then l[1] = { id = "rage", nome = "Rage", max = r.rage.max, atual = r.rage.atual } end
  for _, c in ipairs(CARGAS) do
    local q = r.cargas[c[1]]
    if q.max > 0 then l[#l + 1] = { id = c[1], nome = c[2] .. " Charges", max = q.max, atual = inp["use" .. c[2] .. "Charges"] and math.min(q.max, inp["override" .. c[2] .. "Charges"] or q.max) or 0 } end
  end
  local tem, chamas, herald, archon = nosso.ambush, false, false, false
  for _, g in ipairs(build.skillsTab.socketGroupList) do for _, x in ipairs(g.gemList) do
    if golpeAmbush(x.gemData and x.gemData.grantedEffect) then tem = true end
    if x.nameSpec == "Into the Breach" then chamas = true end
    if g.enabled and x.nameSpec == "Herald of Chayula" then herald = true end
    if g.enabled and x.nameSpec == "Archon of Chayula" then archon = true end
  end end
  -- passiva ou peça que só vale em Ambush também mostra a opção, mesmo sem habilidade com golpe próprio
  local env = build.calcsTab.mainEnv
  if env and env.conditionsUsed and env.conditionsUsed.Ambushing then tem = true end
  if chamas then l[#l + 1] = { id = "chamas", nome = "Chamas roxas (Purple Flames)", max = 10, atual = math.min(10, n(inp.purpleFlameStacks)) } end
  if tem then l[#l + 1] = { id = "ambush", nome = "Ataques em Ambush, saindo do Stealth", max = 1, atual = nosso.ambush and 1 or 0 } end
  if herald then l[#l + 1] = { id = "acertos", nome = "Seus acertos no inimigo antes da explosão do Herald of Chayula", max = 100, atual = nosso.acertos } end
  if archon then l[#l + 1] = { id = "archon", nome = "Archon of Chayula ativo", max = 1, atual = nosso.archon and 1 or 0 } end
  if nosso.ambush then local d = darkness(); l[#l + 1] = { id = "darkness", nome = "Darkness gasta no Ambush", max = d, atual = math.min(d, nosso.darkness or d) } end
  -- só o que alguma linha desta build usa
  if env then for _, s in ipairs(SITUACOES) do
    local ligada = s.cfg and (inp[s.cfg] and 1 or 0) or nosso.sit[s.id] or 0
    local usa = s.m and env.multipliersUsed["Forja" .. s.m] or s.e and env.enemyConditionsUsed[s.e] or s.c and env.conditionsUsed[s.c] or s.v and env.conditionsUsed["Forja" .. s.v]
    if usa or ligada > 0 and not s.cfg then l[#l + 1] = { id = s.id, nome = s.nome, max = s.max, atual = math.min(ligada, s.max) } end
  end end
  return l
end
-- O que não entrou na conta: linhas de peças e passivas que o Path of Building não lê, suportes sem efeito e contas que falharam.
local FALA_DE_DANO = { "Damage", "Critical", "Hit", "Attack", "Impale", "Chaos Skills", "Penetrat", "Wither", "Rage", "Accuracy" }
local USO = { "^Lasts", "[Cc]harge", "^Currently", "^Used when", "^Recovers?", "^This Flask" } -- duração, cargas e gatilho não são atributos do personagem
local function fora()
  local l = {}
  local function por(tipo, onde, slot, t, dano)
    t = t:gsub("{.-}", ""):gsub("%s+", " ")
    for _, k in ipairs(FALA_DE_DANO) do if t:find(k, 1, true) then dano = true end end
    l[#l + 1] = { tipo = tipo, onde = onde, slot = slot, t = t, dano = dano or false }
  end
  for _, f in ipairs(falhas) do por("falha", f, nil, falhas[f], true) end
  for _, c in ipairs(nosso.curtas) do por("maldicao", c.nome, nil, ("só pega em inimigos até o nível %d, e a conta é contra o nível %d"):format(c.ate, c.alvo), true) end
  for slot, sl in pairs(build.itemsTab.slots) do
    local it = build.itemsTab.items[sl.selItemId]
    if it and not (sl.nodeId and not build.spec.allocNodes[sl.nodeId]) then
      local uso = slot:match("^Flask") or slot:match("^Charm")
      for _, k in ipairs({ "implicitModLines", "explicitModLines", "runeModLines" }) do for _, m in ipairs(it[k] or {}) do
        local pula = not m.extra or linhaNossa(m.line) or (m.variantList and not m.variantList[it.variant or 0])
        for _, u in ipairs(uso and USO or {}) do if m.line:match(u) then pula = true end end
        if not pula then por("peca", it.title or it.name, slot, m.line) end
      end end
    end
  end
  for _, no in pairs(build.spec.allocNodes) do for i, m in ipairs(no.mods or {}) do
    if (m.extra or not m.list) and no.sd and no.sd[i] and not linhaNossa(no.sd[i]) then por("passiva", no.dn, nil, no.sd[i]) end
  end end
  local _, feitos = ligaSuportes()
  for _, g in ipairs(build.skillsTab.socketGroupList) do
    for i, x in ipairs(g.enabled and not feitos[g] and g.gemList or {}) do
      local e = x.displayEffect
      if i > 1 and x.enabled ~= false and x.gemData and x.gemData.grantedEffect.support and not (e and e.isSupporting and next(e.isSupporting)) then por("suporte", g.gemList[1].nameSpec or "?", nil, x.gemData.name, true) end
    end
  end
  table.sort(l, function(a, b)
    if a.dano ~= b.dano then return a.dano end
    if a.tipo ~= b.tipo then return a.tipo < b.tipo end
    if a.onde ~= b.onde then return tostring(a.onde) < tostring(b.onde) end
    return a.t < b.t
  end)
  return l
end

local PAPEL = { "Attack", "Spell", "Buff", "Aura", "Herald", "Warcry", "AppliesCurse", "Mark", "Travel", "Movement", "Triggered", "Triggerable",
  "Meta", "Minion", "CreatesMinion", "SummonsTotem", "Guard", "Offering", "Banner", "Persistent", "DamageOverTime", "Channel", "Damage", "Cooldown" }

-- De que afixo cada linha veio: prefixo ou sufixo, tier e faixa. Só responde quando uma única possibilidade explica o valor.
local afixos = setmetatable({}, { __mode = "k" })
local function molde(l) return (l:gsub("%(%-?[%d%.]+%-%-?[%d%.]+%)", "#"):gsub("%d+%.?%d*", "#")) end
local function faixasDe(l)
  local t = {}
  for a, b in l:gsub("%(%-?([%d%.]+)%-%-?([%d%.]+)%)", " <%1:%2> "):gsub("([%s%+%-]?)(%d+%.?%d*)([^%d%.:>])", function(x, v, y) return x .. "<" .. v .. ":" .. v .. ">" .. y end):gmatch("<([%d%.]+):([%d%.]+)>") do
    t[#t + 1] = { math.min(tonumber(a) or 0, tonumber(b) or 0), math.max(tonumber(a) or 0, tonumber(b) or 0) }
  end
  return t
end
local function indiceDe(it)
  local i = afixos[it.base]
  if i then return i end
  i = {}
  local fam = {}
  for _, m in pairs(itemLib.getAffixPool(it.base) or {}) do
    if (m.type == "Prefix" or m.type == "Suffix") and it:GetModSpawnWeight(m) > 0 then
      local e = { m = m, l = {} }
      local k = m.type .. "|" .. tostring(m.group)
      for _, l in ipairs(m) do e.l[#e.l + 1] = { t = molde(l), f = faixasDe(l .. " ") }; k = k .. "|" .. e.l[#e.l].t end
      fam[k] = fam[k] or {}
      table.insert(fam[k], e)
      for _, l in ipairs(e.l) do i[l.t] = i[l.t] or {}; table.insert(i[l.t], { e = e, f = l.f }) end
    end
  end
  for _, f in pairs(fam) do
    table.sort(f, function(x, y) return x.m.level > y.m.level end)
    for p, e in ipairs(f) do e.tier, e.de = p, #f end
  end
  afixos[it.base] = i
  return i
end
local function cabeEm(f, v)
  if #f ~= #v then return false end
  for i, x in ipairs(f) do if v[i] < x[1] - 0.001 or v[i] > x[2] + 0.001 then return false end end
  return true
end
local function numeros(l) local v = {}; for x in l:gmatch("%d+%.?%d*") do v[#v + 1] = tonumber(x) end return v end
local function marcaAfixos(it, ls)
  if (it.rarity ~= "MAGIC" and it.rarity ~= "RARE") or not it.base or n(it.catalystQuality) > 0 then return end
  local idx, tem = indiceDe(it), {}
  for _, x in ipairs(ls) do if x.k == "explicito" then tem[molde(x.t)] = numeros(x.t) end end
  for _, x in ipairs(ls) do
    local c, t = {}, molde(x.t)
    for _, q in ipairs(x.k == "explicito" and idx[t] or {}) do
      local nivel = n(it.itemLevel) == 0 or q.e.m.level <= it.itemLevel
      local todas, valores = true, true
      for _, l in ipairs(q.e.l) do
        if not tem[l.t] then todas = false elseif not cabeEm(l.f, tem[l.t]) then valores = false end
      end
      -- um híbrido possível pode ter somado nesta linha: aí não dá para saber
      if nivel and todas and (valores or #q.e.l > 1) then c[#c + 1] = q; if not valores then c.duvida = true end end
    end
    if #c == 1 and not c.duvida then
      local m = c[1].e.m
      x.faixa = { tipo = m.type, tier = c[1].e.tier, de = c[1].e.de, r = c[1].f, familia = m.type .. "|" .. tostring(m.group), nivel = n(m.level), marcas = m.modTags }
    end
  end
end

-- As linhas "Bonded" só entram na conta com a passiva que as libera, ou nos outros Idols da peça que tem um Idol para isso.
local function liberaBonded() local e = build.calcsTab.mainEnv; return e and e.modDB:Flag(nil, "CanUseBonded") and true or false end
local function parada(it, m)
  if not (m.bonded or m.line:match("^Bonded: ")) or liberaBonded() then return nil end
  return not (m.bonded and it.socketedIdolsUseBondedModifiers and m.augmentType == "Idol" and not m.fromIdolUnlockSource) or nil
end

local function pecaInfo(it)
  if not it then return nil end
  local r = { nome = it.nomeLido or it.title or it.name, base = it.baseName, rar = raridade(it), ilvl = n(it.itemLevel), q = n(it.quality), tipo = it.type,
    nivelReq = it.requirements and n(it.requirements.level) or 0, corrompido = it.corrupted and true or false, linhas = {}, naoLidas = {}, concede = {} }
  for _, g in ipairs({ { it.enchantModLines, "encanto" }, { it.runeModLines, "runa" }, { it.implicitModLines, "implicito" }, { it.explicitModLines, "explicito" } }) do
    for _, m in ipairs(g[1] or {}) do
      local vale = not m.variantList or m.variantList[it.variant or 0]
      if vale then
        local l = itemLib.applyRange(m.line, m.range or 0.5, m.valueScalar)
        r.linhas[#r.linhas + 1] = { t = l, k = g[2], parada = parada(it, m) }
        if m.extra and not linhaNossa(m.line) then r.naoLidas[#r.naoLidas + 1] = l end
      end
    end
  end
  pcall(marcaAfixos, it, r.linhas)
  for _, g in ipairs(it.grantedSkills or {}) do
    local s = data.skills[g.skillId]; r.concede[#r.concede + 1] = s and s.name or tostring(g.skillId)
  end
  local w = it.weaponData and it.weaponData[1]
  if w and n(w.TotalDPS) > 0 then r.arma = { pdps = n(w.PhysicalDPS), edps = n(w.ElementalDPS), dps = n(w.TotalDPS), aps = n(w.AttackRate), crit = n(w.CritChance) } end
  local d, df = it.armourData, {}
  if d then
    for k, c in pairs({ ar = "Armour", ev = "Evasion", es = "EnergyShield", ward = "Ward", block = "BlockChance" }) do if n(d[c]) > 0 then df[k] = n(d[c]) end end
  end
  if n(it.spiritValue) > 0 then df.spirit = n(it.spiritValue) end
  if next(df) then r.defesa = df end
  return r
end


function F.resumo()
  local r = { classe = build.spec.curClassName, asc = build.spec.curAscendClassName, nivel = n(build.characterLevel), skills = {}, pecas = {} }
  local importado = build.mainSocketGroup
  local c, doPainel = {}, {}
  for i, g in ipairs(build.skillsTab.socketGroupList) do
    if g.enabled and g.gemList[1] then
      local k = g.gemList[1].nameSpec or "?"
      c[k] = (c[k] or 0) + 1
      local s = g.displaySkillList and g.displaySkillList[g.mainActiveSkill or 1]
      if s and g.source ~= "Default Attack" and not repetida(g) then
        -- uma habilidade que o Path of Building não calcula não pode impedir a build de abrir
        local ok, p = pcall(guarda, "S" .. i, function() return passa({ mainSocketGroup = i }, true) end)
        if not ok then falhou(k, p); p = { dps = 0, bruto = 0, modo = "dps", of = {}, tipos = {}, aviso = "O Path of Building não conseguiu calcular esta habilidade." } end
        local tp = {}
        for _, t in ipairs(PAPEL) do if SkillType[t] and s.skillTypes and s.skillTypes[SkillType[t]] then tp[t] = true end end
        local sup = {}
        for x = 2, #g.gemList do local q = g.gemList[x]; if q.enabled and q.nameSpec then sup[#sup + 1] = q.nameSpec end end
        local jogo = p.dps > 0 and guarda("J" .. i, function() return noJogo(i, p.modo) or {} end) or {}
        if n(jogo.dps) > 0 then doPainel[#doPainel + 1] = { i, p.modo, jogo, #r.skills + 1 } end
        r.skills[#r.skills + 1] = { id = k .. "#" .. c[k], grupo = i, nome = idDe(s) == TORNADO and k or nomeSkill(s), gema = k, dps = p.dps, jogo = jogo.dps, modo = p.modo, ritmo = p.of.TotalDPS, bruto = p.bruto, nivel = p.nivel or 0, nivelGema = n(g.gemList[1].level),
          qualidade = n(g.gemList[1].quality), suportes = sup, aplicados = p.suportes or 0, tipos = tp, fonte = g.source or "", importada = i == importado,
          noDPSTotal = g.includeInFullDPS and true or false, desligada = p.desligada, aviso = p.aviso, estimativa = p.estimativa and p.estimativa.tipo ~= "archon" or nil, lacaio = p.lacaio, dano = p.tipos, dot = p.of.TotalDotDPS,
          conjunto = (g.set1 == false and g.set2 == false and 3) or (g.set1 == false and 2) or (g.set2 == false and 1) or 0, recarga = p.of.Cooldown }
      end
    end
  end
  for i, x in ipairs(guarda("P", function() return noPainel(doPainel) end)) do if x then local s = r.skills[doPainel[i][4]]; s.painel, s.painelUso = x.v, x.uso end end
  for _, s in ipairs(SLOTS) do
    local sl = build.itemsTab.slots[s]
    local it = sl and build.itemsTab.items[sl.selItemId]
    if it then r.pecas[s] = pecaInfo(it) end
  end
  local notaveis, nos = {}, 0
  for _, no in pairs(build.spec.allocNodes) do
    nos = nos + 1
    if no.type == "Notable" or no.type == "Keystone" then notaveis[#notaveis + 1] = { nome = no.dn, tipo = no.type, asc = no.ascendancyName or nil } end
  end
  table.sort(notaveis, function(x, y) return x.nome < y.nome end)
  r.notaveis, r.nos = notaveis, nos
  r.config = {}
  for k, v in pairs(base_cfg) do r.config[#r.config + 1] = k .. " = " .. tostring(v) end
  table.sort(r.config)
  r.fora = fora()
  r.estados = estados(guarda("E", function() return passa({ mainSocketGroup = grupoDe("") }, true) end))
  return r
end

-- Quanto a árvore investe em cada skill: DPS com ela dividido por DPS sem os nós notáveis e menores.
function F.investimento(a)
  local fora = {}
  for _, no in pairs(build.spec.allocNodes) do if no.type ~= "ClassStart" and no.type ~= "AscendClassStart" then fora[no] = true end end
  local r = {}
  for _, id in ipairs(a.ids) do
    local gi = grupoDe(id)
    if gi then
      local c = guarda("S" .. gi, function() return passa({ mainSocketGroup = gi }, true) end)
      local ok, s = pcall(passa, { mainSocketGroup = gi, removeNodes = fora }, true, c.modo)
      r[id] = ok and s.dps > 0 and c.dps / s.dps or 0
    end
  end
  return r
end

local function perdas(x, y)
  local l = {}
  for k in pairs(x.ligadas) do if not y.ligadas[k] then l[#l + 1] = k end end
  table.sort(l)
  return l
end
local function limpo(r) local c = {}; for k, v in pairs(r) do if k ~= "ligadas" and k ~= "rage" and k ~= "cargas" and k ~= "vazio" and k ~= "maos" and k ~= "sanguePassivas" then c[k] = v end end return c end

-- DPS das outras habilidades de dano com a mesma troca. ov vazio = a build como está.
local function outrasCom(ids, f)
  local r
  for _, id in ipairs(ids or {}) do local g = grupoDe(id); if g then local ok, p = pcall(f, g); if ok then r = r or {}; r[id] = p.dps end end end
  return r
end
-- Só o que mudou de uma conta para outra: a lista de um atributo por vez é grande.
local function mudou(x, y)
  local r = { ficha = {}, of = {} }
  if x.dps ~= y.dps then r.dps = y.dps end
  for _, k in ipairs({ "ficha", "of" }) do for c, v in pairs(y[k]) do if v ~= x[k][c] then r[k][c] = v end end end
  return r
end

function F.comparar(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local A, op = antes(gi), {}
  local novo = item(a.item)
  local antesOutras = outrasCom(a.outras, antes)
  for _, slot in ipairs(a.slots) do
    local N = com(gi, slot, a.item)
    local sl = build.itemsTab.slots[slot]
    local at = pecaInfo(sl and build.itemsTab.items[sl.selItemId])
    local r, pd = limpo(N), perdas(A, N)
    -- o Path of Building mantém no cálculo a habilidade concedida pela peça que saiu; aqui ela conta como perdida
    local novas, ja = {}, {}
    for _, c in ipairs(pecaInfo(novo).concede) do novas[c] = true end
    for _, c in ipairs(pd) do ja[c] = true end
    for _, c in ipairs(at and at.concede or {}) do
      if not novas[c] and not ja[c] then
        ja[c] = true; pd[#pd + 1] = c
        if c == A.skill then r.desligada = "ela vem da peça que está saindo" end
      end
    end
    if not r.desligada and A.dps > 0 and N.dps <= 0 then r.desligada = (A.skill or "A habilidade") .. (slot:match("^Weapon") and " fica sem dano com esta arma" or " fica sem dano com esta peça") end
    r.outras = outrasCom(a.outras, function(g) return com(g, slot, a.item) end)
    r.jogo = noJogo(gi, A.modo, slot, novo, N.vazio)
    r.ambush = ambushDe(gi, slot, novo)
    r.cadeia = N.pede and cadeia(gi, slot, a.item, A, N) or nil
    op[#op + 1] = { slot = slot, novo = r, perde = pd, atual = at }
  end
  local la = limpo(A); la.outras = antesOutras
  la.jogo = noJogo(gi, A.modo)
  la.ambush = guarda("B" .. gi, function() return ambushDe(gi) or {} end)
  if not la.ambush.total then la.ambush = nil end
  return { antes = la, op = op, item = pecaInfo(novo), nivelPersonagem = n(build.characterLevel) }
end

-- As linhas de runa são refeitas pelo Path of Building a partir de "Rune: ...": tirar do texto não tira da peça.
-- Para elas vale o desligar de linha do próprio Path of Building.
local function semRuna(raw, texto)
  local i, alvo = item(raw), texto:gsub("{[^}]*}", "")
  for _, m in ipairs(i.runeModLines or {}) do
    if m.line == alvo and not m.disabled then m.disabled = true; i:BuildModList(); return i end
  end
end

-- Impacto de cada linha: tira uma por vez e recalcula. As linhas interagem, então a soma não precisa fechar.
function F.linhas(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local cheio, out = com(gi, a.slot, a.item), {}
  local ls = {}
  for l in (a.item .. "\n"):gmatch("(.-)\n") do ls[#ls + 1] = l end
  local ini
  for i, l in ipairs(ls) do if l:match("^Implicits:") then ini = i end end
  local nimp = ini and tonumber(ls[ini]:match("%d+")) or 0
  for i = (ini or #ls) + 1, #ls do
    if ls[i] ~= "" then
      local c = {}
      for j, l in ipairs(ls) do
        if j == ini and i <= ini + nimp then c[#c + 1] = "Implicits: " .. (nimp - 1) elseif j ~= i then c[#c + 1] = l end
      end
      local sem
      if ls[i]:find("{rune}", 1, true) then sem = semRuna(a.item, ls[i]) else local bom, x = pcall(item, table.concat(c, "\n")); sem = bom and x or nil end
      local ok, s = false, nil
      if sem then ok, s = pcall(passa, { mainSocketGroup = gi, repSlotName = a.slot, repItem = sem }, false, cheio.modo) end
      if ok then
        local txt, rg = ls[i]:gsub("{[^}]*}", ""), tonumber(ls[i]:match("{range:([%d%.]+)}"))
        -- "(14-16)%" com a posição da rolagem vira o número que a peça tem
        if txt:find("%(%-?[%d%.]+%-") then local bom, v = pcall(itemLib.applyRange, txt, rg or 0.5, 1); if bom and rg then txt = v end end
        local m = mudou(cheio, s)
        m.ambush = ambushSe(a, gi, a.slot, sem)
        out[#out + 1] = { t = txt, muda = m }
      end
    end
  end
  local la = limpo(cheio); la.ambush = ambushSe(a, gi, a.slot, item(a.item))
  return { antes = la, l = out }
end

local function maxRage(gi) return guarda("R" .. gi, function() return { max = passa({ mainSocketGroup = gi }, true).rage.max } end).max end
function F.conta(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local r = limpo(antes(gi))
  r.jogo = noJogo(gi, r.modo)
  -- o que veio ligado na build e o painel não conta, quando pesa
  if r.jogo then
    local fora = r.jogo.fora or {}
    r.jogo.fora = nil
    if next(fora) then
      local x = noJogo(gi, r.modo, nil, nil, nil, true)
      if x and r.jogo.dps > 0 and math.abs(x.dps / r.jogo.dps - 1) > 0.01 then
        local l, resto = {}, false
        for k in pairs(fora) do if LUTA[k] then l[#l + 1] = LUTA[k] elseif deLuta(k) then resto = true end end
        table.sort(l)
        if resto or not l[1] then l[#l + 1] = "condições de luta" end
        r.jogo.luta, r.jogo.deLuta = x.dps, l
      end
    end
  end
  if r.jogo and r.jogo.dps > 0 then
    local x = noPainel({ { gi, r.modo, r.jogo } })[1]
    if x then
      r.jogo.painel, r.jogo.painelUso = x.v, x.uso
      r.jogo.noPainel = { medio = x.j.medio, velocidade = x.j.velocidade, critico = x.j.critico, multi = x.j.multi, faixa = x.j.faixa }
    end
  end
  r.ambush = ambushDe(gi)
  -- quanto a Rage pesa: sem ela e com ela cheia
  if r.jogo and r.dps > 0 and maxRage(gi) > 0 then
    r.jogo.semRage = (comRage(0, function() return noJogo(gi, r.modo) end) or {}).dps
    r.jogo.comRage = (comRage(999, function() return noJogo(gi, r.modo) end) or {}).dps
  end
  return r
end

-- Que Rage dá o DPS que a tela do jogo mostrou? O jogo não escreve a Rage ao lado do dano, mas o dano dela é conhecido:
-- acha a quantidade em que a conta desta build chega no número lido. Vale a habilidade de maior dano em que a Rage pesa.
function F.rage(a)
  local m
  for _, s in ipairs(a.skills) do
    for i, g in ipairs(build.skillsTab.socketGroupList) do
      local p = g.gemList[1]
      if g.enabled and p and (p.nameSpec == s.en or (p.gemData and p.gemData.name == s.en)) then
        local c = passa({ mainSocketGroup = i }, true)
        if c.modo == "dps" and c.rage.max > 0 and (not s.nivel or c.nivel == s.nivel) then
          local function d(q) return n((comRage(q, function() return noJogo(i, c.modo) end) or {}).dps) end
          local sem, cheia = d(0), d(c.rage.max)
          if sem > 0 and cheia / sem > 1.02 and (not m or cheia > m.cheia) then m = { en = s.en, lido = s.dps, sem = sem, cheia = cheia, max = c.rage.max, d = d } end
        end
        break
      end
    end
  end
  if not m then return { nada = true } end
  local r = { en = m.en, lido = m.lido, sem = m.sem, cheia = m.cheia, max = m.max }
  -- 1% é a folga entre a conta e o jogo; perto das pontas, a ponta é a resposta. No meio, testa uma por uma: há build em que o dano salta
  if math.abs(m.lido / m.cheia - 1) <= 0.01 then r.rage, r.conta = m.max, m.cheia
  elseif math.abs(m.lido / m.sem - 1) <= 0.01 then r.rage, r.conta = 0, m.sem
  elseif m.lido > m.sem and m.lido < m.cheia then
    local k, dk
    for q = 1, m.max - 1 do local x = m.d(q); if not k or math.abs(x - m.lido) < math.abs(dk - m.lido) then k, dk = q, x end end
    if k and math.abs(dk / m.lido - 1) <= 0.015 then r.rage, r.conta = k, dk end
  end
  return r
end

function F.atual(a)
  local sl = build.itemsTab.slots[a.slot]
  local it = sl and build.itemsTab.items[sl.selItemId]
  return { raw = it and it:BuildRaw() or nil, info = pecaInfo(it) }
end

-- ---------- runas ----------
-- As runas da peça, encaixe por encaixe. Encaixe vazio é "None", como no Path of Building.
local function encaixes(it)
  local l, algum = {}, false
  for i = 1, n(it.itemSocketCount) do l[i] = it.runes[i] or "None"; if l[i] ~= "None" then algum = true end end
  -- linhas de runa sem o nome dela: o Path of Building não achou qual é
  local sem = {}
  if not algum then
    for _, m in ipairs(it.runeModLines or {}) do if not parada(it, m) then sem[#sem + 1] = m.line end end
    for _, m in ipairs(it.explicitModLines or {}) do if m.line:match("^Bonded: ") and not parada(it, m) then sem[#sem + 1] = m.line end end
  end
  return l, sem
end
-- Runas com limite por personagem que já estão em outras peças. As armas de outro conjunto não contam junto.
local function limiteDe(nome)
  local _, m = next(data.itemMods.Runes[nome] or {})
  if m and m.limit then return m.limitId or nome, m.limit end
end
local function limitadasFora(slot)
  local l = {}
  local function par(s) return s:match("^Weapon %d(.*)$") end
  for _, s in ipairs(SLOTS) do
    local sl = build.itemsTab.slots[s]
    local it = sl and build.itemsTab.items[sl.selItemId]
    if it and s ~= slot and not (par(s) and par(slot) and par(s) ~= par(slot)) then
      for _, r in ipairs((encaixes(it))) do local k = limiteDe(r); if k then l[#l + 1] = { nome = r, slot = s, familia = k } end end
    end
  end
  return l
end

-- Os encaixes da peça em uso e tudo que cabe neles. a.runas: o que a pessoa escolheu; sem isso, o que está na peça.
-- lugares: os espaços da build com peça que aceita runa. Sem a.slot, vale o primeiro deles.
function F.runas(a)
  local function em(s) local sl = build.itemsTab.slots[s]; return sl and build.itemsTab.items[sl.selItemId] end
  local lugares = {}
  for _, s in ipairs(SLOTS) do local x = em(s); if x and tetoDeEncaixes(x) > 0 then lugares[#lugares + 1] = s end end
  a.slot = a.slot ~= "" and a.slot or lugares[1] or "Weapon 1"
  local it = em(a.slot)
  if not it then return { slot = a.slot, lugares = lugares, atuais = {}, runas = {}, semNome = {}, fora = {}, teto = 0, corrompido = false, bonded = false, l = {} } end
  local atuais, sem = encaixes(it)
  local teto = tetoDeEncaixes(it)
  local r = { slot = a.slot, lugares = lugares, atuais = atuais, runas = a.runas or atuais, fora = limitadasFora(a.slot), semNome = sem, teto = teto, corrompido = it.corrupted and true or false, bonded = liberaBonded(), l = {} }
  if teto == 0 then return r end
  for _, x in ipairs(build.itemsTab:GetValidRunesForItem(it)) do
    if x.name ~= "None" then
      local m = data.itemMods.Runes[x.name][x.slot]
      local ls, libera = {}, nil
      for _, q in ipairs(x.modLines) do
        ls[#ls + 1] = { t = q.line, laco = q.bonded or nil }
        for _, y in ipairs(not q.bonded and modLib.parseMod(q.line) or {}) do if y.name == "SocketedIdolsUseBondedModifiers" then libera = true end end
      end
      r.l[#r.l + 1] = { nome = x.name, tipo = x.type, nivel = n(x.req), limite = x.limit, familia = x.limit and limiteDe(x.name) or nil, presa = x.isSocketBound or nil, naCorrompida = m and m.canSocketInCorruptedSanctified or nil, libera = libera, linhas = ls }
    end
  end
  table.sort(r.l, function(x, y) return x.nome < y.nome end)
  local runas = a.runas or atuais
  if #runas > teto then error("ENCAIXES", 0) end
  local cabe = {}
  for _, x in ipairs(r.l) do cabe[x.nome] = true end
  -- o que já está na peça vale, mesmo que o Path of Building não o liste
  for _, x in ipairs(atuais) do cabe[x] = true end
  for _, x in ipairs(a.runas or {}) do if x ~= "None" and not cabe[x] then error("RUNA", 0) end end
  if a.runas then r.raw = comRunas(it:BuildRaw(), runas) end
  return r
end

-- Quanto rende cada runa num encaixe, com os outros como a pessoa deixou. A conta de base é a do encaixe vazio.
function F.rendeRunas(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local raw = F.atual({ slot = a.slot }).raw
  if not raw then error("SEMPECA", 0) end
  local function com_(r) local q = {}; for i, x in ipairs(a.runas) do q[i] = i == a.i and r or x end return comRunas(raw, q) end
  local vazia = com_("None")
  local A = com(gi, a.slot, vazia)
  local la, out = limpo(A), {}
  la.outras = outrasCom(a.outras, function(g) return com(g, a.slot, vazia) end)
  la.ambush = ambushSe(a, gi, a.slot, item(vazia))
  for _, x in ipairs(build.itemsTab:GetValidRunesForItem(item(raw))) do
    if x.name ~= "None" then
      local bom, m = pcall(function()
        local novo = item(com_(x.name))
        local s = passa({ mainSocketGroup = gi, repSlotName = a.slot, repItem = novo }, false, A.modo)
        local m = mudou(A, s)
        m.outras = outrasCom(a.outras, function(g) return passa({ mainSocketGroup = g, repSlotName = a.slot, repItem = novo }, false, antes(g).modo) end)
        m.ambush = ambushSe(a, gi, a.slot, novo)
        return m
      end)
      if bom then out[#out + 1] = { nome = x.name, muda = m } end
    end
  end
  return { antes = la, l = out }
end

-- Base comum do mesmo tipo que aceita atributos, para medir no lugar de um único que não aceita nenhum.
local function baseLisa(it)
  local l = {}
  for _, b in pairs(data.itemBases) do if b.type == it.base.type and b.subType == it.base.subType and not b.hidden and not b.tags.not_for_sale then l[#l + 1] = b.name end end
  table.sort(l)
  for _, nome in ipairs(l) do
    local ok, x = pcall(item, "Rarity: RARE\nX\n" .. nome .. "\nImplicits: 0")
    if ok then for _, m in pairs(itemLib.getAffixPool(x.base) or {}) do if m.type == "Prefix" and x:GetModSpawnWeight(m) > 0 then return nome end end end
  end
end

-- Rendimento de cada modificador que a peça pode ter, medido nesta build: soma uma rolagem média à peça.
-- a.raw: outra peça no lugar da que está em uso. a.tipo: só prefixos ou só sufixos.
function F.rende(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local raw = a.raw or F.atual({ slot = a.slot }).raw
  if not raw then error("SEMPECA", 0) end
  local it = item(raw)
  local A = a.raw and com(gi, a.slot, a.raw) or antes(gi)
  local ao = outrasCom(a.outras, a.raw and function(g) return com(g, a.slot, a.raw) end or antes)
  local pool, best = itemLib.getAffixPool(it.base) or {}, {}
  for _, m in pairs(pool) do
    if (m.type == "Prefix" or m.type == "Suffix") and (not a.tipo or m.type == a.tipo) and m.tradeHashes and m.level <= (a.nivel or 75) and it:GetModSpawnWeight(m) > 0 then
      local h = {}
      for k in pairs(m.tradeHashes) do h[#h + 1] = string.format("%.0f", k) end
      table.sort(h)
      local k = m.type .. m.group .. table.concat(h, ",")
      if not best[k] or best[k].m.level < m.level then best[k] = { m = m, h = h } end
    end
  end
  local out = {}
  for _, b in pairs(best) do
    local ls, mn = {}, {}
    for i, l in ipairs(b.m) do ls[i] = itemLib.applyRange(l, 0.5); mn[i] = itemLib.applyRange(l, 0) end
    local bom, novo = pcall(item, raw .. "\n" .. table.concat(ls, "\n"))
    local function troca(g, modo) return passa({ mainSocketGroup = g, repSlotName = a.slot, repItem = novo }, false, modo) end
    local ok, s = bom, nil
    if bom then ok, s = pcall(troca, gi, A.modo) end
    if ok then
      local m = mudou(A, s)
      m.outras = outrasCom(a.outras, function(g) return troca(g, antes(g).modo) end)
      m.ambush = ambushSe(a, gi, a.slot, novo)
      out[#out + 1] = { t = table.concat(ls, " / "), min = table.concat(mn, " / "), tipo = b.m.type, ids = b.h, nivel = n(b.m.level), familia = b.m.type .. "|" .. tostring(b.m.group), muda = m }
    end
  end
  -- único que ignora atributo próprio (anel que só reflete o outro): mede numa rara lisa do mesmo tipo
  if not a.raw and raridade(it) == "UNIQUE" then
    local algum = false
    for _, x in ipairs(out) do if x.muda.dps or next(x.muda.ficha) or next(x.muda.of) then algum = true break end end
    local lisa = not algum and baseLisa(it)
    if lisa then return F.rende({ skill = a.skill, slot = a.slot, outras = a.outras, ambush = a.ambush, nivel = a.nivel, tipo = a.tipo, raw = "Rarity: RARE\nX\n" .. lisa .. "\nImplicits: 0" }) end
  end
  table.sort(out, function(x, y) return x.t < y.t end)
  local la = limpo(A); la.outras = ao
  if a.raw then la.ambush = ambushSe(a, gi, a.slot, it) else la.ambush = ambushSe(a, gi) end
  return { antes = la, l = out }
end

-- Ganho de um passo fixo de cada atributo no personagem, fora de qualquer peça. A lista vem de fora (main/src/builds/passos.ts).
function F.passos(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local A, tab, out = antes(gi), build.configTab, {}
  local ao = outrasCom(a.outras, antes)
  -- um bloco a mais em "Custom Modifiers", ao lado dos que a build já tem: o campo antigo, de texto único, é ignorado quando há blocos
  local cs = tab.configSets[tab.activeConfigSetId]
  local semLista = cs.customModsList == nil
  if semLista then cs.customModsList = {} end
  local texto = tab.input.customMods
  local b = { title = "Forja", enabled = true, text = "" }
  table.insert(cs.customModsList, b)
  local certo, e = pcall(function()
    for _, l in ipairs(a.passos) do
      -- sem blocos na build, o texto antigo dela deixaria de valer assim que o nosso entrasse
      b.text = (texto and #texto > 0 and #cs.customModsList == 1 and texto .. "\n" or "") .. l
      tab:BuildModList()
      local ok, s = pcall(passa, { mainSocketGroup = gi }, false, A.modo)
      if ok then
        local m = mudou(A, s)
        m.outras = outrasCom(a.outras, function(g) return passa({ mainSocketGroup = g }, false, antes(g).modo) end)
        m.ambush = ambushSe(a, gi)
        out[#out + 1] = { t = l, muda = m }
      end
    end
  end)
  table.remove(cs.customModsList)
  if semLista then cs.customModsList = nil end
  tab:BuildModList()
  if not certo then error(e, 0) end
  local la = limpo(A); la.outras = ao
  la.ambush = ambushSe(a, gi)
  return { antes = la, l = out }
end

-- O que ainda dá para fazer na peça: espaços livres, tier de cada atributo e até onde o nível dela deixa ir. Só fatos, sem chance nem custo.
function F.craft(a)
  local it = item(a.raw)
  local info = pecaInfo(it)
  local r = { rar = raridade(it), ilvl = n(it.itemLevel), corrompido = it.corrupted and true or false, mods = {}, incertas = 0, duvida = {}, usados = { Prefix = 0, Suffix = 0 }, limite = { Prefix = 0, Suffix = 0 } }
  local cabe = it.rarity == "MAGIC" and 1 or it.rarity == "RARE" and (it.type == "Jewel" and 2 or 3) or 0
  r.limite.Prefix, r.limite.Suffix = cabe, cabe
  local so = it.type == "Flask" or it.type == "Charm"
  r.podeRaro = not so
  -- quanto ela passa a aceitar quando vira rara
  if r.podeRaro and (it.rarity == "MAGIC" or it.rarity == "NORMAL") then r.rara = it.type == "Jewel" and 2 or 3 end
  local fam, vistas = {}, {}
  for _, m in pairs(itemLib.getAffixPool(it.base) or {}) do
    if (m.type == "Prefix" or m.type == "Suffix") and it:GetModSpawnWeight(m) > 0 then
      local k = m.type .. "|" .. tostring(m.group)
      for _, l in ipairs(m) do k = k .. "|" .. molde(l) end
      fam[k] = fam[k] or { nome = m.type .. "|" .. tostring(m.group), niveis = {} }
      table.insert(fam[k].niveis, n(m.level))
    end
  end
  local topo, abertas, total = 0, 0, 0
  for _, f in pairs(fam) do
    table.sort(f.niveis, function(x, y) return x > y end)
    total = total + 1; topo = math.max(topo, f.niveis[1])
    if r.ilvl == 0 or f.niveis[1] <= r.ilvl then abertas = abertas + 1 end
  end
  r.topo, r.familias, r.noTopo = topo, total, abertas
  for _, l in ipairs(info.linhas) do
    local s, lado = l.t:match("^([%+%-]?%d+) (%a+) Modifiers? allowed")
    if s and r.limite[lado] then r.limite[lado] = math.max(0, r.limite[lado] + tonumber(s)) end
    if l.k == "explicito" then
      local f = l.faixa
      if f then
        if not vistas[f.familia] then vistas[f.familia] = true; r.usados[f.tipo] = r.usados[f.tipo] + 1 end
        local melhor = 1
        for _, x in pairs(fam) do if x.nome == f.familia and #x.niveis == f.de and r.ilvl > 0 then for i, nv in ipairs(x.niveis) do if nv <= r.ilvl then melhor = i; break end end end end
        r.mods[#r.mods + 1] = { t = l.t, tipo = f.tipo, tier = f.tier, de = f.de, melhor = math.min(melhor, f.tier), familia = f.familia, nivel = f.nivel }
      elseif not s then r.incertas = r.incertas + 1; r.duvida[#r.duvida + 1] = { t = l.t } end
    end
  end
  return r
end

-- O dano escrito na arma manda: se alguma linha não foi lida, completa com dano fixo até bater (regra do programa original).
local function confere(raw, w)
  local i = new("Item"):Item(raw)
  local d = i.base and i.weaponData and i.weaponData[1]
  local t = i.base and i.base.type
  if not w or not d or t == "Wand" or t == "Sceptre" or t == "Staff" then return raw end
  local function mede(r) local x = new("Item"):Item(r).weaponData[1]; return n(x.PhysicalMin), n(x.PhysicalMax), n(x.AttackRate) end
  local a, b = mede(raw)
  if w.min > a + 1 or w.max > b + 1 then
    local c = mede(raw .. "\nAdds 100 to 100 Physical Damage")
    local k = (c - a) / 100
    if k <= 0 then k = 1 end
    local lo, hi = math.floor((w.min - a) / k + 0.5), math.floor((w.max - b) / k + 0.5)
    -- um lado maior e o outro menor não é linha que faltou ler: é a base que o Path of Building tem com outro dano
    if lo >= 0 and hi >= lo then raw = raw .. string.format("\nAdds %d to %d Physical Damage", lo, hi) end
  end
  local _, _, r = mede(raw)
  if r > 0 and w.aps - r > 0.015 then
    local _, _, r2 = mede(raw .. "\n100% increased Attack Speed")
    if r2 > r then raw = raw .. string.format("\n%d%% increased Attack Speed", math.floor((w.aps - r) / (r2 - r) * 100 + 0.5)) end
  end
  return raw
end

-- Na foto e no texto do site, o atributo fixo da base vem igual aos outros. Ele é sempre o primeiro, e a base diz qual é: sem isto ele
-- ocuparia um lugar de prefixo ou sufixo que não ocupa.
function F.implicitos(a)
  local ls, onde = {}, nil
  for l in (a.raw .. "\n"):gmatch("(.-)\n") do ls[#ls + 1] = l; if l == "Implicits: 0" then onde = #ls end end
  local ok, it = pcall(item, a.raw)
  local fixos = ok and it.base and it.base.implicit
  if not onde or not fixos then return { raw = a.raw } end
  local p = 0
  for f in (fixos .. "\n"):gmatch("(.-)\n") do
    local l = ls[onde + p + 1]
    if l and molde(l) == molde(f) then
      local quer, tem, dentro = faixasDe(f .. " "), faixasDe(l .. " "), true
      for i, x in ipairs(quer) do if not tem[i] or tem[i][1] < x[1] or tem[i][2] > x[2] then dentro = false end end
      if dentro then p = p + 1 end
    end
  end
  ls[onde] = "Implicits: " .. p
  return { raw = table.concat(ls, "\n") }
end

-- Linhas da peça que o site oficial sabe procurar, com o valor de cada uma. Linha que vem de mais de um atributo fica de fora.
function F.procuraveis(a)
  local it, porLinha, out = item(a.raw), {}, {}
  -- o mesmo texto pode ser o atributo da peça ou o geral ("# to Armour"), com códigos diferentes no site. Vale o que cai nesta base;
  -- empate fica com o menor código, para a resposta não mudar de uma abertura para outra
  local cai = {}
  for _, m in pairs(it.base and itemLib.getAffixPool(it.base) or {}) do
    if #m == 1 and m.tradeHashes then
      local h, q = nil, 0
      for k in pairs(m.tradeHashes) do h, q = string.format("%.0f", k), q + 1 end
      if q == 1 then
        local t, c = molde(m[1]), it:GetModSpawnWeight(m) > 0
        if not porLinha[t] or (c and not cai[t]) or (c == cai[t] and tonumber(h) < tonumber(porLinha[t])) then porLinha[t], cai[t] = h, c end
      end
    end
  end
  for _, l in ipairs(pecaInfo(it).linhas) do
    local h = l.k == "explicito" and porLinha[molde(l.t)]
    if h then
      local v, s = numeros(l.t), 0
      for _, x in ipairs(v) do s = s + x end
      -- na foto a runa e o atributo do item têm o mesmo texto; o do item vem por último e é o que o site procura
      for i = #out, 1, -1 do if out[i].id == h then table.remove(out, i) end end
      out[#out + 1] = { t = l.t, id = h, valor = #v > 0 and s / #v or nil }
    end
  end
  local info = pecaInfo(it)
  if raridade(it) == "UNIQUE" then
    for _, u in pairs(__mainObject__.main.uniqueDB.list) do
      if u.title and u.title == it.title and u.baseName == it.baseName then
        local fx = {}
        for _, g in ipairs({ u.implicitModLines or {}, u.explicitModLines or {} }) do for _, m in ipairs(g) do if m.line:find("%(%-?[%d%.]+%-") then fx[molde(m.line)] = faixasDe(m.line .. " ") end end end
        for _, l in ipairs(info.linhas) do local r = fx[molde(l.t)]; if r then l.varia = r end end
        break
      end
    end
  end
  return { linhas = out, info = info }
end

local function cabeNo(it, s)
  local sl = build.itemsTab.slots[s]
  local ocupado = sl and build.itemsTab.items[sl.selItemId]
  if not sl or not build.itemsTab:IsItemValidForSlot(it, s) then return false end
  if s:match("Swap") or s:match("Set 3") then return ocupado ~= nil end
  if s == "Ring 3" then local e = build.calcsTab.mainEnv; return ocupado ~= nil or (e and e.modDB:Flag(nil, "AdditionalRingSlot")) or false end
  if s == "Weapon 2" and data.weaponTypeInfo[it.base.type] then return ocupado ~= nil and data.weaponTypeInfo[ocupado.base.type] ~= nil end
  return true
end
-- Os únicos com preço conhecido (a.nomes) que entram no espaço, cada um calculado inteiro nesta build com as rolagens no meio da faixa.
function F.unicos(a)
  local quer, l = {}, {}
  for _, x in ipairs(a.nomes) do quer[x] = true end
  for _, u in pairs(__mainObject__.main.uniqueDB.list) do
    if u.title and quer[u.title] and u.base and n(u.requirements and u.requirements.level) <= a.nivel then
      local ok, sim = pcall(cabeNo, u, a.slot)
      if ok and sim then
        local raw = u:BuildRaw()
        local bom, r = pcall(F.comparar, { skill = a.skill, outras = a.outras, item = raw, slots = { a.slot } })
        if bom then r.raw = raw; l[#l + 1] = r end
      end
    end
  end
  return l
end
-- Uma rara do mesmo tipo da peça em uso, só com o que a base já traz. É dela que se monta a peça que valeria procurar.
function F.lisa(a)
  local sl = build.itemsTab.slots[a.slot]
  local it = sl and build.itemsTab.items[sl.selItemId]
  if not it then error("SEMPECA", 0) end
  local base, imp = it.baseName, {}
  local x = item("Rarity: RARE\nX\n" .. base .. "\nImplicits: 0")
  local aceita = false
  for _, m in pairs(itemLib.getAffixPool(x.base) or {}) do if m.type == "Prefix" and x:GetModSpawnWeight(m) > 0 then aceita = true break end end
  if not aceita then base = baseLisa(it) or base; x = item("Rarity: RARE\nX\n" .. base .. "\nImplicits: 0") end
  for l in ((x.base.implicit or "") .. "\n"):gmatch("(.-)\n") do if l ~= "" then imp[#imp + 1] = l end end
  return { raw = "Rarity: RARE\nPeça que valeria procurar\n" .. base .. (n(it.quality) > 0 and "\nQuality: " .. n(it.quality) or "") .. "\nImplicits: " .. #imp .. (#imp > 0 and "\n" .. table.concat(imp, "\n") or ""), base = base }
end

-- ---------- otimizador de peças ----------
-- A peça em uso é só a referência da comparação. Tudo aqui parte de uma peça lisa da base pedida, e a lista de atributos é a que o jogo
-- permite naquela base, tenha a peça de hoje cada um deles ou não. É a ordem do Path of Building (TradeQueryGenerator.lua, StartQuery).
local function aceitaPrefixo(x) for _, m in pairs(itemLib.getAffixPool(x.base) or {}) do if m.type == "Prefix" and x:GetModSpawnWeight(m) > 0 then return true end end return false end
local function cruLiso(base, q)
  local x, imp = item("Rarity: RARE\nX\n" .. base .. "\nImplicits: 0"), {}
  for l in ((x.base.implicit or "") .. "\n"):gmatch("(.-)\n") do if l ~= "" then imp[#imp + 1] = l end end
  return "Rarity: RARE\nPeça que valeria procurar\n" .. base .. (q > 0 and n(x.base.quality) > 0 and "\nQuality: " .. q or "") .. "\nImplicits: " .. #imp .. (#imp > 0 and "\n" .. table.concat(imp, "\n") or ""), x
end
-- Os atributos que cabem na base, um por família, com todos os tiers que o nível deixa. `especial`: só aparece em peça desecrated ou por
-- Perfect Essence. O jogo não os sorteia, mas o mercado tem peças com eles; quem os conhece por tipo de peça é a lista de essências.
local ESSENCIA = { ["Two Hand Sword"] = "Two Handed Sword", ["Two Hand Axe"] = "Two Handed Axe", ["Two Hand Mace"] = "Two Handed Mace", ["One Hand Sword"] = "One Handed Sword", ["One Hand Axe"] = "One Handed Axe", ["One Hand Mace"] = "One Handed Mace" }
local function familias(x, nivel)
  local fam, l = {}, {}
  local function poe(m, especial)
    if (m.type ~= "Prefix" and m.type ~= "Suffix") or not m.tradeHashes or n(m.level) > nivel then return end
    local h = {}
    for k in pairs(m.tradeHashes) do h[#h + 1] = string.format("%.0f", k) end
    table.sort(h)
    local k = m.type .. "|" .. tostring(m.group) .. "|" .. table.concat(h, ",")
    if not fam[k] then fam[k] = { h = h, m = m, tipo = m.type, familia = m.type .. "|" .. tostring(m.group), especial = especial, tiers = {} }; l[#l + 1] = k end
    local f = fam[k]
    if not especial then f.especial = nil end
    f.tiers[#f.tiers + 1] = m
    if n(f.m.level) < n(m.level) then f.m = m end
  end
  for _, m in pairs(itemLib.getAffixPool(x.base) or {}) do if x:GetModSpawnWeight(m) > 0 then poe(m) end end
  if x.type ~= "Jewel" and x.type ~= "Flask" and x.type ~= "Charm" then
    for _, m in pairs(data.itemMods.Desecrated or {}) do if x:GetModSpawnWeight(m) > 0 then poe(m, "desecrated") end end
    for id, e in pairs(data.essences or {}) do
      local q = id:find("Perfect", 1, true) and e.mods and (e.mods[x.type] or e.mods[ESSENCIA[x.type]])
      local m = q and data.itemMods.Item[q]
      if m then poe(m, "essencia") end
    end
  end
  table.sort(l)
  local r = {}
  for _, k in ipairs(l) do table.sort(fam[k].tiers, function(a, b) return n(a.level) > n(b.level) end); r[#r + 1] = fam[k] end
  return r
end
local function comOutras(a, gi, slot, novo, r)
  r.outras = outrasCom(a.outras, function(g) return passa({ mainSocketGroup = g, repSlotName = slot, repItem = novo }, false, antes(g).modo) end)
  r.ambush = ambushSe(a, gi, slot, novo)
  return r
end
-- Várias peças no mesmo espaço, cada uma calculada inteira e sozinha. É a conta de `comparar` sem o que só a tela mostra: serve para
-- experimentar muitas combinações. Quem vai aparecer para a pessoa passa depois por `comparar`.
function F.varias(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local A, out = antes(gi), {}
  for i, raw in ipairs(a.l) do
    local bom, novo = pcall(item, raw)
    local ok, s = false, nil
    if bom and novo.base then ok, s = pcall(passa, { mainSocketGroup = gi, repSlotName = a.slot, repItem = novo }, false, A.modo) end
    if ok then
      if not s.desligada and A.dps > 0 and s.dps <= 0 then s.desligada = (A.skill or "A habilidade") .. " fica sem dano com esta peça" end
      out[i] = { muda = comOutras(a, gi, a.slot, novo, mudou(A, s)), desligada = s.desligada, nivel = s.nivel, suportes = s.suportes, cai = s.cai, perde = perdas(A, s), nivelReq = n(novo.requirements and novo.requirements.level), arma = (pecaInfo(novo).arma or {}).dps }
    else out[i] = { erro = tostring(bom and s or novo) } end
  end
  local la = limpo(A); la.outras = outrasCom(a.outras, antes); la.ambush = ambushSe(a, gi)
  return { antes = la, l = out }
end
-- Várias peças trocadas ao mesmo tempo. Todas menos a última entram no espaço de verdade durante a conta, e a última segue o caminho de uma
-- troca só. A mão principal vai por fim: é ela que decide se a outra mão continua podendo ficar ocupada.
local function vezDaMao(s) return s:match("^Weapon 1") and 2 or s:match("^Weapon") and 1 or 0 end
local function vestindo(l, gi, f, i)
  i = i or 1
  if i == #l then return f(l[i].slot, l[i].item) end
  local tab, sl = build.itemsTab, build.itemsTab.slots[l[i].slot]
  local id = sl.selItemId
  tab.items[-20 - i], sl.selItemId = l[i].item, -20 - i
  local ok, e = pcall(comConcedidas, l[i].slot, l[i].item, gi, function() return vestindo(l, gi, f, i + 1) end)
  sl.selItemId, tab.items[-20 - i] = id, nil
  if not ok then error(e, 0) end
  return e
end
function F.conjuntos(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local A, out, lidas = antes(gi), {}, {}
  local function le(raw) if lidas[raw] == nil then local ok, it = pcall(item, raw); lidas[raw] = ok and it.base and it or false end return lidas[raw] end
  for i, c in ipairs(a.l) do
    local l, erro, req = {}, nil, 0
    for k, x in ipairs(c) do
      local it = le(x.raw)
      if not it or not build.itemsTab.slots[x.slot] then erro = "peça que não deu para ler" break end
      req = math.max(req, n(it.requirements and it.requirements.level)); l[k] = { slot = x.slot, item = it, k = k }
    end
    if not erro and #l == 0 then erro = "sem peça" end
    if not erro then
      table.sort(l, function(p, q) local x, y = vezDaMao(p.slot), vezDaMao(q.slot); if x ~= y then return x < y end return p.k < q.k end)
      local ok, r = pcall(vestindo, l, gi, function(slot, novo)
        local s = passa({ mainSocketGroup = gi, repSlotName = slot, repItem = novo }, false, A.modo)
        if not s.desligada and A.dps > 0 and s.dps <= 0 then s.desligada = (A.skill or "A habilidade") .. " fica sem dano com estas peças" end
        return { muda = comOutras(a, gi, slot, novo, mudou(A, s)), desligada = s.desligada, nivel = s.nivel, suportes = s.suportes, cai = s.cai, perde = perdas(A, s), nivelReq = req, jogo = a.jogo and noJogo(gi, A.modo, slot, novo, s.vazio) or nil }
      end)
      if ok then out[i] = r else erro = tostring(r) end
    end
    if erro then out[i] = { erro = erro } end
  end
  local la = limpo(A); la.outras = outrasCom(a.outras, antes); la.ambush = ambushSe(a, gi)
  if a.jogo then la.jogo = noJogo(gi, A.modo) end
  return { antes = la, l = out }
end
-- A build sem a peça: o espaço vazio de verdade, e o que cai junto.
function F.sem(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local A, sl = antes(gi), build.itemsTab.slots[a.slot]
  local at = sl and build.itemsTab.items[sl.selItemId]
  if not at then error("SEMPECA", 0) end
  local id, ok, r = sl.selItemId, nil, nil
  local concede = {}
  for _, c in ipairs(pecaInfo(at).concede) do concede[c] = true end
  sl.selItemId = 0
  ok, r = pcall(comConcedidas, a.slot, nil, gi, function() return passaCom({ mainSocketGroup = gi }, nil, nil, false, A.modo) end)
  sl.selItemId = id
  if not ok then error(r, 0) end
  local pd, ja = perdas(A, r), {}
  for _, c in ipairs(pd) do ja[c] = true end
  for c in pairs(concede) do if not ja[c] then pd[#pd + 1] = c end end
  if not r.desligada and A.skill and concede[A.skill] then r.desligada = "ela vem da peça que está saindo" end
  return { antes = limpo(A), novo = limpo(r), perde = pd }
end
-- As bases que entram no espaço, com a peça lisa de cada uma calculada. De cada subtipo de armadura fica a de maior nível que o personagem
-- veste; arma e joalheria têm bases que mudam por implícito, crítico e velocidade, então vão as mais altas de cada tipo.
function F.bases(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local sl = build.itemsTab.slots[a.slot]
  local at = sl and build.itemsTab.items[sl.selItemId]
  if not at then error("SEMPECA", 0) end
  local A, grupos = antes(gi), {}
  for _, b in pairs(data.itemBases) do
    local nv = n(b.req and b.req.level)
    if not b.hidden and not (b.tags or {}).not_for_sale and nv <= a.nivel and b.type ~= "Jewel" and (a.tipos or b.type == at.base.type) then
      local ok, raw, x = pcall(cruLiso, b.name, n(at.quality))
      if ok and x.base == b and aceitaPrefixo(x) then
        local bom, cabe = pcall(cabeNo, x, a.slot)
        if bom and cabe then
          local k = b.type .. "|" .. tostring(b.subType)
          grupos[k] = grupos[k] or {}
          table.insert(grupos[k], { nome = b.name, nivel = nv, raw = raw, tipo = b.type, sub = b.subType, defesa = b.armour ~= nil })
        end
      end
    end
  end
  local out = {}
  for _, g in pairs(grupos) do
    table.sort(g, function(p, q) if p.nivel ~= q.nivel then return p.nivel > q.nivel end return p.nome < q.nome end)
    for i = 1, math.min(#g, g[1].defesa and 2 or (g[1].tipo == at.base.type and 14 or 4)) do
      local b = g[i]
      local novo = item(b.raw)
      local ok, s = pcall(passa, { mainSocketGroup = gi, repSlotName = a.slot, repItem = novo }, false, A.modo)
      if ok then
        out[#out + 1] = { nome = b.nome, tipo = b.tipo, sub = b.sub, nivel = b.nivel, raw = b.raw, minha = b.nome == at.baseName, ligada = s.dps > 0 and not s.desligada, cai = s.cai, muda = mudou(A, s) }
      end
    end
  end
  table.sort(out, function(p, q) return p.nome < q.nome end)
  return { antes = limpo(A), l = out, tipo = at.base.type }
end
-- Cada atributo possível, sozinho, em cima da peça `raw`: a lisa, ou uma já com alguns atributos escolhidos. A conta com ela é a `antes`.
-- `partes`: linha que só existe junto de outra num híbrido é medida à parte, porque o site soma cada linha separada.
function F.sonda(a)
  local gi = grupoDe(a.skill)
  if not gi then error("SKILL", 0) end
  local it = item(a.raw)
  local C, modo = com(gi, a.slot, a.raw), antes(gi).modo
  local so, l, out = {}, familias(it, a.nivel or 75), {}
  for _, f in ipairs(l) do if #f.h == 1 then so[f.h[1]] = true end end
  local function mede(linhas)
    local bom, novo = pcall(item, a.raw .. "\n" .. table.concat(linhas, "\n"))
    if not bom then return end
    local ok, s = pcall(passa, { mainSocketGroup = gi, repSlotName = a.slot, repItem = novo }, false, modo)
    return ok and comOutras(a, gi, a.slot, novo, mudou(C, s)) or nil
  end
  local function linhasEm(m, v) local r = {}; for i, x in ipairs(m) do r[i] = itemLib.applyRange(x, v) end return r end
  local sai = {}
  for _, x in ipairs(a.fora or {}) do sai[x] = true end
  for _, f in ipairs(l) do
    if not sai[f.familia] then
      local meio = linhasEm(f.m, 0.5)
      local muda = mede(meio)
      if muda then
        local tiers = {}
        for i, m in ipairs(f.tiers) do tiers[i] = { nivel = n(m.level), min = table.concat(linhasEm(m, 0), " / "), max = table.concat(linhasEm(m, 1), " / ") } end
        out[#out + 1] = { t = table.concat(meio, " / "), min = tiers[1].min, tipo = f.tipo, ids = f.h, nivel = n(f.m.level), familia = f.familia, especial = f.especial, tiers = tiers, muda = muda }
        if #f.h > 1 then for k, ls in pairs(f.m.tradeHashes) do
          local id = string.format("%.0f", k)
          if not so[id] then
            so[id] = true
            local p = linhasEm(ls, 0.5)
            local md = mede(p)
            if md then out[#out + 1] = { t = table.concat(p, " / "), min = table.concat(linhasEm(ls, 0), " / "), tipo = f.tipo, ids = { id }, nivel = n(f.m.level), familia = f.familia, especial = f.especial, parte = true, tiers = {}, muda = md } end
          end
        end end
      end
    end
  end
  local lc = comOutras(a, gi, a.slot, it, limpo(C))
  return { antes = lc, l = out }
end

-- Em que espaços a peça entra nesta build.
-- `todos`: a pessoa está registrando o que veste, então contam também frascos, patuás, joias nos encaixes marcados e o outro conjunto de armas, vazio ou não.
local MAIS = { "Flask 1", "Flask 2", "Charm 1", "Charm 2", "Charm 3", "Charm 4", "Charm 5", "Charm 6", "Arm 1", "Arm 2", "Leg 1", "Leg 2", "Prospero's Coin 1", "Prospero's Coin 2" }
function F.encaixa(a)
  local raw = confere(a.raw, a.arma)
  local it, l = item(raw), {}
  for _, s in ipairs(SLOTS) do
    if cabeNo(it, s) or (a.todos and s ~= "Ring 3" and (not s:match("Set 3$") or build.itemsTab:GetWeaponSetCount() > 2) and build.itemsTab.slots[s] and build.itemsTab:IsItemValidForSlot(it, s)) then l[#l + 1] = s end
  end
  if a.todos then
    for _, s in ipairs(MAIS) do local x = build.itemsTab.slots[s]; if x and x:IsShown() and build.itemsTab:IsItemValidForSlot(it, s) then l[#l + 1] = s end end
  end
  -- joia vale também na comparação: sem os encaixes, o Ctrl+C nela abria só o preço e não havia como dizer que ela está em uso
  do
    if it.type == "Jewel" then
      local j, env = {}, build.calcsTab.mainEnv
      -- os que a árvore marca e os que o óleo do amuleto dá; depois, os que ficam dentro de peças
      local todos = {}
      for id in pairs(build.spec.allocNodes) do todos[id] = true end
      for id in pairs(env and env.allocNodes or {}) do todos[id] = true end
      for id in pairs(todos) do local s = "Jewel " .. id; if build.itemsTab.slots[s] and build.itemsTab:IsItemValidForSlot(it, s) then j[#j + 1] = s end end
      for s, x in pairs(build.itemsTab.slots) do if type(s) == "string" and s:match(" Jewel Socket %d$") and not x.inactive and x:IsShown() and build.itemsTab:IsItemValidForSlot(it, s) then j[#j + 1] = s end end
      table.sort(j)
      for _, s in ipairs(j) do l[#l + 1] = s end
    end
  end
  return { raw = raw, slots = l, info = pecaInfo(it) }
end

local function grupoDaGema(en)
  for i, x in ipairs(build.skillsTab.socketGroupList) do local p = x.gemList[1]; if p and (p.nameSpec == en or (p.gemData and p.gemData.name == en)) then return x, i end end
end
-- O que o Path of Building sabe calcular nesta habilidade, com o dano de cada pedaço. Quem escolhe é a pessoa; aqui só se mede.
function F.partes(a)
  local g, gi = grupoDaGema(a.en)
  local l = {}
  if not g then return { l = l } end
  local era = g.mainActiveSkill
  local ok, e = pcall(function()
    for i, s in ipairs(g.displaySkillList or {}) do
      local ef, de = s.activeEffect.grantedEffect, s.activeEffect.srcInstance
      de.statSet = de.statSet or {}
      local foi = de.statSet[ef.id]
      for k, st in ipairs(ef.statSets or {}) do
        g.mainActiveSkill, de.statSet[ef.id] = i, k
        local bom, r = pcall(passa, { mainSocketGroup = gi }, true)
        l[#l + 1] = { i = i, id = ef.id, s = k, nome = #ef.statSets > 1 and st.label and st.label ~= "" and st.label ~= ef.name and (ef.name .. ": " .. st.label) or ef.name, dps = bom and not r.desligada and n(r.dps) or 0 }
      end
      de.statSet[ef.id] = foi
    end
  end)
  g.mainActiveSkill = era
  if not ok then error(e, 0) end
  return { l = l }
end
-- Os suportes que o Path of Building aceita nesta habilidade da build.
function F.suportes(a)
  local g = grupoDaGema(a.en)
  local l = {}
  for _, s in ipairs(g and g.displaySkillList or {}) do
    for _, d in pairs(data.gems) do
      if d.grantedEffect and d.grantedEffect.support and calcLib.canGrantedEffectSupportActiveSkill(d.grantedEffect, s) then l[d.name] = true end
    end
  end
  local r = {}
  for k in pairs(l) do r[#r + 1] = k end
  table.sort(r)
  return { l = r }
end

-- ---------- trocar suportes ----------
-- Faz uma conta com outros suportes na habilidade e devolve o grupo como estava. A memória das contas também é outra durante a troca.
local function comSuportes(g, nomes, f)
  local era, eraCache = g.gemList, cache
  local ok, r = pcall(function()
    g.gemList, cache = listaCom(g, nomes), {}
    build.skillsTab:ProcessSocketGroup(g)
    return f()
  end)
  g.gemList, cache = era, eraCache
  if not ok then error(r, 0) end
  return r
end
-- As habilidades deste grupo como o Path of Building as monta agora, sem fazer a conta.
local function ativasDe(g, gi)
  local l = {}
  for _, s in ipairs(calcs().initEnv(build, "CALCULATOR", { mainSocketGroup = gi }).player.activeSkillList or {}) do if s.socketGroup == g then l[#l + 1] = s end end
  return l
end
local function familiasDe(ge)
  local l = {}
  for _, x in ipairs(ge.gemFamily or {}) do l[#l + 1] = x end
  return l
end
-- Tudo que combina com o grupo do jeito que ele está.
local function combinam(g, gi)
  local l, vi, ativas = {}, {}, ativasDe(g, gi)
  for _, d in pairs(data.gems) do
    local ge = d.grantedEffect
    if ge and ge.support and not ge.hidden and not vi[d.name] then
      for _, s in ipairs(ativas) do
        if calcLib.canGrantedEffectSupportActiveSkill(ge, s) then vi[d.name] = true; l[#l + 1] = d; break end
      end
    end
  end
  table.sort(l, function(x, y) return x.name < y.name end)
  return l
end
-- Os suportes escolhidos que não chegam a nenhuma habilidade do grupo.
local function semEfeito(g, gi)
  local vale, l = {}, {}
  for _, s in ipairs(ativasDe(g, gi)) do for _, e in ipairs(s.effectList or {}) do if e.srcInstance then vale[e.srcInstance] = true end end end
  for i = 2, #g.gemList do local x = g.gemList[i]; if ehSuporte(x) and not vale[x] then l[#l + 1] = nomeGema(x) end end
  return l
end
-- a.alvo: a habilidade que recebe os suportes. a.skill: a habilidade de quem a conta mostra o dano.
-- a.suportes: a troca; sem isso, os suportes de agora.
function F.trocaSuportes(a)
  local ga, g = grupoDe(a.alvo)
  local gi = grupoDe(a.skill)
  if not g or not gi then error("SKILL", 0) end
  local atuais = suportesDe(g)
  local fora, linhagem = {}, {}
  for _, d in pairs(data.gems) do if d.grantedEffect and d.grantedEffect.support and d.grantedEffect.isLineage then linhagem[d.name] = true end end
  for _, q in ipairs(build.skillsTab.socketGroupList) do
    if q ~= g and q.enabled and q.gemList[1] and not q.gemList[1].errMsg then for _, x in ipairs(suportesDe(q)) do if linhagem[x] then fora[#fora + 1] = { nome = x, onde = nomeGema(q.gemList[1]) } end end end
  end
  local r = { atuais = atuais, fora = fora, limite = math.max(1, n(build.calcsTab.mainEnv.modDB:Sum("BASE", nil, "MaxLineageCount"))), l = {} }
  local nomes = a.suportes or atuais
  comSuportes(g, nomes, function()
    local tem = {}
    local function por(d) if not tem[d.name] then tem[d.name] = true; r.l[#r.l + 1] = { nome = d.name, linhagem = linhagem[d.name], familias = familiasDe(d.grantedEffect) } end end
    for _, d in ipairs(combinam(g, ga)) do por(d) end
    for i = 2, #g.gemList do local x = g.gemList[i]; if ehSuporte(x) then por(x.gemData) end end
    r.semEfeito = semEfeito(g, ga)
  end)
  if not a.suportes then return r end
  local function conta()
    local c = antes(gi)
    local q = limpo(c)
    q.outras = outrasCom(a.outras, antes)
    q.jogo = noJogo(gi, a.modo)
    q.ambush = ambushDe(gi)
    return { q = q, c = c }
  end
  a.modo = antes(gi).modo
  local A = conta()
  local N = comSuportes(g, a.suportes, function()
    -- a habilidade é medida do mesmo jeito dos dois lados: por segundo, por uso ou só o dano contínuo
    cache["A" .. gi] = passa({ mainSocketGroup = gi }, false, a.modo)
    return conta()
  end)
  r.antes, r.novo, r.perde, r.nivelPersonagem = A.q, N.q, perdas(A.c, N.c), n(build.characterLevel)
  if A.c.dps > 0 and N.c.dps <= 0 and not N.q.desligada then N.q.desligada = (A.c.skill or "a habilidade") .. " fica sem dano com estes suportes" end
  return r
end
-- Quanto rende cada suporte num encaixe, com os outros como a pessoa deixou. A conta de base é a do encaixe vazio.
function F.rendeSuportes(a)
  local ga, g = grupoDe(a.alvo)
  local gi = grupoDe(a.skill)
  if not g or not gi then error("SKILL", 0) end
  local vazio = {}
  for i, x in ipairs(a.suportes) do if i ~= a.i then vazio[#vazio + 1] = x end end
  local ja = {}
  for _, x in ipairs(vazio) do ja[x] = true end
  local modo = antes(gi).modo
  local function mede(m) return passa({ mainSocketGroup = gi }, false, m) end
  local A, la, serve
  comSuportes(g, vazio, function()
    A = mede(modo); la = limpo(A)
    la.outras = outrasCom(a.outras, antes)
    la.ambush = ambushSe(a, gi)
    serve = combinam(g, ga)
  end)
  local out = {}
  for _, d in ipairs(serve) do
    if not ja[d.name] then
      local l = {}
      for i, x in ipairs(a.suportes) do l[i] = i == a.i and d.name or x end
      if a.i > #l then l[#l + 1] = d.name end
      local bom, m = pcall(comSuportes, g, l, function()
        local m = mudou(A, mede(modo))
        m.outras = outrasCom(a.outras, antes)
        m.ambush = ambushSe(a, gi)
        return m
      end)
      if bom then out[#out + 1] = { nome = d.name, muda = m } end
    end
  end
  return { antes = la, l = out }
end

-- Troca de verdade (a pessoa equipou a peça).
function F.vestir(a)
  local i, s = item(a.raw), build.itemsTab.slots[a.slot]
  if not s then error("SLOT", 0) end
  build.itemsTab:AddItem(i, true); s:SetSelItemId(i.id)
  atualiza()
  return { versao = versao }
end

-- A build como o Path of Building a gravaria, com as trocas da pessoa, para o "Trader" abrir sem os acréscimos da Forja (mercado.lua).
function F.exporta(a)
  local era = build.mainSocketGroup
  if a.skill then build.mainSocketGroup = grupoDe(a.skill) or era end
  local xml = build:SaveDB("forja")
  build.mainSocketGroup = era
  if not xml then error("Não consegui gravar a build para a busca.", 0) end
  return { xml = xml }
end

function F.versao() return { pob = launch.versionNumber, arvore = latestTreeVersion, mem = collectgarbage("count") / 1024 } end

-- ---------- guia do Mobalytics -> build do Path of Building ----------
local function slug(s) return (tostring(s):lower():gsub("ö", "o"):gsub("['’]", ""):gsub("[^a-z0-9]+", "-"):gsub("^%-+", ""):gsub("%-+$", "")) end
local function limpaId(s) return (s:lower():gsub("_+$", "")) end
local function X(s) return (tostring(s):gsub("&", "&amp;"):gsub("<", "&lt;"):gsub(">", "&gt;"):gsub('"', "&quot;")) end

local IDX
local function indices(tree)
  if IDX then return IDX end
  local x = { gema = {}, base = {}, runa = {}, unico = {}, no = {} }
  for _, g in pairs(data.gems) do
    local k = slug(g.name)
    if not x.gema[k] or g.id < x.gema[k].id then x.gema[k] = g end
  end
  for k, l in pairs(data.itemBasesByName) do x.base[slug(k)] = l[1] end
  for k in pairs(data.itemMods.Runes) do x.runa[slug(k)] = k end
  for _, u in pairs(__mainObject__.main.uniqueDB.list) do if u.title then x.unico[slug(u.title)] = u end end
  for id, no in pairs(tree.nodes) do if no.stringId then x.no[limpaId(no.stringId)] = id end end
  IDX = x
  return x
end

local ESPACO = { amulet = "Amulet", belt = "Belt", body = "Body Armour", boots = "Boots", gloves = "Gloves", helmet = "Helmet",
  leftRing = "Ring 1", rightRing = "Ring 2", extraRing = "Ring 3" }
for i = 1, 2 do ESPACO["flask" .. i] = "Flask " .. i end
for i = 1, 6 do ESPACO["charm" .. i] = "Charm " .. i end

-- a = { classe, ascendencia, fase = { equipamento, gemas, arvore } }
function F.montar(a)
  local tree = __mainObject__.main:LoadTree(latestTreeVersion)
  local x, falta, itens, slots, joias = indices(tree), {}, {}, {}, {}
  local function nota(s) for _, v in ipairs(falta) do if v == s then return end end falta[#falta + 1] = s end
  local eq, arv = a.fase.equipamento or {}, a.fase.arvore or {}
  if type(eq) ~= "table" then eq = {} end
  if type(arv) ~= "table" then arv = {} end

  local function guardaItem(raw, runas, encanto)
    local ok, i = pcall(item, raw)
    if not ok then return nil end
    if runas and #runas > 0 then
      i.sockets, i.runes, i.itemSocketCount = {}, {}, #runas
      for n, r in ipairs(runas) do i.sockets[n] = { group = n - 1 }; i.runes[n] = r end
      i:UpdateRunes()
    end
    if encanto then table.insert(i.enchantModLines, { line = encanto, enchant = true, modTags = {} }) end
    itens[#itens + 1] = i:BuildRaw()
    return #itens
  end

  local function peca(p, slot)
    local c = type(p) == "table" and p.commonItem
    if not c or not slot then return end
    local runas, encanto = {}, nil
    for _, r in ipairs(p.runes or {}) do
      local k = x.runa[r.slug]
      if k then runas[#runas + 1] = k else nota("Runa não reconhecida: " .. tostring(r.slug)) end
    end
    if p.anointment then
      local no = tree.nodes[x.no[limpaId((p.anointment.slug or ""):gsub("^anointment%-", ""))] or 0]
      if no then encanto = "Allocates " .. no.dn else nota("Unção não reconhecida no amuleto.") end
    end
    local raw
    if c.isUnique then
      local u = x.unico[c.slug]
      if not u then return nota("Peça única não reconhecida: " .. tostring(c.name)) end
      raw = u:BuildRaw()
      if u.hasAltVariant then nota(u.title .. ": os atributos variam, e usei os que vêm por padrão.") end
    else
      local b = x.base[c.slug] or x.base[slug(c.name or "")]
      if not b then return nota("Base não reconhecida: " .. tostring(c.name)) end
      local l, imp = { "Rarity: RARE", "Guia", b.name, "Item Level: 82", "Quality: " .. n(b.quality) }, {}
      for s in ((b.implicit or "") .. "\n"):gmatch("([^\n]+)\n") do imp[#imp + 1] = s end
      l[#l + 1] = "Implicits: " .. #imp
      for _, s in ipairs(imp) do l[#l + 1] = s end
      for _, m in ipairs(c.explicitDescriptions or {}) do if m.description then l[#l + 1] = m.description end end
      raw = table.concat(l, "\n")
    end
    slots[slot] = guardaItem(raw, runas, encanto)
    if not slots[slot] then nota("O Path of Building não leu: " .. tostring(c.name)) end
  end
  for k, v in pairs(eq) do
    if k == "mainHand" or k == "offHand" then
      local m = k == "mainHand" and "Weapon 1" or "Weapon 2"
      peca(v.set1, m); peca(v.set2, m .. " Swap"); peca(v.set3, m .. " Set 3")
    else peca(v, ESPACO[k]) end
  end
  -- peça que já vem com a base e os valores (Maxroll): vira o texto que o Path of Building lê
  for _, p in ipairs(a.fase.itens or {}) do
    local b = data.itemBases[p.base]
    if not b then nota("Base não reconhecida: " .. tostring(p.nome)) else
      local l = { "Rarity: " .. p.rar }
      if p.rar == "RARE" or p.rar == "UNIQUE" then l[2] = p.nome end
      l[#l + 1] = b.name
      l[#l + 1] = "Item Level: 82"
      if n(p.q) > 0 then l[#l + 1] = "Quality: " .. p.q end
      -- o raio da joia e a habilidade que o único concede não vêm no guia: estão na ficha dele
      local u = p.rar == "UNIQUE" and x.unico[slug(p.nome)] or nil
      if u and u.jewelRadiusLabel then l[#l + 1] = "Radius: " .. u.jewelRadiusLabel end
      for _, m in ipairs(u and u.implicitModLines or {}) do if m.line:match("^Grants Skill") then
        local tem = false
        for _, s in ipairs(p.imp) do if s:match("^Grants Skill") then tem = true end end
        if not tem then p.imp[#p.imp + 1] = m.line end
      end end
      l[#l + 1] = "Implicits: " .. (#p.enc + #p.imp)
      for _, s in ipairs(p.enc) do l[#l + 1] = "{enchant}" .. s end
      for _, s in ipairs(p.imp) do l[#l + 1] = s end
      for _, s in ipairs(p.exp) do l[#l + 1] = s end
      if p.corr then l[#l + 1] = "Corrupted" end
      local i = guardaItem(table.concat(l, "\n"), p.runas)
      if not i then nota("O Path of Building não leu: " .. tostring(p.nome))
      elseif n(p.no) > 0 then joias[#joias + 1] = ('<Socket nodeId="%d" itemId="%d"/>'):format(p.no, i)
      else slots[p.slot] = i end
    end
  end

  -- árvore
  local nos, tem, conj, forca, livres, variante = {}, {}, { {}, {}, {} }, { str = {}, dex = {}, int = {} }, {}, {}
  local function poe(s, c)
    local id = tonumber((tostring(s):gsub("^node%-", "")))
    if not id or not tree.nodes[id] then return nota("Uma passiva do guia não existe nesta versão da árvore.") end
    if not tem[id] then tem[id] = true; nos[#nos + 1] = id end
    if c then table.insert(conj[c], id) end
    return id
  end
  for _, g in ipairs({ { "mainTree" }, { "set1Tree", 1 }, { "set2Tree", 2 }, { "set3Tree", 3 }, { "ascendancyTree" } }) do
    for _, s in ipairs((arv[g[1]] or {}).selectedSlugs or {}) do poe(s, g[2]) end
  end
  for _, m in ipairs((arv.ascendancyTree or {}).masteries or {}) do
    local c = tonumber((m.setId or ""):match("%d"))
    if c then poe(m.nodeSlug, c) end
  end
  local dito = {}
  for _, n in ipairs(arv.attributeNodes or {}) do dito[tonumber((n.nodeSlug:gsub("^node%-", ""))) or 0] = n.attribute end
  for _, id in ipairs(nos) do
    if tree.nodes[id].isAttribute then
      if forca[dito[id]] then table.insert(forca[dito[id]], id) else livres[#livres + 1] = id end
    end
  end
  for _, c in ipairs(arv.choiceNodes or {}) do
    local id, op = tonumber((c.nodeSlug:gsub("^node%-", ""))), (c.optionSlug or ""):gsub("^passive%-", "")
    local no = tree.nodes[id or 0]
    if no and tem[id] then
      local o = no.options and no.options[tonumber(op:match("(%d+)$")) or 0]
      if no.isMultipleChoiceVariant and o then variante[#variante + 1] = ('<VariantOverride nodeId="%d" effectId="%d"/>'):format(id, o.effectId)
      elseif x.no[limpaId(op)] then poe(x.no[limpaId(op)])
      else nota("Escolha não reconhecida em " .. tostring(no.dn) .. ".") end
    end
  end
  for _, j in ipairs(arv.jewels or {}) do
    local id, raw = tonumber((tostring(j.nodeSlug):gsub("^node%-", ""))), nil
    if j.isUnique then
      local u = x.unico[j.jewelSlug]
      if not u then nota("Joia única não reconhecida: " .. tostring(j.jewelSlug))
      elseif u.variantList then nota(u.title .. " ficou de fora: o guia não diz quais atributos ela tem.")
      else raw = u:BuildRaw() end
    elseif x.base[j.jewelSlug] then
      local l = { "Rarity: RARE", "Guia", x.base[j.jewelSlug].name, "Item Level: 82", "Implicits: 0" }
      for _, k in ipairs({ "prefixSlugs", "suffixSlugs" }) do
        for _, m in ipairs(j[k] or {}) do
          local d = data.itemMods.Jewel[m]
          if d then for _, s in ipairs(d) do l[#l + 1] = "{range:0.5}" .. s end elseif m ~= "" then nota("Atributo de joia não reconhecido: " .. m) end
        end
      end
      raw = table.concat(l, "\n")
    else nota("Joia não reconhecida: " .. tostring(j.jewelSlug)) end
    if raw and id then joias[#joias + 1] = ('<Socket nodeId="%d" itemId="%d"/>'):format(id, guardaItem(raw) or 0) end
  end

  -- gemas
  local grupos = {}
  for _, g in ipairs(type(a.fase.gemas) == "table" and a.fase.gemas or {}) do
    local ls, primeira = {}, true
    local function gema(s)
      local d = x.gema[s] or x.gema[s .. "-i"]
      if not d then
        if s ~= "punch" then nota("Gema não reconhecida: " .. s) end
        return false
      end
      ls[#ls + 1] = ('<Gem nameSpec="%s" gemId="%s" variantId="%s" skillId="%s" level="1" quality="0" enabled="true" enableGlobal1="true" enableGlobal2="true" count="1"/>')
        :format(X(d.name), X(d.gameId), X(d.variantId), X(d.grantedEffectId))
      return true
    end
    if g.gemas then
      for _, m in ipairs(g.gemas) do
        -- o jogo escreve a pasta de dois jeitos (Gem e Gems); com variantes, vale a que tem o nome do próprio número
        local a1, a2 = m.id:gsub("/Gem/", "/Gems/"), m.id:gsub("/Gems/", "/Gem/")
        local vs, d = data.gemsByGameId[a1] or data.gemsByGameId[a2] or {}, nil
        -- as três gemas antigas de penetração são uma só no Path of Building
        if not next(vs) and a1:match("SupportGem%a+Penetration$") then for _, v in pairs(data.gems) do if v.variantId == "ElementalPenetrationSupport" then d = v end end end
        for _, v in pairs(vs) do if not d or v.id == a1 or (d.id ~= a1 and v.variantId < d.variantId) then d = v end end
        if d then ls[#ls + 1] = ('<Gem nameSpec="%s" gemId="%s" variantId="%s" skillId="%s" level="%d" quality="%d"%s enabled="true" enableGlobal1="true" enableGlobal2="true" count="1"/>')
          :format(X(d.name), X(d.gameId), X(d.variantId), X(d.grantedEffectId), m.nivel, n(m.q), m.corr and ' corrupted="true" corruptLevel="0"' or "")
        else nota("Gema não reconhecida: " .. tostring(m.id):match("[^/]+$")) end
      end
      local c = tonumber(g.weaponSet)
      local function em(k) return tostring(not c or c == k) end
      if #ls > 0 then grupos[#grupos + 1] = ('<Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" set1="%s" set2="%s" set3="%s">%s</Skill>'):format(em(1), em(2), em(3), table.concat(ls)) end
    elseif g.activeSkill and gema(g.activeSkill.gemSlug) then
      for _, s in ipairs(g.subSkills or {}) do gema(s.gemSlug) end
      local c = tonumber((g.weaponSet or ""):match("%d"))
      local function em(n) return tostring(not c or c == n) end
      grupos[#grupos + 1] = ('<Skill enabled="true" mainActiveSkill="1" mainActiveSkillCalcs="1" set1="%s" set2="%s" set3="%s">%s</Skill>'):format(em(1), em(2), em(3), table.concat(ls))
    end
  end

  -- classe
  local asc = tree.ascendNameMap[a.ascendencia or ""]
  for _, id in ipairs(nos) do local n = tree.nodes[id].ascendancyName; if n and tree.ascendNameMap[n] then asc = tree.ascendNameMap[n]; break end end
  local cid = asc and asc.classId or tree.classNameMap[a.classe or ""]
  if not cid then error("Não reconheci a classe desse guia.", 0) end

  local o = { '<?xml version="1.0" encoding="UTF-8"?><PathOfBuilding2>' }
  local function w(...) o[#o + 1] = string.format(...) end
  w('<Build level="1" targetVersion="0_1" characterLevelAutoMode="true" className="%s" ascendClassName="%s" mainSocketGroup="1" viewMode="TREE"/>',
    X(tree.classes[cid].name), X(asc and asc.ascendClass.name or "None"))
  w('<Skills activeSkillSet="1"><SkillSet id="1">%s</SkillSet></Skills>', table.concat(grupos))
  w('<Items activeItemSet="1">')
  for i, r in ipairs(itens) do w('<Item id="%d">\n%s\n</Item>', i, X(r)) end
  w('<ItemSet id="1" weaponSet="1">')
  for s, i in pairs(slots) do w('<Slot name="%s" itemId="%d"%s/>', s, i, (s:match("^Flask") or s:match("^Charm")) and ' active="true"' or "") end
  w('</ItemSet></Items>')
  w('<Tree activeSpec="1"><Spec treeVersion="%s" classId="%d" ascendClassId="%d" secondaryAscendClassId="0" masteryEffects="" nodes="%s">', latestTreeVersion, cid,
    asc and asc.ascendClassId or 0, table.concat(nos, ","))
  for c, l in ipairs(conj) do if #l > 0 then w('<WeaponSet%d nodes="%s"/>', c, table.concat(l, ",")) end end
  w('<Sockets>%s</Sockets><Overrides>%s<AttributeOverride strNodes="%s" dexNodes="%s" intNodes="%s"/></Overrides></Spec></Tree></PathOfBuilding2>', table.concat(joias),
    table.concat(variante), table.concat(forca.str, ","), table.concat(forca.dex, ","), table.concat(forca.int, ","))
  if launch then launch.promptMsg = nil end
  loadBuildFromXML(table.concat(o), "guia")
  if not build.calcsTab or not build.calcsTab.mainOutput then error("O Path of Building não conseguiu montar esse guia. " .. tostring(launch and launch.promptMsg or ""):gsub("%^%d", ""):gsub("%s+", " "):sub(1, 300), 0) end

  -- skill dada por peça ou pela ascensão: os suportes do guia vão para ela, sem repetir a habilidade
  local st, lista = build.skillsTab, build.skillsTab.socketGroupList
  local pri = lista[1] and lista[1].gemList[1] and lista[1].gemList[1].nameSpec
  for i = #lista, 1, -1 do
    local g = lista[i]
    if not g.source and g.gemList[1] then
      for _, d in ipairs(lista) do
        if d.source and d.source ~= "Default Attack" and d.gemList[1] and d.gemList[1].skillId == g.gemList[1].skillId then
          for k = 2, #g.gemList do d.gemList[k] = g.gemList[k] end
          table.remove(lista, i)
          break
        end
      end
    end
  end
  -- o Mobalytics não dá níveis (o Maxroll dá os das habilidades): personagem pelos pontos da árvore, gemas no máximo que ele aguenta
  local nivel = n(build.characterLevel)
  for _, g in ipairs(lista) do
    for k, m in ipairs(g.gemList) do
      if m.gemData and not (g.source and k == 1) then
        local ef = m.gemData.grantedEffect
        local l = 1
        if not ef.support and a.fase.niveis then l = n(m.level) elseif not ef.support then for i = 1, 20 do local d = ef.levels[i]; if d and n(d.levelRequirement) <= nivel then l = i end end end
        m.level = l
      end
    end
    st:ProcessSocketGroup(g)
  end
  for i, g in ipairs(lista) do if g.gemList[1] and g.gemList[1].nameSpec == pri then build.mainSocketGroup = i; break end end
  atualiza()

  -- passivas de atributo sem escolha no guia: cobrem o que falta e o resto vai para o mais pedido
  local s, NOME = build.calcsTab.mainOutput, { "Str", "Dex", "Int" }
  local cheio = { Str = "Strength", Dex = "Dexterity", Int = "Intelligence" }
  local t = {}
  for _, k in ipairs(NOME) do t[k] = n(s["Req" .. k]) - n(s[k]) end
  for _, id in ipairs(livres) do
    local m
    for _, k in ipairs(NOME) do if t[k] > 0 and (not m or t[k] > t[m]) then m = k end end
    if not m then for _, k in ipairs(NOME) do if not m or n(s["Req" .. k]) > n(s["Req" .. m]) then m = k end end end
    build.spec:SwitchAttributeNode(id, build.spec:GetAttributeIndexForNodeId(id, cheio[m]))
    t[m] = t[m] - 5
  end
  build.spec:BuildAllDependsAndPaths()
  atualiza()
  for _, k in ipairs(NOME) do
    local d = n(build.calcsTab.mainOutput["Req" .. k]) - n(build.calcsTab.mainOutput[k])
    if d > 0 then nota(("Mesmo seguindo o guia faltam %d de %s."):format(d, ({ Str = "Força", Dex = "Destreza", Int = "Inteligência" })[k])) end
  end
  local solta = 0
  for _, id in ipairs(nos) do if not build.spec.allocNodes[id] then solta = solta + 1 end end
  if solta > 0 then nota(solta == 1 and "1 passiva do guia não se liga à árvore de agora e ficou de fora." or ("%d passivas do guia não se ligam à árvore de agora e ficaram de fora. O guia pode ser de uma versão anterior do jogo."):format(solta)) end
  if #livres > 0 then nota(("O guia deixa livres %d passivas de atributo: escolhi pelo que as gemas e peças pedem."):format(#livres)) end
  build.characterLevelAutoMode = false
  local xml = build:SaveDB("guia")
  if not xml then error("O Path of Building não conseguiu guardar esse guia.", 0) end
  return { xml = xml, faltas = falta, nivel = nivel, nos = #nos }
end


-- Craft: do atributo desejado aos caminhos até ele. As regras, as chances e os truques vêm de dados/craft; aqui só se mede o que cada atributo muda na build.
local Oficina
function F.oficina(a)
  local gi = a.skill and grupoDe(a.skill)
  if a.skill and not gi then error("SKILL", 0) end
  if not Oficina then Oficina = dofile("../../craft/oficina.lua") end
  local guia = {}
  Oficina.usa({
    lerItem = function(raw) local ok, i = pcall(item, raw) return ok and i or nil end,
    slots = function() return build.itemsTab.slots end, itens = function() return build.itemsTab.items end,
    texto = function(s) local sl = build.itemsTab.slots[s]; local it = sl and build.itemsTab.items[sl.selItemId]; return it and it.raw end,
    comPeca = function(slot, it)
      local A = antes(gi)
      local s = passa({ mainSocketGroup = gi, repSlotName = slot, repItem = it }, false, A.modo)
      local function p(x, y) return x > 0 and (y / x - 1) * 100 or 0 end
      return s, 0, p(A.dps, s.dps), p(A.ficha.TotalEHP, s.ficha.TotalEHP)
    end,
    pct = function(v) return (("%+.1f%%"):format(v):gsub("%.", ",")) end,
    preco = function(nome) return a.precos and a.precos[nome] end,
    dinheiro = function(d) local e = a.exalted or 0; if d >= 1 or e <= 0 then return (("%.1f div"):format(d):gsub("%.", ",")) end; local x = d * e; return ((x >= 10 and "%.0f ex" or "%.1f ex"):format(x):gsub("%.", ",")) end,
    guia = function() return guia end,
  })
  local c = dofile("../../craft/linhas.lua")
  for _, l in ipairs(a.guia or {}) do guia[c.chave(l)] = true end
  if a.listar then local l = {} for i, b in ipairs(Oficina.bases()) do l[i] = { tipo = b.tipo, sub = b.sub, nome = b.nome, unico = b.unico, n = b.n } end return { bases = l } end
  local it = Oficina.abrir(a)
  if not it then error("SEMPECA", 0) end
  if a.medir and gi and not a.raw then
    local v = guarda("O" .. gi .. "|" .. a.slot .. "|" .. (it.raw or ""), function() return Oficina.medido() or {} end)
    Oficina.abrir(a, v)
  end
  local l = Oficina.linhas()
  return { l = l, nivel = Oficina.nivel(), tipo = it.type }
end

-- A build dentro de um mapa: cada efeito da Waystone sozinho, e todos juntos. a.l = { { id, k = { [efeito] = valor } } }.
-- Os efeitos entram na conta do Path of Building como opções dele, durante a conta, e saem depois.
local ENTRA = {
  -- [efeito] = { de quem, nome no Path of Building, tipo, sinal }
  dano = { "ini", "Damage", "INC" }, critico = { "ini", "CritChance", "INC" }, danoCritico = { "ini", "CritMultiplier", "BASE" }, precisao = { "ini", "Accuracy", "INC" },
  resistencia = { "ini", "ElementalResist", "BASE" }, maldicao = { "ini", "CurseEffectOnSelf", "MORE", -1 }, criticoSofrido = { "ini", "SelfCritMultiplier", "INC", -1 },
  recarga = { "eu", "CooldownRecovery", "MORE", -1 },
}
local EXTRA = { fogo = "Fire", frio = "Cold", raio = "Lightning", caos = "Chaos" }
local function noMapa(l, gi, modo)
  local cfg = build.configTab
  local eu, ini, inp, ph = cfg.modList, cfg.enemyModList, cfg.input, cfg.placeholder or {}
  local e0, i0, volta = #eu, #ini, {}
  local function por(lado, nome, tipo, v) (lado == "eu" and eu or ini):NewMod(nome, tipo, v, "Waystone") end
  -- o golpe do inimigo do cenário, antes de qualquer efeito
  local golpe = 0
  for _, t in ipairs(TIPOS) do golpe = golpe + n(tonumber(inp["enemy" .. t .. "Damage"]) or tonumber(ph["enemy" .. t .. "Damage"])) end
  local ok, r = pcall(function()
    for _, x in ipairs(l) do for k, v in pairs(x.k) do
      local m = ENTRA[k]
      if m then por(m[1], m[2], m[3], v * (m[4] or 1))
      -- o Path of Building só aplica "dano como extra" do inimigo à parte física; no mapa ele vale para o golpe inteiro
      elseif EXTRA[k] then por("ini", EXTRA[k] .. "Min", "BASE", golpe * v / 100); por("ini", EXTRA[k] .. "Max", "BASE", golpe * v / 100)
      elseif k == "penetra" then for _, t in ipairs({ "Fire", "Cold", "Lightning" }) do
        local c = "enemy" .. t .. "Pen"
        volta[#volta + 1] = { c, inp[c] }; inp[c] = n(tonumber(inp[c]) or tonumber(ph[c])) + v
      end
      elseif k == "maximo" then for _, t in ipairs({ "Fire", "Cold", "Lightning", "Chaos" }) do por("eu", t .. "ResistMax", "BASE", -v) end
      elseif k == "recupera" then por("eu", "LifeRecoveryRate", "MORE", -v); por("eu", "EnergyShieldRecoveryRate", "MORE", -v)
      end
    end end
    return passa({ mainSocketGroup = gi }, false, modo)
  end)
  for i = #eu, e0 + 1, -1 do eu[i] = nil end
  for i = #ini, i0 + 1, -1 do ini[i] = nil end
  for i = #volta, 1, -1 do inp[volta[i][1]] = volta[i][2] end
  if not ok then error(r, 0) end
  return r
end
function F.mapa(a)
  local gi = grupoDe(a.skill)
  local A = antes(gi)
  local function curto(r)
    local f = r.ficha
    return { golpes = r.golpes, dps = r.dps, regen = f.LifeRegenRecovery, recarga = r.recarga, resist = { f.FireResist, f.ColdResist, f.LightningResist, f.ChaosResist } }
  end
  local r = { antes = curto(A), cada = {} }
  r.antes.vida, r.antes.escudo, r.antes.armadura, r.antes.evasao = A.ficha.Life, A.ficha.EnergyShield, A.ficha.Armour, A.ficha.Evasion
  r.antes.soma = { A.ficha.FireResistTotal, A.ficha.ColdResistTotal, A.ficha.LightningResistTotal, A.ficha.ChaosResistTotal }
  for _, x in ipairs(a.l or {}) do
    if next(x.k or {}) then local q = curto(noMapa({ x }, gi, A.modo)); q.id = x.id; r.cada[#r.cada + 1] = q end
  end
  r.todos = curto(noMapa(a.l or {}, gi, A.modo))
  return r
end

-- Tudo que ninguém calcula, na árvore, nas peças, nos únicos e nas gemas. Só para quem desenvolve: `ferramentas/falta.mjs`.
function F.falta()
  local r = { passiva = {}, unico = {}, atributo = {}, gema = {} }
  local function por(k, t, onde) t = t:gsub("%s+", " "); r[k][t] = r[k][t] or {}; r[k][t][#r[k][t] + 1] = onde or "" end
  for _, no in pairs(build.spec.tree.nodes) do for i, m in ipairs(no.mods or {}) do if (m.extra or not m.list) and no.sd and no.sd[i] then por("passiva", no.sd[i], no.dn) end end end
  for _, u in pairs(__mainObject__.main.uniqueDB.list) do
    for _, g in ipairs({ u.implicitModLines or {}, u.explicitModLines or {} }) do for _, m in ipairs(g) do if m.extra then por("unico", m.line, u.title) end end end
  end
  for _, lista in pairs(data.itemMods) do for id, m in pairs(type(lista) == "table" and lista or {}) do for _, l in ipairs(type(m) == "table" and m or {}) do
    if type(l) == "string" then local ls, x = modLib.parseMod((l:gsub("%((%-?[%d%.]+)%-%-?[%d%.]+%)", "%1"))); if not ls or x then por("atributo", molde(l), tostring(id)) end end
  end end end
  for _, g in pairs(data.skills) do for _, s in ipairs(g.statSets or {}) do
    local nome = g.name .. (g.support and " [suporte]" or "")
    local function ve(k) if k and not (s.statMap and rawget(s.statMap, k)) and not data.skillStatMap[k] then por("gema", k, nome) end end
    for _, k in ipairs(s.stats or {}) do ve(k) end
    for _, k in ipairs(s.constantStats or {}) do ve(k[1]) end
    for _, k in ipairs(g.qualityStats or {}) do for _, q in ipairs(type(k[1]) == "table" and k or { k }) do ve(q[1]) end end
  end end
  return r
end

function CHAMA(op, args)
  local f = F[op]
  if not f then return J.encode({ erro = "operação desconhecida: " .. op }) end
  local ok, r = xpcall(function() return f(args ~= "" and J.decode(args) or {}) end, function(e) return type(e) == "string" and (#e < 12 and e or debug.traceback(e, 2)) or tostring(e) end)
  if ok then return J.encode({ ok = r }) end
  return J.encode({ erro = r })
end
