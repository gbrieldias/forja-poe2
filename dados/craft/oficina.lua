-- Craft: o que a peça tem, o atributo que se quer e os caminhos até ele. As regras e as contas de chance são de craft.lua.
-- M.linhas: H id, nome, raridade, base, item level, base nova (0/1), tem alvo, medindo, prefixos, sufixos   N recado   I recado sobre a peça
-- M id, lado, texto, tier, marca, estado (0 fica, 1 pode sair, 2 não sai)   G título   A id, nome, até, lado, de onde, rende, guia, tem, escolhido
-- T nome, tier pedido, texto do tier, quantos tiers   R nome, variante, base, chance, de onde vem a chance, custo, confiança, falta preço
-- E de onde vêm os pesos   S situação da peça, explicação   V qual (chance, custo ou os dois), receita, chance, tentativas, custo de uma, custo médio, item level, confiança, aviso
-- W receita, chance, tentativas, custo de uma, custo médio, item level: todas as formas daquela situação   L o que dá para travar antes: currency, modificador, lado, custo médio
-- P passo, custo   X risco   O nota   B alternativa   D truque, texto, confiança, serve aqui   F não funciona mais, motivo
local M = {}
local regras, melhores, CRAFT -- craft.lua, melhores.lua e craft.json, lidos quando a aba abre
local ajuda, chave, valorDe, PT, grupoDe, GRUPOS
local pecas = {} -- por lugar: { alvo, nivel, sai = {[id]=true}, nova }
local onde, avulso, rende, sujo, rotas, motivo = nil, nil, nil, true, {}, nil
local MARCA = { fractured = "Fractured", crafted = "Crafted", desecrated = "Desecrated" }
local function limpo(s) return (tostring(s or ""):gsub("[\t\r\n]+", " ")) end

local PASTA = "../../craft/"
function M.usa(h)
	ajuda = h
	local c = dofile(PASTA .. "linhas.lua")
	chave, valorDe, PT, grupoDe, GRUPOS = c.chave, c.valorDe, c.PT, c.grupoDe, c.GRUPOS
