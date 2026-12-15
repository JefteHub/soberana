// Casca nativa: abre a janela, liga a engine (UCI) e cuida dos arquivos.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Default)]
struct Motor(Mutex<Option<Child>>);

fn pasta_engine(app: &AppHandle) -> Option<PathBuf> {
    let mut l = vec![];
    if let Ok(d) = app.path().resource_dir() {
        l.push(d.join("engine"));
    }
    if let Some(d) = std::env::current_exe().ok().and_then(|e| e.parent().map(|p| p.to_path_buf())) {
        l.push(d.join("engine"));
    }
    // O Tauri devolve "\\\\?\\C:\\..."; a engine nao acha a tablebase com esse prefixo.
    l.into_iter()
        .map(|d| d.to_str().and_then(|s| s.strip_prefix(r"\\?\")).map(PathBuf::from).unwrap_or(d))
        .find(|d| d.join("soberana.exe").exists())
}

// Duas versões da mesma engine: a rápida usa AVX2 (2013 em diante); a outra roda em processadores mais antigos.
fn nome_engine() -> Option<&'static str> {
    #[cfg(target_arch = "x86_64")]
    {
        if std::is_x86_feature_detected!("avx2") && std::is_x86_feature_detected!("fma") && std::is_x86_feature_detected!("bmi2") {
            return Some("soberana.exe");
        }
        if std::is_x86_feature_detected!("sse4.2") && std::is_x86_feature_detected!("popcnt") {
            return Some("soberana-compat.exe");
        }
    }
    None
}

#[tauri::command]
fn verifica_processador() -> Result<(), String> {
    nome_engine().map(|_| ()).ok_or("Este processador é antigo demais para a engine (falta SSE4.2). Você ainda pode estudar posições sem ela.".into())
}

#[tauri::command]
async fn verifica_dados(app: AppHandle, rede: bool) -> Result<(), String> {
    let dir = pasta_engine(&app).ok_or("A pasta engine não está junto do programa. Se você baixou o ZIP, clique nele com o botão direito, escolha Extrair tudo e abra a Soberana na pasta extraída. Se usou o instalador, confira a quarentena do antivírus e instale de novo.")?;
    let arquivos: &[(&str, u64)] = include!(concat!(env!("OUT_DIR"), "/dados.rs"));
    for &(nome, esperado) in arquivos {
        if rede != (nome == "soberana.snn3") { continue; }
        let caminho = dir.join(nome);
        if std::fs::read(caminho).map(|bytes| assinatura(&bytes)).ok() != Some(esperado) {
            let tipo = if rede { "rede de avaliação" } else { "base de finais" };
            return Err(format!("Não foi possível conferir a {tipo} ({nome}). Confira a quarentena do antivírus e reinstale a Soberana com o instalador original."));
        }
    }
    Ok(())
}
include!("assinatura.rs");

#[tauri::command]
fn engine_liga(app: AppHandle, motor: State<Motor>) -> Result<usize, String> {
    verifica_processador()?;
    let mut m = motor.0.lock().map_err(|e| e.to_string())?;
    if let Some(mut velho) = m.take() {
        let _ = velho.kill();
        let _ = velho.wait();
    }
    let dir = pasta_engine(&app).ok_or("A pasta engine não está junto do programa. Se você baixou o ZIP, clique nele com o botão direito, escolha Extrair tudo e abra a Soberana na pasta extraída. Se usou o instalador, confira a quarentena do antivírus e instale de novo.")?;
    let nome = if std::env::var_os("SOBERANA_COMPAT").is_some() { "soberana-compat.exe" } else { nome_engine().unwrap_or("soberana-compat.exe") };
    let mut c = Command::new(dir.join(nome));
    c.current_dir(&dir)
        .env("SOBERANA_NNUE_FILE", dir.join("soberana.snn3"))
        .env("SOBERANA_TB_DIR", dir.join("tb"))
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000 | 0x0000_4000); // sem console, prioridade abaixo do normal
    }
    let mut filho = c.spawn().map_err(|e| format!("Não foi possível abrir a engine. Confira as permissões e o histórico do antivírus, depois tente novamente. ({e})"))?;
    let saida = filho.stdout.take().ok_or("A engine abriu sem saída.")?;
    let id = filho.id();
    std::thread::spawn(move || {
        for l in BufReader::new(saida).lines().map_while(Result::ok) {
            let _ = app.emit("engine", l);
        }
        let _ = app.emit("engine-fim", id);
    });
    *m = Some(filho);
    Ok(std::thread::available_parallelism().map(|n| n.get()).unwrap_or(2))
}

