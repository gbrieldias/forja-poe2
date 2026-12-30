-- melhores.lua: todas as formas de buscar um atributo, com chance por tentativa e custo médio, sem depender de um item já feito.
-- LuaJIT 5.1, sem dependências. local M = require("melhores"); local r = M.calcular(CRAFT, base, alvo, h)
--   CRAFT  craft.json decodificado; h = { mods = data.itemMods, preco = function(nome) -> divine|nil, pesos = { [id] = peso } se houver }
--   base   { classe, tags, ilvl (padrão 82) }     alvo { grupo, lado = "Prefix"|"Suffix", nivel }
-- Devolve lista de { id, cenario, receita, p, custo, volta, medio, ilvl, confianca, aviso }.
--   p = chance por tentativa; custo = uma tentativa; volta = limpar o erro; medio = média até acertar (nil se um erro perde o item ou falta preço)
--   cenario: "base" (item novo), "solto" (só um mod sem Fractured no item), "vazio" (lado do alvo sem nada a proteger),
--            "trava" (deixar o próprio alvo Fractured), "aposta" (repetir Chaos com outro mod já Fractured), "livre" (repetir Chaos num Rare sem nada bom),
--            "travado" (os outros 2 do lado estão Fractured), "ultimo" (os outros 5 lugares já são bons e soltos), "forja" (uma vez por item)
-- Chances são estimativas: os pesos reais não são públicos.
local M = {}
local NOME = { Prefix = "sin", Suffix = "dex" }

function M.peso(m, tags) for i, k in ipairs(m.weightKey or {}) do if tags[k] then return m.weightVal[i] or 0 end end return 0 end
local function pesoDe(h, id, tags)
	local p = h.pesos and h.pesos[id]
	if type(p) == "table" then for t, v in pairs(p) do if tags[t] then return v end end return 1000 end
	return p or 1000
