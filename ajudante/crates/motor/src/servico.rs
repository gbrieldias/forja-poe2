//! O que o processo de cálculo sabe fazer. Entra e sai JSON; a interface nunca fala com o Lua.
use crate::Motor;
use nucleo::{busca, codigo, deteccao, texto::Dicionario};
use serde_json::{json, Value};
use std::{collections::HashMap, path::Path};

type R = Result<Value, String>;

pub struct Servico {
    motor: Motor,
    dic: Dicionario,
    /// nomes e atributos ficam em inglês, como no jogo
    ingles: bool,
}

fn txt<'a>(a: &'a Value, k: &str) -> Result<&'a str, String> {
    a[k].as_str().ok_or_else(|| format!("faltou {k}"))
}

/// Opções de combate de cada cenário: o inimigo, e a Rage e as cargas que a pessoa escolheu. O que ela não escolheu fica como a build definiu.
pub fn cenario(nome: &str, proprio: &Value, combate: &Value) -> Value {
    let mut o = inimigo(nome, proprio);
    for (k, v) in combate.as_object().into_iter().flatten() {
        let q = v.as_f64().unwrap_or(0.0);
        let carga = match k.as_str() {
            "rage" => {
                o["multiplierRage"] = json!(q);
                continue;
            }
            "chamas" => {
                o["purpleFlameStacks"] = json!(q.min(10.0));
                continue;
            }
            // não são opções do Path of Building: a camada em Lua tira daqui e aplica
            "ambush" => {
                o["forjaAmbush"] = json!(q > 0.0);
                continue;
            }
            "darkness" => {
                o["forjaDarkness"] = json!(q);
                continue;
            }
            "acertos" => {
                o["forjaAcertos"] = json!(q.clamp(0.0, 100.0));
                continue;
            }
            "archon" => {
                o["forjaArchon"] = json!(q > 0.0);
                continue;
            }
            // situações da Forja: a lista e o que cada uma faz ficam em suplemento.lua
            s if s.starts_with("s_") => {
                o[format!("forja:{s}")] = json!(q);
                continue;
            }
            "power" => "Power",
            "frenzy" => "Frenzy",
            "endurance" => "Endurance",
            _ => continue,
        };
        o[format!("use{carga}Charges")] = json!(q > 0.0);
        // 99: o máximo da build, que o Path of Building usa quando ninguém diz a quantidade. `false` tira a que veio na build
        o[format!("override{carga}Charges")] = if q < 99.0 { json!(q) } else { json!(false) };
    }
    o
}
fn inimigo(nome: &str, proprio: &Value) -> Value {
    match nome {
        "mapa" => json!({ "enemyIsBoss": "None" }),
        "raro" => json!({ "enemyIsBoss": "None", "conditionEnemyRareOrUnique": true }),
        "boss" => json!({ "enemyIsBoss": "Boss" }),
        "pinaculo" => json!({ "enemyIsBoss": "Pinnacle" }),
        "proprio" => {
            let mut o = json!({ "enemyIsBoss": "None" });
            for (k, v) in proprio.as_object().into_iter().flatten() {
                o[k] = v.clone();
            }
            o
        }
        _ => json!({}),
    }
}

impl Servico {
    pub fn abre(dados: &Path) -> Result<Self, String> {
        let dados = dados.canonicalize().map_err(|e| format!("Não achei a pasta de dados: {e}"))?;
        Ok(Self { dic: Dicionario::abre(&dados)?, motor: Motor::abre(&dados.join("pob"))?, ingles: false })
    }

    fn lua(&self, op: &str, a: &Value) -> R {
        let mut r: Value = serde_json::from_str(&self.motor.chama(op, &a.to_string())).map_err(|e| e.to_string())?;
        if let Some(e) = r["erro"].as_str() {
            return Err(match e {
                "BASE" => "Não reconheci a base desse item.".into(),
                "SKILL" => "Essa habilidade não está mais na build. Escolha outra.".into(),
                "SEMPECA" => "Não há peça nesse espaço da build.".into(),
                "SLOT" => "Esse espaço não existe.".into(),
                "ENCAIXES" => "Esta peça não aceita tantos encaixes.".into(),
                "RUNA" => "Uma das runas escolhidas não entra nesta peça.".into(),
                "SUPORTE" => "O Path of Building não conhece um dos suportes escolhidos.".into(),
                e => {
                    eprintln!("motor: {e}");
                    format!("O Path of Building não conseguiu calcular: {}", e.lines().next().unwrap_or(""))
                }
            });
        }
        Ok(r["ok"].take())
    }

