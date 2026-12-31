//! Roda uma cópia oficial do Path of Building, sem nada da Forja, com um roteiro Lua. É a referência de `ferramentas/paridade.mjs`.
//! Uso: pob_oficial <pasta do Path of Building> <roteiro.lua>. Uma linha JSON entra, uma sai.
use mlua::prelude::*;
use std::io::{BufRead, Write};

fn main() {
    let a: Vec<String> = std::env::args().collect();
    let roteiro = std::fs::read_to_string(&a[2]).expect("roteiro");
    std::env::set_current_dir(std::path::Path::new(&a[1]).join("src")).expect("pasta do Path of Building");
    // SAFETY: ferramenta de teste; só roda o Path of Building oficial e o roteiro do projeto.
    let lua = unsafe { Lua::unsafe_new() };
    lua.load(&roteiro).set_name("roteiro").exec().expect("abrir");
    let f: LuaFunction = lua.globals().get("RESPONDE").expect("RESPONDE");
    for l in std::io::stdin().lock().lines().map_while(Result::ok) {
        let r: String = f.call(l).unwrap_or_else(|e| serde_json::json!({ "erro": e.to_string() }).to_string());
        writeln!(std::io::stdout(), "{r}").expect("saída");
    }
}
