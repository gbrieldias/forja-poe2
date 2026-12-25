//! Compara a habilidade detectada com a que o poe.ninja registra para cada personagem. Uso: avalia <gabarito.json> <parte> <total>
use motor::servico::Servico;
use serde_json::{json, Value};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let le = |p: &str| -> Value { serde_json::from_slice(&std::fs::read(p).unwrap()).unwrap() };
    let (cod, gab, i0, n): (_, _, usize, usize) = (le("dados/builds.json"), le(&a[1]), a[2].parse().unwrap(), a[3].parse().unwrap());
    let mut s = Servico::abre("dados".as_ref()).unwrap();
    for (i, (k, g)) in gab.as_object().unwrap().iter().enumerate() {
        if i % n != i0 {
            continue;
        }
        let r = s.chama("abrir", &json!({ "codigo": cod[k] })).unwrap();
        let u = r["usar"].as_str().unwrap_or("-").split('#').next().unwrap().to_string();
        let imp = r["skills"].as_array().unwrap().iter().find(|s| s["importada"] == true).map(|s| s["gema"].to_string()).unwrap_or_default();
        let c: Vec<String> = r["deteccao"]["candidatas"]
            .as_array()
            .unwrap()
            .iter()
            .take(3)
            .map(|c| format!("{} {:.0}", c["id"].as_str().unwrap(), c["pontos"].as_f64().unwrap()))
            .collect();
        println!(
            "{} {k} gabarito={g} usou={u} conf={} importada={imp} [{}]",
            if g == u.as_str() { "OK " } else { "DIF" },
            r["deteccao"]["confianca"],
            c.join(", ")
        );
    }
}