end
local function carregar()
	if CRAFT then return end
	local json = require("dkjson")
	local function ler(n) local f = io.open(PASTA .. n, "rb") local s = f:read("*a") f:close() return (json.decode(s)) end
	regras, melhores, CRAFT = dofile(PASTA .. "craft.lua"), dofile(PASTA .. "melhores.lua"), ler("craft.json")
	-- sem as listas no craft.json, as essências saem da tabela do Path of Building; as que dão um atributo sorteado ficam de fora
	local tem = {} for _, m in ipairs(CRAFT.metodos) do tem[m.nome] = true end
	local l = {} for _, e in pairs(data.essences or {}) do if not tem[e.name] then l[#l + 1] = e end end
	table.sort(l, function(a, b) return a.name < b.name end)
	for _, e in ipairs(l) do
		local mods, classes = {}, {}
		for c, id in pairs(e.mods or {}) do local m = data.itemMods.Item[id]
			if m and m.group and (m.type == "Prefix" or m.type == "Suffix") and not id:find("^EssenceDisplay") then c = CRAFT.apelidos[c] or c classes[#classes + 1] = c
				mods[c] = { { id = id, grupo = m.group, lado = m.type, nivel = m.level, texto = { m[1], m[2] }, conflita = CRAFT.familias[m.group] or { m.group } } } end end
		table.sort(classes)
		local troca = not (e.name:find("^Lesser Essence of") or e.name:find("^Greater Essence of")) and (e.name:find("^Perfect ") or e.tierLevel == 1) and true or false
		if #classes > 0 then CRAFT.metodos[#CRAFT.metodos + 1] = { id = "pob-" .. e.name:lower():gsub("[^%w]+", "-"), nome = e.name, tipo = troca and "troca" or "essencia", familia = "essencia", raridadeEntra = troca and "RARE" or "MAGIC", raridadeSai = troca and "igual" or "RARE", poe = 1, tira = troca and 1 or 0, classes = classes, mods = mods } CRAFT.doPob = true end
	end
end
local function meu() local k = onde or "" pecas[k] = pecas[k] or { sai = {} } return pecas[k] end
local function item() if onde == "avulso" then return avulso and avulso.item end local s = onde and ajuda.slots()[onde] return s and ajuda.itens()[s.selItemId] end

------------------------------------------------------------------ o que o item tem
local FONTES = { "Item", "Jewel", "Desecrated", "Bloodmarked", "Exclusive" }
local function texto1(m) return m[2] and m[1] .. " / " .. m[2] or m[1] end
local function plano(s) return (s:gsub("\n", " ")) end
local function achar(it, nome, lado, linhas) -- o modificador do motor que deu estas linhas
	local inteira, melhor = chave(plano(table.concat(linhas, " "):gsub(" — .*", ""))), nil
	for q, f in ipairs(FONTES) do
		if not (f == "Jewel" and it.type ~= "Jewel") and not (f == "Item" and it.type == "Jewel") then
			for id, m in pairs(data.itemMods[f] or {}) do
				if type(m) == "table" and m[1] and (not lado or m.type == lado) and (not nome or m.affix == nome) then
					local junto = chave(plano(m[2] and m[1] .. " " .. m[2] or m[1]))
					if junto == inteira then
						local v, a, b = valorDe(linhas[1]), m[1]:match("%((%-?[%d%.]+)%-(%-?[%d%.]+)%)")
						local dentro = not a or v and (m[1]:find("%) to %(") or m[1]:find("%d to %(") or v >= tonumber(a) - .01 and v <= tonumber(b) + .01)
						local p = (it:GetModSpawnWeight(m) > 0 and 4 or 0) + (dentro and 2 or 0) - q * .1
						if (nome or dentro) and (not melhor or p > melhor.p or p == melhor.p and id < melhor.id) then melhor = { p = p, id = id, m = m, f = f } end
					end
				end
			end
		end
	end
	return melhor
end
local lidos = setmetatable({}, { __mode = "k" })
local function ler(it, bruto) -- cada prefixo e sufixo, com o id do motor e a marca (Fractured, Crafted, Desecrated)
	if lidos[it] then return lidos[it] end
	local l = { deduzido = false }
	bruto = (bruto or it.raw or ""):gsub("\r", "")
	if bruto:find("\n{ ") then
		local atual
		for linha in (bruto .. "\n"):gmatch("([^\n]*)\n") do
			local cab = linha:match("^{ (.*)}")
			if cab then
				local lado = cab:match("(%a+) Modifier") if lado ~= "Prefix" and lado ~= "Suffix" then lado = nil end
				atual = lado and { lado = lado, nome = cab:match('"(.-)"'), linhas = {} } or nil
				if atual then for k in pairs(MARCA) do if cab:lower():match("^[^\"]*%f[%a]" .. k) then atual.marca = k end end l[#l + 1] = atual end
			elseif linha:match("^%-%-") then atual = nil
			elseif atual and linha ~= "" then atual.linhas[#atual.linhas + 1] = linha end
		end
	else
		l.deduzido = true
		for _, m in ipairs(it.explicitModLines) do
			local linha = itemLib.applyRange and m.range and itemLib.applyRange(m.line, m.range, m.valueScalar) or m.line
			local x = achar(it, nil, nil, { linha })
			if x then l[#l + 1] = { lado = x.m.type, linhas = { linha }, marca = m.fractured and "fractured" or m.crafted and "crafted" or m.desecrated and "desecrated" or nil, x = x } end
		end
	end
	for _, a in ipairs(l) do
		local x = a.x or achar(it, a.nome, a.lado, a.linhas) or a.nome and achar(it, nil, a.lado, a.linhas)
		a.id, a.m = x and x.id or a.nome .. " " .. table.concat(a.linhas, " "), x and x.m
		a.texto = (table.concat(a.linhas, " "):gsub(" — .*", ""):gsub("%([%d%.%-]+%-[%d%.%-]+%)", ""))
	end
	lidos[it] = l
	return l
end

------------------------------------------------------------------ o que dá para pedir
local daBase = {}
local ONDE = { Item = "", Jewel = "", Desecrated = "Desecrated", Bloodmarked = "Bloodvial" }
local function pedidos(it) -- um por família de modificador, com os tiers do maior para o menor
	if daBase[it.baseName] then return daBase[it.baseName] end
	local por, l = {}, {}
	local garantido = {}
	for _, mt in ipairs(CRAFT.metodos) do for _, x in ipairs(mt.mods and mt.mods[CRAFT.apelidos[it.type] or it.type] or {}) do garantido[x.id] = mt.nome end end
	for _, f in ipairs({ it.type == "Jewel" and "Jewel" or "Item", "Desecrated", "Bloodmarked" }) do
		for id, m in pairs(data.itemMods[f] or {}) do
			local g = garantido[id]
			if type(m) == "table" and m[1] and m.group and (m.type == "Prefix" or m.type == "Suffix") and (it:GetModSpawnWeight(m) > 0 or g) then
				local k = m.group .. "|" .. m.type
				local o = por[k]
				if not o then o = { id = k, grupo = m.group, lado = m.type, tiers = {}, fontes = {} } por[k] = o l[#l + 1] = o end
				o.tiers[#o.tiers + 1] = { id = id, m = m }
				o.fontes[it:GetModSpawnWeight(m) > 0 and ONDE[f] or "Essência ou Alloy"] = true
			end
		end
	end
	for _, o in ipairs(l) do
		table.sort(o.tiers, function(a, b) if a.m.level ~= b.m.level then return a.m.level > b.m.level end return a.id < b.id end)
		local u = {} for _, t in ipairs(o.tiers) do if not u[#u] or u[#u].m.level ~= t.m.level then u[#u + 1] = t end end -- um por nível
		o.tiers = u
		local m = u[1].m
		o.chaves = { chave(plano(m[1])), m[2] and chave(plano(m[2])) }
		local function nome(s) return PT[chave(plano(s))] or limpo(s):gsub("%([%d%.%-]+%-[%d%.%-]+%)", "#"):gsub("%d+%.?%d*", "#"):gsub("[%+%-]#", "#"):gsub("^#%%? to ", ""):gsub("^#%%? (%a+)", function(x) return (x == "increased" or x == "additional") and x or nil end):gsub("^%l", string.upper) end
		local RESIST = { ["#% to fire resistance"] = "Resistência a fogo", ["#% to cold resistance"] = "Resistência a gelo", ["#% to lightning resistance"] = "Resistência a raio", ["#% to chaos resistance"] = "Resistência a caos", ["# to maximum life"] = "Vida", ["# to maximum mana"] = "Mana", ["# to strength"] = "Força", ["# to dexterity"] = "Destreza", ["# to intelligence"] = "Inteligência", ["#% increased movement speed"] = "Velocidade de movimento" }
		o.nome = (RESIST[o.chaves[1]] or nome(m[1])) .. (m[2] and " e " .. (RESIST[o.chaves[2]] or nome(m[2])) or "")
		local fs = {} for f in pairs(o.fontes) do if f ~= "" then fs[#fs + 1] = f end end table.sort(fs)
		o.so = not o.fontes[""] and table.concat(fs, ", ") or "" -- vazio: cai como mod comum
		o.secao = grupoDe(o.chaves[1])
		if o.chaves[1]:find("resistance", 1, true) and o.chaves[1]:find("^#%% to") then o.secao = 1 end
	end
	table.sort(l, function(a, b) return a.nome < b.nome end)
	daBase[it.baseName] = l
	return l
end
local function acharPedido(it, id) for _, o in ipairs(pedidos(it)) do if o.id == id then return o end end end

------------------------------------------------------------------ contas
local function meio(s) -- a linha com o valor do meio da faixa, para somar ao item
	return (s:gsub("%((%-?[%d%.]+)%-(%-?[%d%.]+)%)", function(a, b) a, b = tonumber(a), tonumber(b) local v = (a + b) / 2 return a == math.floor(a) and b == math.floor(b) and ("%d"):format(math.floor(v + .5)) or ("%.1f"):format(v) end))
end
local function nivelPadrao(o, ilvl) -- o terceiro melhor tier que o item level alcança: bom e ainda possível
	local c = {} for _, t in ipairs(o.tiers) do if t.m.level <= ilvl then c[#c + 1] = t.m.level end end
	return c[math.min(#c, 3)] or o.tiers[#o.tiers].m.level
end
local function calcular()
	sujo = false rotas, motivo = {}, nil
	local it = item() if not it then return end
	local p = meu()
	local o = p.alvo and acharPedido(it, p.alvo) if not o then return end
	local ilvl = it.itemLevel or 82
	p.nivel = p.nivel or nivelPadrao(o, ilvl)
	local x = { classe = it.type, tags = it.base.tags, raridade = "NORMAL", ilvl = math.max(ilvl, 82), prefixos = {}, sufixos = {} }
	if not p.nova then
		x.raridade, x.ilvl, x.corrompido, x.travado, x.descartar = it.rarity, ilvl, it.corrupted or it.mirrored or it.sanctified or false, {}, p.sai
		for _, a in ipairs(ler(it, ajuda.texto(onde) or avulso and avulso.texto)) do
			table.insert(a.lado == "Prefix" and x.prefixos or x.sufixos, a.id)
			if a.marca == "fractured" then x.travado[a.id] = true elseif a.marca == "crafted" then x.criado = a.id elseif a.marca == "desecrated" then x.desecrado = a.id end
		end
	end
	rotas, motivo = regras.rotas(CRAFT, x, { grupo = o.grupo, lado = o.lado, nivel = p.nivel }, { mods = data.itemMods, preco = ajuda.preco })
	if p.nova then for _, r in ipairs(rotas) do r.base = "nova" end end
end
------------------------------------------------------------------ do zero e por situação da peça
local todas
function M.bases() -- uma base para cada conjunto de modificadores que pode cair: as outras do mesmo tipo dão a mesma conta
	if todas then return todas end
	carregar()
	local tem, usa = { Jewel = true }, {}
	for _, m in ipairs(CRAFT.metodos) do if m.tipo == "osso" then for _, c in ipairs(m.classes or {}) do tem[c] = true end end end
	for _, f in ipairs({ "Item", "Jewel", "Desecrated", "Bloodmarked" }) do for _, m in pairs(data.itemMods[f] or {}) do for _, k in ipairs(type(m) == "table" and m.weightKey or {}) do usa[k] = true end end end
	local por, l, rotulos = {}, {}, {}
	for _, b in pairs(data.itemBases) do
		local nome, cl = b.name, CRAFT.apelidos[b.type] or b.type
		if nome and tem[cl] and not b.hidden and b.tags and (cl == "Jewel" or not b.tags.not_for_sale) then
			local t = {} for k in pairs(b.tags) do if usa[k] then t[#t + 1] = k end end table.sort(t)
			local k, nv = cl .. "|" .. (b.subType or "") .. "|" .. table.concat(t, ","), b.req and b.req.level or 0
			local g = por[k] if not g then g = { tipo = cl, sub = b.subType or "", n = 0, nv = -1 } por[k] = g l[#l + 1] = g end
			g.n = g.n + 1 if nome:find("^Rune%a+ed ") then nv = -.5 end
			if nv > g.nv or nv == g.nv and nome < g.nome then g.nv, g.nome = nv, nome end
		end
	end
	for _, g in ipairs(l) do local k = g.tipo .. "|" .. g.sub rotulos[k] = (rotulos[k] or 0) + 1 end
	for _, g in ipairs(l) do g.unico = rotulos[g.tipo .. "|" .. g.sub] == 1 end
	table.sort(l, function(a, b) if a.tipo ~= b.tipo then return a.tipo < b.tipo end if a.sub ~= b.sub then return a.sub < b.sub end return a.nome < b.nome end)
	todas = l
	return l
end
local SITUACOES = {
	{ "base", "Peça nova, do zero", "Use bases Normal e recomece a cada erro. É onde um modificador raro costuma sair mais barato: comece por ele." },
	{ "trava", "Travar este atributo com Fracturing Orb", "Um modificador Fractured nunca mais sai: depois dele, o resto da peça pode ser refeito à vontade. Cada tentativa gasta uma base." },
	{ "aposta", "Apostar com Chaos, com outro modificador travado", "Garanta outro atributo com uma Essence, trave-o com Fracturing Orb (1 em 4) e repita Chaos até sair o que você quer. O travado fica." },
	{ "livre", "Apostar com Chaos numa Rare sem nada bom", "Repita até sair. Qualquer modificador da peça pode sumir a cada uso." },
	{ "solto", "Só um modificador pode sair", "O resto da peça está vazio ou Fractured, então só o erro sai. Repita até acertar." },
	{ "vazio", "Lado do atributo sem nada a proteger", "O outro lado já está bom. O erro sai com Orb of Annulment e o omen desse lado." },
	{ "travado", "Os outros dois desse lado estão Fractured", "O erro sai com um Alloy ou uma Essence barata, sem Omen of Light.", "O outro desse lado está Fractured" },
	{ "ultimo", "Último modificador, com cinco bons soltos", "É a situação mais cara. Deixe para o fim só o que é garantido ou exclusivo de Desecration.", "Último modificador, com três bons soltos" },
	{ "forja", "Reforge, uma vez por peça", "A marca vira um modificador novo, já Fractured, bom ou ruim. Não há segunda tentativa na mesma peça." },
}
local function porSituacao(it, o, nivel) -- a de maior chance e a de menor custo médio, em cada estado em que a peça pode estar
	local base, alvo, h = { classe = it.type, tags = it.base.tags }, { grupo = o.grupo, lado = o.lado, nivel = nivel }, { mods = data.itemMods, preco = ajuda.preco }
	local R = melhores.calcular(CRAFT, base, alvo, h)
	return melhores.resumo(R), R, melhores.travas(CRAFT, base, h, alvo)
end
function M.falta() return onde and item() and item().rarity ~= "UNIQUE" and rende == nil and onde ~= "avulso" and true or false end
function M.medir() -- quanto cada atributo, no melhor tier que a peça alcança, soma à peça de hoje
	local it = item()
	if not it or rende or onde == "avulso" or it.rarity == "UNIQUE" then return end
	carregar()
	local bruto, r = it:BuildRaw(), {}
	local igual = ajuda.lerItem(bruto) if not igual then rende = r return end
	local _, _, d0, e0 = ajuda.comPeca(onde, igual)
	for _, o in ipairs(pedidos(it)) do
		local t for _, x in ipairs(o.tiers) do if not t and x.m.level <= math.max(it.itemLevel or 82, 82) then t = x end end
		if t then
			
			local novo = ajuda.lerItem(bruto .. "\n" .. meio(t.m[1]) .. (t.m[2] and "\n" .. meio(t.m[2]) or ""))
			if novo then local ok, _, _, d, e = pcall(ajuda.comPeca, onde, novo) if ok then r[o.id] = { d - d0, e - e0 } end end
		end
	end
	rende = r
end
function M.mudou() rende, sujo = nil, true end

------------------------------------------------------------------ comandos
-- Cada pedido traz o que a pessoa escolheu: nada fica guardado aqui, só o que já foi medido.
function M.abrir(a, medido)
	carregar()
	onde, sujo, rende, avulso = a.slot or "avulso", true, medido, nil
	if a.raw then avulso = { item = ajuda.lerItem(a.raw), texto = a.raw } if not avulso.item then error("BASE", 0) end onde = "avulso" end
	local sai = {} for _, id in ipairs(a.sai or {}) do sai[id] = true end
	pecas = { [onde] = { alvo = a.alvo, nivel = a.nivel, sai = sai, nova = a.nova } }
	local it, p = item(), pecas[onde]
	if not it then return end
	if p.alvo and not acharPedido(it, p.alvo) then p.alvo = nil end
	local o = p.alvo and acharPedido(it, p.alvo)
	if o and a.passo then -- um tier a mais ou a menos
		local i = 1 for k, t in ipairs(o.tiers) do if t.m.level >= (p.nivel or nivelPadrao(o, it.itemLevel or 82)) then i = k end end
		p.nivel = o.tiers[math.max(1, math.min(#o.tiers, i + a.passo))].m.level
	end
	return it
end
function M.medido() M.medir() return rende end
function M.nivel() return pecas[onde].nivel end

------------------------------------------------------------------ para a tela
local CONF = { jogo = "confirmado no jogo", simulador = "visto em simulador", guia = "dito em guias", relato = "relato de jogadores" }
local function pcento(c) if c >= .995 then return "100%" elseif c >= .1 then return ("%.0f%%"):format(c * 100) elseif c >= .01 then return (("%.1f%%"):format(c * 100):gsub("%.", ",")) end return ("1 em %d"):format(math.floor(1 / c + .5)) end
function M.linhas()
	local it = item()
	if not it then return "" end
	local t, p, uni = {}, meu(), it.rarity == "UNIQUE"
	local mods = ler(it, ajuda.texto(onde) or avulso and avulso.texto)
	local preso = it.corrupted or it.mirrored or it.sanctified
	if (preso or uni) and not p.nova then p.nova = true sujo = true end
	if sujo then calcular() end
	local n = { Prefix = 0, Suffix = 0 } for _, a in ipairs(mods) do n[a.lado] = n[a.lado] + 1 end
	local max = it.type == "Jewel" and 2 or it.rarity == "MAGIC" and 1 or 3
	t[1] = table.concat({ "H", onde, it.title or it.name, it.rarity, it.baseName, it.itemLevel or "", p.nova and 1 or 0, p.alvo and 1 or 0, M.falta() and 1 or 0, n.Prefix .. " de " .. max, n.Suffix .. " de " .. max }, "\t")
	if uni then t[#t + 1] = "I\tItem único não aceita estes crafts. Os caminhos são para uma peça nova com a mesma base."
	elseif preso then t[#t + 1] = "I\tEsta peça está " .. (it.corrupted and "corrompida" or it.mirrored and "espelhada" or "santificada") .. " e não aceita mais craft. Os caminhos são para uma peça nova com a mesma base."
	elseif mods.deduzido and #mods > 0 then t[#t + 1] = "I\tO texto copiado não diz o que é prefixo e o que é sufixo. A Forja deduziu pela tabela do jogo." end
	for _, a in ipairs(mods) do
		local tier = ""
		if a.m then for _, o in ipairs(pedidos(it)) do if o.grupo == a.m.group and o.lado == a.m.type then for k, x in ipairs(o.tiers) do if x.m.level == a.m.level then tier = ("T%d de %d"):format(k, #o.tiers) end end end end end
		t[#t + 1] = table.concat({ "M", limpo(a.id), a.lado == "Prefix" and "Prefixo" or "Sufixo", limpo(a.texto), tier, a.marca and MARCA[a.marca] or "", (a.marca == "fractured" or preso) and 2 or p.sai[a.id] and 1 or 0 }, "\t")
	end
	local guia, tem = ajuda.guia(onde), {}
	for _, a in ipairs(mods) do if a.m then tem[a.m.group .. "|" .. a.lado] = a end end
	local l = {} for i, o in ipairs(pedidos(it)) do
		local g = true for _, k in ipairs(o.chaves) do g = g and guia[k] end
		local r = rende and rende[o.id]
		l[i] = { o = o, guia = g and 1 or 0, r = r, v = r and math.max(r[1], 0) + math.max(r[2], 0) or 0, s = g and 0 or o.secao }
	end
	table.sort(l, function(a, b) if a.s ~= b.s then return a.s < b.s end if math.abs(a.v - b.v) > .01 then return a.v > b.v end return a.o.nome < b.o.nome end)
	local s
	for _, x in ipairs(l) do
		if x.s ~= s then s = x.s t[#t + 1] = "G\t" .. (s == 0 and "O guia pede nesta peça" or GRUPOS[s]) end
		local o, txt = x.o, {}
		if x.r then if math.abs(x.r[1]) >= .05 then txt[1] = "dano " .. ajuda.pct(x.r[1]) end if math.abs(x.r[2]) >= .05 then txt[#txt + 1] = "vida efetiva " .. ajuda.pct(x.r[2]) end if #txt == 0 then txt[1] = "não muda a conta" end end
		t[#t + 1] = table.concat({ "A", o.id, o.nome, limpo(texto1(o.tiers[1].m)), o.lado == "Prefix" and "prefixo" or "sufixo", o.so, table.concat(txt, ", "), x.guia, tem[o.id] and 1 or 0, p.alvo == o.id and 1 or 0 }, "\t")
	end
	local o = p.alvo and acharPedido(it, p.alvo)
	local usados = {}
	if o then
		local i = 1 for k, x in ipairs(o.tiers) do if x.m.level >= p.nivel then i = k end end
		t[#t + 1] = table.concat({ "T", o.nome, i, limpo(texto1(o.tiers[i].m)), #o.tiers }, "\t")
		if motivo then t[#t + 1] = "N\t" .. limpo(motivo) end
		for _, r in ipairs(rotas) do
			local falta = r.semPreco and #r.semPreco > 0
			local custo = r.custoMedio and r.chance and r.chance < .995 and "média de " .. ajuda.dinheiro(r.custoMedio) .. " até sair" or r.custo > 0 and (falta and "mais de " or "") .. ajuda.dinheiro(r.custo) .. (r.chance and r.chance < .995 and " por tentativa" or "") or "sem preço"
			t[#t + 1] = table.concat({ "R", limpo(r.nome), limpo(r.variante), r.base == "nova" and "em outra base" or "nesta peça", r.chance and (r.chance >= .995 and r.chanceTipo == "garantido" and "garantido" or pcento(r.chance)) or "?", limpo(r.chanceTipo or "chance não publicada"), custo, CONF[r.confianca] or r.confianca, falta and "Falta o preço de " .. table.concat(r.semPreco, ", ") or "" }, "\t")
			for _, x in ipairs(r.passos) do usados[x.metodo or ""] = true t[#t + 1] = "P\t" .. limpo(x.texto) .. "\t" .. (x.custo and x.custo > 0 and ajuda.dinheiro(x.custo) or "") end
			for _, x in ipairs(r.riscos or {}) do t[#t + 1] = "X\t" .. limpo(x):gsub("^(%d+) em %1 de perder algo que você quer manter", "Perde com certeza o que você quer manter") end
			for _, x in ipairs({ r.nota or false, r.notaErro or false }) do if x then t[#t + 1] = "O\t" .. limpo(x) end end
			for _, x in ipairs(r.alternativas or {}) do t[#t + 1] = "B\t" .. limpo(x.nome) .. ": " .. pcento(x.chance) .. (x.custoMedio and ", média de " .. ajuda.dinheiro(x.custoMedio) or x.custo and x.custo > 0 and ", " .. ajuda.dinheiro(x.custo) .. " por tentativa" or "") end
		end
	end
	if o then
		t[#t + 1] = "E\tO jogo não publica o peso de cada modificador. Aqui todos pesam igual, então um modificador raro sai menos vezes do que a conta diz." .. (CRAFT.doPob and " Alloys, Liquid Emotions e as Essences of Enhancement e of the Infinite não entram na conta." or "")
		local s, R, travas = porSituacao(it, o, p.nivel) local joia = it.type == "Jewel"
		for _, c in ipairs(SITUACOES) do local x = s[c[1]] if x then
			t[#t + 1] = "S\t" .. (joia and c[4] or c[2]) .. "\t" .. c[3]
			local dois = x.barata and x.barata ~= x.chance
			for i, r in ipairs({ x.chance, dois and x.barata or nil }) do
				local certo, avisos = r.p >= .9995, { r.aviso }
				local ref = {} for _, m in ipairs(CRAFT.metodos) do if m.precoRef and not ajuda.preco(m.nome) and r.receita:find(m.nome, 1, true) then ref[#ref + 1] = m.nome end end
				if #ref > 0 then avisos[#avisos + 1] = "Preço de " .. table.concat(ref, ", ") .. " em " .. CRAFT.precoRefData .. "." end
				t[#t + 1] = table.concat({ "V", dois and (i == 1 and "Maior chance" or "Menor custo médio") or x.barata and "Maior chance e menor custo" or "Maior chance", limpo(r.receita), certo and "garantido" or pcento(r.p), certo and "" or math.ceil(1 / r.p),
					r.custo and ajuda.dinheiro(r.custo) or "sem preço", not certo and r.medio and ajuda.dinheiro(r.medio) or "", r.ilvl or "", CONF[r.confianca] or r.confianca, limpo(table.concat(avisos, " ")) }, "\t")
			end
			local tudo = melhores.formas(R, c[1])
			if #tudo > (dois and 2 or 1) then for _, r in ipairs(tudo) do local certo = r.p >= .9995
				t[#t + 1] = table.concat({ "W", limpo(r.receita), certo and "garantido" or pcento(r.p), certo and "" or math.ceil(1 / r.p), r.custo and ajuda.dinheiro(r.custo) or "sem preço", not certo and r.medio and ajuda.dinheiro(r.medio) or "", r.ilvl or "" }, "\t") end end
			if c[1] == "aposta" then for _, x in ipairs(travas) do t[#t + 1] = table.concat({ "L", x.nome, limpo(x.texto), x.lado == "Prefix" and "prefixo" or "sufixo", x.custo and ajuda.dinheiro(x.custo) or "sem preço" }, "\t") end end
		end end
		t[#t + 1] = "S\tApostas sem chance publicada\tVaal Orb corrompe a peça e pode trocar modificadores: use só no que você aceita perder. Omen of Sanctification multiplica cada valor por 78% a 122% e trava a peça. Hinekora's Lock mostra antes o que a próxima currency fará."
		if joia then t[#t + 1] = "S\tBloodstone of Sevira\tServe em jewel Rare, mas o jogo ainda não publicou que modificador ela dá. Por isso fica fora da conta." end
	end
	local tr = {}
	for k, x in ipairs(CRAFT.truques) do local s, u = false, x.usa and x.usa[1] or "" -- vale o que o truque usa em primeiro lugar, em qualquer dos lados ou lordes
		if u:find("^omen%-lorde") then for m in pairs(usados) do s = s or m:find("^omen%-lorde") end else s = usados[u] or usados[(u:gsub("%-sin%-", "-dex-"))] end
		 tr[k] = { x, s and 1 or 0, k } end
	table.sort(tr, function(a, b) if a[2] ~= b[2] then return a[2] > b[2] end return a[3] < b[3] end)
	for _, x in ipairs(tr) do t[#t + 1] = table.concat({ "D", limpo(x[1].nome), limpo(x[1].texto), CONF[x[1].confianca] or "", x[2] }, "\t") end
	for _, x in ipairs(CRAFT.naoFunciona) do t[#t + 1] = "F\t" .. limpo(x.nome) .. "\t" .. limpo(x.motivo) end
	return table.concat(t, "\n")
end
return M
