// Atualização do programa. Baixa do GitHub, confere a assinatura e troca a Soberana que já existe, sem criar outra.
// Instalador: roda por cima da pasta instalada. ZIP: troca os arquivos na própria pasta do programa.
use base64::Engine as _;
use std::fs;
use std::io::{Cursor, Read};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;

const CHAVE: &str = include_str!("../atualizacao.pub");
const SEM_REDE: &str = "Não foi possível baixar a nova versão. Confira a conexão.";
const SEM_DISCO: &str = "Não foi possível gravar a atualização. Confira o espaço em disco e as permissões da pasta.";
const NOVA: &str = ".atualizacao-nova";
const ANTIGA: &str = ".atualizacao-antiga";

fn numeros(v: &str) -> Option<[u32; 3]> {
    let l: Vec<u32> = v.split('.').map(|p| if p.len() < 6 && !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit()) { p.parse().ok() } else { None }).collect::<Option<_>>()?;
    if l.len() < 2 || l.len() > 3 { return None; }
    Some([l[0], l[1], *l.get(2).unwrap_or(&0)])
}

pub fn teste(nome: &str) -> Option<String> {
    if cfg!(debug_assertions) { std::env::var(nome).ok() } else { None }
}

fn mais_nova(v: &str) -> bool {
    let atual = teste("SOBERANA_VERSAO").unwrap_or_else(|| env!("CARGO_PKG_VERSION").into());
    numeros(v) > numeros(&atual)
}

fn pasta_dados() -> Option<PathBuf> {
    std::env::var_os("LOCALAPPDATA").map(|d| PathBuf::from(d).join("com.soberana.damas").join("atualizacao"))
}

fn programa() -> Option<(PathBuf, PathBuf)> {
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?.to_path_buf();
    Some((exe, dir))
}

// O instalador deixa o desinstalador ao lado do programa; a versão ZIP não tem.
fn instalada(dir: &Path) -> bool { dir.join("uninstall.exe").exists() }

fn arquivo(v: &str, instalada: bool) -> Option<String> {
    let [a, b, c] = numeros(v)?;
    Some(format!("Soberana_{a}.{b}.{c}_{}", if instalada { "x64-setup.exe" } else { "sem_instalar.zip" }))
}

// O nome assinado também é conferido: um arquivo antigo não passa por novo.
fn confere(bytes: &[u8], assinatura: &str, nome: &str) -> bool {
    let texto = |s: &str| base64::engine::general_purpose::STANDARD.decode(s.trim()).ok().and_then(|b| String::from_utf8(b).ok());
    let vale = || -> Option<bool> {
        let chave = minisign_verify::PublicKey::decode(&texto(CHAVE)?).ok()?;
        let s = minisign_verify::Signature::decode(&texto(assinatura)?).ok()?;
        chave.verify(bytes, &s, true).ok()?;
        Some(s.trusted_comment().split('\t').any(|p| p.strip_prefix("file:") == Some(nome)))
    };
    vale().unwrap_or(false)
}

/// `desde`: continua um download a partir deste byte.
pub fn pede(url: &str, desde: u64) -> Result<ureq::Response, String> {
    let tls = native_tls::TlsConnector::new().map_err(|_| SEM_REDE)?;
    let agente = ureq::AgentBuilder::new()
        .tls_connector(std::sync::Arc::new(tls))
        .timeout_connect(std::time::Duration::from_secs(15))
        .timeout_read(std::time::Duration::from_secs(30))
        .build();
    let pedido = agente.get(url);
    (if desde > 0 { pedido.set("Range", &format!("bytes={desde}-")) } else { pedido }).call()
        .map_err(|e| match e { ureq::Error::Status(..) => "Esta versão ainda não tem atualização automática. Abra a página de download.".into(), _ => SEM_REDE.into() })
}

