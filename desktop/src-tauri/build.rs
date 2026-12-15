use std::{env, fs, path::Path};
include!("src/assinatura.rs");

fn main() {
    let base = Path::new("../engine");
    println!("cargo:rerun-if-changed=../engine");
    let mut arquivos = vec!["soberana.snn3".to_owned()];
    for entrada in fs::read_dir(base.join("tb")).unwrap() {
        let nome = entrada.unwrap().file_name().into_string().unwrap();
        if nome.ends_with(".bin") { arquivos.push(format!("tb/{nome}")); }
    }
    arquivos.sort();
    assert!(arquivos.len() >= 83, "Base de finais incompleta");
    let dados: Vec<_> = arquivos.iter().map(|nome| {
        (nome, assinatura(&fs::read(base.join(nome)).unwrap()))
    }).collect();
    fs::write(Path::new(&env::var("OUT_DIR").unwrap()).join("dados.rs"), format!("&{dados:?}")).unwrap();
    tauri_build::build()
}
