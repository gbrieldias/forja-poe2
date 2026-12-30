-- craft.lua: caminhos de craft para chegar em um atributo. LuaJIT 5.1, sem dependências e sem ler arquivo.
-- local craft = require("craft"); local lista, motivo = craft.rotas(CRAFT, item, alvo, h)
--   CRAFT  craft.json já decodificado
--   item   { classe, tags, raridade = "NORMAL"|"MAGIC"|"RARE", ilvl, corrompido, prefixos = {ids}, sufixos = {ids},
--            travado = {[id]=true} (fractured), criado = id (crafted), desecrado = id ou "oculto" (precisa estar também em prefixos/sufixos),
--            descartar = {[id]=true} (o que a pessoa aceita perder; sem isso, tudo é tratado como "manter") }
--   alvo   { grupo, lado = "Prefix"|"Suffix", nivel = nível mínimo do tier }
--   h      { mods = data.itemMods, preco = function(nome) -> divine|nil, pesos = pesos.json[classe] (opcional),
--            chance = function(filtro) -> 0..1|nil (opcional, substitui a conta daqui), runas = function(alvo) -> {{nome,texto}} (opcional) }
-- Chances são sempre estimativas: os pesos reais não são públicos.
local M = {}
local OUTRO = { Prefix = "Suffix", Suffix = "Prefix" }
local LADO = { Prefix = "prefixo", Suffix = "sufixo" }
local JOIA = { Ring = true, Amulet = true }
local FECHADA = { Quiver = true, Belt = true } -- os omens de lorde não são confirmados aqui
local FONTES = { "Item", "Jewel", "Desecrated", "Bloodmarked", "Corruption" }
local function tabela(item, h) return item.classe == "Jewel" and h.mods.Jewel or h.mods.Item end

local function acharMod(h, id)
	for _, f in ipairs(FONTES) do local m = h.mods[f] and h.mods[f][id] if m then return m, f end end
end
-- mods da mesma família não convivem no item; fam é craft.familias
local function familias(grupo, fam) return fam[grupo] or { grupo } end
local function bate(grupo, fam, fora)
	for _, f in ipairs(familias(grupo, fam)) do if fora[f] then return fora[f] end end
end
function M.peso(mod, tags)
	for i, k in ipairs(mod.weightKey or {}) do if tags[k] then return mod.weightVal[i] or 0 end end
	return 0
end
local function linhaMod(m) return m and m[1] and (m[2] and m[1] .. " / " .. m[2] or m[1]) or "?" end

local function pesoComunidade(h, id, tags)
	local p = h.pesos and h.pesos[id]
	if type(p) == "table" then
		for t, v in pairs(p) do if tags[t] then return v end end
		return h.pesoPadrao or 1000
	end
	return p or h.pesos and (h.pesoPadrao or 1000) or 1
end

