//! Lê textos de item (lista JSON) e grava o que vai para o Path of Building. Uso: despejo <entrada.json> <saida.json>
use nucleo::texto::Dicionario;
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let d = Dicionario::abre("dados".as_ref()).unwrap();
    let v: Vec<String> = serde_json::from_slice(&std::fs::read(&a[1]).unwrap()).unwrap();
    let t = std::time::Instant::now();
    let r: Vec<_> = v.iter().map(|x| d.ler(x).para_pob()).collect();
    println!("{} itens, {:?} por item", v.len(), t.elapsed() / v.len().max(1) as u32);
    std::fs::write(&a[2], serde_json::to_vec(&r).unwrap()).unwrap();
}
