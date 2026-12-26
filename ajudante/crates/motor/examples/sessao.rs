//! Abre uma sessão gravada em JSON (codigo, pecas, skills, cenario, combate) e mostra o resumo contra cada inimigo pedido. Uso: sessao <arquivo> <cenario>...
use motor::servico::Servico;
use serde_json::Value;
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let mut p: Value = serde_json::from_slice(&std::fs::read(&a[1]).unwrap()).unwrap();
    let mut s = Servico::abre("dados".as_ref()).unwrap();
    for c in &a[2..] {
        p["cenario"] = c.as_str().into();
        let r = s.chama("abrir", &p).unwrap();
        println!("{}", serde_json::json!({ "cenario": c, "conta": r["conta"], "est": r["estados"], "fora": r["fora"], "notas": r["notas"], "skills": r["skills"] }));
    }
}
