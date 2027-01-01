//! Lê as telas simuladas de testes/telas. As imagens não são do jogo (ver OCR.md).
use nucleo::{
    tela::{dobra, Tela},
    texto::Dicionario,
};
use std::path::Path;
use visao::{captura, imagem::Imagem, Leitor};

#[test]
fn telas_simuladas() {
    let raiz = Path::new(env!("CARGO_MANIFEST_DIR")).join("../..");
    captura::inicia();
    let mut o = Leitor::novo(&raiz.join("../dados")).unwrap();
    assert_eq!(o.limite(), None);
    let dic = Dicionario::abre(&raiz.join("../dados")).unwrap();
    let mut le =
        |n: &str, mouse, quer: &str| -> Tela { o.analisa(&Imagem::png(&raiz.join(format!("testes/telas/{n}.png"))).unwrap(), mouse, &dic, quer).unwrap().1 };
    let tem = |t: &Tela, ls: &[&str]| {
        let i = t.item.as_ref().expect("não achou a peça");
        for l in ls {
            assert!(i.campos.iter().any(|c| dobra(&c.texto) == dobra(l)), "faltou {l:?} em {:#?}", i.campos);
        }
    };
    let t = le("espada-en-1440", Some((1450.0, 600.0)), "");
    tem(
        &t,
        &[
            "Greatsword",
            "Physical Damage: 321-716",
            "Attacks per Second: 1.15",
            "168% increased Physical Damage",
            "Adds 13 to 23 Physical Damage",
            "+3 to Level of all Melee Skills",
            "Leeches 6.5% of Physical Damage as Life",
        ],
    );
    // duas peças na tela: vale a do mouse
    tem(&le("dois-en-1440", Some((950.0, 500.0)), "item"), &["Greatsword"]);
    tem(&le("dois-en-1440", Some((1500.0, 450.0)), "item"), &["Amethyst Ring", "+31% to Fire Resistance"]);
    tem(&le("luva-pt-2160", None, ""), &["Stocky Mitts", "+92 de Vida máxima", "Velocidade de ataque aumentada em 15%"]);
    tem(&le("arco-pt-1440", None, ""), &["+2 ao nível de todas as habilidades de projétil"]);
    // a tecla de preço: o item do mouse e, sem ele, o texto da tela na mesma foto
    tem(&le("dois-en-1440", Some((950.0, 500.0)), "preco"), &["Greatsword"]);
    let p = le("personagem-en-1440", None, "");
    assert_eq!((p.painel.as_str(), p.ficha["Life"], p.ficha["ChaosResist"], p.ficha["Nivel"]), ("personagem", 2431.0, -12.0, 91.0));
    let s = le("skills-pt-1440", None, "");
    assert_eq!((s.painel.as_str(), s.skills[0].en.as_str(), s.skills[0].valores["nivel"]), ("skills", "Eviscerate", 20.0));
    drop(le);
    let sem = o.analisa(&Imagem::png(&raiz.join("testes/telas/personagem-en-1440.png")).unwrap(), Some((5.0, 5.0)), &dic, "preco").unwrap();
    assert!(sem.1.item.is_none() && sem.0.toda.len() > 5, "sem item, a tela inteira precisa vir");
}