// Cada janela segura este arquivo. Trocar os arquivos com outra janela aberta poderia fechar uma partida.
static ABERTA: Mutex<Option<fs::File>> = Mutex::new(None);
fn segura(junto: u32) -> Option<fs::File> {
    use std::os::windows::fs::OpenOptionsExt;
    let pasta = pasta_dados()?.parent()?.to_path_buf();
    fs::create_dir_all(&pasta).ok()?;
    fs::OpenOptions::new().write(true).create(true).truncate(false).share_mode(junto).open(pasta.join("aberta.lock")).ok()
}
fn sozinha() -> bool {
    let Ok(mut a) = ABERTA.lock() else { return false };
    *a = None;
    let so = segura(0).is_some();
    *a = segura(3);
    so
}

/// Livre no disco do programa, nome do disco, se foi instalada e quanto os arquivos abertos ocupam.
pub fn espaco() -> Option<(u64, String, bool, u64)> {
    let (_, dir) = programa()?;
    fn soma(p: &Path) -> u64 { fs::read_dir(p).map(|l| l.flatten().map(|e| if e.path().is_dir() { soma(&e.path()) } else { e.metadata().map(|m| m.len()).unwrap_or(0) }).sum()).unwrap_or(0) }
    Some((crate::baixa_base::livre(&dir)?, crate::baixa_base::disco(&dir), instalada(&dir), soma(&dir.join("engine")) + (20 << 20)))
}

/// Baixa, confere e deixa pronta. `progresso` recebe os bytes baixados e o total.
pub fn baixa(versao: &str, mut progresso: impl FnMut(u64, u64)) -> Result<(), String> {
    if !mais_nova(versao) { return Err("Esta versão não é mais nova que a sua.".into()); }
    let (_, dir) = programa().ok_or(SEM_DISCO)?;
    let nome = arquivo(versao, instalada(&dir)).ok_or("Versão inválida.")?;
    let base = teste("SOBERANA_ATUALIZA_URL").unwrap_or_else(|| "https://github.com/JefteHub/soberana/releases/download".into());
    let url = format!("{base}/v{versao}-windows/{nome}");
    let assinatura = pede(&format!("{url}.sig"), 0)?.into_string().map_err(|_| SEM_REDE)?;
    let r = pede(&url, 0)?;
    let total = r.header("content-length").and_then(|t| t.parse::<u64>().ok()).unwrap_or(0);
    let (mut leitor, mut bytes, mut parte, mut visto) = (r.into_reader().take(400 << 20), vec![], vec![0u8; 1 << 16], u64::MAX);
    loop {
        let n = leitor.read(&mut parte).map_err(|_| SEM_REDE)?;
        if n == 0 { break; }
        bytes.extend_from_slice(&parte[..n]);
        let p = bytes.len() as u64 >> 18;
        if p != visto { visto = p; progresso(bytes.len() as u64, total); }
    }
    if !confere(&bytes, &assinatura, &nome) { return Err("O arquivo baixado não confere com a assinatura da Soberana. Nada foi instalado.".into()); }
    let pasta = pasta_dados().ok_or(SEM_DISCO)?;
    let _ = fs::remove_dir_all(&pasta);
    fs::create_dir_all(&pasta).map_err(|_| SEM_DISCO)?;
    fs::write(pasta.join(&nome), &bytes).map_err(|_| SEM_DISCO)?;
    fs::write(pasta.join("assinatura"), assinatura).map_err(|_| SEM_DISCO)?;
    fs::write(pasta.join("pronta"), versao).map_err(|_| SEM_DISCO.into())
}

