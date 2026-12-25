//! Idiomas do jogo. As frases vêm de `dados/idiomas/lista.json`: um idioma novo entra por arquivo, sem mudar o código.
use regex::Regex;
use serde::{Deserialize, Serialize};
use std::{
    collections::{HashMap, HashSet},
    sync::LazyLock,
};

#[derive(Deserialize)]
struct Bruto {
    codigo: String,
    nome: String,
    frases: HashMap<String, String>,
    regras: HashMap<String, String>,
    #[serde(default)]
    palavras: Vec<String>,
    #[serde(default)]
    rotulos: HashMap<String, Vec<String>>,
}
/// Um idioma e as frases fixas que o jogo escreve nele.
pub struct Idioma {
    pub codigo: String,
    pub nome: String,
    frases: HashMap<String, String>,
    palavras: HashSet<String>,
    rotulos: HashMap<String, Vec<String>>,
    pub superior: Option<Regex>,
    pub excepcional: Option<Regex>,
    pub oculto: Option<Regex>,
}
impl Idioma {
    /// Frase fixa sem os dois-pontos do fim. Vazia quando o idioma não tem.
    pub fn frase(&self, k: &str) -> &str {
        self.frases.get(k).map_or("", |s| s)
    }
    /// Nomes de um valor nos painéis de personagem e de habilidades.
    pub fn rotulo(&self, k: &str) -> &[String] {
        self.rotulos.get(k).map_or(&[], |v| v)
    }
    /// Valor de uma linha "Rótulo: valor", se ela for desse rótulo.
    pub fn depois<'a>(&self, k: &str, l: &'a str) -> Option<&'a str> {
        let f = self.frase(k);
        let r = (!f.is_empty()).then(|| l.strip_prefix(f)).flatten()?;
        r.trim_start().strip_prefix([':', '：']).map(str::trim)
    }
}

/// Todos os idiomas, na ordem do arquivo. O inglês é o primeiro.
pub static IDIOMAS: LazyLock<Vec<Idioma>> = LazyLock::new(|| {
    let v: Vec<Bruto> = serde_json::from_str(include_str!("../../../../dados/idiomas/lista.json")).expect("lista de idiomas");
    v.into_iter()
        .map(|b| {
            let r = |k: &str| b.regras.get(k).and_then(|s| Regex::new(s).ok());
            Idioma {
                superior: r("ITEM_SUPERIOR"),
                excepcional: r("ITEM_EXCEPTIONAL"),
                oculto: r("UNIDENTIFIED"),
                frases: b.frases.into_iter().map(|(k, v)| (k, v.trim().trim_end_matches([':', '：']).trim().to_string())).collect(),
                palavras: b.palavras.into_iter().collect(),
                rotulos: b.rotulos,
                codigo: b.codigo,
                nome: b.nome,
            }
        })
        .collect()
});
pub const EN: usize = 0;
pub static PT: LazyLock<usize> = LazyLock::new(|| acha("pt").unwrap_or(EN));

pub fn acha(codigo: &str) -> Option<usize> {
    IDIOMAS.iter().position(|i| i.codigo == codigo)
}

/// Idioma de um texto copiado: a primeira linha é sempre "Classe do Item: …" no idioma do jogo.
pub fn da_copia(t: &str) -> Option<usize> {
    let l = t.trim_start_matches(['\u{feff}', ' ', '\r', '\n']).lines().next()?.replace('\u{a0}', " ");
    IDIOMAS.iter().position(|i| i.depois("ITEM_CLASS", &l).is_some())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Default)]
pub enum Confianca {
    #[default]
    Nenhuma,
    Baixa,
    Media,
    Alta,
}
impl Confianca {
    pub fn nome(self) -> &'static str {
        ["Não identificado", "Baixa", "Média", "Alta"][self as usize]
    }
}

/// Alfabeto de um texto: o idioma que ele denuncia sozinho, ou "latino".
fn escrita(c: char) -> Option<&'static str> {
    Some(match c {
        '\u{0400}'..='\u{04ff}' => "ru",
        '\u{0e00}'..='\u{0e7f}' => "th",
        '\u{ac00}'..='\u{d7af}' | '\u{1100}'..='\u{11ff}' | '\u{3130}'..='\u{318f}' => "ko",
        '\u{3040}'..='\u{30ff}' => "ja",
        '\u{4e00}'..='\u{9fff}' => "han",
        c if c.is_alphabetic() => "latino",
        _ => return None,
    })
}

