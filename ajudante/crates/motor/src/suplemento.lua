-- Efeitos da 1.0 que o Path of Building ainda não lê. Passa antes do leitor de modificadores dele: recebe a linha do jogo e devolve
-- os modificadores, ou nil para ele ler do jeito de sempre.
-- Ambush: ataque usado saindo do Stealth. Gasta toda a Darkness e causa 2% mais dano por ponto dela.
local AMB = { type = "Condition", var = "Ambushing" }
local function m(...) return { modLib.createMod(...) } end
local L = {
  { "^(%d+)%% increased Damage with Ambushing Skills$", function(n) return m("Damage", "INC", tonumber(n), "", ModFlag.Attack, AMB) end },
  { "^(%d+)%% increased Critical Damage Bonus with Ambushing Skills$", function(n) return m("CritMultiplier", "INC", tonumber(n), "", ModFlag.Attack, AMB) end },
  { "^(%d+)%% increased Immobilisation Buildup with Ambushing Skills$", function(n) return m("EnemyImmobilisationBuildup", "INC", tonumber(n), "", ModFlag.Attack, AMB) end },
  { "^%d+%% chance to Wither on Hit for %d+ seconds with Ambushing Dagger Skills$", function() return m("Condition:CanWither", "FLAG", true, "", AMB) end },
  { "^%+(%d+) to Maximum Darkness$", function(n) return m("Multiplier:MaximumDarkness", "BASE", tonumber(n), "") end },
  -- escritas pela própria Forja, pela situação de combate
  { "^Ambushing Attacks deal 2%% more Damage per Darkness, up to (%d+)$", function(n) return m("Damage", "MORE", 2, "", ModFlag.Attack, AMB, { type = "Multiplier", var = "MaximumDarkness", limit = tonumber(n) }) end },
  { "^(.+) does not reach this enemy$", function(n) return m("CurseEffect", "MORE", -100, "", { type = "SkillName", skillName = n }) end },
  { "^You are Ambushing$", function() return m("Condition:Ambushing", "FLAG", true, "") end },
}
return function(linha)
  for _, x in ipairs(L) do local a = linha:match(x[1]); if a then return x[2](a) end end
end
