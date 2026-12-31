//! Hospeda o Path of Building (Lua) e expõe as contas como chamadas com JSON.
pub mod servico;
use mlua::prelude::*;
use std::path::Path;

const BASE: &str = r##"arg={} package.path=package.path..";../runtime/lua/?.lua;../runtime/lua/?/init.lua;./?.lua"
local u={} for k,v in pairs(string) do u[k]=v end
u.next=function(s,i,n) i=i+(n or 1) if i<1 or i>#s+1 then return nil end return i end
package.preload["lua-utf8"]=function() return u end
local function rd(f) local h=io.open(f,"rb") if not h then return nil end local s=h:read("*a") h:close() if s:sub(1,1)=="#" then s="--"..s end return s end
function loadfile(f) local s=rd(f) if not s then return nil,"cannot open "..f end
 -- a linha de dentro de uma joia de raio ("Small Passive Skills in Radius also grant ...") não passa pela porta de fora, e chega em minúsculas
 if f:match("ModParser%.lua$") then s=s:gsub("local function parseMod%(line, order%)","%0 local nossa=SUPLEMENTO(line,true) if nossa then return nossa end",1) end
 local b,e=loadstring(s,"@"..f) if not b or not f:match("ModParser%.lua$") then return b,e end
 return function(...) local ler,guarda=b(...) return function(l,j) local x=type(l)=="string" and SUPLEMENTO(l) if x then return x end return ler(l,j) end,guarda end end
function dofile(f) return assert(loadfile(f))() end
-- Lucky "with this weapon": o Path of Building pergunta sem dizer qual das mãos bate. Troca só essa pergunta, na memória; o arquivo não muda
package.preload["Modules.CalcOffence"]=function(...) local s=rd("Modules/CalcOffence.lua")
 local a='skillModList:Sum("BASE", skillCfg, damageType.."LuckyHitsChance"' local i,j=s:find(a,1,true)
 if i and not s:find(a,j,true) then local n=a:gsub("skillCfg","cfg") s=s:sub(1,i-1)..n..s:sub(j+1) end
 return assert(loadstring(s,"@Modules/CalcOffence.lua"))(...) end
print=function() end
-- o Path of Building manda o lixo crescer 4x; aqui isso prenderia o triplo da memória que ele usa
local lixo=collectgarbage lixo("setpause",110)
function collectgarbage(o,v) if o=="setpause" or o=="setstepmul" then return 0 end return lixo(o,v) end
dofile("HeadlessWrapper.lua") collectgarbage=lixo ConPrintf=function() end"##;

/// O Path of Building como ele é, sem nenhum acréscimo da Forja: é o que a busca de equipamentos usa, para dar o mesmo que o programa original.
const PURO: &str = r##"arg={} package.path=package.path..";../runtime/lua/?.lua;../runtime/lua/?/init.lua;./?.lua"
local u={} for k,v in pairs(string) do u[k]=v end
u.next=function(s,i,n) i=i+(n or 1) if i<1 or i>#s+1 then return nil end return i end
package.preload["lua-utf8"]=function() return u end
local function rd(f) local h=io.open(f,"rb") if not h then return nil end local s=h:read("*a") h:close() if s:sub(1,1)=="#" then s="--"..s end return s end
function loadfile(f) local s=rd(f) if not s then return nil,"cannot open "..f end return loadstring(s,"@"..f) end
function dofile(f) return assert(loadfile(f))() end
print=function() end
local lixo=collectgarbage
function collectgarbage(o,v) if o=="setpause" or o=="setstepmul" then return 0 end return lixo(o,v) end
dofile("HeadlessWrapper.lua") collectgarbage=lixo ConPrintf=function() end"##;

pub struct Motor {
    lua: Lua,
}

impl Motor {
    /// `pob` é a pasta com `src` e `runtime`. Muda o diretório do processo: use um processo só para o motor.
    pub fn abre(pob: &Path) -> Result<Self, String> {
        std::env::set_current_dir(pob.join("src")).map_err(|e| format!("Não achei os dados do Path of Building: {e}"))?;
        // SAFETY: o Path of Building precisa de ffi/jit; só roda o código que acompanha o programa.
        let lua = unsafe { Lua::unsafe_new() };
        let extra: LuaFunction = lua.load(include_str!("suplemento.lua")).set_name("suplemento.lua").eval().map_err(|e| e.to_string())?;
        lua.globals().set("SUPLEMENTO", extra).map_err(|e| e.to_string())?;
        lua.load(BASE).exec().map_err(|e| e.to_string())?;
        lua.load(include_str!("motor.lua")).set_name("motor.lua").exec().map_err(|e| e.to_string())?;
        // o Path of Building deixa o lixo crescer 4x; aqui a memória importa mais. O passo 400 poupa 100 MB em contas seguidas (BENCHMARKS.md)
        lua.load("collectgarbage('collect') collectgarbage('setpause',130) collectgarbage('setstepmul',400)").exec().map_err(|e| e.to_string())?;
        Ok(Self { lua })
    }

    /// O motor sem os acréscimos da Forja, com as janelas "Trader" e "Query Options" do Path of Building (mercado.lua).
    pub fn abre_puro(pob: &Path) -> Result<Self, String> {
        std::env::set_current_dir(pob.join("src")).map_err(|e| format!("Não achei os dados do Path of Building: {e}"))?;
        // SAFETY: o mesmo de `abre`.
        let lua = unsafe { Lua::unsafe_new() };
        lua.load(PURO).exec().map_err(|e| e.to_string())?;
        lua.load(include_str!("mercado.lua")).set_name("mercado.lua").exec().map_err(|e| e.to_string())?;
        lua.load("collectgarbage('collect') collectgarbage('setpause',130) collectgarbage('setstepmul',400)").exec().map_err(|e| e.to_string())?;
        Ok(Self { lua })
    }

    /// Devolve sempre um JSON: `{"ok":…}` ou `{"erro":"…"}`.
    pub fn chama(&self, op: &str, args: &str) -> String {
        let r = self.lua.globals().get::<LuaFunction>("CHAMA").and_then(|f| f.call::<String>((op, args)));
        r.unwrap_or_else(|e| serde_json::json!({ "erro": e.to_string() }).to_string())
    }

    pub fn memoria(&self) -> usize {
        self.lua.used_memory()
    }
}
