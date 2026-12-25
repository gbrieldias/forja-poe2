//! Moedas de troca. O nome é sempre o inglês, em qualquer idioma da interface ou do jogo.
//! O catálogo completo está em `dados/catalogo.json`; aqui ficam as de preço e as abreviações da comunidade.

pub const PRINCIPAIS: [(&str, &str); 3] = [("divine", "Divine Orb"), ("exalted", "Exalted Orb"), ("chaos", "Chaos Orb")];

pub fn nome(codigo: &str) -> &str {
    PRINCIPAIS.iter().find(|m| m.0 == codigo).map_or(codigo, |m| m.1)
}
/// Abreviação da comunidade -> código do trade. O que não é abreviação volta igual.
pub fn curto(s: &str) -> &str {
    match s {
        "d" | "div" | "divs" | "divine" | "divines" | "divine orb" | "divine orbs" => "divine",
        "ex" | "exa" | "exalt" | "exalts" | "exalted" | "exalteds" | "exalted orb" | "exalted orbs" => "exalted",
        "c" | "chaos" | "chaos orb" | "chaos orbs" => "chaos",
        "mirrors" | "mirror of kalandra" => "mirror",
        s => s,
    }
}
/// "5", "2,5 div", "300ex": quantia e, se a pessoa escreveu, o código da moeda.
pub fn quantia(s: &str) -> Option<(f64, Option<&'static str>)> {
    let s = s.trim().to_lowercase();
    let i = s.find(|c: char| !(c.is_ascii_digit() || c == '.' || c == ',')).unwrap_or(s.len());
    let v = s[..i].replace(',', ".").parse::<f64>().ok().filter(|v| v.is_finite())?;
    match s[i..].trim() {
        "" => Some((v, None)),
        m => PRINCIPAIS.iter().find(|p| p.0 == curto(m)).map(|p| (v, Some(p.0))),
    }
}

#[cfg(test)]
mod t {
    use super::*;
    #[test]
    fn quantias() {
        assert_eq!(quantia("5"), Some((5.0, None)));
        assert_eq!(quantia("2,5 div"), Some((2.5, Some("divine"))));
        assert_eq!(quantia("300EX"), Some((300.0, Some("exalted"))));
        assert_eq!(quantia("10 Chaos Orb"), Some((10.0, Some("chaos"))));
        assert_eq!(quantia("5 bananas"), None);
        assert_eq!(quantia("div"), None);
        assert_eq!(nome("exalted"), "Exalted Orb");
    }
}