    fn pt(&self, x: &str) -> String {
        if self.ingles { x.to_string() } else { self.dic.pt(x).to_string() }
    }
    fn linha_pt(&self, x: &str) -> String {
        if self.ingles { x.to_string() } else { self.dic.linha_pt(x) }
    }

    pub fn chama(&mut self, op: &str, a: &Value) -> R {
        match op {
            "abrir" => {
                let xml = codigo::decodifica(txt(a, "codigo")?)?;
                let c =
                    self.lua("carregar", &json!({ "xml": xml, "pecas": a["pecas"], "nivel": a["nivel"], "skills": a["skills"], "cru": a["cru"], "cenario": cenario(a["cenario"].as_str().unwrap_or(""), &a["proprio"], &a["combate"]) }))?;
                let mut r = self.resumo(a["manual"].as_str())?;
                r["ruins"] = c["ruins"].clone();
                r["notas"] = c["notas"].clone();
                r["bases"] = c["bases"].clone();
                Ok(r)
            }
            "montar" => {
                let mut r = self.lua("montar", a)?;
                r["codigo"] = codigo::codifica(txt(&r, "xml")?).into();
                r["xml"].take();
                Ok(r)
            }
            "cenario" => {
                self.lua("cenario", &json!({ "valores": cenario(txt(a, "nome")?, &a["proprio"], &a["combate"]) }))?;
                self.resumo(a["manual"].as_str())
            }
            "resumo" => self.resumo(a["manual"].as_str()),
            "vestir" => {
                self.lua("vestir", a)?;
                self.resumo(a["manual"].as_str())
            }
            "nomes" => {
                self.ingles = a["ingles"] == true;
                Ok(json!({}))
            }
            "ler" => self.ler(txt(a, "texto")?, a["todos"] == true),
            "anuncios" => { let t = txt(a, "texto")?; Ok(json!({ "l": self.anuncios(t), "total": nucleo::tela::total(t) })) }
            "comparar" => self.comparar(a),
            "unicos" => self.unicos(a),
            "lisa" | "rage" | "suportes" | "partes" | "oficina" | "falta" | "mapa" | "sem" | "varias" | "conjuntos" => self.lua(op, a),
            "bases" => {
                let mut r = self.lua(op, a)?;
                for x in r["l"].as_array_mut().into_iter().flatten() {
                    x["pt"] = json!(self.pt(x["nome"].as_str().unwrap_or("")));
                    x["categoria"] = json!(busca::categoria(x["tipo"].as_str().unwrap_or("")));
                }
                Ok(r)
            }
            "linhas" | "passos" | "rende" | "sonda" => {
                let mut r = self.lua(op, a)?;
                self.traduz(&mut r["l"]);
                Ok(r)
            }
            "rendeRunas" | "trocaSuportes" | "rendeSuportes" => self.lua(op, a),
            "runas" => {
                let mut r = self.lua(op, a)?;
                for x in r["l"].as_array_mut().into_iter().flatten() {
                    x["pt"] = json!(self.pt(x["nome"].as_str().unwrap_or("")));
                    self.traduz(&mut x["linhas"]);
                }
                Ok(r)
            }
            "craft" => {
                let mut r = self.lua(op, a)?;
                self.traduz(&mut r["mods"]);
                self.traduz(&mut r["duvida"]);
                Ok(r)
            }
            "atual" => {
                let mut r = self.lua(op, a)?;
                // espaço vazio: a tabela vazia do Lua chega como lista
                if r.is_array() {
                    r = json!({ "raw": null, "info": null });
                }
                self.traduz_peca(&mut r["info"]);
                Ok(r)
            }
            "procuraveis" => self.procuraveis(a),
            // nomes de gemas, peças e linhas em português; o que não está no dicionário volta igual
            "traduz" => {
                let l = |k: &str| a[k].as_array().into_iter().flatten().filter_map(|x| x.as_str());
                Ok(json!({ "nomes": l("nomes").map(|x| self.pt(x)).collect::<Vec<_>>(), "linhas": l("linhas").map(|x| self.linha_pt(x)).collect::<Vec<_>>(), "frases": l("frases").map(|x| self.dic.frase_pt(x)).collect::<Vec<_>>() }))
            }
            // o que mudou entre duas cópias do personagem
            "diferenca" => {
                let d = codigo::diferenca(&codigo::decodifica(txt(a, "de")?)?, &codigo::decodifica(txt(a, "para")?)?);
                Ok(json!({ "espacos": d.espacos, "nivel": d.nivel, "skills": d.skills }))
            }
            "exporta" => self.lua(op, a),
            // só o texto que o Path of Building lê, sem olhar para a build: é o que a busca de equipamentos recebe
            "crus" => Ok(json!(a["textos"].as_array().into_iter().flatten().filter_map(|x| x.as_str()).map(|t| self.dic.ler(t).para_pob().map(|r| self.implicitos(r))).collect::<Vec<_>>())),
            "versao" => self.lua("versao", a),
            "classes" => self.lua("classes", a),
            _ => Err(format!("operação desconhecida: {op}")),
        }
    }

