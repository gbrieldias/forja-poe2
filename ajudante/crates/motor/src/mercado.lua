-- O "Trade for these items" e o "Find best" do Path of Building, sem tela. Nenhuma conta mora aqui: este arquivo abre as janelas
-- originais (TradeQuery e TradeQueryGenerator), preenche os controles, aperta os botões e lê o resultado. Ver docs/POB_TRADE_PARITY.md.
local J = require("dkjson")
local ajuda = require("Classes.TradeHelpers")
local M, estado = {}, {}

-- nada sai do computador: quem abre a página oficial é a Forja, no clique da pessoa
launch.DownloadPage = function() end
OpenURL, Copy = function() end, function() end
-- o endereço que o original monta leva a consulta compactada; aqui interessa a consulta
local consulta
Deflate = function(s) consulta = s return s end

-- sem tela o relógio do original fica parado, e ele nunca faria a pausa que deixa mostrar o andamento e cancelar
GetTime = function() return os.clock() * 1000 end

local function limpo(t) return (tostring(t or ""):gsub("%^x%x%x%x%x%x%x", ""):gsub("%^%d", "")) end
local function num(v) if v == math.huge then return 1e300 elseif v == -math.huge then return -1e300 elseif v ~= v then return 0 end return v end
local function lista(t) return setmetatable(t, { __jsontype = "array" }) end
local function fecha() while main.popups[1] do main:ClosePopup() end end
local function valor(x, ...) if type(x) == "function" then return x(...) end return x end
local function ligado(c) return valor(c.enabled, c) ~= false end

local function peca(id)
  local i = id and id ~= 0 and build.itemsTab.items[id]
  if not i then return nil end
  return { nome = limpo(i.title or i.name), base = i.baseName, rar = i.rarity, raw = i:BuildRaw(), corrompido = i.corrupted or false }
end
-- o espaço de uma linha, como em PriceItemRowDisplay
local function espacoDa(l)
  local s, tab = estado.tq.slotTables[l], build.itemsTab
  local nodeId = s.nodeId or s.selectedJewelNodeId
  return nodeId and tab.sockets[nodeId] or tab.slots[s.slotName] or s.fullName and tab.slots[s.fullName]
end

