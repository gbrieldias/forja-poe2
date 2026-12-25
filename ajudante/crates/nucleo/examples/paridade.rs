//! Lê linhas {"slot","l","en"} geradas pelo original e confere a tradução. Uso: paridade <arquivo.json>
use nucleo::texto::Dicionario;
fn main() {
    let d = Dicionario::abre("dados".as_ref()).unwrap();
    let v: Vec<serde_json::Value> = serde_json::from_slice(&std::fs::read(std::env::args().nth(1).unwrap()).unwrap()).unwrap();
    let (mut ok, mut ruim) = (0, vec![]);
    for x in &v {
        let i = d.ler(x["raw"].as_str().unwrap());
        let e = x["pob"].as_str().map(String::from);
        let m = i.para_pob().map(|p| p.replace("\nCorrupted", ""));
        if m == e {
            ok += 1
        } else {
            ruim.push(format!(
                "{}\n   orig {:?}\n   novo {:?}",
                x["raw"].as_str().unwrap().lines().last().unwrap(),
                e.map(|e| e.lines().last().unwrap().to_string()),
                m.map(|e| e.lines().last().unwrap().to_string())
            ))
        }
    }
    println!("iguais {ok} de {}", v.len());
    for r in ruim.iter().take(15) {
        println!("{r}");
    }
    let t = std::time::Instant::now();
    for x in v.iter().take(1000) {
        std::hint::black_box(d.ler(x["raw"].as_str().unwrap()));
    }
    println!("leitura: {:?} por item", t.elapsed() / 1000);
}
