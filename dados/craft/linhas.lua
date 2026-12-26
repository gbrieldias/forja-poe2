-- Leitura de linhas de atributo e nomes em português, usados pela tela de Craft.
local function chave(s) -- a linha sem os números, para casar o item com a tabela de modificadores
	return (s:lower():gsub("%b{}", ""):gsub("%([%d%.%-]+%-[%d%.%-]+%)", "#"):gsub("%d+%.?%d*", "#"):gsub("##+", "#"):gsub("%([^#%)]*%)", ""):gsub("[%+%-]#", "#"):gsub("%s+", " "):gsub("^%s", ""):gsub("%s$", ""))
end
local function valorDe(s) -- "Adds 3 to 9" vale a média, como no site
	s = s:gsub("%b{}", "")
	local a, b = s:match("(%-?%d+%.?%d*) to (%-?%d+%.?%d*)")
	if a then return (tonumber(a) + tonumber(b)) / 2 end
	return tonumber(s:match("%-?%d+%.?%d*"))
end
local GRUPOS = { "Resistências", "Vida e defesa", "Dano", "Atributos", "Outros" }
local PT = {
	["# to maximum energy shield"] = "Energy shield", ["#% increased maximum energy shield"] = "Energy shield máximo aumentado", ["#% increased energy shield"] = "Energy shield da peça aumentado",
	["# to spirit"] = "Spirit", ["# to evasion rating"] = "Evasão", ["# to armour"] = "Armadura", ["# to accuracy rating"] = "Precisão", ["#% to all elemental resistances"] = "Todas as resistências elementais",
	["# to all attributes"] = "Todos os atributos", ["#% increased chaos damage"] = "Dano de caos", ["#% increased damage with daggers"] = "Dano com daggers", ["#% increased attack speed"] = "Velocidade de ataque", ["#% increased cast speed"] = "Velocidade de conjuração",
	["#% increased critical hit chance"] = "Chance de crítico", ["#% increased critical damage bonus"] = "Dano de crítico", ["#% increased critical hit chance for attacks"] = "Chance de crítico em ataques", ["#% increased critical damage bonus for attack damage"] = "Dano de crítico em ataques",
	["#% increased rarity of items found"] = "Raridade dos itens encontrados", ["#% increased mana regeneration rate"] = "Regeneração de mana", ["#% increased physical damage"] = "Dano físico", ["#% increased evasion rating"] = "Evasão aumentada", ["#% increased armour"] = "Armadura aumentada",
	["# to level of all melee skills"] = "Nível das skills de melee", ["# to level of all skills"] = "Nível de todas as skills", ["# to level of all chaos skills"] = "Nível das skills de caos", ["# life regeneration per second"] = "Regeneração de vida por segundo",
	["#% increased evasion and energy shield"] = "Evasão e energy shield aumentados", ["#% increased armour and energy shield"] = "Armadura e energy shield aumentados", ["#% increased armour and evasion"] = "Armadura e evasão aumentadas", ["#% faster start of energy shield recharge"] = "Recarga de energy shield começa antes",
	["#% increased energy shield recharge rate"] = "Recarga de energy shield", ["leeches #% of physical damage as life"] = "Leech de vida", ["leeches #% of physical damage as mana"] = "Leech de mana", ["adds # to # chaos damage"] = "Dano de caos por golpe", ["adds # to # physical damage"] = "Dano físico por golpe",
	["adds # to # physical damage to attacks"] = "Dano físico por golpe", ["adds # to # fire damage to attacks"] = "Dano de fogo por golpe", ["adds # to # cold damage to attacks"] = "Dano de gelo por golpe", ["adds # to # lightning damage to attacks"] = "Dano de raio por golpe",
	["#% to critical hit chance"] = "Chance de crítico da peça", ["#% to critical damage bonus"] = "Dano de crítico da peça", ["#% increased elemental damage with attacks"] = "Dano elemental em ataques",
}
local function grupoDe(k)
	if k:find("damage reduction", 1, true) then return 2 elseif k:find("damage against", 1, true) or k:find("spell damage", 1, true) then return 3 end
	if k:find("damage taken", 1, true) or k:find("maximum life", 1, true) or k:find("energy shield", 1, true) or k:find("evasion", 1, true) or k:find("armour", 1, true) and not k:find("break", 1, true) or k:find("life regen", 1, true) or k:find("maximum mana", 1, true) or k:find("block", 1, true) or k:find("deflect", 1, true) then return 2 end
	if k:find("resistance", 1, true) and not k:find("penetrat", 1, true) then return 1 end
	if k:find("damage", 1, true) or k:find("critical", 1, true) or k:find("attack speed", 1, true) or k:find("cast speed", 1, true) or k:find("level of all", 1, true) or k:find("accuracy", 1, true) or k:find("penetrat", 1, true) or k:find("skill speed", 1, true) then return 3 end
	if k:find("strength", 1, true) or k:find("dexterity", 1, true) or k:find("intelligence", 1, true) or k:find("attributes", 1, true) then return 4 end
	return 5
end
return { chave = chave, valorDe = valorDe, PT = PT, grupoDe = grupoDe, GRUPOS = GRUPOS }
