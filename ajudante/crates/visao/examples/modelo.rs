//! Lê uma imagem só com os modelos: modelo <dados> <idioma> <imagem.png> [x y l a]
use visao::{imagem::Imagem, modelo::Modelos};
fn main() {
    let a: Vec<String> = std::env::args().collect();
    let img = Imagem::png(a[3].as_ref()).unwrap();
    let t = std::time::Instant::now();
    let mut m = Modelos::novo(a[1].as_ref()).unwrap();
    println!("liga {:?}", t.elapsed());
    let n = |i: usize| a.get(i).and_then(|v| v.parse::<f32>().ok());
    let r = if let (Some(x), Some(y), Some(l), Some(h)) = (n(4), n(5), n(6), n(7)) { img.area(x, y, l, h, 0.0) } else { img.toda() };
    for v in 0..3 {
        let t = std::time::Instant::now();
        let rs = m.acha(&img, r, 1.0).unwrap();
        let t1 = t.elapsed();
        let ls = m.linhas(&img, r, 1.0, &a[2]).unwrap();
        println!("volta {v}: acha {t1:?}, acha e lê {:?}, {} linhas", t.elapsed() - t1, rs.len());
        if v == 2 {
            ls.iter().for_each(|l| println!("{:5} {:5} {:4}x{:<3} {:.2} {:?} {}", l.x, l.y, l.w, l.h, l.conf, l.cor, l.t));
        }
    }
}
