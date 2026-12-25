//! Código de exportação do Path of Building: base64 (url) + zlib de um XML.
use base64::{alphabet, engine::*, Engine};
use regex::Regex;
use std::{
    collections::{BTreeMap, BTreeSet},
    io::Read,
    sync::OnceLock,
};

const LIMITE: u64 = 4_000_000;

pub fn decodifica(cod: &str) -> Result<String, String> {
    let ruim = || "Esse código não é do Path of Building. Copie de novo, inteiro.".to_string();
    let limpo: String = cod
        .chars()
        .filter(|c| !c.is_whitespace() && *c != '=')
        .map(|c| match c {
            '+' => '-',
            '/' => '_',
            c => c,
        })
        .collect();
    let b64 = GeneralPurpose::new(
        &alphabet::URL_SAFE,
        GeneralPurposeConfig::new().with_decode_padding_mode(DecodePaddingMode::Indifferent).with_decode_allow_trailing_bits(true),
    );
    let z = b64.decode(limpo).map_err(|_| ruim())?;
    let mut x = String::new();
    let mut leitor = flate2::read::ZlibDecoder::new(&z[..]).take(LIMITE + 1);
    leitor.read_to_string(&mut x).map_err(|_| ruim())?;
    if x.len() as u64 > LIMITE || x.contains("<!DOCTYPE") || x.contains("<!ENTITY") {
        return Err(ruim());
    }
    if x.contains("<PathOfBuilding2") {
        Ok(x)
    } else if x.contains("<PathOfBuilding") {
        Err("Esse código é do Path of Exile 1. O programa só lê Path of Building do PoE 2.".into())
    } else {
        Err(ruim())
    }
}

pub fn codifica(xml: &str) -> String {
    let mut z = Vec::new();
    // gravar em memória não falha
    let _ = flate2::read::ZlibEncoder::new(xml.as_bytes(), flate2::Compression::default()).read_to_end(&mut z);
    general_purpose::URL_SAFE.encode(z)
}

/// Peça vestida em cada espaço, segundo o conjunto em uso. O texto serve só para comparar.
fn vestidas(xml: &str) -> BTreeMap<String, String> {
    static R: OnceLock<[Regex; 4]> = OnceLock::new();
    let [itens, usa, conjunto, espaco] = R.get_or_init(|| {
        [
            r#"(?s)<Item [^>]*?\bid="(\d+)"[^>]*>(.*?)</Item>"#,
            r#"<Items [^>]*?\bactiveItemSet="(\d+)""#,
            r#"(?s)<ItemSet ([^>]*)>(.*?)</ItemSet>"#,
            r#"<Slot ([^>]*?)/?>"#,
        ]
        .map(|r| Regex::new(r).unwrap())
    });
    let textos: BTreeMap<&str, &str> = itens.captures_iter(xml).map(|c| (c.get(1).unwrap().as_str(), c.get(2).unwrap().as_str())).collect();
    let uso = usa.captures(xml).map_or("1", |c| c.get(1).unwrap().as_str());
    let conjuntos: Vec<(&str, &str)> = conjunto.captures_iter(xml).map(|c| (c.get(1).unwrap().as_str(), c.get(2).unwrap().as_str())).collect();
    let Some(c) = conjuntos.iter().find(|c| atributo(c.0, "id") == Some(uso)).or(conjuntos.first()) else { return BTreeMap::new() };
    espaco
        .captures_iter(c.1)
        .filter_map(|e| {
            let a = e.get(1).unwrap().as_str();
            let t = textos.get(atributo(a, "itemId")?)?;
            Some((atributo(a, "name")?.to_string(), t.lines().map(str::trim).filter(|l| !l.is_empty()).collect::<Vec<_>>().join("\n")))
        })
        .collect()
}
fn atributo<'a>(tag: &'a str, nome: &str) -> Option<&'a str> {
    let i = tag.match_indices(nome).find(|(i, _)| tag[i + nome.len()..].starts_with("=\"") && (*i == 0 || tag[..*i].ends_with(char::is_whitespace)))?.0;
    tag[i + nome.len() + 2..].split('"').next()
}

