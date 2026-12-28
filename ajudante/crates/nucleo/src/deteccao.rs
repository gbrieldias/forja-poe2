//! Descobre qual é a habilidade principal. Os pesos e o porquê estão em SKILL_DETECTION.md.
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Skill {
    pub id: String,
    pub nome: String,
    pub gema: String,
    pub dps: f64,
    pub modo: String,
    /// acertos por segundo x dano, mesmo quando o jogo só mostra o dano por uso; serve só para ordenar
    pub ritmo: f64,
    pub nivel: f64,
    #[serde(rename = "nivelGema")]
    pub nivel_gema: f64,
    pub qualidade: f64,
    #[serde(deserialize_with = "lista")]
    pub suportes: Vec<String>,
    pub aplicados: u32,
    #[serde(deserialize_with = "mapa")]
    pub tipos: HashMap<String, bool>,
    pub fonte: String,
    pub importada: bool,
    #[serde(rename = "noDPSTotal")]
    pub no_dps_total: bool,
    pub desligada: Option<String>,
    pub aviso: Option<String>,
    pub lacaio: bool,
    /// o dano sai em parte de conta da Forja: não disputa com o que o Path of Building calcula
    pub estimativa: bool,
    pub dano: HashMap<String, f64>,
    pub dot: f64,
    pub conjunto: u8,
    pub recarga: f64,
}
// O JSON do Lua não distingue lista vazia de objeto vazio.
fn lista<'de, D: serde::Deserializer<'de>>(d: D) -> Result<Vec<String>, D::Error> {
    Ok(serde_json::Value::deserialize(d)?.as_array().map(|v| v.iter().filter_map(|x| x.as_str().map(String::from)).collect()).unwrap_or_default())
}
fn mapa<'de, D: serde::Deserializer<'de>>(d: D) -> Result<HashMap<String, bool>, D::Error> {
    Ok(serde_json::Value::deserialize(d)?.as_object().map(|m| m.iter().map(|(k, v)| (k.clone(), v.as_bool().unwrap_or(false))).collect()).unwrap_or_default())
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum Papel {
    Dano,
    Lacaio,
    Movimento,
    Maldicao,
    Aura,
    Grito,
    Automatica,
    Apoio,
}
impl Papel {
    pub fn nome(self) -> &'static str {
        match self {
            Self::Dano => "Dano",
            Self::Lacaio => "Lacaio",
            Self::Movimento => "Movimentação",
            Self::Maldicao => "Maldição",
            Self::Aura => "Aura ou buff",
            Self::Grito => "Grito",
            Self::Automatica => "Ativada sozinha",
            Self::Apoio => "Apoio",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum Confianca {
    Alta,
    Media,
    Baixa,
}

#[derive(Debug, Clone, Serialize)]
pub struct Candidata {
    pub id: String,
    pub nome: String,
    pub papel: Papel,
    pub pontos: f64,
    pub motivos: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Deteccao {
    pub principal: Option<String>,
    pub confianca: Confianca,
    pub candidatas: Vec<Candidata>,
}

pub fn papel(s: &Skill) -> Papel {
    let t = |k: &str| s.tipos.get(k).copied().unwrap_or(false);
    if t("Herald") || t("Aura") || t("Banner") || (t("Buff") && !t("Attack") && s.dano.values().sum::<f64>() == 0.0) {
        Papel::Aura
    } else if t("AppliesCurse") || t("Mark") {
        Papel::Maldicao
    } else if t("Warcry") {
        Papel::Grito
    } else if t("Meta") || t("Triggered") || s.gema.starts_with("Cast on ") {
        Papel::Automatica
    } else if s.lacaio || t("CreatesMinion") {
        Papel::Lacaio
    } else if t("Travel") {
        Papel::Movimento
    } else if s.dps <= 0.0 || t("Guard") || t("Offering") {
        Papel::Apoio
    } else {
        Papel::Dano
    }
}

/// `invest` = quantas vezes a árvore multiplica o DPS de cada skill (medido pelo motor).
pub fn detecta(skills: &[Skill], invest: &HashMap<String, f64>) -> Deteccao {
    let certa = |s: &Skill| s.dps > 0.0 && s.desligada.is_none() && !s.estimativa;
    let so_certas = skills.iter().any(certa);
    let skills: Vec<&Skill> = skills.iter().filter(|s| !so_certas || !s.estimativa).collect();
    let forca = |s: &Skill| if s.modo == "uso" && s.ritmo > 0.0 { s.ritmo } else { s.dps };
    let maxi = |f: &dyn Fn(&Skill) -> f64| skills.iter().map(|s| f(s)).fold(0.0, f64::max).max(1e-9);
    let (md, mn, ms) = (maxi(&forca).max(1.0), maxi(&|s| s.nivel_gema), maxi(&|s| s.aplicados as f64));
    let mi = invest.values().copied().fold(1e-9, f64::max);
    let mut c: Vec<Candidata> = skills
        .iter()
        .filter(|s| s.dps > 0.0 && s.desligada.is_none())
        .map(|s| {
            let (p, mut m) = (papel(s), vec![]);
            // escala logarítmica: 10 vezes menos DPS custa 20 dos 40 pontos
            let mut x = (40.0 + 20.0 * (forca(s) / md).log10()).clamp(0.0, 40.0);
            // dano de um uso não é comparável com DPS: conta menos e a pessoa fica sabendo
            if s.modo == "uso" {
                x = (x - if s.ritmo > 0.0 { 5.0 } else { 15.0 }).max(0.0);
                m.push("o Path of Building só informa o dano por uso dela".into());
            }
            if s.dps >= md * 0.999 && s.modo != "uso" {
                m.push("tem o maior DPS calculado".to_string());
            }
            x += 20.0 * s.aplicados as f64 / ms;
            if s.aplicados as f64 >= ms {
                m.push(format!("tem {} suportes que funcionam nela", s.aplicados));
            }
            x += 10.0 * s.nivel_gema / mn;
            if let Some(i) = invest.get(&s.id) {
                x += 15.0 * i / mi;
                if *i >= mi * 0.999 && *i > 1.0 {
                    m.push(format!("é a que a árvore mais fortalece ({:.1} vezes)", i).replace('.', ","));
                }
            }
            if s.importada {
                x += 10.0;
                m.push("está marcada como principal na build importada".into());
            }
            if s.no_dps_total {
                x += 5.0;
                m.push("entra no DPS total da build importada".into());
            }
            x -= match p {
                Papel::Dano | Papel::Lacaio => 0.0,
                Papel::Movimento => 12.0,
                Papel::Automatica => 20.0,
                Papel::Aura | Papel::Maldicao | Papel::Grito | Papel::Apoio => 35.0,
            };
            if s.fonte.starts_with("Item") || s.fonte.starts_with("Tree") {
                x -= 8.0;
            }
            if !matches!(p, Papel::Dano | Papel::Lacaio) {
                m.push(format!("perde pontos por ser: {}", p.nome().to_lowercase()));
            }
            Candidata { id: s.id.clone(), nome: s.nome.clone(), papel: p, pontos: x, motivos: m }
        })
        .collect();
    c.sort_by(|a, b| b.pontos.total_cmp(&a.pontos));
    let folga = match c.as_slice() {
        [a, b, ..] => a.pontos - b.pontos,
        [_] => 99.0,
        [] => 0.0,
    };
    let maior = c.first().is_some_and(|a| skills.iter().any(|s| s.id == a.id && s.modo != "uso" && s.dps >= md * 0.999));
    let confianca = if folga >= 15.0 && maior {
        Confianca::Alta
    } else if folga >= 6.0 {
        Confianca::Media
    } else {
        Confianca::Baixa
    };
    Deteccao { principal: c.first().map(|a| a.id.clone()), confianca, candidatas: c }
}

/// A escolha da pessoa manda enquanto a habilidade existir. Se sumiu, devolve o aviso.
pub fn resolve(manual: Option<&str>, skills: &[Skill], d: &Deteccao) -> (Option<String>, Option<String>) {
    match manual {
        Some(m) if skills.iter().any(|s| s.id == m) => (Some(m.into()), None),
        Some(m) => {
            (d.principal.clone(), Some(format!("A habilidade que você escolheu ({}) não está mais na build. Escolha de novo.", m.split('#').next().unwrap_or(m))))
        }
        None => (d.principal.clone(), None),
    }
}

#[cfg(test)]
mod t {
    use super::*;
    fn s(id: &str, dps: f64, sup: u32, tipos: &[&str]) -> Skill {
        Skill {
            id: id.into(),
            nome: id.into(),
            dps,
            aplicados: sup,
            nivel_gema: 20.0,
            tipos: tipos.iter().map(|t| (t.to_string(), true)).collect(),
            dano: [("Fire".to_string(), 1.0)].into(),
            ..Default::default()
        }
    }
    #[test]
    fn estimativa_nao_disputa() {
        let mut t = s("Tornado", 9000.0, 5, &["Attack"]);
        t.estimativa = true;
        let d = detecta(&[t.clone(), s("Golpe", 700.0, 1, &["Attack"])], &HashMap::new());
        assert_eq!((d.principal.as_deref(), d.candidatas.len()), (Some("Golpe"), 1));
        assert_eq!(detecta(&[t], &HashMap::new()).principal.as_deref(), Some("Tornado"));
    }
    #[test]
    fn aura_com_mais_dps_nao_vira_principal() {
        let l = [s("Herald", 1000.0, 5, &["Herald"]), s("Golpe", 700.0, 5, &["Attack"])];
        assert_eq!(detecta(&l, &HashMap::new()).principal.as_deref(), Some("Golpe"));
    }
    #[test]
    fn duas_parecidas_baixam_a_confianca() {
        let l = [s("A", 1000.0, 5, &["Attack"]), s("B", 990.0, 5, &["Attack"])];
        assert_eq!(detecta(&l, &HashMap::new()).confianca, Confianca::Baixa);
        let l = [s("A", 1000.0, 5, &["Attack"]), s("B", 50.0, 1, &["Attack"])];
        assert_eq!(detecta(&l, &HashMap::new()).confianca, Confianca::Alta);
    }
    #[test]
    fn escolha_manual_manda_ate_sumir() {
        let l = [s("A", 1000.0, 5, &["Attack"]), s("B", 10.0, 1, &["Attack"])];
        let d = detecta(&l, &HashMap::new());
        assert_eq!(resolve(Some("B"), &l, &d), (Some("B".into()), None));
        let (p, aviso) = resolve(Some("C#1"), &l, &d);
        assert_eq!(p.as_deref(), Some("A"));
        assert!(aviso.unwrap().contains("(C)"));
    }
    #[test]
    fn dano_por_uso_nunca_da_certeza_alta() {
        let mut a = s("Martelada", 1000.0, 5, &["Attack"]);
        (a.modo, a.ritmo) = ("uso".into(), 5000.0);
        let d = detecta(&[a, s("B", 900.0, 1, &["Attack"])], &HashMap::new());
        assert_eq!(d.principal.as_deref(), Some("Martelada"));
        assert_ne!(d.confianca, Confianca::Alta);
    }
    #[test]
    fn build_sem_dano() {
        assert_eq!(detecta(&[], &HashMap::new()).principal, None);
    }
}
