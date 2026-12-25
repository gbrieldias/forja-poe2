//! Mostra onde a árvore foi achada em cada imagem do jogo: encaixa <imagem.png>...
use visao::{encaixe::Desenho, imagem::Imagem};
fn main() {
    let d = Desenho::abre("../dados/arvore.json".as_ref()).unwrap();
    for p in std::env::args().skip(1) {
        let i = Imagem::png(p.as_ref()).unwrap();
        let t = std::time::Instant::now();
        println!("{} {:?} {:?}", p.rsplit('/').next().unwrap(), d.acha(&i), t.elapsed());
    }
}