/// O que ficou diferente entre duas cópias do mesmo personagem.
#[derive(Debug, Default, PartialEq)]
pub struct Diferenca {
    pub espacos: Vec<String>,
    pub nivel: bool,
    pub skills: bool,
}
pub fn diferenca(antes: &str, depois: &str) -> Diferenca {
    let (a, d) = (vestidas(antes), vestidas(depois));
    let nivel = |x: &str| x.split_once("<Build ").and_then(|r| r.1.split('>').next()).and_then(|t| atributo(t, "level").map(String::from));
    let skills = |x: &str| x.split_once("<Skills").and_then(|r| r.1.split_once("</Skills>")).map(|r| r.0.split_whitespace().collect::<Vec<_>>().join(" "));
    Diferenca {
        espacos: a.keys().chain(d.keys()).collect::<BTreeSet<_>>().into_iter().filter(|k| a.get(*k) != d.get(*k)).cloned().collect(),
        nivel: nivel(antes) != nivel(depois),
        skills: skills(antes) != skills(depois),
    }
}

/// Link de personagem do poe.ninja -> (conta, liga da página, personagem).
pub fn link_ninja(link: &str) -> Option<(String, Option<String>, String)> {
    let resto = link.trim().split_once("poe.ninja/poe2/")?.1;
    let resto = resto.split(['?', '#']).next()?;
    let p: Vec<&str> = resto.split('/').filter(|x| !x.is_empty()).collect();
    match p.as_slice() {
        ["builds", liga, "character", conta, ch, ..] => Some((conta.to_string(), Some(liga.to_string()), ch.to_string())),
        ["profile", conta, liga, "character", ch, ..] => Some((conta.to_string(), Some(liga.to_string()), ch.to_string())),
        ["profile", conta, "character", ch, ..] => Some((conta.to_string(), None, ch.to_string())),
        _ => None,
    }
}

#[cfg(test)]
mod t {
    use super::*;
    #[test]
    fn aceita_poe2_e_recusa_o_resto() {
        assert!(decodifica(&codifica("<PathOfBuilding2></PathOfBuilding2>")).is_ok());
        assert!(decodifica(&codifica("<PathOfBuilding></PathOfBuilding>")).unwrap_err().contains("Exile 1"));
        assert!(decodifica(&codifica("<!DOCTYPE a><PathOfBuilding2/>")).is_err());
        assert!(decodifica("isto não é código").is_err());
        assert!(decodifica(&codifica(&format!("<PathOfBuilding2>{}", " ".repeat(5_000_000)))).is_err());
    }
    #[test]
    fn ve_o_que_mudou_no_personagem() {
        let x = |n: u8, elmo: &str, anel: u8, gema: u8| {
            format!(
                "<PathOfBuilding2><Build characterLevelAutoMode=\"false\" level=\"{n}\"></Build><Skills a=\"1\"><Gem level=\"{gema}\"/></Skills><Items activeItemSet=\"2\" x=\"1\">\
                 <Item id=\"1\">\n{elmo}\n<ModRange id=\"1\"/></Item><Item variant=\"1\" id=\"2\">Anel</Item>\
                 <ItemSet id=\"1\"><Slot itemId=\"2\" name=\"Helmet\"/></ItemSet>\
                 <ItemSet id=\"2\"><Slot itemId=\"1\" name=\"Helmet\"/><Slot itemId=\"{anel}\" name=\"Ring 1\"/></ItemSet></Items></PathOfBuilding2>"
            )
        };
        let a = x(80, "Elmo", 0, 10);
        assert_eq!(diferenca(&a, &a), Diferenca::default());
        assert_eq!(diferenca(&a, &x(80, "Outro", 0, 10)).espacos, ["Helmet"]);
        assert_eq!(diferenca(&a, &x(80, "Elmo", 2, 10)).espacos, ["Ring 1"]);
        assert_eq!(diferenca(&x(80, "Elmo", 2, 10), &a).espacos, ["Ring 1"]);
        let d = diferenca(&a, &x(81, "Elmo", 0, 11));
        assert!(d.nivel && d.skills && d.espacos.is_empty());
    }
    #[test]
    fn links_do_ninja() {
        let l = link_ninja("https://poe.ninja/poe2/builds/liga/character/conta-1/Fulano?x=1").unwrap();
        assert_eq!(l, ("conta-1".into(), Some("liga".into()), "Fulano".into()));
        assert_eq!(link_ninja("https://poe.ninja/poe2/profile/c-1/character/F").unwrap().1, None);
        assert!(link_ninja("https://exemplo.com/a").is_none());
    }
}
