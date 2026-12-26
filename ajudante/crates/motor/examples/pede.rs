//! Abre uma build de exemplo e faz os pedidos do arquivo, um JSON por linha: {"op":…,"a":…}. "SKILL" vira a habilidade usada. Uso: pede <build> <arquivo>
use motor::servico::Servico;
use serde_json::{json, Value};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let cod: Value = serde_json::from_slice(&std::fs::read("dados/builds.json").unwrap()).unwrap();
    let linhas = std::fs::read_to_string(&a[2]).unwrap();
    let mut s = Servico::abre("dados".as_ref()).unwrap();
    let r = s.chama("abrir", &json!({ "codigo": cod[&a[1]] })).unwrap();
    for l in linhas.lines() {
        let p: Value = serde_json::from_str(&l.replace("\"SKILL\"", &r["usar"].to_string())).unwrap();
        let t = std::time::Instant::now();
        match s.chama(p["op"].as_str().unwrap(), &p["a"]) {
            Ok(v) => println!("== {:.0?}\n{}", t.elapsed(), v["l"].as_str().map_or(v.to_string(), String::from)),
            Err(e) => println!("== ERRO {e}"),
        }
    }
}