#[tauri::command]
fn engine_envia(motor: State<Motor>, texto: String) -> Result<(), String> {
    let mut m = motor.0.lock().map_err(|e| e.to_string())?;
    let e = m.as_mut().and_then(|c| c.stdin.as_mut()).ok_or("A engine está desligada.")?;
    e.write_all(texto.as_bytes()).and_then(|_| e.write_all(b"\n")).and_then(|_| e.flush()).map_err(|e| e.to_string())
}

#[tauri::command]
async fn arquivo_abre() -> Result<Option<String>, String> {
    let f = rfd::AsyncFileDialog::new().add_filter("Partidas de damas", &["pdn", "pgn", "txt"]).pick_file().await;
    Ok(match f {
        Some(f) => Some(String::from_utf8_lossy(&f.read().await).into_owned()),
        None => None,
    })
}

#[tauri::command]
async fn arquivo_salva(nome: String, texto: String) -> Result<bool, String> {
    let f = rfd::AsyncFileDialog::new().add_filter("Partida de damas (PDN)", &["pdn"]).set_file_name(nome).save_file().await;
    match f {
        Some(f) => f.write(texto.as_bytes()).await.map(|_| true).map_err(|e| e.to_string()),
        None => Ok(false),
    }
}

// Abre no navegador uma partida do Lidraughts (so aceita o codigo da partida).
#[tauri::command]
fn abre_jogo(id: String) -> Result<(), String> {
    if id.len() != 8 || !id.bytes().all(|b| b.is_ascii_alphanumeric()) {
        return Err("Código de partida inválido.".into());
    }
    Command::new("explorer.exe").arg(format!("https://lidraughts.org/{id}")).spawn().map(|_| ()).map_err(|e| e.to_string())
}

// Endereços que a tela Informações pode abrir. A interface manda só o nome, nunca um endereço.
#[tauri::command]
fn abre_link(nome: String) -> Result<(), String> {
    let url = match nome.as_str() {
        "perfil" => "https://github.com/JefteHub",
        "codigo" => "https://github.com/JefteHub/soberana",
        "problema" => "https://github.com/JefteHub/soberana/issues",
        "bot" => "https://lidraughts.org/@/Soberana",
        "lidraughts" => "https://lidraughts.org",
        "gpl" => "https://www.gnu.org/licenses/gpl-3.0.html",
        "aberturas" => "https://ru.wikipedia.org/wiki/%D0%A1%D0%BF%D0%B8%D1%81%D0%BE%D0%BA_%D0%B4%D0%B5%D0%B1%D1%8E%D1%82%D0%BE%D0%B2_(%D1%80%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B5_%D1%88%D0%B0%D1%88%D0%BA%D0%B8)",
        _ => return Err("Endereço desconhecido.".into()),
    };
    Command::new("explorer.exe").arg(url).spawn().map(|_| ()).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .manage(Motor::default())
        .invoke_handler(tauri::generate_handler![verifica_processador, verifica_dados, engine_liga, engine_envia, arquivo_abre, arquivo_salva, abre_jogo, abre_link])
        .build(tauri::generate_context!())
        .expect("a janela nao abriu")
        .run(|app, ev| {
            if let tauri::RunEvent::Exit = ev {
                if let Ok(mut m) = app.state::<Motor>().0.lock() {
                    if let Some(mut c) = m.take() {
                        let _ = c.kill();
                    }
                }
            }
        });
}