    fn resumo(&self, manual: Option<&str>) -> R {
        let mut r = self.lua("resumo", &json!({}))?;
        let sk: Vec<deteccao::Skill> = serde_json::from_value(r["skills"].clone()).unwrap_or_default();
        let mut top: Vec<&deteccao::Skill> = sk.iter().filter(|s| s.dps > 0.0 && !s.estimativa).collect();
        top.sort_by(|a, b| b.dps.total_cmp(&a.dps));
        let ids: Vec<&str> = top.iter().take(4).map(|s| s.id.as_str()).collect();
        let inv: HashMap<String, f64> =
            if ids.len() > 1 { serde_json::from_value(self.lua("investimento", &json!({ "ids": ids }))?).unwrap_or_default() } else { HashMap::new() };
        let d = deteccao::detecta(&sk, &inv);
        let (usar, aviso) = deteccao::resolve(manual, &sk, &d);
        for s in r["skills"].as_array_mut().into_iter().flatten() {
            let nome = s["nome"].as_str().unwrap_or("").trim().to_string();
            s["pt"] = json!(self.pt(&nome));
            let sup: Vec<String> = s["suportes"].as_array().into_iter().flatten().filter_map(|x| x.as_str()).map(|x| self.pt(x)).collect();
            s["suportesPt"] = json!(sup);
            let id = s["id"].as_str().unwrap_or("").to_string();
            if let Some(q) = sk.iter().find(|q| q.id == id) {
                s["papel"] = json!(deteccao::papel(q).nome());
            }
        }
        for (_, p) in r["pecas"].as_object_mut().into_iter().flatten() {
            self.traduz_peca(p);
        }
        self.traduz(&mut r["fora"]);
        r["deteccao"] = json!(d);
        r["usar"] = json!(usar);
        r["avisoSkill"] = json!(aviso);
        // sem habilidade de dano as defesas ainda contam: a build pode ser de suporte ou estar no começo
        let u = r["usar"].as_str().unwrap_or("").to_string();
        r["conta"] = self.lua("conta", &json!({ "skill": u })).unwrap_or(Value::Null);
        Ok(r)
    }

    fn traduz(&self, l: &mut Value) {
        for x in l.as_array_mut().into_iter().flatten() {
            let Some(t) = x["t"].as_str() else { continue };
            x["pt"] = json!(t.split(" / ").map(|p| self.linha_pt(p)).collect::<Vec<_>>().join(" / "));
        }
    }
    fn traduz_peca(&self, p: &mut Value) {
        if !p.is_object() {
            return;
        }
        self.traduz(&mut p["linhas"]);
        for (k, d) in [("base", "basePt"), ("nome", "nomePt")] {
            let v = p[k].as_str().unwrap_or("").to_string();
            p[d] = if k == "base" || p["rar"] == "UNIQUE" { json!(self.pt(&v)) } else { json!(v) };
        }
        let base = p["base"].as_str().unwrap_or("").to_string();
        let tipo = self.dic.tipo_da_base(&base).map(String::from).or_else(|| p["tipo"].as_str().map(String::from)).unwrap_or_default();
        p["categoria"] = json!(if tipo == "Flask" { Some(busca::frasco(&base)) } else { busca::categoria(&tipo) });
        p["classe"] = json!(tipo);
    }

