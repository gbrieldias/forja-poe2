//! Monta e calcula todas as fases de uma página do Mobalytics salva em disco: guia <dados> <pagina.html>...
use motor::servico::Servico;
use serde_json::json;

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let paginas: Vec<_> = a[1..].iter().map(|p| std::fs::read_to_string(p).unwrap()).collect();
    let mut s = Servico::abre(a[0].as_ref()).unwrap();
    for p in paginas {
        let g = nucleo::moba::extrai(&p).unwrap();
        println!("== {} | {} | {} | {} fases", g.nome, g.classe, g.ascendencia, g.fases.len());
        for f in &g.fases {
            let t = std::time::Instant::now();
            let m = match s.chama("montar", &json!({ "classe": g.classe, "ascendencia": g.ascendencia, "fase": f.dados })) {
                Ok(m) => m,
                Err(e) => {
                    println!("  {}: ERRO {e}", f.titulo);
                    continue;
                }
            };
            let ms = t.elapsed().as_millis();
            if std::env::var_os("XML").is_some_and(|x| x == f.id.as_str()) {
                println!("{}", nucleo::codigo::decodifica(m["codigo"].as_str().unwrap()).unwrap());
            }
            match s.chama("abrir", &json!({ "codigo": m["codigo"] })) {
                Ok(r) => println!(
                    "  {} [{}]: nível {} passivas {}/{} peças {} skill {} {} {:.0} | {} ms\n     {}",
                    f.titulo,
                    f.id,
                    m["nivel"],
                    r["nos"],
                    m["nos"],
                    r["pecas"].as_object().map_or(0, |p| p.len()),
                    r["usar"],
                    r["conta"]["modo"],
                    r["conta"]["dps"].as_f64().unwrap_or(0.0),
                    ms,
                    m["faltas"]
                ),
                Err(e) => println!("  {}: ERRO ao abrir {e}", f.titulo),
            }
        }
    }
}