/// Idioma provável de linhas lidas da tela. Junta alfabeto e palavras; nunca decide por uma palavra só.
pub fn das_linhas<'a>(ls: impl Iterator<Item = &'a str>) -> (Option<usize>, Confianca) {
    let (mut letras, mut pontos) = (HashMap::<&str, u32>::new(), vec![0u32; IDIOMAS.len()]);
    for l in ls {
        for e in l.chars().filter_map(escrita) {
            *letras.entry(e).or_default() += 1;
        }
        let vistas: HashSet<String> = l.to_lowercase().split(|c: char| !c.is_alphabetic()).filter(|p| p.chars().count() > 1).map(String::from).collect();
        for p in &vistas {
            for (n, i) in IDIOMAS.iter().enumerate() {
                pontos[n] += i.palavras.contains(p) as u32;
            }
        }
    }
    let q = |k: &str| letras.get(k).copied().unwrap_or(0);
    let total: u32 = letras.values().sum();
    // japonês mistura kana e ideogramas; chinês só tem ideogramas
    let (outro, n) = [
        ("ru", q("ru")),
        ("th", q("th")),
        ("ko", q("ko")),
        ("ja", if q("ja") * 12 > q("han") { q("ja") + q("han") } else { 0 }),
        ("cmn-Hant", if q("ja") * 12 > q("han") { 0 } else { q("han") }),
    ]
    .into_iter()
    .max_by_key(|x| x.1)
    .unwrap();
    // nomes em inglês e números aparecem no meio de qualquer idioma: um quinto das letras já basta
    if n >= 6 && n * 5 >= total {
        return (acha(outro), if n >= 20 { Confianca::Alta } else { Confianca::Media });
    }
    let mut o: Vec<usize> = (0..pontos.len()).collect();
    o.sort_by_key(|i| std::cmp::Reverse(pontos[*i]));
    let (a, b) = (pontos[o[0]], pontos[o[1]]);
    match (a, b) {
        (0, _) => (None, Confianca::Nenhuma),
        _ if a >= 6 && a >= 3 * b => (Some(o[0]), Confianca::Alta),
        _ if a >= 3 && a >= 2 * b => (Some(o[0]), Confianca::Media),
        _ if a > b => (Some(o[0]), Confianca::Baixa),
        _ => (None, Confianca::Nenhuma),
    }
}

#[cfg(test)]
mod t {
    use super::*;
    fn d(s: &str) -> (&str, Confianca) {
        let (i, c) = das_linhas(s.lines());
        (i.map_or("", |i| &IDIOMAS[i].codigo), c)
    }
    #[test]
    fn acha_pelo_texto() {
        assert_eq!(d("Adds 5 to 9 Physical Damage\n12% increased Attack Speed\n+20 to all Attributes\nGrants 3 Life on Kill").0, "en");
        assert_eq!(d("Dano físico aumentado em 20%\n+12% à resistência a dano de fogo\nVelocidade de ataque aumentada em 9%").0, "pt");
        assert_eq!(d("+45 к максимуму здоровья\n12% повышение скорости атаки"), ("ru", Confianca::Alta));
        assert_eq!(d("最大ライフ +45\n火耐性 +20%").0, "ja");
        assert_eq!(d("最大生命 +45\n火焰抗性 +20%").0, "cmn-Hant");
        assert_eq!(d("Divine"), ("", Confianca::Nenhuma));
        assert_eq!(d(""), ("", Confianca::Nenhuma));
    }
    #[test]
    fn acha_pela_copia() {
        for (t, c) in [
            ("Item Class: Rings\n", "en"),
            ("Classe do Item: Anéis", "pt"),
            ("Clase de objeto: Anillos", "es"),
            ("Gegenstandsklasse: Ringe", "de"),
            ("아이템 종류: 반지", "ko"),
            ("Classe d'objet: Anneaux", "fr"),
        ] {
            assert_eq!(da_copia(t).map(|i| IDIOMAS[i].codigo.as_str()), Some(c), "{t}");
        }
        assert_eq!(da_copia("minha senha: 123"), None);
    }
}