    /// Tudo que serve para procurar preço de um item, de qualquer categoria. O que o Path of Building não conhece sai do catálogo.
    fn procuraveis(&self, a: &Value) -> R {
        let i = a["texto"].as_str().map(|t| self.dic.ler(t));
        let raw = match &i {
            Some(i) => i.para_pob().map(|r| self.implicitos(r)),
            None => Some(txt(a, "raw")?.to_string()),
        };
        let mut r = match raw.as_ref().map(|raw| self.lua("procuraveis", &json!({ "raw": raw }))) {
            Some(Ok(r)) => r,
            x => {
                let Some(i) = i.as_ref().filter(|i| i.base.is_some() || i.gema.is_some()) else {
                    return Err(x.and_then(Result::err).unwrap_or_else(|| "Não reconheci a base desse item.".into()));
                };
                let nome = i.gema.clone().or_else(|| i.base.clone()).unwrap_or_default();
                let l: Vec<Value> = i.mods.iter().map(|m| json!({ "t": m.en, "k": match m.marca.as_deref() { Some("rune") => "runa", Some("implicit") => "implicito", Some("enchant") => "encanto", _ => "explicito" } })).collect();
                json!({ "foraDoPob": true, "linhas": [], "info": { "nome": i.unico.clone().unwrap_or_else(|| if i.gema.is_some() { nome.clone() } else { i.nome.clone() }), "base": nome, "rar": i.raridade, "tipo": i.tipo, "ilvl": i.ilvl,
                    "q": i.qualidade, "nivelReq": 0, "corrompido": i.corrompido, "linhas": l, "naoLidas": [], "concede": [] } })
            }
        };
        self.traduz(&mut r["linhas"]);
        self.traduz_peca(&mut r["info"]);
        r["raw"] = json!(raw);
        if let Some(i) = i {
            if let Some(g) = &i.gema {
                r["info"]["categoria"] = json!(self.dic.tipo_da_gema(g).and_then(busca::categoria));
                r["info"]["classe"] = json!(self.dic.tipo_da_gema(g));
                r["info"]["nomePt"] = json!(self.pt(g));
            }
            r["lido"] = json!({ "extras": i.extras, "identificado": i.identificado, "espelhado": i.espelhado, "santificado": i.santificado, "falta": i.falta, "gema": i.gema });
        }
        Ok(r)
    }

    fn implicitos(&self, raw: String) -> String {
        let r = self.lua("implicitos", &json!({ "raw": raw }));
        r.ok().and_then(|r| r["raw"].as_str().map(String::from)).unwrap_or(raw)
    }
    fn ler(&self, t: &str, todos: bool) -> R {
        // o texto que o próprio Path of Building copia já está no formato dele: relê-lo como cópia do jogo só perderia dados
        if todos && t.lines().any(|l| l.starts_with("Implicits: ")) {
            let mut e = self.lua("encaixa", &json!({ "raw": t, "todos": true }))?;
            self.traduz_peca(&mut e["info"]);
            return Ok(e);
        }
        let copia = nucleo::texto::copias(t);
        let (t, nao) = if let Some(t) = copia.into_iter().next() {
            (t, vec![])
        } else if nucleo::texto::parece_item(t) {
            (t.to_string(), vec![])
        } else {
            nucleo::tela::solto(t, &self.dic).ok_or("Não reconheci um item nesse texto. Selecione o anúncio inteiro, do nome até o último atributo.")?
        };
        let i = self.dic.ler(&t);
        let raw = self.implicitos(i.para_pob().ok_or("Não reconheci a base desse item.")?);
        let mut e = self.lua("encaixa", &json!({ "raw": raw, "arma": i.arma, "todos": todos }))?;
        // quem registra o próprio personagem recebe o motivo de não caber (falta o encaixe, falta o arco) da própria Forja
        if !todos && !e["slots"].as_array().is_some_and(|s| !s.is_empty()) {
            return Err("Essa peça não entra em nenhum espaço desta build.".into());
        }
        self.traduz_peca(&mut e["info"]);
        e["nome"] = json!(i.nome);
        e["falta"] = json!(i.falta.iter().chain(&nao).collect::<Vec<_>>());
        // valor original, código e nome em inglês: a moeda nunca é traduzida
        e["preco"] = json!(i.preco.as_ref().map(|(v, m)| (v, m, self.dic.moeda(m).map_or(m.as_str(), |x| x.1))));
        e["idioma"] = json!(i.idioma);
        Ok(e)
    }

