-- O Path of Building oficial usado como uma pessoa usaria: abre o Trader, aperta "Find best", mexe nos controles, aperta "Execute" e deixa os quadros
-- passarem. Quem responde à pesquisa é um servidor de mentira, aqui dentro. Não usa nada do adaptador da Forja (mercado.lua): é a referência dele.
arg = {}
package.path = package.path .. ";../runtime/lua/?.lua;../runtime/lua/?/init.lua;./?.lua"
local u = {}
for k, v in pairs(string) do u[k] = v end
u.next = function(s, i, n) i = i + (n or 1) if i < 1 or i > #s + 1 then return nil end return i end
package.preload["lua-utf8"] = function() return u end
local function rd(f) local h = io.open(f, "rb") if not h then return nil end local s = h:read("*a") h:close() if s:sub(1, 1) == "#" then s = "--" .. s end return s end
function loadfile(f) local s = rd(f) if not s then return nil, "cannot open " .. f end return loadstring(s, "@" .. f) end
function dofile(f) return assert(loadfile(f))() end
print = function() end
dofile("HeadlessWrapper.lua")
ConPrintf = function() end
local J = require("dkjson")

local pedidos, servidor
launch.DownloadPage = function(_, url, volta, p)
  if not servidor then return end
  local corpo
  if url:find("/api/trade2/search/", 1, true) then
    pedidos[#pedidos + 1] = p.body
    local r = servidor.respostas[math.min(#pedidos, #servidor.respostas)]
    local ids = {}
    for i = 1, math.min(r.total, #servidor.itens) do ids[i] = "i" .. i end
    corpo = J.encode({ id = "busca" .. #pedidos, total = r.total, result = setmetatable(ids, { __jsontype = "array" }) })
  elseif url:find("/api/trade2/fetch/", 1, true) then
    local l = {}
    for id in url:match("fetch/([^?]+)"):gmatch("i(%d+)") do l[#l + 1] = servidor.itens[tonumber(id)] end
    corpo = J.encode({ result = l })
  else return end
  volta({ header = "HTTP/1.1 200 OK\r\n\r\n", body = corpo })
end

local NOMES = { corrompidos = "includeCorrupted", espelhados = "includeMirrored", runas = "augmentBehaviour", anoint = "anointBehaviour", joia = "jewelSlot", tipoJoia = "jewelType", moeda = "maxPriceType",
  preco = "maxPrice", nivel = "maxLevel", ward = "minWard", encaixes = "sockets" }
local tq
local function roda(a)
  while main.popups[1] do main:ClosePopup() end
  if a.xml then loadBuildFromXML(a.xml, "x") end
  tq = build.itemsTab.tradeQuery
  tq.pbRealm, tq.pbLeague = "poe2", "Standard"
  if a.pesos then
    local l = {}
    -- a janela "Stat Weight Multipliers" salva na ordem do catálogo, seja qual for a ordem em que a pessoa mexeu
    for _, s in ipairs(data.powerStatList) do for _, p in ipairs(a.pesos) do if s.stat == p.stat then l[#l + 1] = { label = s.label, stat = s.stat, transform = s.transform, weightMult = p.peso } end end end
    tq.statSortSelectionList = l
  end
  if a.divines then tq.pbCurrencyConversion = { poe2 = { timestamp = os.time(), Standard = a.divines } } end
  tq.tradeTypeIndex = a.tipoDeVenda or 1
  tq.resultTbl, tq.sortedResultTbl, tq.slotTables = {}, {}, {}
  -- o desenho da aba de itens faz isto antes de a pessoa abrir o Trader
  build.itemsTab:UpdateSockets()
  tq:PriceItem()
  -- o limite de pedidos por minuto conta segundos de verdade; aqui o servidor é de mentira
  tq.tradeQueryRequests.rateLimiter.NextRequestTime = function() return 0 end
  pedidos, servidor = {}, a.itens and { itens = a.itens, respostas = a.respostas } or nil
  main.api.authToken = servidor and "teste" or nil
  local linha = a.linha
  if tq.slotTables[linha].slotName ~= a.espaco then error("a linha " .. linha .. " é " .. tq.slotTables[linha].slotName .. ", e não " .. a.espaco) end
  tq.controls["bestButton" .. linha].onClick()
  local c = main.popups[1].controls
  for k, n in pairs(NOMES) do
    local v = (a.valores or {})[k]
    if v ~= nil and c[n] then
      if type(v) == "boolean" then c[n].state = v elseif k == "preco" or k == "nivel" or k == "ward" or k == "encaixes" then c[n]:SetText(tostring(v), true) else c[n]:SetSel(v) end
    end
  end
  for p, l in pairs({ modSelector = a.valores and a.valores.exige or {}, modNotSelector = a.valores and a.valores.bloqueia or {} }) do
    for i, m in ipairs(l) do
      for j, x in ipairs(c[p .. i].list) do if j > 1 and x.tradeId == m.id then c[p .. i]:SetSel(j) break end end
      if m.min then c[p .. "Min" .. i]:SetText(tostring(m.min), true) end
    end
  end
  local link
  local antes = Deflate
  Deflate = function(s) link = s return s end
  c.generateQuery.onClick()
  local g, n = tq.tradeQueryGenerator, 0
  repeat
    for _, f in pairs(main.onFrameFuncs) do f() end
    n = n + 1
  until not g.calcContext.co and n > 60 or n > 100000
  Deflate = antes
  main.api.authToken = nil
  local r = { aviso = tq.controls.pbNotice.label, link = link, pedidos = setmetatable(pedidos, { __jsontype = "array" }), mods = {}, itens = {}, ordem = {} }
  for i, w in ipairs(g.modWeights or {}) do r.mods[i] = { id = w.tradeModId, peso = w.weight, media = w.meanStatDiff } end
  for i, x in ipairs(tq.resultTbl[linha] or {}) do
    local e = tq:GetResultEvaluation(linha, i)[1]
    local d = {}
    for k, s in ipairs(e.statDetails) do d[k] = { stat = s.stat, pct = s.percentChange } end
    r.itens[i] = { id = x.id, raw = x.item_string, nota = e.weight, pct = tq:GetResultScorePercent(e), detalhes = d }
  end
  if #r.itens > 0 then
    for k, m in pairs(tq.sortModes) do
      local o = tq:SortFetchResults(linha, m)
      if o then local z = {} for i, x in ipairs(o) do z[i] = x.index - 1 end r.ordem[k] = z end
    end
    -- quem só entende a página: o texto de cada anúncio, como o original o monta a partir da resposta do site
    r.textos = {}
    tq.tradeQueryRequests:FetchResultBlock("https://x/api/trade2/fetch/" .. a.todos .. "?query=x", function(l) for i, x in ipairs(l) do r.textos[i] = { id = x.id, item_string = x.item_string, currency = x.currency, amount = x.amount, weight = x.weight, trader = "t" } end end)
    for _ = 1, 5 do main.onFrameFuncs.TradeQueryRequests() end
  end
  return r
end
-- as peças das builds de exemplo no formato em que o site as entrega: são os anúncios de mentira
local function pecas(a)
  loadBuildFromXML(a.xml, "x")
  local l = {}
  for _, s in ipairs(build.itemsTab.orderedSlots) do
    local i = build.itemsTab.items[s.selItemId]
    if i and i.base and i.rarity ~= "UNIQUE" and i.rarity ~= "RELIC" then
      local function linhas(t) local r = {} for _, m in ipairs(t or {}) do if i:CheckModLineVariant(m) then r[#r + 1] = { description = itemLib.applyRange(m.line, m.range or 0.5, m.valueScalar or 1, m.corruptedRange), flags = { crafted = m.crafted, fractured = m.fractured, desecrated = m.desecrated } } end end return r end
      local soquetes = {}
      for k = 1, #i.sockets do soquetes[k] = { group = k } end
      l[#l + 1] = { slot = s.slotName, item = { rarity = i.rarity:sub(1, 1) .. i.rarity:sub(2):lower(), name = i.rarity == "MAGIC" and "" or i.title or "", typeLine = i.rarity == "MAGIC" and i.name or i.baseName, ilvl = i.itemLevel or 80, corrupted = i.corrupted or nil, mirrored = i.mirrored or nil,
        sockets = soquetes, enchantMods = linhas(i.enchantModLines), runeMods = linhas(i.runeModLines), implicitMods = linhas(i.implicitModLines), explicitMods = linhas(i.explicitModLines) } }
    end
  end
  return l
end
function RESPONDE(l)
  local ok, r = pcall(function() local a = J.decode(l) return a.pecas and pecas(a) or roda(a) end)
  if not ok then return J.encode({ erro = tostring(r) }) end
  return J.encode({ ok = r })
end