/// Instala a versão já baixada e reabre o programa. Quem chama deve fechar logo depois.
/// Devolve false quando não há nada pronto. Só tenta uma vez, para nunca prender a abertura do programa.
pub fn instala() -> Result<bool, String> {
    let (Some(pasta), Some((exe, dir))) = (pasta_dados(), programa()) else { return Ok(false) };
    let Ok(versao) = fs::read_to_string(pasta.join("pronta")) else { return Ok(false) };
    if !sozinha() { return Err("Há outra janela da Soberana aberta. Feche a outra e tente de novo.".into()); }
    fs::remove_file(pasta.join("pronta")).map_err(|_| SEM_DISCO)?;
    if !mais_nova(&versao) { return Ok(false); }
    let inst = instalada(&dir);
    let nome = arquivo(&versao, inst).ok_or("Versão inválida.")?;
    let (Ok(bytes), Ok(assinatura)) = (fs::read(pasta.join(&nome)), fs::read_to_string(pasta.join("assinatura"))) else { return Ok(false) };
    if !confere(&bytes, &assinatura, &nome) { return Err("O arquivo baixado foi alterado. Nada foi instalado.".into()); }
    if inst {
        // /P: só a barra de progresso. /UPDATE: mantém atalhos e dados. /R: reabre no fim.
        Command::new(pasta.join(&nome)).args(["/P", "/UPDATE", "/R"]).spawn().map_err(|_| "Não foi possível abrir o instalador. Confira o antivírus.")?;
    } else {
        troca(&bytes, &dir, exe.file_name().and_then(|n| n.to_str()).unwrap_or("Soberana.exe"))?;
        Command::new(&exe).current_dir(&dir).spawn().map_err(|_| "A atualização terminou. Abra a Soberana novamente.")?;
    }
    Ok(true)
}

// O Windows deixa renomear um programa aberto. Cada arquivo antigo sai de lado; se algo falhar, todos voltam.
fn troca(zip: &[u8], dir: &Path, exe: &str) -> Result<(), String> {
    let (nova, antiga) = (dir.join(NOVA), dir.join(ANTIGA));
    for p in [&nova, &antiga] {
        if p.exists() { fs::remove_dir_all(p).map_err(|_| SEM_DISCO)?; }
        fs::create_dir_all(p).map_err(|_| SEM_DISCO)?;
    }
    let extrai = || -> Option<Vec<PathBuf>> {
        let (mut z, mut l) = (zip::ZipArchive::new(Cursor::new(zip)).ok()?, vec![]);
        for i in 0..z.len() {
            let mut a = z.by_index(i).ok()?;
            if a.is_dir() { continue; }
            let mut rel = a.enclosed_name()?.strip_prefix("Soberana").ok()?.to_path_buf();
            if rel == Path::new("Soberana.exe") { rel = exe.into(); }
            fs::create_dir_all(nova.join(&rel).parent()?).ok()?;
            std::io::copy(&mut a, &mut fs::File::create(nova.join(&rel)).ok()?).ok()?;
            l.push(rel);
        }
        l.iter().any(|r| r == Path::new(exe)).then_some(l)
    };
    let Some(lista) = extrai() else { let _ = fs::remove_dir_all(&nova); return Err(SEM_DISCO.into()) };
    let (mut feitos, mut falhou) = (vec![], false);
    for rel in &lista {
        let (alvo, velho) = (dir.join(rel), antiga.join(rel));
        let mut passo = || -> std::io::Result<()> {
            for p in [&alvo, &velho] { if let Some(p) = p.parent() { fs::create_dir_all(p)?; } }
            let tinha = alvo.exists();
            if tinha { fs::rename(&alvo, &velho)?; }
            feitos.push((rel, tinha));
            fs::rename(nova.join(rel), &alvo)
        };
        if passo().is_err() { falhou = true; break; }
    }
    if falhou {
        for (rel, tinha) in feitos.iter().rev() {
            let alvo = dir.join(rel);
            if alvo.exists() { let _ = fs::remove_file(&alvo); }
            if *tinha { let _ = fs::rename(antiga.join(rel), &alvo); }
        }
    }
    let _ = fs::remove_dir_all(&nova);
    if falhou { Err("Não foi possível trocar os arquivos. A versão atual continua funcionando. Confira o antivírus e tente de novo.".into()) } else { Ok(()) }
}

/// Na abertura: marca que esta janela existe e apaga os restos da atualização anterior.
pub fn comeca() {
    if let Ok(mut a) = ABERTA.lock() { if a.is_none() { *a = segura(3); } }
    if let Some(p) = pasta_dados() { if !p.join("pronta").exists() { let _ = fs::remove_dir_all(p); } }
    std::thread::spawn(|| {
        std::thread::sleep(std::time::Duration::from_secs(8));
        if let Some((_, dir)) = programa() { let _ = fs::remove_dir_all(dir.join(ANTIGA)); }
    });
}

