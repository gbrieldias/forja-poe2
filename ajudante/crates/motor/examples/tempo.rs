//! Mede o tempo de cada operação e a memória após muitas trocas. Uso: tempo <build> [trocas]
use motor::servico::Servico;
use serde_json::{json, Value};
use std::time::Instant;
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let cod: Value = serde_json::from_slice(&std::fs::read("dados/builds.json").unwrap()).unwrap();
    let t = Instant::now();
    let mut s = Servico::abre("dados".as_ref()).unwrap();
    println!("ligar o motor: {:.2?}", t.elapsed());
    let mut faz = |n: &str, op: &str, a: Value| {
        let t = Instant::now();
        let r = s.chama(op, &a).unwrap();
        if !n.is_empty() {
            println!("{n}: {:.1?}", t.elapsed());
        }
        r
    };
    let r = faz("abrir a build", "abrir", json!({ "codigo": cod[&a[1]] }));
    let sk = r["usar"].clone();
    let luva = |i: usize| {
        format!("Item Class: Gloves\nRarity: Rare\nX\nStocky Mitts\n--------\nItem Level: 80\n--------\n+{} to maximum Life\n+31% to Fire Resistance\n", 20 + i)
    };
    faz("comparar luva (1a vez)", "comparar", json!({ "skill": sk, "texto": luva(0) }));
    faz("comparar luva (repetida)", "comparar", json!({ "skill": sk, "texto": luva(0) }));
    let anel = "Item Class: Rings\nRarity: Rare\nX\nRuby Ring\n--------\nItem Level: 80\n--------\n+20 to maximum Life\n";
    faz("comparar anel nos 2 espaços", "comparar", json!({ "skill": sk, "texto": anel }));
    faz("medir atributos da luva", "rende", json!({ "skill": sk, "slot": "Gloves" }));
    faz("medir atributos do personagem", "passos", json!({ "skill": sk, "passos": ["10% increased Critical Hit Chance", "+50 to maximum Life"] }));
    let n: usize = a.get(2).map_or(0, |x| x.parse().unwrap());
    let (t, mut mem) = (Instant::now(), vec![]);
    for i in 1..=n {
        faz("", "comparar", json!({ "skill": sk, "texto": luva(i) }));
        if i % (n / 5) == 0 {
            mem.push(faz("", "versao", json!({}))["mem"].as_f64().unwrap_or(0.0).round());
        }
    }
    if n > 0 {
        println!("{n} trocas diferentes: {:.1?} cada; memória do Lua (MB) ao longo: {mem:?}", t.elapsed() / n as u32);
    }
}