    /// Todos os itens de um texto copiado, com o preço separado: o mesmo item com outro preço continua sendo o mesmo item.
    fn anuncios(&self, t: &str) -> Vec<Value> {
        let copias = nucleo::texto::copias(t);
        let l: Vec<(String, Vec<String>, Option<nucleo::tela::Venda>)> = if !copias.is_empty() { copias.into_iter().map(|t| (t, vec![], None)).collect() } else { nucleo::tela::vendas(t, &self.dic).into_iter().filter_map(|v| nucleo::tela::solto(&v.texto, &self.dic).map(|(t, nao)| (t, nao, Some(v)))).collect() };
        l.into_iter()
            .map(|(t, nao, v)| {
                let i = self.dic.ler(&t);
                let preco = i.preco.as_ref().map(|(v, m)| (v, m, self.dic.moeda(m).map_or(m.as_str(), |x| x.1)));
                let linhas: Vec<&str> = t.lines().filter(|l| !l.contains("~b/o ") && !l.contains("~price ")).collect();
                json!({ "texto": linhas.join("\n").trim_end_matches(['-', '\n']), "nome": i.unico.as_ref().map_or(i.nome.clone(), |u| self.pt(u)), "base": i.base.as_ref().map(|b| self.pt(b)), "rar": i.raridade, "ilvl": i.ilvl, "preco": preco, "nao": nao, "corrompido": i.corrompido, "idade": v.as_ref().and_then(|v| v.idade), "imediata": v.as_ref().and_then(|v| v.imediata), "quem": v.map_or(String::new(), |v| v.quem) })
            })
            .collect()
    }

    fn traduz_comparacao(&self, r: &mut Value) {
        for o in r["op"].as_array_mut().into_iter().flatten() {
            o["perde"] = json!(o["perde"].as_array().into_iter().flatten().filter_map(|x| x.as_str()).map(|x| self.pt(x)).collect::<Vec<_>>());
            self.traduz_peca(&mut o["atual"]);
        }
        self.traduz_peca(&mut r["item"]);
    }
    fn unicos(&self, a: &Value) -> R {
        let mut l = self.lua("unicos", a)?;
        for r in l.as_array_mut().into_iter().flatten() {
            self.traduz_comparacao(r);
            let nao: Vec<String> = r["item"]["naoLidas"].as_array().into_iter().flatten().filter_map(|x| x.as_str()).map(|x| self.linha_pt(x)).collect();
            r["naoCalculado"] = json!(nao);
            r["preco"] = Value::Null;
            r["idioma"] = Value::Null;
        }
        Ok(l)
    }
    fn comparar(&self, a: &Value) -> R {
        let e = if let Some(t) = a["texto"].as_str() {
            self.ler(t, false)?
        } else {
            let mut e = self.lua("encaixa", &json!({ "raw": txt(a, "raw")? }))?;
            self.traduz_peca(&mut e["info"]);
            e["falta"] = json!([]);
            e
        };
        let slots = if a["slots"].is_array() { a["slots"].clone() } else { e["slots"].clone() };
        let mut r = self.lua("comparar", &json!({ "skill": a["skill"], "outras": a["outras"], "item": e["raw"], "slots": slots }))?;
        self.traduz_comparacao(&mut r);
        let nao: Vec<String> = e["falta"]
            .as_array()
            .into_iter()
            .flatten()
            .chain(e["info"]["naoLidas"].as_array().into_iter().flatten())
            .filter_map(|x| x.as_str())
            .map(|x| self.linha_pt(x))
            .collect();
        r["naoCalculado"] = json!(nao);
        r["raw"] = e["raw"].clone();
        r["preco"] = e["preco"].clone();
        r["idioma"] = e["idioma"].clone();
        if e["nome"].is_string() && r["item"]["rar"] != "UNIQUE" {
            r["item"]["nomePt"] = e["nome"].clone();
        }
        Ok(r)
    }
}
