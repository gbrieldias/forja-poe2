//! Compara o motor com os números gravados. Uso: regressao <builds.json> <ref.json> [--grava]
//! --grava troca os números pelos de agora: só depois de explicar cada diferença (docs/TESTING.md).
use base64::Engine;
use std::{io::Read, time::Instant};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let le = |p: &str| -> serde_json::Value { serde_json::from_slice(&std::fs::read(p).unwrap()).unwrap() };
    let (cod, re) = (le(&a[1]), le(&a[2]));
    let alvo = std::path::absolute(&a[2]).unwrap();
    let mut novo = re.clone();
    let pob = std::fs::canonicalize("dados/pob").unwrap();
    let m = motor::Motor::abre(&pob).unwrap();
    let (mut pior, mut n, mut falhas) = (0f64, 0, 0);
    for (k, v) in re["b"].as_object().unwrap() {
        let z = base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(cod[k].as_str().unwrap().trim_end_matches('=')).unwrap();
        let mut x = String::new();
        flate2::read::ZlibDecoder::new(&z[..]).read_to_string(&mut x).unwrap();
        let t = Instant::now();
        let r = m.chama("carregar", &serde_json::json!({ "xml": x, "cru": true }).to_string());
        if r.contains("\"erro\"") {
            println!("{k} ERRO {}", &r[..r.len().min(400)]);
            falhas += 1;
            continue;
        }
        let tc = t.elapsed();
        let r: serde_json::Value = serde_json::from_str(&m.chama("resumo", "")).unwrap();
        if r["erro"].is_string() {
            println!("{k} ERRO {}", r["erro"]);
            falhas += 1;
            continue;
        }
        let mut dif = vec![];
        for s in v["sk"].as_array().unwrap() {
            let (id, d0) = (s["g"].as_str().unwrap(), s["dps"].as_f64().unwrap());
            let d1 = r["ok"]["skills"].as_array().unwrap().iter().find(|q| q["id"] == id).map(|q| q["bruto"].as_f64().unwrap()).unwrap_or(-1.0);
            let e = (d1 - d0).abs() / d0.max(1.0);
            n += 1;
            for g in novo["b"][k]["sk"].as_array_mut().unwrap().iter_mut().filter(|g| g["g"] == id && d1 >= 0.0) {
                g["dps"] = serde_json::json!(d1);
            }
            pior = pior.max(if d0 > 100.0 { e } else { 0.0 });
            if e > 0.001 && (d1 - d0).abs() > 1.0 {
                dif.push(format!("{id}: {d0:.0} -> {d1:.0}"))
            }
        }
        println!(
            "{k} carga {:.2}s total {:.2}s {}",
            tc.as_secs_f32(),
            t.elapsed().as_secs_f32(),
            if dif.is_empty() {
                "igual".into()
            } else {
                falhas += 1;
                dif.join(" | ")
            }
        );
    }
    if a.iter().any(|x| x == "--grava") {
        std::fs::write(&alvo, novo.to_string()).unwrap();
    }
    println!("skills {n}  maior diferença {:.4}%  builds com diferença {falhas}  lua {} MB", pior * 100.0, m.memoria() >> 20);
}
