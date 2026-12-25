//! A mesma peça, escrita em cada idioma do jogo, tem de virar o mesmo texto para o Path of Building.
use nucleo::{idioma::IDIOMAS, texto::Dicionario};
use serde_json::Value;
use std::path::PathBuf;

fn dados() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../../dados")
}
fn json(p: &str) -> Value {
    serde_json::from_slice(&std::fs::read(dados().join(p)).unwrap()).unwrap()
}

#[test]
fn mesma_peca_mesmo_resultado() {
    let (dic, cat) = (Dicionario::abre(&dados()).unwrap(), json("catalogo.json"));
    let quer = [
        "# to maximum Life",
        "#% to Fire Resistance",
        "#% to Chaos Resistance",
        "#% increased Attack Speed",
        "#% increased Physical Damage",
        "Adds # to # Physical Damage",
        "#% increased Critical Damage Bonus",
        "# to Level of all Melee Skills",
        "Leeches #% of Physical Damage as Life",
    ];
    let base = "Greatsword";
    let itens = cat["itens"].as_array().unwrap();
    let ib = itens.iter().position(|x| x["ref"] == base && x["ns"] == "ITEM").unwrap();
    let div = itens.iter().position(|x| x["tag"] == "divine").unwrap();
    let mut certo: Option<String> = None;
    for (n, id) in IDIOMAS.iter().enumerate() {
        let l = json(&format!("idiomas/{}.json", id.codigo));
        let nome = |i: usize| l["nomes"][i.to_string()].as_str().unwrap_or(itens[i]["ref"].as_str().unwrap()).to_string();
        let mods: Vec<String> = quer
            .iter()
            .map(|r| {
                let st = cat["stats"].as_array().unwrap().iter().position(|s| s["ref"] == *r).unwrap_or_else(|| panic!("{r}"));
                let t = l["mods"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .find(|m| m[0] == st && m.as_array().unwrap().len() == 2)
                    .unwrap_or_else(|| panic!("{}: {r}", id.codigo));
                let mut v = ["12", "31"].iter().cycle();
                let mut o = String::new();
                t[1].as_str().unwrap().chars().for_each(|c| if c == '#' { o += v.next().unwrap() } else { o.push(c) });
                o
            })
            .collect();
        let f = |k| id.frase(k);
        let raw = format!(
            "{}: ?\n{}: {}\nDoom Edge\n{}\n--------\n{}: +20%\n{}: 100-200\n{}: 1{}5\n--------\n{}: 80\n--------\n{}\n--------\n{}",
            f("ITEM_CLASS"),
            f("RARITY"),
            f("RARITY_RARE"),
            nome(ib),
            f("QUALITY"),
            f("PHYSICAL_DAMAGE"),
            f("ATTACK_SPEED"),
            // decimal com vírgula onde o idioma usa vírgula
            if n % 2 == 0 { "." } else { "," },
            f("ITEM_LEVEL"),
            mods.join("\n"),
            f("CORRUPTED"),
        );
        assert!(nucleo::texto::parece_item(&raw), "{}", id.codigo);
        let i = dic.ler(&raw);
        assert_eq!(i.idioma, id.codigo);
        assert!(i.falta.is_empty(), "{}: {:?}", id.codigo, i.falta);
        let a = i.arma.as_ref().unwrap_or_else(|| panic!("{} sem arma", id.codigo));
        assert_eq!((a.min, a.max, a.aps), (100.0, 200.0, 1.5), "{}", id.codigo);
        let pob = i.para_pob().unwrap();
        assert_eq!(&pob, certo.get_or_insert(pob.clone()), "{}", id.codigo);
        // a moeda aparece em inglês, venha de onde vier
        assert_eq!(dic.moeda(&nome(div)), Some(("divine", "Divine Orb")), "{}", id.codigo);
    }
    let p = certo.unwrap();
    assert!(p.contains("Adds 12 to 31 Physical Damage") && p.contains("Corrupted") && p.contains("Quality: 20"), "{p}");
    for (a, m) in [("div", "Divine Orb"), ("ex", "Exalted Orb"), ("Chaos", "Chaos Orb"), ("mirror", "Mirror of Kalandra")] {
        assert_eq!(dic.moeda(a).map(|x| x.1), Some(m));
    }
}

/// "more" e "less" são o mesmo atributo com sinais trocados: o sentido não pode virar.
#[test]
fn mais_nao_vira_menos() {
    let dic = Dicionario::abre(&dados()).unwrap();
    for (cab, l, en) in [
        ("Item Class: ?\nRarity: Rare", "7% more Damage", "7% more Damage"),
        ("Item Class: ?\nRarity: Rare", "7% less Damage", "7% less Damage"),
        ("Item Class: ?\nRarity: Rare", "20% reduced Attack Speed", "20% reduced Attack Speed"),
        ("Item Class: ?\nRarity: Rare", "+20 to maximum Life", "+20 to maximum Life"),
        ("Classe do Item: ?\nRaridade: Raro", "+7% de dano", "7% more Damage"),
        ("Classe do Item: ?\nRaridade: Raro", "-7% de dano", "7% less Damage"),
        ("Classe do Item: ?\nRaridade: Raro", "+7% de vida máxima", "7% more maximum Life"),
    ] {
        let i = dic.ler(&format!("{cab}\nX\nY\n--------\n{}: 80\n--------\n{l}", if cab.starts_with('I') { "Item Level" } else { "Nível do Item" }));
        assert_eq!(i.mods.first().map(|m| m.en.as_str()), Some(en), "{l}");
    }
}

/// Todos os atributos de peça, um por um: o que cada idioma vira tem de ser o que o inglês vira.
#[test]
fn todos_os_atributos() {
    let (dic, cat) = (Dicionario::abre(&dados()).unwrap(), json("catalogo.json"));
    let stats = cat["stats"].as_array().unwrap();
    // em inglês o mesmo atributo pode ter mais de um texto: vale qualquer um deles
    let mut en: Vec<Vec<String>> = vec![vec![]; stats.len()];
    let mut fora = vec![];
    for id in IDIOMAS.iter() {
        let l = json(&format!("idiomas/{}.json", id.codigo));
        let (mut n, mut dif, mut sem) = (0, vec![], 0);
        for m in l["mods"].as_array().unwrap() {
            let (st, t) = (m[0].as_u64().unwrap() as usize, m[1].as_str().unwrap());
            if m.as_array().unwrap().len() != 2 || !stats[st]["exp"].is_number() {
                continue;
            }
            let raw = format!(
                "{}: ?\n{}: {}\nX\nGreatsword\n--------\n{}: 80\n--------\n{}",
                id.frase("ITEM_CLASS"),
                id.frase("RARITY"),
                id.frase("RARITY_RARE"),
                id.frase("ITEM_LEVEL"),
                t.replace('#', "7")
            );
            let i = dic.ler(&raw);
            n += 1;
            let Some(x) = i.mods.first() else {
                sem += 1;
                continue;
            };
            if id.codigo == "en" {
                en[st].push(x.en.clone())
            } else if !en[st].iter().any(|e| e.trim_start_matches('+') == x.en.trim_start_matches('+')) {
                dif.push(format!("{t} => {} (inglês: {:?})", x.en, en[st]))
            }
        }
        println!("{}: {n} textos, {sem} não lidos, {} diferentes do inglês", id.codigo, dif.len());
        dif.iter().take(if std::env::var_os("FALA").is_some() { 400 } else { 0 }).for_each(|d| println!("   {d}"));
        fora.push((sem + dif.len()) as f32 / n as f32);
    }
    assert!(fora.iter().all(|f| *f < 0.01), "{fora:?}");
}