#[cfg(test)]
mod testes {
    use super::*;
    use std::io::Write;

    #[test]
    fn versoes_e_nomes() {
        assert!(numeros("0.10") > numeros("0.9.9"));
        assert!(numeros("1.0/../x").is_none() && numeros("1").is_none() && numeros("").is_none());
        assert_eq!(arquivo("0.6", true).unwrap(), "Soberana_0.6.0_x64-setup.exe");
        assert_eq!(arquivo("0.6.1", false).unwrap(), "Soberana_0.6.1_sem_instalar.zip");
    }

    fn zip_de(l: &[(&str, &str)]) -> Vec<u8> {
        let mut z = zip::ZipWriter::new(Cursor::new(vec![]));
        for (n, t) in l { z.start_file(*n, zip::write::SimpleFileOptions::default()).unwrap(); z.write_all(t.as_bytes()).unwrap(); }
        z.finish().unwrap().into_inner()
    }

    #[test]
    fn troca_na_mesma_pasta_e_volta_se_falhar() {
        let d = std::env::temp_dir().join(format!("soberana-troca-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(d.join("engine")).unwrap();
        let le = |n: &str| fs::read_to_string(d.join(n)).unwrap();
        fs::write(d.join("Damas.exe"), "velho").unwrap(); fs::write(d.join("engine/a.bin"), "velho").unwrap(); fs::write(d.join("meu.pdn"), "meu").unwrap();
        troca(&zip_de(&[("Soberana/Soberana.exe", "novo"), ("Soberana/engine/a.bin", "novo"), ("Soberana/engine/b.bin", "novo")]), &d, "Damas.exe").unwrap();
        assert_eq!((le("Damas.exe"), le("engine/a.bin"), le("engine/b.bin"), le("meu.pdn")), ("novo".into(), "novo".into(), "novo".into(), "meu".into()));
        assert!(!d.join("Soberana.exe").exists() && !d.join(NOVA).exists());
        // Arquivo fora da pasta: recusa sem mexer em nada.
        assert!(troca(&zip_de(&[("Soberana/Soberana.exe", "x"), ("Soberana/../../fora", "x")]), &d, "Damas.exe").is_err());
        assert_eq!(le("Damas.exe"), "novo");
        // Uma pasta no lugar de um arquivo novo, com conteúdo preso: desfaz o que já tinha trocado.
        use std::os::windows::fs::OpenOptionsExt;
        let preso = fs::OpenOptions::new().read(true).share_mode(0).open(d.join("engine/b.bin")).unwrap();
        assert!(troca(&zip_de(&[("Soberana/Soberana.exe", "3"), ("Soberana/engine/a.bin", "3"), ("Soberana/engine/b.bin", "3")]), &d, "Damas.exe").is_err());
        drop(preso);
        assert_eq!((le("Damas.exe"), le("engine/a.bin"), le("engine/b.bin")), ("novo".into(), "novo".into(), "novo".into()));
        fs::remove_dir_all(&d).unwrap();
    }

    // Arquivo assinado com a chave verdadeira: SOBERANA_TESTE_ASSINADO=caminho cargo test -- --ignored
    #[test]
    #[ignore]
    fn assinatura() {
        let p = PathBuf::from(std::env::var("SOBERANA_TESTE_ASSINADO").unwrap());
        let (nome, mut b) = (p.file_name().unwrap().to_str().unwrap().to_string(), fs::read(&p).unwrap());
        let s = fs::read_to_string(format!("{}.sig", p.display())).unwrap();
        assert!(confere(&b, &s, &nome));
        assert!(!confere(&b, &s, "Soberana_9.0.0_x64-setup.exe"));
        b[0] ^= 1;
        assert!(!confere(&b, &s, &nome) && !confere(&b, "lixo", &nome));
    }
}