-- Todos os mods que podem cair: f = { lados = {Prefix=true}, nivelMin, fora = {[família]=true}, fam = craft.familias, tag, mult }
function M.sorteio(item, h, f)
	local porGrupo, lista, total = {}, {}, 0
	for id, m in pairs(tabela(item, h)) do
		if f.lados[m.type] and (m.level or 1) <= item.ilvl and not bate(m.group, f.fam, f.fora) and M.peso(m, item.tags) > 0 then
			local k = m.type .. m.group
			local t = porGrupo[k] if not t then t = {} porGrupo[k] = t end
			t[#t + 1] = { id = id, m = m }
		end
	end
	local min = f.nivelMin or 0
	for _, t in pairs(porGrupo) do
		local passa, melhor = false, nil
		for _, x in ipairs(t) do
			if x.m.level >= min then passa = true end
			if not melhor or x.m.level > melhor.m.level then melhor = x end
		end
		for _, x in ipairs(t) do
			if x.m.level >= min or not passa and x == melhor then -- família toda abaixo do mínimo: fica o melhor tier dela
				local p = pesoComunidade(h, x.id, item.tags)
				if f.tag then for _, g in ipairs(x.m.modTags or {}) do if f.tag[g] then p = p * (f.mult or 5) break end end end
				x.p = p lista[#lista + 1] = x total = total + p
			end
		end
	end
	return lista, total
end
local function chance(item, alvo, h, f)
	if h.chance then
		return h.chance({ lados = f.lados, nivelMin = f.nivelMin, fora = f.fora, tag = f.tag, mult = f.mult, grupo = alvo.grupo, lado = alvo.lado, nivelAlvo = alvo.nivel }) or 0
	end
	local lista, total = M.sorteio(item, h, f)
	local s, noLado = 0, 0
	for _, x in ipairs(lista) do
		if x.m.type == alvo.lado then noLado = noLado + x.p end
		if x.m.group == alvo.grupo and x.m.type == alvo.lado and x.m.level >= alvo.nivel then s = s + x.p end
	end
	return total > 0 and s / total or 0, total > 0 and noLado / total or 0
end

local function estado(item, alvo, h, fam)
	local e = { Prefix = {}, Suffix = {}, max = item.raridade == "MAGIC" and 1 or item.classe == "Jewel" and 2 or 3, fam = {} }
	for lado, ids in pairs({ Prefix = item.prefixos or {}, Suffix = item.sufixos or {} }) do
		for _, id in ipairs(ids) do
			local m = acharMod(h, id)
			local x = { id = id, m = m, lado = lado, trava = item.travado and item.travado[id] or false, nome = m and linhaMod(m) or id }
			x.lixo = not x.trava and ((item.descartar and item.descartar[id]) or m and m.group == alvo.grupo and m.type == alvo.lado and m.level < alvo.nivel) and true or false
			if m and m.group == alvo.grupo and m.type == alvo.lado then e.atual = x end
			table.insert(e[lado], x)
			if m then for _, f in ipairs(familias(m.group, fam)) do e.fam[f] = x end end
		end
	end
	return e
end
local function soltos(l) local t = {} for _, x in ipairs(l) do if not x.trava then t[#t + 1] = x end end return t end
local function juntar(a, b) local t = {} for _, x in ipairs(a) do t[#t + 1] = x end for _, x in ipairs(b) do t[#t + 1] = x end return t end
-- chance de sair só o que pode sair, e o que está em risco
local function saida(cand)
	local ok, risco = 0, {}
	for _, x in ipairs(cand) do if x.lixo then ok = ok + 1 else risco[#risco + 1] = x.nome end end
	return #cand > 0 and ok / #cand or 0, risco
end
local function famSem(e, tirado) -- famílias que seguem no item depois de sair `tirado`
	local g = {} for k, x in pairs(e.fam) do if x ~= tirado then g[k] = true end end return g
end
local function soma(...) local t = 0 for i = 1, select("#", ...) do t = t + (select(i, ...) or 0) end return t end
local function temClasse(m, c) if not m.classes then return true end for _, x in ipairs(m.classes) do if x == c then return true end end end

function M.rotas(craft, item, alvo, h)
	if item.corrompido then return {}, "Item corrompido: o craft normal não funciona mais nele." end
	local fam = craft.familias or {}
	local cl = craft.apelidos and craft.apelidos[item.classe]
	if cl then item = setmetatable({ classe = cl }, { __index = item }) end
	alvo = { grupo = alvo.grupo, lado = alvo.lado, nivel = alvo.nivel or 1 }
	-- mesmo texto em outra fonte (ex.: +1 Shade Limit comum, nível 55, e Desecrated, nível 65) serve igual
	local textos, nivel = {}, alvo.nivel
	for _, f in ipairs(FONTES) do if f ~= "Corruption" then for _, m in pairs(h.mods[f] or {}) do if m.group == alvo.grupo and m.type == alvo.lado and m.level >= nivel then textos[linhaMod(m)] = true end end end end
	for _, m in pairs(tabela(item, h)) do if m.group == alvo.grupo and m.type == alvo.lado and m.level < alvo.nivel and textos[linhaMod(m)] then alvo.nivel = m.level end end
	local met, rotas, e = {}, {}, estado(item, alvo, h, fam)
	for _, m in ipairs(craft.metodos) do met[m.id] = m end
	local T, O = alvo.lado, OUTRO[alvo.lado]
	local travado = next(item.travado or {}) ~= nil
	local estimativa = (h.pesos or h.chance) and "estimativa com pesos da comunidade" or "estimativa com pesos iguais"

	local function custo(id) local m = met[id] return h.preco and h.preco(m.nome) or m.precoRef end
	local function passo(r, id, texto, n)
		local c = custo(id)
		r.passos[#r.passos + 1] = { metodo = id, texto = texto, custo = c and c * (n or 1) }
		if c then r.custo = r.custo + c * (n or 1) else r.semPreco[#r.semPreco + 1] = met[id].nome end
	end
	local function nova(id, nome, confianca) return { id = id, nome = nome, passos = {}, custo = 0, semPreco = {}, riscos = {}, confianca = confianca, base = "mesma" } end
	local function pronta(r) -- fecha a rota
		if #r.semPreco > 0 then r.custoMedio, r.custoParcial = nil, true end
		if r.chance and r.chance <= 0 then return end
		if r.chance then r.chanceTipo = r.chance >= 1 and "garantido" or r.tipo or estimativa end
		rotas[#rotas + 1] = r
		return r
	end
	local function perde(r, risco, n)
		if #risco > 0 then r.riscos[#r.riscos + 1] = ("%d em %d de perder algo que você quer manter: %s"):format(#risco, n, table.concat(risco, "; ")) r.perde = #risco / n end
	end
	local function melhorDe(l) -- menor custo por acerto; o resto vira alternativa
		table.sort(l, function(a, b)
			if (a.perde or 0) ~= (b.perde or 0) then return (a.perde or 0) < (b.perde or 0) end
			local x, y = a.custoMedio or a.custo / a.chance, b.custoMedio or b.custo / b.chance
			if x ~= y then return x < y end return a.chance > b.chance end)
		local r = l[1]
		if not r then return end
		if #l > 1 then r.alternativas = {} for i = 2, math.min(#l, 4) do local a = l[i] r.alternativas[#r.alternativas + 1] = { nome = a.variante, chance = a.chance, custo = a.custo, custoMedio = a.custoMedio } end end
		return r
	end

	-- já tem
	if e.atual and e.atual.m.level >= alvo.nivel then
		local r = nova("valor", "Você já tem este atributo: melhorar o número", "jogo")
		if e.atual.trava then r.riscos[1] = "Este mod está Fractured: o Divine não muda o valor dele [guia]."
		else passo(r, "divine", "Divine Orb: rola de novo o valor dentro da faixa do tier. Mexe em todos os outros mods também.") end
		if #r.passos > 0 then rotas[1] = r end
		return rotas, "O item já tem este atributo no tier pedido."
	end
	if e.atual and e.atual.trava then return {}, "O item tem este atributo em um tier menor e Fractured. Ele não sai mais: é preciso outra base." end

	local normal = false
	for _, m in pairs(tabela(item, h)) do if m.group == alvo.grupo and m.type == T and m.level >= alvo.nivel and m.level <= item.ilvl and M.peso(m, item.tags) > 0 then normal = true break end end
	local raro, magico = item.raridade == "RARE", item.raridade == "MAGIC"
	local livreT, livreO = e.max - #e[T], e.max - #e[O]
	local function serve(x) -- mod garantido que atende o alvo
		local m = acharMod(h, x.id) if not m then return end
		if x.tags then local ok for _, t in ipairs(x.tags) do ok = ok or item.tags[t] end if not ok then return end end
		return m.group == alvo.grupo and m.type == T and m.level >= alvo.nivel and (not x.porBase or M.peso(m, item.tags) > 0) and m
	end
	local function conflito(m, x)
		local c = bate(m.group, fam, e.fam) if c then return c end
		for _, f in ipairs(x.conflita or {}) do if e.fam[f] then return e.fam[f] end end
	end

	-- 1. essências comuns (Magic -> Rare)
	for _, mt in ipairs(craft.metodos) do
		if mt.tipo == "essencia" and mt.mods[item.classe] then
			for _, x in ipairs(mt.mods[item.classe]) do
				local m = serve(x)
				if m then
					local aqui = magico and not conflito(m, x)
					local r = nova("essencia", mt.nome, "jogo") r.base = (aqui or item.raridade == "NORMAL") and "mesma" or "nova"
					if not aqui then passo(r, "transmutation", (item.raridade == "NORMAL" and "" or "Em uma base Normal nova, ") .. "Orb of Transmutation (vira Magic). Se cair o mesmo atributo, comece outra base.") end
					passo(r, mt.id, mt.nome .. ": o item vira Rare com " .. linhaMod(m))
					r.chance = x.chance or 1 r.tipo = "um dos três atributos, ao acaso"
					if r.chance == 1 then r.custoMedio = r.custo else r.custoMedio = r.custo / r.chance end
					r.riscos[1] = "Ocupa a única vaga de mod Crafted: depois não entra Perfect Essence nem Alloy."
					pronta(r)
				end
			end
		end
	end

	-- 2. Perfect Essence, essência especial e Alloy (Rare: tira 1, põe o garantido)
	for _, mt in ipairs(craft.metodos) do
		if mt.tipo == "troca" and mt.mods[item.classe] then
			for _, x in ipairs(mt.mods[item.classe]) do
				local m = serve(x)
				if m then
					local r = nova("troca", mt.nome, "jogo")
					if m.level > item.ilvl then r.riscos[#r.riscos + 1] = "O mod pede item level " .. m.level .. " e a base tem " .. item.ilvl .. ". Não confirmamos se funciona." end
					local choque = raro and conflito(m, x)
					if raro and not choque and not item.criado then
						local op = {}
						if livreT <= 0 then op[1] = { c = soltos(e[T]) }
						else
							op[1] = { c = juntar(soltos(e[T]), soltos(e[O])) }
							op[2] = { c = soltos(e[T]), omen = T } op[3] = { c = soltos(e[O]), omen = O }
						end
						local melhor
						for _, o in ipairs(op) do
							if #o.c > 0 then
								o.p, o.risco = saida(o.c)
								o.custo = o.omen and custo(o.omen == "Prefix" and "omen-sin-crystallisation" or "omen-dex-crystallisation") or 0
								if not melhor or o.p > melhor.p or o.p == melhor.p and o.custo < melhor.custo then melhor = o end
							end
						end
						if melhor then
							if melhor.omen then local id = melhor.omen == "Prefix" and "omen-sin-crystallisation" or "omen-dex-crystallisation" passo(r, id, "Ative " .. met[id].nome .. ": só pode sair " .. LADO[melhor.omen] .. ".")
							elseif livreT <= 0 then r.nota = "Com os 3 " .. LADO[T] .. "s cheios, o que sai é sempre um " .. LADO[T] .. " [simulador]." end
							passo(r, mt.id, mt.nome .. ": tira um mod e põe " .. linhaMod(m))
							perde(r, melhor.risco, #melhor.c)
							r.chance = 1 if not r.perde then r.custoMedio = r.custo end
							pronta(r)
						end
					else
						r.base = (item.raridade == "NORMAL" or magico and not conflito(m, x) and not item.criado) and "mesma" or "nova"
						if not magico or r.base == "nova" then passo(r, "transmutation", (r.base == "nova" and "Em uma base nova, " or "") .. "Orb of Transmutation (vira Magic).") end
						passo(r, "regal", "Regal Orb (vira Rare).")
						passo(r, mt.id, mt.nome .. ": tira um mod e põe " .. linhaMod(m))
						if raro and item.criado then r.riscos[#r.riscos + 1] = "Este item já tem um mod Crafted, por isso a rota usa outra base."
						elseif choque then r.riscos[#r.riscos + 1] = "No item atual a troca é recusada enquanto existir: " .. choque.nome end
						r.chance = 1 r.custoMedio = r.custo pronta(r)
					end
				end
			end
		end
	end

	-- 3. Exalted
	if normal and raro and livreT > 0 and not e.atual then
		local op, limpo = {}, #soltos(e[T]) == 0
		for _, g in ipairs({ "exalted", "greater-exalted", "perfect-exalted" }) do
			local min = met[g].nivelMin or 0
			if item.ilvl >= min then
				local fora = famSem(e)
				for _, dois in ipairs({ false, true }) do
					if not dois or livreT >= 2 then
						local r = nova("exalted", "Exalted Orb com o lado escolhido", "jogo")
						r.variante = met[g].nome .. (dois and " + Omen of Greater Exaltation" or "")
						if dois then passo(r, "omen-greater-exaltation", "Ative Omen of Greater Exaltation (entram 2 mods).") end
						if livreO > 0 then local id = T == "Prefix" and "omen-sin-exaltation" or "omen-dex-exaltation" passo(r, id, "Ative " .. met[id].nome .. " (só entra " .. LADO[T] .. ").") end
						passo(r, g, met[g].nome .. (min > 0 and " (mod de nível " .. min .. " ou mais)" or ""))
						local p = chance(item, alvo, h, { lados = { [T] = true }, nivelMin = min, fam = fam, fora = fora })
						r.chance = dois and 1 - (1 - p) ^ 2 or p
						if limpo and not dois then
							local volta = soma(custo("annulment"), #soltos(e[O]) > 0 and custo(T == "Prefix" and "omen-sin-annulment" or "omen-dex-annulment") or 0)
							r.custoMedio = p > 0 and r.custo / p + volta * (1 / p - 1) or nil
							r.nota = "Se errar: Orb of Annulment com o omen do mesmo lado tira só o erro, e tenta de novo."
						else r.nota = "Se errar, o Annulment pode levar outro " .. LADO[T] .. " seu. A média de custo não é calculada." end
						if dois then r.confianca = "guia" end
						if r.chance > 0 then op[#op + 1] = r end
					end
				end
			end
		end
		local r = melhorDe(op) if r then pronta(r) end
		-- catalisador
		if JOIA[item.classe] then
			local alvoMod for _, m in pairs(tabela(item, h)) do if m.group == alvo.grupo and m.type == T and M.peso(m, item.tags) > 0 then alvoMod = m break end end
			for _, c in ipairs(craft.catalisadores or {}) do
				local tags, casa = {}, false
				for _, t in ipairs(c.tags) do tags[t] = true end
				for _, g in ipairs(alvoMod and alvoMod.modTags or {}) do casa = casa or tags[g] end
				if casa then
						local k = nova("catalisador", "Catalisador + Exalted", "simulador")
					k.passos[1] = { metodo = "catalisador", texto = c.nome .. " até 20% de qualidade" }
					passo(k, "omen-catalysing", "Ative Omen of Catalysing Exaltation: gasta a qualidade e deixa esse tipo de mod 5 vezes mais provável.")
					if livreO > 0 then local id = T == "Prefix" and "omen-sin-exaltation" or "omen-dex-exaltation" passo(k, id, "Ative também " .. met[id].nome .. ".") end
					local gr = item.ilvl >= 50 and alvo.nivel >= 50 and "perfect-exalted" or item.ilvl >= 35 and alvo.nivel >= 35 and "greater-exalted" or "exalted"
					passo(k, gr, met[gr].nome)
					k.chance = chance(item, alvo, h, { lados = { [T] = true }, nivelMin = met[gr].nivelMin or 0, fam = fam, fora = famSem(e), tag = tags, mult = 5 })
					k.nota = "O custo não inclui os catalisadores. A qualidade some mesmo se errar."
					pronta(k)
					break
				end
			end
		end
	end

	-- 4. Chaos
	local unico = #soltos(e[T]) + #soltos(e[O]) == 1 -- com um só mod sem Fractured, o Chaos puro sempre tira esse mod
	if normal and raro and (#soltos(e[T]) > 0 or unico and livreT > 0) then
		local s, todos, op = soltos(e[T]), juntar(soltos(e[T]), soltos(e[O])), {}
		local function menor(l) -- o de menor nível, se for um só
			local a, emp for _, x in ipairs(l) do if x.m then if not a or x.m.level < a.m.level then a, emp = x, false elseif x.m.level == a.m.level then emp = true end else return end end
			return not emp and a or nil
		end
		local jeitos = {}
		if #todos == #s then jeitos[1] = { c = s, omens = {} } end
		if #s == 0 then jeitos[1] = { c = todos, omens = {} } elseif not unico then jeitos[#jeitos + 1] = { c = s, omens = { T == "Prefix" and "omen-sin-erasure" or "omen-dex-erasure" } } end
		local w = not unico and menor(todos) if w and w.lado == T then jeitos[#jeitos + 1] = { c = { w }, omens = { "omen-whittling" }, w = true } end
		w = not unico and menor(s) if w then jeitos[#jeitos + 1] = { c = { w }, omens = { "omen-whittling", T == "Prefix" and "omen-sin-erasure" or "omen-dex-erasure" }, w = true } end
		for _, j in ipairs(jeitos) do
			local pj, risco = saida(j.c)
			if pj > 0 and not (e.atual and not j.c[1].lixo) then
				for _, g in ipairs({ "chaos", "greater-chaos", "perfect-chaos" }) do
					local min = met[g].nivelMin or 0
					if item.ilvl >= min then
						local r = nova("chaos", "Chaos Orb controlado", j.w and "simulador" or "jogo")
						local nomes = {}
						for _, id in ipairs(j.omens) do passo(r, id, "Ative " .. met[id].nome .. ".") nomes[#nomes + 1] = met[id].nome end
						passo(r, g, met[g].nome .. ": tira " .. (#j.c == 1 and j.c[1].nome or "um " .. LADO[T]) .. " e põe um mod novo")
						r.variante = met[g].nome .. (#nomes > 0 and " + " .. table.concat(nomes, " + ") or "")
						local tirado for _, x in ipairs(j.c) do if x.lixo then tirado = x end end
						local lados = { [T] = true } if livreO > 0 then lados[O] = true end
						local p = chance(item, alvo, h, { lados = lados, nivelMin = min, fam = fam, fora = famSem(e, tirado) })
						perde(r, risco, #j.c)
						r.chance = p * pj
						local bonsMin if j.w then for _, x in ipairs(#j.omens == 1 and todos or s) do if not x.lixo and x.m and (not bonsMin or x.m.level < bonsMin) then bonsMin = x.m.level end end end
						if unico then r.custoMedio = p > 0 and r.custo / p or nil r.nota = "Pode repetir à vontade: é o único mod sem Fractured, então é sempre ele que sai."
						elseif #s == 1 and livreO <= 0 and not j.w then r.custoMedio = p > 0 and r.custo / p or nil r.nota = "Pode repetir: o erro ocupa o mesmo lugar e é ele que sai na próxima."
						elseif j.w then r.nota = "Whittling tira o mod de menor NÍVEL, não o pior tier. Confira o nível de cada mod antes de cada uso."
							if bonsMin and livreO <= 0 and p > 0 and not h.chance then
								local l, tot = M.sorteio(item, h, { lados = lados, nivelMin = min, fam = fam, fora = famSem(e, tirado) }) local u = 0
								for _, x in ipairs(l) do if x.m.level >= bonsMin and not (x.m.group == alvo.grupo and x.m.level >= alvo.nivel) then u = u + x.p end end
								u = u / tot r.final = p / (p + u)
								r.nota = r.nota .. (" Dá para repetir enquanto o erro tiver nível menor que %d: assim termina certo em %.0f%% das vezes, com %.1f usos em média."):format(bonsMin, r.final * 100, 1 / (p + u))
							end
						end
						if livreO > 0 then r.riscos[#r.riscos + 1] = "Há espaço no outro lado, então o mod novo pode cair como " .. LADO[O] .. "." end
						if r.chance > 0 then op[#op + 1] = r end
					end
				end
			end
		end
		local r = melhorDe(op) if r then pronta(r) end
	end

	-- 5. Desecration
	local ossos = {}
	for _, m in ipairs(craft.metodos) do if m.tipo == "osso" and temClasse(m, item.classe) and item.ilvl <= (m.ilvlMax or 999) and item.ilvl >= (m.nivelMin or 0) then ossos[#ossos + 1] = m end end
	if #ossos > 0 then
		local dAlvo, dLado, doLorde = nil, 0, {}
		for id, m in pairs(h.mods.Desecrated or {}) do
			if m.type == T and M.peso(m, item.tags) > 0 and m.level <= item.ilvl and (not bate(m.group, fam, e.fam) or bate(m.group, fam, e.fam).lixo) then
				local lorde = id:match("Ulaman") or id:match("Amanamu") or id:match("Kurgal") or "?"
				dLado = dLado + 1 doLorde[lorde] = (doLorde[lorde] or 0) + 1
				if m.group == alvo.grupo and m.level >= alvo.nivel then dAlvo = { m = m, lorde = lorde } end
			end
		end
		local limpar = item.desecrado
		local cheio = livreT <= 0 and not (limpar and (acharMod(h, item.desecrado) or {}).type == T)
		local cand = soltos(e[T])
		local pj, risco = 1, {}
		if cheio then pj, risco = saida(cand) end
		local tiraBom -- o Desecrated atual é algo que a pessoa quer manter
		if limpar then for _, x in ipairs(juntar(e.Prefix, e.Suffix)) do if x.id == limpar and not x.lixo then tiraBom = x.nome end end end
		local function montar(osso, eco, exclusivo)
			local r = nova("desecration", exclusivo and "Desecration com o lorde certo" or "Desecration (escolher 1 de 3)", "jogo")
			r.variante = osso.nome .. (eco and " + Omen of Abyssal Echoes" or "")
			if magico then passo(r, "regal", "Regal Orb (a desecration pede item Rare).")
			elseif not raro then passo(r, "alchemy", "Orb of Alchemy (a desecration pede item Rare). Uma essência também serve.") end
			if limpar then passo(r, "omen-light", "Ative Omen of Light.") passo(r, "annulment", "Orb of Annulment: tira só o mod Desecrated atual.") end
			if raro and livreO <= 0 and livreT > 0 then r.nota = "Só há espaço de " .. LADO[T] .. ", então não precisa do Omen of Necromancy."
			else local id = T == "Prefix" and "omen-sin-necromancy" or "omen-dex-necromancy" passo(r, id, "Ative " .. met[id].nome .. " (só " .. LADO[T] .. ").") end
			local p
			if exclusivo then
				local comOmen = item.classe ~= "" and (JOIA[item.classe] or osso.id:find("jawbone")) and not FECHADA[item.classe]
				local n = dLado
				if comOmen and met["omen-lorde-" .. dAlvo.lorde:lower()] then local o = "omen-lorde-" .. dAlvo.lorde:lower() passo(r, o, "Ative " .. met[o].nome .. " (garante um mod de " .. dAlvo.lorde .. ").") n = doLorde[dAlvo.lorde] end
				p = 1 / n r.tipo = ("estimativa: 1 de %d mods possíveis, tratados como iguais"):format(n) r.confianca = "guia"
				if eco then p = 1 - (1 - p) ^ 2 end
			else
				local fora = {} for k, x in pairs(e.fam) do if not x.lixo then fora[k] = true end end
				p = chance(item, alvo, h, { lados = { [T] = true }, nivelMin = osso.nivelMin or 0, fam = fam, fora = fora })
				local n = (dLado > 0 and 2 or 3) * (eco and 2 or 1)
				p = 1 - (1 - p) ^ n
				r.tipo = estimativa .. ", contando " .. (dLado > 0 and 2 or 3) .. " opções comuns por revelação"
			end
			passo(r, osso.id, osso.nome .. (cheio and ": sai um " .. LADO[T] .. " e entra um mod oculto" or ": entra um mod oculto"))
			if eco then passo(r, "omen-echoes", "Ative Omen of Abyssal Echoes antes de revelar (sorteia as 3 opções mais uma vez).") end
			r.passos[#r.passos + 1] = { metodo = "well", texto = "Revele no Well of Souls e escolha 1 de 3.", custo = 0 }
			if cheio then perde(r, risco, #cand) end
			if tiraBom then r.perde = 1 r.riscos[#r.riscos + 1] = "Tira com certeza o mod Desecrated que você já tem: " .. tiraBom end
			r.chance = p
			if p > 0 and pj == 1 and not tiraBom then
				local function resto(l) local k = 0 for _, x in ipairs(soltos(l)) do if x.id ~= item.desecrado and not (cheio and x.lixo and #cand == 1) then k = k + 1 end end return k end
				local lado = T == "Prefix" and "omen-sin-annulment" or "omen-dex-annulment"
				local id = "omen-light" if resto(e[T]) == 0 then id = lado if resto(e[O]) == 0 then id = nil end end
				if id == lado and (custo(lado) or 1e9) >= (custo("omen-light") or 1e9) then id = "omen-light" end
				local volta = soma(id and custo(id), custo("annulment"))
				r.custoMedio = r.custo / p + volta * (1 / p - 1)
				r.notaErro = id == nil and "Se errar: um Orb of Annulment puro tira o mod, porque não há outro sem Fractured. Dá para repetir."
					or ("Se errar: %s + Orb of Annulment tira só esse mod, e dá para repetir."):format(met[id].nome)
			end
			r.riscos[#r.riscos + 1] = "Um mod Desecrated não pode virar Fractured, e só cabe um por item."
			return r
		end
		if not (cheio and #cand == 0) then
			if dAlvo then
				local op = {} for _, o in ipairs(ossos) do for _, eco in ipairs({ false, true }) do op[#op + 1] = montar(o, eco, true) end end
				local r = melhorDe(op) if r then pronta(r) end
			end
			if normal and (raro or magico) and (not e.atual or cheio) then
				local op = {} for _, o in ipairs(ossos) do for _, eco in ipairs({ false, true }) do local r = montar(o, eco, false) if r.chance > 0 then op[#op + 1] = r end end end
				local r = melhorDe(op) if r then pronta(r) end
			end
		end
	end

	-- 6. Forgemark (uma vez por item)
	if not travado and (raro or magico) then
		local lixo = {} for _, x in ipairs(e[T]) do if x.lixo then lixo[#lixo + 1] = x end end
		if normal and #lixo > 0 then
			local op, fora = {}, {} for k, x in pairs(e.fam) do if not (x.lixo and x.lado == T) then fora[k] = true end end
			for _, m in ipairs(craft.metodos) do
				if m.tipo == "forgemark" and temClasse(m, item.classe) and item.ilvl >= (m.nivelMin or 0) and item.ilvl <= (m.ilvlMax or 999) then
					local r = nova("forgemark", "Forgemark no Forgemaster's Bench", "jogo")
					r.variante = m.nome
					for _, x in ipairs(lixo) do passo(r, m.id, m.nome .. " em: " .. x.nome) end
					r.passos[#r.passos + 1] = { metodo = "reforjar", texto = "Reforge no Forgemaster's Bench: cada marca vira um mod aleatório já Fractured.", custo = 0 }
					local p = chance(item, alvo, h, { lados = { [T] = true }, nivelMin = m.nivelMin or 0, fam = fam, fora = fora })
					r.chance = 1 - (1 - p) ^ #lixo
					r.riscos[1] = "Só dá para fazer uma vez por item. O que sair fica travado para sempre, bom ou ruim."
					if r.chance > 0 then op[#op + 1] = r end
				end
			end
			local r = melhorDe(op) if r then r.custoMedio = nil pronta(r) end
		end
		if e.atual and item.ilvl <= 35 then
			for _, m in ipairs(craft.metodos) do if m.tipo == "forgemark-sobe" and temClasse(m, item.classe) then
				local prox for _, x in pairs(tabela(item, h)) do if x.group == alvo.grupo and x.type == T and x.level > e.atual.m.level and M.peso(x, item.tags) > 0 and (not prox or x.level < prox) then prox = x.level end end
				if prox and prox >= alvo.nivel then
					local r = nova("forgemark-sobe", "Subir um tier com " .. m.nome, "jogo") passo(r, m.id, m.nome .. " em: " .. e.atual.nome .. ", depois Reforge no bench")
					r.riscos[1] = "Só Atos 1 e 2, até item level 35. O mod fica Fractured." r.chance = 1 r.custoMedio = r.custo pronta(r)
				end
			end end
		end
	end

	-- 7. Bloodvial
	if T == "Suffix" and h.mods.Bloodmarked then
		local n, tem = 0, false
		for _, m in pairs(h.mods.Bloodmarked) do if M.peso(m, item.tags) > 0 and not (bate(m.group, fam, e.fam) and not bate(m.group, fam, e.fam).lixo) then n = n + 1 if m.group == alvo.grupo and m.level >= alvo.nivel then tem = true end end end
		if tem then
			for _, m in ipairs(craft.metodos) do if m.tipo == "bloodvial" and temClasse(m, item.classe) then
				local r = nova("bloodvial", m.nome, "jogo")
				local aqui = not travado and (raro or magico) and item.ilvl >= 65
				r.base = aqui and "mesma" or "nova"
				if aqui and #soltos(e.Suffix) == 0 then passo(r, "exalted", "Exalted Orb: precisa existir um sufixo para marcar.") end
				local x for _, s in ipairs(e.Suffix) do if s.lixo then x = s end end
				passo(r, m.id, m.nome .. " em " .. (x and aqui and x.nome or "um sufixo que você aceita perder") .. (aqui and "" or ", em outra base de item level 65 ou mais, sem mod Fractured"))
				r.passos[#r.passos + 1] = { metodo = "reforjar", texto = "Reforge no Forgemaster's Bench: o Bloodmark vira um sufixo exclusivo, já Fractured.", custo = 0 }
				r.chance = 1 / n r.tipo = ("estimativa: 1 de %d mods exclusivos, tratados como iguais"):format(n)
				if aqui and not x and #soltos(e.Suffix) > 0 then r.riscos[1] = "Você vai perder o sufixo marcado." end
				r.riscos[#r.riscos + 1] = "Um por item e uma vez só. Errou, é outra base."
				pronta(r)
			end end
		end
	end

	-- 8. Flux
	if craft.fluxos and craft.fluxos[alvo.grupo] and T == "Suffix" and not e.atual then
		local f, cand = craft.fluxos[alvo.grupo], {}
		for _, x in ipairs(soltos(e.Suffix)) do if x.m and f.de[x.m.group] then cand[#cand + 1] = x end end
		if #cand > 0 then
			local serveN = 0
			for _, x in ipairs(cand) do
				local acima, ordem = 0, {}
				for _, m in pairs(tabela(item, h)) do if m.group == x.m.group and m.type == "Suffix" and M.peso(m, item.tags) > 0 and m.level > x.m.level then acima = acima + 1 end end
				for _, m in pairs(tabela(item, h)) do if m.group == alvo.grupo and m.type == "Suffix" and M.peso(m, item.tags) > 0 then ordem[#ordem + 1] = m.level end end
				table.sort(ordem, function(a, b) return a > b end)
				local pos = f.mapa and f.mapa[math.min(acima + 1, #f.mapa)] or acima + 1
				if (ordem[pos] or 0) >= alvo.nivel then serveN = serveN + 1 end
			end
			if serveN > 0 then
				local r = nova("flux", met[f.metodo].nome, "jogo") passo(r, f.metodo, met[f.metodo].nome .. ": converte " .. (#cand == 1 and cand[1].nome or "uma das resistências, ao acaso") .. " em " .. f.nome)
				r.chance = serveN / #cand r.tipo = "sorteio entre as resistências do item"
				r.riscos[1] = "A resistência antiga some. Só funciona se o item ainda não tiver " .. f.nome .. "."
				if r.chance == 1 then r.custoMedio = r.custo end pronta(r)
			end
		end
	end

	-- 8b. item Magic atual
	if normal and magico and not e.atual then
		local op = {}
		for _, g in ipairs({ "augmentation", "greater-augmentation", "perfect-augmentation", "regal", "greater-regal", "perfect-regal" }) do
			local reg, min = g:find("regal"), met[g].nivelMin or 0
			if item.ilvl >= min and (reg or #e[T] == 0 and #e[O] == 1) then
				local r = nova("magic-atual", reg and "Regal Orb no item Magic" or "Orb of Augmentation no item Magic", "jogo") r.variante = met[g].nome
				passo(r, g, met[g].nome .. ": entra um mod novo" .. (reg and " e o item vira Rare" or " no lado livre"))
				r.chance = chance(item, alvo, h, { lados = reg and { Prefix = true, Suffix = true } or { [T] = true }, nivelMin = min, fam = fam, fora = famSem(e) })
				if r.chance > 0 then op[#op + 1] = r end
			end
		end
		local r = melhorDe(op) if r then pronta(r) end
	end

	-- 9. base Magic nova
	if normal then
		local base = { classe = item.classe, tags = item.tags, ilvl = item.ilvlNova or math.max(item.ilvl, 82) }
		local op = {}
		for _, a in ipairs({ "transmutation", "greater-transmutation", "perfect-transmutation" }) do for _, b in ipairs({ "augmentation", "greater-augmentation", "perfect-augmentation" }) do
			local r = nova("base-magic", "Base nova: Transmutation e Augmentation até sair", "jogo") r.base = item.raridade == "NORMAL" and "mesma" or "nova"
			r.variante = met[a].nome .. " + " .. met[b].nome
			passo(r, a, met[a].nome .. " em uma base Normal de item level " .. base.ilvl)
			passo(r, b, "Se não saiu e o lado do " .. LADO[T] .. " está livre: " .. met[b].nome)
			local p1, noLado = chance(base, alvo, h, { lados = { Prefix = true, Suffix = true }, nivelMin = met[a].nivelMin, fam = fam, fora = {} })
			local p2 = chance(base, alvo, h, { lados = { [T] = true }, nivelMin = met[b].nivelMin, fam = fam, fora = {} })
			local outro = 1 - (noLado or 0.5)
			r.chance = p1 + outro * p2
			local ca, cb = custo(a), custo(b)
			if ca and cb and r.chance > 0 then r.custoMedio = (ca + cb * outro) / r.chance end
			r.nota = "O custo médio não inclui as bases. Saiu: Regal Orb ou essência para virar Rare."
			if r.chance > 0 then op[#op + 1] = r end
		end end
		local r = melhorDe(op) if r then pronta(r) end
	end

	-- 10. corrupção
	for _, m in pairs(h.mods.Corruption or {}) do
		if m.group == alvo.grupo and M.peso(m, item.tags) > 0 then
			local r = nova("corrupcao", "Vaal Orb (linha extra)", "jogo") passo(r, "vaal", "Vaal Orb, só com o item pronto: pode somar " .. linhaMod(m) .. " fora dos 6 mods. É um bônus à parte, não o tier pedido.")
			r.riscos[1] = "Resultado imprevisível: pode piorar o item ou não fazer nada, e trava quase todo craft depois." r.nota = "Chance não publicada."
			pronta(r) break
		end
	end
	-- 11. runas
	for _, x in ipairs(h.runas and h.runas(alvo) or {}) do
		local r = nova("runa", x.nome, "jogo") local c = h.preco and h.preco(x.nome)
		r.passos[1] = { metodo = "runa", texto = "Coloque " .. x.nome .. " em um socket: " .. x.texto, custo = c } r.custo = c or 0 r.custoMedio = c r.chance = 1
		if not c then r.semPreco[1] = x.nome end pronta(r)
	end

	-- ordem: primeiro o item atual, do menor para o maior risco; depois base nova; por último a corrupção. Garantido antes de sorteio, e então o menor custo estimado por acerto
	local function fila(r) return r.id == "corrupcao" and 2 or r.base == "nova" and 1 or 0 end
	-- rota que não se repete sozinha: cada erro deixa um mod ruim, então soma o preço de tirar esse mod
	local limpar = soma(custo("annulment"), custo("omen-sin-annulment")) if limpar == 0 then limpar = 7.5 end
	local function nota(r)
		if r.custoMedio then return r.custoMedio end
		if not r.chance then return 1e9 end
		return (r.custo + (1 - r.chance) * limpar) / r.chance
	end
	for i, r in ipairs(rotas) do r.i = i if #r.semPreco == 0 then r.semPreco = nil end end
	table.sort(rotas, function(a, b)
		if fila(a) ~= fila(b) then return fila(a) < fila(b) end
		if (a.perde or 0) ~= (b.perde or 0) then return (a.perde or 0) < (b.perde or 0) end
		local ga, gb = (a.chance or 0) >= 1, (b.chance or 0) >= 1 -- garantido antes de sorteio, mesmo sem preço conhecido
		if ga ~= gb then return ga end
		if nota(a) ~= nota(b) then return nota(a) < nota(b) end
		if (a.chance or 0) ~= (b.chance or 0) then return (a.chance or 0) > (b.chance or 0) end
		return a.i < b.i
	end)
	for _, r in ipairs(rotas) do r.i, r.tipo = nil, nil end
	if not normal then
		local maior for _, m in pairs(tabela(item, h)) do if m.group == alvo.grupo and m.type == T and m.level < alvo.nivel and m.level <= item.ilvl and M.peso(m, item.tags) > 0 and (not maior or m.level > maior.level) then maior = m end end
		if maior then return rotas, ("O tier pedido não cai como mod comum nesta base com item level %d. O maior aqui é: %s."):format(item.ilvl, linhaMod(maior)) end
	end
	return rotas, #rotas == 0 and "Nenhum método que conhecemos põe este atributo neste tipo de item." or nil
end
return M