function M.abre(a)
  fecha()
  if a.xml then
    launch.promptMsg = nil
    loadBuildFromXML(a.xml, "forja")
    if not build.calcsTab or not build.calcsTab.mainOutput then error("A build não carregou no Path of Building.", 0) end
  end
  local tq = build.itemsTab.tradeQuery
  estado = { tq = tq }
  tq.pbRealm, tq.pbLeague = "poe2", a.liga or "Standard"
  if a.divines then a.divines.divine = 1; tq.pbCurrencyConversion = { poe2 = { timestamp = os.time(), [tq.pbLeague] = a.divines } } end
  if a.pesos then M.pesos(a) end
  if a.tipoDeVenda then tq.tradeTypeIndex = a.tipoDeVenda end
  tq.maxFetchPages = a.paginas
  -- quem faz isto no original é o desenho da aba de itens: sem ele, todo encaixe da árvore pareceria ativo
  build.itemsTab:UpdateSockets()
  tq.slotTables = {}
  tq:PriceItem()
  if a.paginas then tq.controls.fetchCountEdit:SetText(tostring(a.paginas), true) end
  local c, linhas = tq.controls, {}
  for i, s in ipairs(tq.slotTables) do
    if c["bestButton" .. i] then
      local e = espacoDa(i)
      linhas[#linhas + 1] = { linha = i, nome = s.slotName, slot = s.fullName or e and e.slotName or s.slotName, unico = s.unique or false, no = s.nodeId, peca = not s.unique and peca(e and e.selItemId) or nil,
        serve = s.unique and e ~= nil or not s.unique and select(2, ajuda.getTradeCategory(e and e.slotName, e and build.itemsTab.items[e.selItemId])) ~= nil }
    end
  end
  local stats = {}
  for _, s in ipairs(data.powerStatList) do
    if not s.ignoreForItems and s.label ~= "Name" then stats[#stats + 1] = { stat = s.stat, label = s.label, menor = s.transform ~= nil } end
  end
  local pesos = {}
  for _, s in ipairs(tq.statSortSelectionList) do pesos[#pesos + 1] = { stat = s.stat, label = s.label, peso = s.weightMult } end
  -- de onde sai o "Full DPS": as habilidades marcadas para ele ou, sem nenhuma, a principal
  local g, cheias = build.skillsTab.socketGroupList[build.mainSocketGroup], {}
  for _, x in ipairs(build.skillsTab.socketGroupList) do if x.enabled and x.includeInFullDPS then cheias[#cheias + 1] = limpo(x.displayLabel or x.label) end end
  return { habilidade = #cheias > 0 and table.concat(cheias, ", ") or g and limpo(g.displayLabel or g.label) or "", linhas = lista(linhas), stats = lista(stats), pesos = lista(pesos), vendas = lista(copyTable(tq.tradeTypes)), ordens = lista(copyTable(tq.itemSortSelectionList)), paginas = tq.maxFetchPages or tq.maxFetchPerSearchDefault, versao = launch.versionNumber }
end

-- "Stat Weight Multipliers": abre a janela original, põe cada peso no controle e salva. Lista vazia volta ao padrão do programa.
function M.pesos(a)
  local tq = build.itemsTab.tradeQuery
  if #a.pesos == 0 then tq.statSortSelectionList = nil return end
  tq.statSortSelectionList = tq.statSortSelectionList or {}
  tq:SetStatWeights()
  local c = main.popups[1].controls
  local quer = {}
  for _, p in ipairs(a.pesos) do quer[p.stat] = p.peso end
  for _, s in ipairs(c.ListControl.list) do s.stat.weightMult = quer[s.stat.stat] or 0 end
  c.finalise.onClick()
end

-- as chaves são os nomes dos controles na janela original
local MARCAS = { corrompidos = "includeCorrupted", espelhados = "includeMirrored" }
local ESCOLHAS = { runas = "augmentBehaviour", anoint = "anointBehaviour", joia = "jewelSlot", tipoJoia = "jewelType", moeda = "maxPriceType" }
local NUMEROS = { preco = "maxPrice", nivel = "maxLevel", ward = "minWard", encaixes = "sockets" }
local function popup(l)
  fecha()
  local c = estado.tq and estado.tq.controls
  if not c or not c["bestButton" .. l] then error("Esse espaço não existe mais nesta build.", 0) end
  c["bestButton" .. l].onClick()
  local p = main.popups[1]
  if not p then error("O Path of Building não abriu as opções deste espaço.", 0) end
  return p.controls
end
local function rotulo(x) return limpo(type(x) == "table" and x.label or x) end

function M.opcoes(a)
  local c, r = popup(a.linha), { marcas = {}, escolhas = {}, numeros = {}, dicas = {} }
  for k, n in pairs(MARCAS) do if c[n] then r.marcas[k] = { v = c[n].state or false, liga = ligado(c[n]) } end end
  for k, n in pairs(ESCOLHAS) do
    if c[n] then
      local l = {}
      for i, x in ipairs(c[n].list) do l[i] = rotulo(x) end
      r.escolhas[k] = { v = c[n].selIndex, l = lista(l) }
      r.dicas[k] = type(c[n].tooltipText) == "string" and c[n].tooltipText or nil
    end
  end
  for k, n in pairs(NUMEROS) do if c[n] then r.numeros[k] = c[n].buf or "" end end
  if c.modSelector1 then
    local function mods(p)
      local l = {}
      for i, m in ipairs(c[p .. "1"].list) do if i > 1 then l[#l + 1] = { id = m.tradeId, t = limpo(m.label) } end end
      return l
    end
    if a.tipoJoia and c.jewelType then c.jewelType:SetSel(a.tipoJoia) end
    r.mods = lista(mods("modSelector"))
    local n = 0
    while c["modSelector" .. (n + 1)] do n = n + 1 end
    r.maxMods = n
  end
  fecha()
  return r
end

-- põe na janela original o que a pessoa escolheu na da Forja
local function preenche(c, v)
  for k, n in pairs(MARCAS) do if c[n] and v[k] ~= nil and ligado(c[n]) then c[n].state = v[k] end end
  for k, n in pairs(ESCOLHAS) do if c[n] and v[k] and c[n].list[v[k]] then c[n]:SetSel(v[k]) end end
  for k, n in pairs(NUMEROS) do if c[n] then c[n].buf = v[k] and tostring(v[k]) or "" end end
  for p, l in pairs({ modSelector = v.exige or {}, modNotSelector = v.bloqueia or {} }) do
    for i, m in ipairs(l) do
      local s = c[p .. i]
      if not s then break end
      local achou
      for j, x in ipairs(s.list) do if j > 1 and x.tradeId == m.id then achou = j break end end
      if not achou then error("Um dos modificadores escolhidos não existe neste tipo de peça: " .. tostring(m.t or m.id), 0) end
      s:SetSel(achou)
      if m.min then c[p .. "Min" .. i]:SetText(tostring(m.min), true) end
    end
  end
end

local function quantos(g)
  local cat, o, s, n, visto = g.calcContext.itemCategory, g.calcContext.options, g.calcContext.special or {}, 0, {}
  local function soma(t) for _, e in pairs(t) do if e[cat] and not visto[e.tradeMod.id] and (o.jewelType ~= "Radius" or t ~= g.modData.Explicit or e.RadiusJewel) then visto[e.tradeMod.id] = true; n = n + 1 end end end
  if s.calcNodesInsteadOfMods then for _ in pairs(g.modData.AllocatesXEnchant) do n = n + 1 end return n end
  if s.HeartOfTheWell then soma(g.modData.HeartOfTheWell) elseif s.AgainstTheDarkness then soma(g.modData.AgainstTheDarkness)
  elseif s.PaleSovereignsDemand then soma(g.modData.PaleSovereignsDemand) else soma(g.modData.Explicit); soma(g.modData.Implicit) end
  if o.includeCorrupted and not s.PaleSovereignsDemand then soma(g.modData.Corrupted) end
  if o.includeRunes then soma(g.modData.Rune) end
  return n
end

-- "Execute". As contas andam em `anda`, aos poucos, como o original faz a cada quadro da tela.
-- `a.somas`: totais que o anúncio precisa ter, só com a proteção das resistências ligada. Entram como modificador obrigatório, e o original
-- acerta sozinho o limite de filtros do site.
function M.executa(a)
  local tq = estado.tq
  tq.tradeTypeIndex = a.tipoDeVenda or tq.tradeTypeIndex or 1
  local c = popup(a.linha)
  tq.controls.tradeTypeSelection.selIndex = tq.tradeTypeIndex
  preenche(c, a.valores or {})
  consulta, main.api.authToken = nil, nil
  tq.controls.pbNotice.label = ""
  local g = tq.tradeQueryGenerator
  c.generateQuery.onClick()
  if not g.calcContext.co then fecha() error("O Path of Building não gera pesquisa para este espaço.", 0) end
  if a.somas and a.somas[1] then
    local l = copyTable(g.calcContext.requiredMods or {})
    for _, s in ipairs(a.somas) do l[#l + 1] = { tradeId = s.id, value = s.min } end
    g.calcContext.requiredMods = l
  end
  estado.linha, estado.total = a.linha, quantos(g)
  return { total = estado.total }
end
function M.anda(a)
  local g, t0 = estado.tq.tradeQueryGenerator, os.clock()
  while g.calcContext.co and os.clock() - t0 < (a.ms or 300) / 1000 do
    local co = g.calcContext.co
    local ok, e = coroutine.resume(co, g)
    if not ok then g.calcContext.co = nil fecha() error("O Path of Building parou no meio da conta: " .. limpo(e):gsub("\n.*", ""), 0) end
    if coroutine.status(co) == "dead" then g.calcContext.co = nil g:FinishQuery() end
  end
  local feitos = 0
  for _ in pairs(g.alreadyWeightedMods or {}) do feitos = feitos + 1 end
  if g.calcContext.co then return { feitos = feitos, total = estado.total } end
  local aviso = limpo(estado.tq.controls.pbNotice.label)
  if not consulta then error(aviso ~= "" and aviso or "O Path of Building não achou nenhum modificador que ajude neste espaço.", 0) end
  local pesos = {}
  for i, w in ipairs(g.modWeights) do pesos[i] = { id = w.tradeModId, peso = w.weight, media = w.meanStatDiff } end
  return { feitos = feitos, total = estado.total, consulta = consulta, pesos = lista(pesos) }
end
function M.para() if estado.tq then estado.tq.tradeQueryGenerator.calcContext.co = nil end fecha() return {} end

-- os números que a Forja mostra ao lado da nota: lidos da mesma conta do original, sem mudar nada nela
local FICHA = { "FireResist", "ColdResist", "LightningResist", "ChaosResist", "FireResistTotal", "ColdResistTotal", "LightningResistTotal", "ChaosResistTotal", "Str", "Dex", "Int", "ReqStr", "ReqDex", "ReqInt", "SpiritUnreserved" }
local function ficha(o) local r = {}; for _, k in ipairs(FICHA) do if type(o[k]) == "number" then r[k] = num(o[k]) end end return r end

-- O que o original faz quando os anúncios chegam: filtra, põe a qualidade no máximo, troca runas e anoint, calcula e ordena.
-- `StartQuery` fica parado só para as escolhas da janela serem anotadas sem repetir a conta dos pesos.
function M.avalia(a)
  local tq = estado.tq
  local g, l = tq.tradeQueryGenerator, a.linha
  local c = popup(l)
  preenche(c, a.valores or {})
  g.StartQuery = function() end
  local ok, e = pcall(c.generateQuery.onClick)
  g.StartQuery = nil
  if not ok then error(e, 0) end
  fecha()
  local req = tq.tradeQueryRequests
  req.SearchWithQueryWeightAdjusted = function(_, _, _, _, volta) volta(a.itens) end
  tq.resultTbl[l], tq.sortedResultTbl[l] = nil, nil
  -- o texto com o preço somado de todas as linhas não é usado aqui, e o original para nele quando o melhor anúncio não tem preço
  tq.GetTotalPriceString = function() return "" end
  -- a marca só escolhe o caminho "com resultados" do original; não é credencial e não sai daqui
  main.api.authToken = "forja-local"
  tq.ReduceOutput = nil
  local fichas, reduz = setmetatable({}, { __mode = "k" }), tq.ReduceOutput
  tq.ReduceOutput = function(s, o) local r = reduz(s, o); fichas[r] = ficha(o); return r end
  ok, e = pcall(g.requesterCallback, g.requesterContext, J.decode(a.consulta), nil)
  main.api.authToken, req.SearchWithQueryWeightAdjusted = nil, nil
  if not ok then tq.ReduceOutput = nil error(e, 0) end
  local r, t = {}, tq.resultTbl[l] or {}
  for i, x in ipairs(t) do
    local v = tq:GetResultEvaluation(l, i)[1]
    local d = {}
    for k, s in ipairs(v.statDetails) do d[k] = { stat = s.stat, label = s.label, pct = num(s.percentChange), peso = s.weightMult } end
    local it = new("Item"):Item(x.item_string)
    r[i] = { id = x.id, raw = x.item_string, nome = limpo(it.title or it.name), base = it.baseName, rar = it.rarity, nota = num(v.weight), pct = tq:GetResultScorePercent(v), detalhes = lista(d), ficha = fichas[v.output] }
  end
  local ordem = {}
  for k, modo in pairs(t[1] and tq.sortModes or {}) do
    local o = tq:SortFetchResults(l, modo)
    if o then local z = {}; for i, x in ipairs(o) do z[i] = x.index - 1 end ordem[k] = lista(z) end
  end
  tq.ReduceOutput = nil
  -- a build de hoje é medida como cada anúncio, com a peça em uso posta de novo: num cetro com bônus para aliados, o original perde
  -- resistência só por refazer a conta, e isso não é culpa do anúncio
  local calcula, base = build.calcsTab:GetMiscCalculator()
  local s, e = tq.slotTables[l], espacoDa(l)
  local minha, no = not s.unique and e and build.itemsTab.items[e.selItemId], s.nodeId or s.selectedJewelNodeId
  if minha then base = calcula({ repSlotName = no and "Jewel " .. tostring(no) or s.fullName or s.slotName, repItem = new("Item"):Item(minha:BuildRaw()) }) end
  return { itens = lista(r), ordem = ordem, fora = #a.itens - #t, antes = ficha(base) }
end

-- A build com uma peça lisa neste espaço, e com a mesma peça lisa dando 20% de cada resistência: a diferença diz quanto do que está
-- escrito na peça chega ao personagem. As duas passam pelo mesmo caminho dos anúncios, com as runas que as opções mandam.
function M.lisa(a)
  local s = estado.tq.slotTables[a.linha]
  if not s or s.unique then return {} end
  M.avalia({ linha = a.linha, valores = a.valores, consulta = "{}", itens = {} })
  local e = espacoDa(a.linha)
  local i = e and build.itemsTab.items[e.selItemId]
  if not i or not i.baseName then return {} end
  local nada = "Rarity: RARE\nLisa\n" .. i.baseName .. "\nImplicits: 0"
  local r = M.avalia({ linha = a.linha, valores = a.valores, consulta = "{}", itens = { { id = "a", item_string = nada },
    { id = "b", item_string = nada .. "\n+20% to Fire Resistance\n+20% to Cold Resistance\n+20% to Lightning Resistance\n+20% to Chaos Resistance" } } })
  return { antes = r.antes, sem = r.itens[1] and r.itens[1].ficha, com = r.itens[2] and r.itens[2].ficha }
end

-- "SearchWithQueryWeightAdjusted" original, com a resposta que a página já deu: devolve a consulta que ele faria em seguida, ou nada.
function M.ajusta(a)
  local req, r = estado.tq.tradeQueryRequests, nil
  local ids = {}
  for i = 1, math.min(a.total, 100) do ids[i] = tostring(i) end
  local vez = 0
  req.PerformSearch = function(_, _, _, q, volta)
    vez = vez + 1
    if vez == 1 then volta({ total = a.total, id = "x", result = ids }, a.total == 0 and "No Matching Results Found" or nil) else r = q end
  end
  req.FetchResults = function(_, _, _, volta) volta({ { id = "1", weight = tostring(a.maior or 0) } }) end
  local ok, e = pcall(req.SearchWithQueryWeightAdjusted, req, "poe2", "x", J.encode({ query = J.decode(a.consulta), sort = { ["statgroup.0"] = "desc" } }), function() end)
  req.PerformSearch, req.FetchResults = nil, nil
  if not ok then error(e, 0) end
  return { consulta = r and J.encode(J.decode(r).query) or nil }
end

function CHAMA(op, args)
  if not M[op] then return J.encode({ erro = "operação desconhecida: " .. op }) end
  local ok, r = pcall(M[op], J.decode(args))
  if not ok then return J.encode({ erro = limpo(r) }) end
  return J.encode({ ok = r })
end