end
local function preparar(h, base) -- { lado, grupo, id, nivel, w, tags }
	local t = {}
	for id, m in pairs(base.classe == "Jewel" and h.mods.Jewel or h.mods.Item) do
		if (m.type == "Prefix" or m.type == "Suffix") and M.peso(m, base.tags) > 0 then t[#t + 1] = { id = id, lado = m.type, g = m.group, n = m.level or 1, w = pesoDe(h, id, base.tags), tags = m.modTags or {} } end
	end
	return t
end
-- duas famílias não convivem quando as listas delas têm um nome em comum
local function choca(conv, a, b)
	if a == b then return true end
	for _, x in ipairs(conv[a] or { a }) do for _, y in ipairs(conv[b] or { b }) do if x == y then return true end end end
	return false
end
-- soma por família do que pode cair; devolve bom, porFamilia {[lado..grupo]=w}, total por lado, e "alto" = peso dos erros de nível >= corte
local function piscina(P, alvo, ilvl, min, cat, corte)
	local topo, passa = {}, {}
	for _, m in ipairs(P) do if m.n <= ilvl then local k = m.lado .. m.g
		if m.n >= min then passa[k] = true end
		if not topo[k] or m.n > topo[k].n then topo[k] = m end end end
	local r = { bom = 0, fam = {}, Prefix = 0, Suffix = 0, alto = 0 }
	for _, m in ipairs(P) do if m.n <= ilvl then local k = m.lado .. m.g
		if m.n >= min or not passa[k] and topo[k] == m then
			local w = m.w
			if cat then for _, t in ipairs(m.tags) do if cat[t] then w = w * 5 break end end end
			r.fam[k] = (r.fam[k] or 0) + w r[m.lado] = r[m.lado] + w
			if m.g == alvo.grupo and m.lado == alvo.lado and m.n >= alvo.nivel then r.bom = r.bom + w
			elseif corte and m.lado == alvo.lado and m.n >= corte then r.alto = r.alto + w r.famAlto = r.famAlto or {} r.famAlto[k] = (r.famAlto[k] or 0) + w end
		end end end
	return r
end
-- famílias convivem? as mais pesadas do lado do alvo, fora a do alvo
local function pesadas(r, alvo, conv)
	local t, u = {}, {}
	for k, w in pairs(r.fam) do if k:sub(1, 6) == alvo.lado and not choca(conv, k:sub(7), alvo.grupo) then t[#t + 1] = { k = k, w = w } end end
	table.sort(t, function(a, b) if a.w ~= b.w then return a.w > b.w end return a.k < b.k end)
	for _, x in ipairs(t) do local livre = true for _, y in ipairs(u) do if choca(conv, x.k:sub(7), y.k:sub(7)) then livre = false end end if livre then u[#u + 1] = x end if #u == 2 then break end end
	return u
end
-- o que um erro faz com o sorteio seguinte: peso médio que sai dele, e chance de o erro fechar a porta ao alvo (tier baixo da mesma família ou família que não convive)
local function some(r, lado, alvo, conv)
	local s, b, W, meu = 0, 0, 0, alvo.lado .. alvo.grupo
	for k, w in pairs(r.fam) do if k:sub(1, 6) == lado then
		local g, peso = k:sub(7), k == meu and w - r.bom or w
		W = W + peso
		if choca(conv, g, alvo.grupo) then b = b + peso else
			local sai = 0 for k2, w2 in pairs(r.fam) do if k2:sub(1, 6) == lado and choca(conv, g, k2:sub(7)) then sai = sai + w2 end end
			s = s + peso * sai end end end
	if W <= 0 then return 0, 0 end
	return W > b and s / (W - b) or 0, b / W
end
-- chance exata de errar n sorteios seguidos no mesmo lado, sem repetir família
local function errar(r, lado, alvo, conv, n)
	local meu, L = alvo.lado .. alvo.grupo, {}
	for k, w in pairs(r.fam) do if k:sub(1, 6) == lado then L[#L + 1] = { g = k:sub(7), w = w, erro = k == meu and w - r.bom or w, fecha = choca(conv, k:sub(7), alvo.grupo), sai = {} } end end
	if n > 1 then for _, x in ipairs(L) do for j, y in ipairs(L) do if choca(conv, x.g, y.g) then x.sai[#x.sai + 1] = j end end end end
	local fora = {}
	local function vai(q, W)
		if q == 0 or W <= 0 then return 1 end
		local t = 0
		for i, x in ipairs(L) do if not fora[i] and x.erro > 0 then
			if x.fecha or q == 1 then t = t + x.erro else
				local tirou, W2 = {}, W
				for _, j in ipairs(x.sai) do if not fora[j] then fora[j] = true tirou[#tirou + 1] = j W2 = W2 - L[j].w end end
				t = t + x.erro * vai(q - 1, W2)
				for _, j in ipairs(tirou) do fora[j] = nil end end end end
		return t / W
	end
	return vai(n, r[lado])
end
local function vez(r, T, tira, b, v) return (1 - b) ^ v * r.bom / math.max(r[T] - tira * v, r.bom) end

-- Chaos repetido num Rare de 4 mods: sai um ao acaso e entra outro em qualquer lado com vaga. `preso`: o mod Fractured { lado, grupo }, ou nil
-- Conta por quantos mods soltos há em cada lado (a no do alvo, o resto no outro), até a média das tentativas parar de mudar
local function repetir(r, alvo, conv, preso, vagas)
	local T, O = alvo.lado, alvo.lado == "Prefix" and "Suffix" or "Prefix"
	local fam, S = {}, { Prefix = 0, Suffix = 0 }
	for k, w in pairs(r.fam) do if not (preso and choca(conv, k:sub(7), preso.grupo)) then fam[k] = w S[k:sub(1, 6)] = S[k:sub(1, 6)] + w end end
	local q = { fam = fam, bom = r.bom }
	local tiraT, fecha = some(q, T, alvo, conv) local tiraO = some(q, O, { lado = O, grupo = "" }, conv)
	local n, cabeT, cabeO = preso and 3 or 4, vagas - (preso and preso.lado == T and 1 or 0), vagas - (preso and preso.lado == O and 1 or 0)
	local function pesos(a, b) -- peso do certo, do erro no lado do alvo e do outro lado, com a e b mods já no item
		local tudo = a < cabeT and math.max(S[T] - tiraT * a, r.bom) or 0
		local bom = a < cabeT and r.bom * (1 - fecha) ^ a or 0
		return bom, tudo - bom, b < cabeO and math.max(S[O] - tiraO * b, 0) or 0
	end
	local est = { [0] = 1 }
	for k = 1, n do local novo = {} -- os 4 primeiros mods, sem o alvo
		for a, x in pairs(est) do local _, e, o = pesos(a, k - 1 - a) if e + o > 0 then novo[a + 1] = (novo[a + 1] or 0) + x * e / (e + o) novo[a] = (novo[a] or 0) + x * o / (e + o) end end
		est = novo end
	local p = 0
	for _ = 1, 40 do local novo, acerto, resto = {}, 0, 0
		for a, x in pairs(est) do for lado = 0, 1 do
			local sai = lado == 0 and a or n - a
			if sai > 0 and x > 0 then local a2 = lado == 0 and a - 1 or a local b2 = n - 1 - a2
				local c, e, o = pesos(a2, b2) local W, y = c + e + o, x * sai / n
				if W > 0 then acerto = acerto + y * c / W
					if e > 0 then novo[a2 + 1] = (novo[a2 + 1] or 0) + y * e / W end if o > 0 then novo[a2] = (novo[a2] or 0) + y * o / W end end end
		end end
		for _, x in pairs(novo) do resto = resto + x end
		if resto <= 0 then return acerto end
		for a, x in pairs(novo) do novo[a] = x / resto end
		est, p = novo, acerto
	end
	return p
end

-- o que dá para travar com Fracturing Orb antes de apostar: { nome, id, lado, grupo, texto, custo = média até travar }
function M.travas(craft, base, h, alvo)
	local met, L, conv = {}, {}, craft.familias or {}
	for _, m in ipairs(craft.metodos) do met[m.id] = m end
	local cl = craft.apelidos and craft.apelidos[base.classe] or base.classe
	local function soma(...) local t = 0 for i = 1, select("#", ...) do local m = met[select(i, ...)] local c = h.preco and h.preco(m.nome) or m.precoRef if not c then return end t = t + c end return t end
	for _, mt in ipairs(craft.metodos) do if (mt.tipo == "essencia" or mt.tipo == "troca") and mt.mods[cl] then for _, x in ipairs(mt.mods[cl]) do
		local m = h.mods.Item[x.id] or h.mods.Jewel[x.id]
		local ok = m and (m.type == "Prefix" or m.type == "Suffix") and (x.chance or 1) >= 1 and m.level <= (base.ilvl or 82) and not (alvo and choca(conv, m.group, alvo.grupo))
		if ok and x.tags then ok = false for _, t in ipairs(x.tags) do ok = ok or base.tags[t] end end
		if ok and x.porBase then ok = M.peso(m, base.tags) > 0 end
		if ok then
			local c = mt.tipo == "essencia" and soma("transmutation", "augmentation", mt.id, "exalted", "fracturing") or mt.tipo == "troca" and soma("alchemy", mt.id, "fracturing") or nil
			L[#L + 1] = { nome = mt.nome, id = mt.id, lado = m.type, grupo = m.group, texto = m[2] and m[1] .. " / " .. m[2] or m[1], custo = c and c * 4 }
		end
	end end end
	table.sort(L, function(a, b) local x, y = a.custo or 1e9, b.custo or 1e9 if x ~= y then return x < y end if a.nome ~= b.nome then return a.nome < b.nome end return a.texto < b.texto end)
	return L
end

function M.calcular(craft, base, alvo, h)
	local met, conv, R = {}, craft.familias or {}, {}
	for _, m in ipairs(craft.metodos) do met[m.id] = m end
	base = { classe = craft.apelidos and craft.apelidos[base.classe] or base.classe, tags = base.tags, ilvl = base.ilvl or 82 }
	local cl, T, joia = base.classe, alvo.lado, base.classe == "Jewel"
	local O = T == "Prefix" and "Suffix" or "Prefix"
	local vagas, s = joia and 2 or 3, NOME[T]
	local function serve(m) if not m.classes then return true end for _, c in ipairs(m.classes) do if c == cl then return true end end end
	local function pr(id) local m = met[id] return h.preco and h.preco(m.nome) or m.precoRef end
	local function soma(...) local t = 0 for i = 1, select("#", ...) do local id = select(i, ...) if id then local c = pr(id) if not c then return end t = t + c end end return t end
	local function nome(...) local t = {} for i = 1, select("#", ...) do local id = select(i, ...) if id then t[#t + 1] = met[id].nome end end return table.concat(t, " + ") end
	local function add(r) if r.p > 0 then
		if not r.unica and r.custo and (r.volta or r.p >= 1) then r.medio = r.medio or r.custo / r.p + (r.volta or 0) * (1 / r.p - 1) end
		r.confianca = r.confianca or "jogo" r.p = math.min(r.p, 1) R[#R + 1] = r end end
	local annulLado, soAnnul, luz = soma("annulment", "omen-" .. s .. "-annulment"), soma("annulment"), soma("annulment", "omen-light")

	-- ciclo do Alloy: com os outros mods do lado Fractured, um Alloy ou Perfect Essence barato tira o erro e o osso seguinte tira o Alloy
	local cicloId, ciclo
	for _, mt in ipairs(craft.metodos) do if mt.tipo == "troca" and mt.familia ~= "emotion" and mt.mods[cl] then for _, x in ipairs(mt.mods[cl]) do
		local m, c = h.mods.Item[x.id], soma(mt.id, "omen-" .. s .. "-crystallisation")
		local ok = m and m.type == T and m.level <= base.ilvl and not choca(conv, m.group, alvo.grupo)
		if ok and x.tags then ok = false for _, t in ipairs(x.tags) do ok = ok or base.tags[t] end end
		if ok and c and (not ciclo or c < ciclo or c == ciclo and mt.id < cicloId) then ciclo, cicloId = c, mt.id end
	end end end
	local avisoCiclo = cicloId and ("Os outros mods desse lado precisam estar Fractured. O erro sai com " .. nome("omen-" .. s .. "-crystallisation", cicloId) .. ", e o osso seguinte tira o mod Crafted.")

	local avisoTrava = "A Fracturing Orb escolhe ao acaso entre os 4 mods. Se travar o errado, recomece em outra base."
	-- garantidos: essência comum, Perfect/especial, Alloy e emotion
	for _, mt in ipairs(craft.metodos) do if (mt.tipo == "essencia" or mt.tipo == "troca") and mt.mods[cl] then for _, x in ipairs(mt.mods[cl]) do
		local m = h.mods.Item[x.id] or h.mods.Jewel[x.id]
		local ok = m and m.group == alvo.grupo and m.type == T and m.level >= alvo.nivel
		if ok and x.tags then ok = false for _, t in ipairs(x.tags) do ok = ok or base.tags[t] end end
		if ok and x.porBase then ok = M.peso(m, base.tags) > 0 end
		if ok then
			-- travar o próprio alvo: 4 mods no item, 1 em 4 de a Fracturing Orb escolher o certo
			add({ id = "trava", cenario = "trava", receita = mt.tipo == "essencia" and nome("transmutation", "augmentation", mt.id, "exalted", "fracturing") or nome("alchemy", mt.id, "fracturing"), p = (x.chance or 1) / 4,
				custo = mt.tipo == "essencia" and soma("transmutation", "augmentation", mt.id, "exalted", "fracturing") or mt.tipo == "troca" and soma("alchemy", mt.id, "fracturing") or nil, volta = 0, ilvl = m.level > base.ilvl and m.level or nil, aviso = avisoTrava })
			if mt.tipo == "essencia" then add({ id = "essencia", cenario = "base", receita = nome("transmutation", mt.id), p = x.chance or 1, custo = soma("transmutation", mt.id), volta = 0 })
			else add({ id = "troca", cenario = "ultimo", receita = nome(mt.id), p = x.chance or 1, custo = soma(mt.id), volta = 0, ilvl = m.level > base.ilvl and m.level or nil,
				aviso = "Tira um mod: com o lado do alvo cheio sai um desse lado; com vaga nele, a Crystallisation do outro lado escolhe de onde sai." }) end
		end
	end end end

	-- sorteio comum
	local P, niveis, comum = preparar(h, base), {}, false
	for _, m in ipairs(P) do if m.g == alvo.grupo and m.lado == T and m.n >= alvo.nivel and m.n <= base.ilvl then comum = true niveis[m.n] = true end end
	niveis[base.ilvl] = true
	local preso for _, x in ipairs(comum and M.travas(craft, base, h, alvo) or {}) do if x.custo then preso = x break end end -- a trava mais barata
	local cat, catNome
	if cl == "Ring" or cl == "Amulet" then for _, c in ipairs(craft.catalisadores or {}) do if not cat then
		for _, m in ipairs(P) do if m.g == alvo.grupo and m.lado == T then for _, t in ipairs(c.tags) do for _, u in ipairs(m.tags) do if t == u and not cat then cat, catNome = {}, c.nome for _, v in ipairs(c.tags) do cat[v] = true end end end end end end end end end
	local function pre(nomeBase, i) return (i == 1 and "" or i == 2 and "greater-" or "perfect-") .. nomeBase end
	if comum then for ilvl in pairs(niveis) do
		local gr = {}
		for i, m1 in ipairs({ 0, 44, 70 }) do if ilvl >= m1 then gr[i] = piscina(P, alvo, ilvl, m1) end end
		local g2 = {}
		for i, m2 in ipairs({ 0, 35, 50 }) do if ilvl >= m2 then g2[i] = piscina(P, alvo, ilvl, m2, nil, 75) end end
		local function ad(r) r.ilvl = ilvl add(r) end
		-- base nova: Transmutation, Augmentation e, se quiser, Regal e Exalted
		for i, a in pairs(gr) do for j, b in pairs(gr) do
			local W = a.Prefix + a.Suffix
			local p1, outro = a.bom / W, a[O] / W
			local p = p1 + outro * b.bom / b[T]
			local ca, cb = pr(pre("transmutation", i)), pr(pre("augmentation", j))
			ad({ id = "magic", cenario = "base", receita = nome(pre("transmutation", i), pre("augmentation", j)), p = p, custo = ca and cb and ca + outro * cb, volta = 0 })
			if i == j then for k, r2 in pairs(g2) do
				local cr, ce, co = pr(pre("regal", k)), pr(pre("exalted", k)), pr("omen-" .. s .. "-exaltation")
				if cr and ce and co and ca and cb then
					-- erros sucessivos no lado do alvo tiram famílias do sorteio
					local tira, b1 = some(r2, T, alvo, conv) local tiraO = some(r2, O, alvo, conv)
					local falta, custo = 1 - p, ca + ( 1 - p1) * cb
					local WT = r2[T] - tira
					local pr1 = (1 - b1) * r2.bom / (WT + math.max(r2[O] - tiraO, 0)) local caiT = WT / (WT + math.max(r2[O] - tiraO, 0))
					custo = custo + falta * cr
					local usados = { [1] = falta * (caiT - pr1), [0] = falta * (1 - caiT) } -- vagas do lado gastas pelo Regal
					local erro = 0
					for u, q in pairs(usados) do for v = 1 + u, vagas - 1 do
						custo = custo + q * (ce + co) q = q * (1 - vez(r2, T, tira, b1, v)) end erro = erro + q end
					ad({ id = "completa", cenario = "base", receita = nome(pre("transmutation", i), pre("augmentation", j), pre("regal", k)) .. " + " .. met[pre("exalted", k)].nome .. " com " .. met["omen-" .. s .. "-exaltation"].nome .. " até encher o lado", p = 1 - erro, custo = custo, volta = 0, aproximado = true })
				end
			end end
		end end
		do -- Alchemy: 4 mods de uma vez, sem mínimo
			local r, falta = g2[1], 1
			local tT, bT = some(r, T, alvo, conv) local tO = some(r, O, alvo, conv)
			local est = { ["0,0"] = 1 } local erro = 0
			for _ = 1, joia and 4 or 4 do local n = {}
				for k, q in pairs(est) do local a, b = k:match("(%d),(%d)") a, b = tonumber(a), tonumber(b)
					local wT = a < vagas and math.max(r[T] - tT * a, r.bom) or 0 local wO = b < vagas and math.max(r[O] - tO * b, 0) or 0
					local W = wT + wO
					if W > 0 then
						if wT > 0 then local x = (a + 1) .. "," .. b n[x] = (n[x] or 0) + q * (wT - r.bom * (1 - bT) ^ a) / W end
						if wO > 0 then local x = a .. "," .. (b + 1) n[x] = (n[x] or 0) + q * wO / W end end end
				est = n end
			for _, q in pairs(est) do erro = erro + q end
			ad({ id = "alchemy", cenario = "base", receita = nome("alchemy") .. " em base Normal", p = 1 - erro, custo = pr("alchemy"), volta = 0, aproximado = true })
		end
		for i, r in pairs(g2) do
			local W, pes = r.Prefix + r.Suffix, pesadas(r, alvo, conv)
			local b1, b2 = pes[1] and pes[1].w or 0, vagas > 2 and pes[2] and pes[2].w or 0
			local lim = r[T] - b1 - b2
			local ex, ch, om = pre("exalted", i), pre("chaos", i), "omen-" .. s .. "-exaltation"
			-- um só mod solto: Chaos puro repete para sempre
			ad({ id = "chaos-solto", cenario = "solto", receita = nome(ch), p = r.bom / W, custo = pr(ch), volta = 0, aviso = "Só enquanto existir um único mod sem Fractured no item." })
			ad({ id = "chaos-solto-lado", cenario = "solto", receita = nome(ch) .. ", com o outro lado cheio de mods Fractured", p = r.bom / r[T], custo = pr(ch), volta = 0, raro = true })
			-- aposta: Chaos repetido, com ou sem outro mod Fractured
			local cC, erasure = pr(ch), "omen-" .. s .. "-erasure"
			ad({ id = "chaos-livre", cenario = "livre", receita = nome(ch) .. " repetido", p = repetir(r, alvo, conv, nil, vagas), custo = cC, volta = 0, aproximado = true })
			if preso then local p = repetir(r, alvo, conv, preso, vagas)
				ad({ id = "chaos-travado", cenario = "aposta", receita = nome(ch) .. " repetido", p = p, custo = cC, medio = cC and p > 0 and preso.custo + cC / p or nil, volta = 0, aproximado = true, preso = preso.id,
					aviso = "A média já inclui travar antes o mod de " .. preso.nome .. ", que é o mais barato de travar neste item." }) end
			-- Erasure tira do lado do alvo; com o outro lado cheio, o mod novo só cabe ali
			ad({ id = "chaos-lado", cenario = "vazio", receita = nome(erasure, ch), p = r.bom / r[T], custo = soma(erasure, ch), volta = 0, aviso = "O outro lado precisa estar cheio e o do alvo precisa ter um mod ruim para sair. Assim o mod novo só cabe no lado do alvo." })
			ad({ id = "chaos-lado", cenario = "travado", receita = nome(erasure, ch), p = r.bom / lim, custo = soma(erasure, ch), volta = 0, aviso = "O outro lado precisa estar cheio e o erro ocupa a última vaga do lado do alvo: só ele pode sair." })
			-- lado do alvo sem nada a proteger
			ad({ id = "exalted", cenario = "vazio", receita = nome(om, ex), p = r.bom / r[T], custo = soma(om, ex), volta = annulLado })
			ad({ id = "exalted", cenario = "solto", receita = nome(om, ex), p = r.bom / r[T], custo = soma(om, ex), volta = soAnnul })
			ad({ id = "exalted-dois", cenario = "vazio", receita = nome("omen-greater-exaltation", om, ex), p = 1 - errar(r, T, alvo, conv, 2), custo = soma("omen-greater-exaltation", om, ex), confianca = "guia", aviso = "Se errar, ficam 2 mods ruins.", volta = annulLado and annulLado * 2 })
			-- último mod: os outros já são bons e soltos
			local pU = r.bom / lim
			local alto = r.alto for x = 1, vagas - 1 do if pes[x] and r.famAlto then alto = alto - (r.famAlto[pes[x].k] or 0) end end
			local q = alto / lim local ce, cc = soma(ex), soma("omen-whittling", ch) -- outro lado cheio: dispensa omen de lado
			ad({ id = "exalted-ultimo", cenario = "ultimo", receita = nome(ex), p = pU, custo = ce, unica = true, bloqueio = { pes[1] and pes[1].k:sub(7), vagas > 2 and pes[2] and pes[2].k:sub(7) or nil }, semBloqueio = r.bom / r[T],
				aviso = "Com os outros lugares cheios não precisa de omen. O erro precisa sair sem levar um mod bom." })
			if pU + q > 0 then ad({ id = "whittling", cenario = "ultimo", receita = nome("omen-whittling", ch) .. " repetido", p = pU, custo = cc, unica = true, final = pU / (pU + q), medioParada = cc and cc / (pU + q), confianca = "simulador",
				aviso = "Repete enquanto o erro tiver nível menor que os seus mods bons (conta com bons de nível 75 ou mais)." })
				local cw = soma("omen-whittling", erasure, ch)
				ad({ id = "whittling-lado", cenario = "ultimo", receita = nome("omen-whittling", erasure, ch) .. " repetido", p = pU, custo = cw, unica = true, final = pU / (pU + q), medioParada = cw and cw / (pU + q), confianca = "simulador",
				aviso = "Sai o mod de menor nível do lado do alvo: o outro lado fica a salvo, mesmo com mods de nível baixo." }) end
		end
		if cat then for i, m2 in ipairs({ 0, 35, 50 }) do if ilvl >= m2 then
			local r, om, ex = piscina(P, alvo, ilvl, m2, cat), "omen-" .. s .. "-exaltation", pre("exalted", i)
			local pc = h.preco and h.preco(catNome) local usos = ilvl >= 82 and 17 or 10
			local c = soma("omen-catalysing", om, ex)
			ad({ id = "catalisador", cenario = "vazio", receita = catNome .. " até 20% + " .. nome("omen-catalysing", om, ex), p = r.bom / r[T], custo = c and pc and c + pc * usos, volta = annulLado, confianca = "simulador" })
		end end end
		-- ossos no sorteio comum
		local exclus = 0 for id, m in pairs(h.mods.Desecrated or {}) do if m.type == T and M.peso(m, base.tags) > 0 and m.level <= ilvl then exclus = exclus + 1 end end
		for _, o in ipairs(craft.metodos) do if o.tipo == "osso" and serve(o) and ilvl <= (o.ilvlMax or 999) and ilvl >= (o.nivelMin or 0) then
			local r = piscina(P, alvo, ilvl, o.nivelMin or 0) local n = exclus > 0 and 2 or 3
			local pes = pesadas(r, alvo, conv)
			for _, eco in ipairs({ false, true }) do
				local nn = "omen-" .. s .. "-necromancy" local rec, c = nome(nn, o.id, eco and "omen-echoes" or nil), soma(nn, o.id, eco and "omen-echoes" or nil)
				ad({ id = "osso", cenario = "vazio", receita = rec, p = 1 - (1 - r.bom / r[T]) ^ (eco and 2 * n or n), custo = c, volta = annulLado, confianca = "guia" })
				ad({ id = "osso", cenario = "solto", receita = rec, p = 1 - (1 - r.bom / r[T]) ^ (eco and 2 * n or n), custo = c, volta = soAnnul, confianca = "guia" })
				local lim = r[T] - (pes[1] and pes[1].w or 0) - (vagas > 2 and pes[2] and pes[2].w or 0)
				local rec2, c2 = nome(o.id, eco and "omen-echoes" or nil), soma(o.id, eco and "omen-echoes" or nil)
				if ciclo then ad({ id = "osso-ciclo", cenario = "travado", receita = rec, p = 1 - (1 - r.bom / lim) ^ (eco and 2 * n or n), custo = c, volta = ciclo, confianca = "guia", aviso = avisoCiclo }) end
				ad({ id = "osso-ultimo", cenario = "ultimo", receita = rec2, p = 1 - (1 - r.bom / lim) ^ (eco and 2 * n or n), custo = c2, volta = luz, confianca = "guia", aviso = "O erro sai com Omen of Light + Orb of Annulment, sem risco para os outros." })
			end
		end end
		-- Forgemark: 1 marca ou o lado inteiro
		for _, f in ipairs(craft.metodos) do if f.tipo == "forgemark" and serve(f) and ilvl <= (f.ilvlMax or 999) and ilvl >= (f.nivelMin or 0) then
			local r = piscina(P, alvo, ilvl, f.nivelMin or 0)
			for k = 1, vagas do if k == 1 or k == vagas then local erro = errar(r, T, alvo, conv, k) local c = pr(f.id)
					ad({ id = "forja", cenario = "forja", receita = f.nome .. (k > 1 and " em " .. k .. " mods" or " em 1 mod") .. " desse lado", p = 1 - erro, custo = c and c * k, unica = true, aviso = "Uma vez por item. O resultado sai Fractured, bom ou ruim." }) end end
		end end
	end end

	-- travar o mod que saiu por sorteio: primeiro ele na base Magic, depois até 4 mods e a Fracturing Orb
	do local m for _, x in ipairs(R) do if x.id == "magic" and x.medio and (not m or x.medio < m.medio or x.medio == m.medio and x.receita < m.receita) then m = x end end
		local c = soma("regal", "exalted", "fracturing")
		if m and c then add({ id = "trava-sorteio", cenario = "trava", receita = "Tirar o atributo em base nova (" .. m.receita:gsub(" %+ ", ", ") .. ") + " .. nome("regal", "exalted", "fracturing"), p = 1 / 4, custo = m.medio + c, volta = 0, ilvl = m.ilvl, aviso = avisoTrava }) end
	end

	-- exclusivos de desecration
	local n, porLorde, dA = 0, {}, nil
	for id, m in pairs(h.mods.Desecrated or {}) do if m.type == T and M.peso(m, base.tags) > 0 and m.level <= base.ilvl then
		local l = id:match("Ulaman") or id:match("Amanamu") or id:match("Kurgal") or "?" n = n + 1 porLorde[l] = (porLorde[l] or 0) + 1
		if m.group == alvo.grupo and m.level >= alvo.nivel then dA = l end end end
	if dA then
		local osso for _, id in ipairs({ "preserved-jawbone", "preserved-rib", "preserved-collarbone", "preserved-cranium" }) do if serve(met[id]) then osso = id end end
		local lorde = (cl == "Ring" or cl == "Amulet" or osso == "preserved-jawbone" and cl ~= "Quiver") and met["omen-lorde-" .. dA:lower()] and "omen-lorde-" .. dA:lower() or nil
		for _, comL in ipairs(lorde and { false, true } or { false }) do for _, eco in ipairs({ false, true }) do
			local p = 1 / (comL and porLorde[dA] or n) if eco then p = 1 - (1 - p) ^ 2 end
			local ids = { "omen-" .. s .. "-necromancy", osso } if comL then table.insert(ids, 1, lorde) end if eco then ids[#ids + 1] = "omen-echoes" end
			local rec, c = nome(unpack(ids)), soma(unpack(ids))
			add({ id = "exclusivo", cenario = "solto", receita = rec, p = p, custo = c, volta = soAnnul, confianca = "guia", aviso = "O resto do item vazio ou Fractured: o Orb of Annulment só pode levar o erro." })
			if ciclo then add({ id = "exclusivo", cenario = "travado", receita = rec, p = p, custo = c, volta = ciclo, confianca = "guia", aviso = avisoCiclo }) end
			add({ id = "exclusivo", cenario = "vazio", receita = rec, p = p, custo = c, volta = annulLado, confianca = "guia" })
			add({ id = "exclusivo", cenario = "ultimo", receita = rec, p = p, custo = c, volta = luz, confianca = "guia", aviso = "O erro sai com Omen of Light + Orb of Annulment." })
		end end
	end
	-- Bloodvial
	if T == "Suffix" then local nb, tem = 0, false for _, m in pairs(h.mods.Bloodmarked or {}) do if M.peso(m, base.tags) > 0 then nb = nb + 1 if m.group == alvo.grupo and m.level >= alvo.nivel then tem = true end end end
		if tem then for _, m in ipairs(craft.metodos) do if m.tipo == "bloodvial" and serve(m) then add({ id = "bloodvial", cenario = "forja", receita = m.nome .. " em um sufixo", p = 1 / nb, custo = pr(m.id), unica = true, aviso = "Item level 65 ou mais, um por item. O resultado sai Fractured." }) end end end end
	table.sort(R, function(a, b) if a.cenario ~= b.cenario then return a.cenario < b.cenario end if a.p ~= b.p then return a.p > b.p end if a.receita ~= b.receita then return a.receita < b.receita end return (a.ilvl or 0) < (b.ilvl or 0) end)
	return R
end

-- todas as formas de um cenário, sem repetir receita: fica o item level de menor custo médio, ou o de maior chance
function M.formas(R, cenario)
	local por, l = {}, {}
	for _, r in ipairs(R) do if r.cenario == cenario then local k = r.receita local a = por[k]
		if not a then l[#l + 1] = k por[k] = r elseif (r.medio or 1e9) < (a.medio or 1e9) or (r.medio or 1e9) == (a.medio or 1e9) and r.p > a.p then por[k] = r end end end
	for i, k in ipairs(l) do l[i] = por[k] end
	table.sort(l, function(a, b) local x, y = a.medio or 1e9, b.medio or 1e9 if x ~= y then return x < y end if a.p ~= b.p then return a.p > b.p end return a.receita < b.receita end)
	return l
end

-- resumo por cenário: a de maior chance e a de menor custo médio (ignora as que pedem 3 mods Fractured ruins do outro lado)
function M.resumo(R)
	local s = {}
	for _, r in ipairs(R) do if not r.raro then local c = s[r.cenario] if not c then c = {} s[r.cenario] = c end
		if not c.chance or r.p > c.chance.p + 1e-12 or math.abs(r.p - c.chance.p) < 1e-12 and (r.custo or 1e9) < (c.chance.custo or 1e9) then c.chance = r end
		if r.medio and (not c.barata or r.medio < c.barata.medio) then c.barata = r end end end
	return s
end
return M
