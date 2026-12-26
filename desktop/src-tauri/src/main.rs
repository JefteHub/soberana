// Casca nativa: abre a janela, liga a engine (UCI) e cuida dos arquivos.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::Engine as _;
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};
mod atualiza;
mod dxp;
mod baixa_base;
mod bases;

#[derive(Default)]
struct Motor([Mutex<Option<Child>>; 2]); // 0: principal. 1: trabalho em segundo plano

impl Motor {
    fn vaga(&self, canal: u8) -> std::sync::MutexGuard<'_, Option<Child>> {
        self.0[usize::from(canal.min(1))].lock().unwrap_or_else(|e| e.into_inner())
    }
    fn fecha(&self, canal: u8) {
        if let Some(mut c) = self.vaga(canal).take() {
            let _ = c.kill();
            let _ = c.wait();
        }
    }
}

// Fechar pelo X: a interface pergunta antes. Se ela não responder (travada), o segundo clique fecha.
#[derive(Default)]
struct Fechar { pedido: AtomicBool, visto: AtomicBool }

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
async fn escolhe_base(app: AppHandle) -> Result<Option<u8>, String> {
    let Some(f) = rfd::AsyncFileDialog::new().set_title("Pasta da base de finais").pick_folder().await else {
        return Ok(None);
    };
    let pasta = f.path().to_owned();
    let limite = bases::verifica(&pasta, 6)?;
    // O caminho fica somente nos dados locais do programa, fora da interface.
    let erro = "Não foi possível guardar a pasta. Confira as permissões do programa.";
    let dados = pasta_dados(&app).map_err(|_| erro)?;
    std::fs::create_dir_all(&dados).map_err(|_| erro)?;
    std::fs::write(dados.join("base.txt"), pasta.to_str().ok_or(erro)?).map_err(|_| erro)?;
    Ok(Some(limite))
}

fn pasta_dados(app: &AppHandle) -> tauri::Result<PathBuf> {
    atualiza::teste("SOBERANA_DADOS").map(|d| Ok(d.into())).unwrap_or_else(|| app.path().app_local_data_dir())
}

fn pasta_base(app: &AppHandle, limite: u8) -> Result<PathBuf, &'static str> {
    let dados = pasta_dados(app).ok()
        .and_then(|p| std::fs::read_to_string(p.join("base.txt")).ok())
        .ok_or("A base de 5 ou 6 peças não está neste computador. Baixe em Ajustes.")?;
    let pasta = PathBuf::from(dados.trim_start_matches(r"\\?\"));
    if bases::verifica(&pasta, limite)? < limite {
        return Err("Esta pasta só contém a base de 5 peças. Escolha o limite de 5 ou outra pasta.");
    }
    Ok(pasta)
}

#[tauri::command]
async fn engine_liga(app: AppHandle, motor: State<'_, Motor>, limite: u8, canal: u8, versao: Option<u8>) -> Result<(usize, u32, u8, String), String> {
    verifica_processador()?;
    let (externa, pecas, aviso) = match limite {
        0 => (None, 0, ""),
        5 | 6 => match pasta_base(&app, limite) {
            Ok(pasta) => (Some(pasta), limite, ""),
            Err(motivo) => (None, 4, motivo),
        },
        _ => (None, 4, ""),
    };
    let mut m = motor.vaga(canal);
    if let Some(mut velho) = m.take() {
        let _ = velho.kill();
        let _ = velho.wait();
    }
    let dir = pasta_engine(&app).ok_or("A pasta engine não está junto do programa. Se você baixou o ZIP, clique nele com o botão direito, escolha Extrair tudo e abra a Soberana na pasta extraída. Se usou o instalador, confira a quarentena do antivírus e instale de novo.")?;
    let nome = if std::env::var_os("SOBERANA_COMPAT").is_some() { "soberana-compat.exe" } else { nome_engine().unwrap_or("soberana-compat.exe") };
    // Soberana 3 fica em engine/s3, com a rede dentro do executável. A Soberana 2 continua em engine/.
    let s3 = dir.join("s3");
    let tres = versao != Some(2) && s3.join(nome).is_file();
    let mut c = Command::new(if tres { s3.join(nome) } else { dir.join(nome) });
    if tres { c.env_remove("SOBERANA_NNUE_FILE"); } else { c.env("SOBERANA_NNUE_FILE", dir.join("soberana.snn3")); }
    c.current_dir(&dir)
        .env("SOBERANA_TB_DIR", externa.unwrap_or_else(|| dir.join(if pecas == 0 { "sem-base" } else { "tb" })))
        .env("SOBERANA_TB_PIECES", pecas.to_string())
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
    let evento = if canal == 0 { "engine" } else { "engine-fundo" };
    std::thread::spawn(move || {
        for l in BufReader::new(saida).lines().map_while(Result::ok) {
            let _ = app.emit(evento, l);
        }
        let _ = app.emit("engine-fim", id);
    });
    *m = Some(filho);
    Ok((std::thread::available_parallelism().map(|n| n.get()).unwrap_or(2), id, pecas, aviso.into()))
}

#[tauri::command]
fn engine_envia(motor: State<Motor>, texto: String, canal: u8) -> Result<(), String> {
    let mut m = motor.vaga(canal);
    let e = m.as_mut().and_then(|c| c.stdin.as_mut()).ok_or("A engine está desligada.")?;
    e.write_all(texto.as_bytes()).and_then(|_| e.write_all(b"\n")).and_then(|_| e.flush()).map_err(|e| e.to_string())
}

#[tauri::command(async)]
fn engine_desliga(motor: State<Motor>, canal: u8) { motor.fecha(canal); }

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

#[tauri::command]
async fn gif_salva(nome: String, dados: String) -> Result<bool, String> {
    let bytes = base64::engine::general_purpose::STANDARD.decode(dados).map_err(|e| e.to_string())?;
    let (tipo, ext) = match nome.rsplit('.').next() {
        Some("mp4") => ("Vídeo (MP4)", "mp4"),
        Some("docx") => ("Documento do Word", "docx"),
        _ => ("Imagem animada (GIF)", "gif"),
    };
    let f = rfd::AsyncFileDialog::new().add_filter(tipo, &[ext]).set_file_name(nome).save_file().await;
    match f {
        Some(f) => f.write(&bytes).await.map(|_| true).map_err(|e| e.to_string()),
        None => Ok(false),
    }
}

// O livro em PDF: imprime a página atual do programa, que nessa hora mostra só as folhas do livro. Medidas em milímetros.
#[tauri::command]
async fn livro_pdf(janela: tauri::WebviewWindow, nome: String, largura: f64, altura: f64) -> Result<bool, String> {
    use webview2_com::{Microsoft::Web::WebView2::Win32::*, PrintToPdfCompletedHandler};
    use windows_core::{Interface, HSTRING};
    if !(50.0..=600.0).contains(&largura) || !(50.0..=600.0).contains(&altura) {
        return Err("Tamanho de papel inválido.".into());
    }
    let Some(f) = rfd::AsyncFileDialog::new().add_filter("PDF", &["pdf"]).set_file_name(nome).save_file().await else {
        return Ok(false);
    };
    let destino = HSTRING::from(f.path().as_os_str());
    let (envia, recebe) = std::sync::mpsc::channel::<Result<bool, String>>();
    let aviso = envia.clone();
    janela
        .with_webview(move |w| {
            let r = (|| -> windows_core::Result<()> {
                unsafe {
                    let nucleo = w.controller().CoreWebView2()?;
                    let ajustes = w.environment().cast::<ICoreWebView2Environment6>()?.CreatePrintSettings()?;
                    ajustes.SetPageWidth(largura / 25.4)?;
                    ajustes.SetPageHeight(altura / 25.4)?;
                    ajustes.SetMarginTop(0.0)?;
                    ajustes.SetMarginBottom(0.0)?;
                    ajustes.SetMarginLeft(0.0)?;
                    ajustes.SetMarginRight(0.0)?;
                    ajustes.SetShouldPrintBackgrounds(true)?;
                    ajustes.SetShouldPrintHeaderAndFooter(false)?;
                    let fim = PrintToPdfCompletedHandler::create(Box::new(move |erro, ok| {
                        let _ = envia.send(erro.map(|_| ok).map_err(|e| e.message().to_string()));
                        Ok(())
                    }));
                    nucleo.cast::<ICoreWebView2_7>()?.PrintToPdf(&destino, &ajustes, &fim)
                }
            })();
            if let Err(e) = r {
                let _ = aviso.send(Err(e.message().to_string()));
            }
        })
        .map_err(|e| e.to_string())?;
    let r = tauri::async_runtime::spawn_blocking(move || recebe.recv_timeout(std::time::Duration::from_secs(300)))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|_| "O PDF demorou demais.".to_string())??;
    if r { Ok(true) } else { Err("O Windows não conseguiu gravar o PDF. Se ele estiver aberto, feche e tente de novo.".into()) }
}

// Abre no navegador uma partida do Lidraughts (so aceita o codigo da partida).
#[tauri::command]
fn abre_jogo(id: String) -> Result<(), String> {
    if id.len() != 8 || !id.bytes().all(|b| b.is_ascii_alphanumeric()) {
        return Err("Código de partida inválido.".into());
    }
    Command::new("explorer.exe").arg(format!("https://lidraughts.org/{id}")).spawn().map(|_| ()).map_err(|e| e.to_string())
}

// Consultas públicas que o Lidraughts não libera para páginas. A interface nunca escolhe o endereço.
fn lidraughts(caminho: &str) -> Result<String, String> {
    let erro = "Sem conexão com o Lidraughts.";
    let tls = native_tls::TlsConnector::new().map_err(|_| erro)?;
    ureq::AgentBuilder::new()
        .tls_connector(std::sync::Arc::new(tls))
        .timeout(std::time::Duration::from_secs(12))
        .build()
        .get(&format!("https://lidraughts.org/player/{caminho}"))
        .set("Accept", "application/vnd.lidraughts.v3+json")
        .call()
        .map_err(|_| erro)?
        .into_string()
        .map_err(|_| erro.into())
}

#[tauri::command(async)]
fn lidraughts_nomes(termo: String) -> Result<String, String> {
    if !(3..=30).contains(&termo.len()) || !termo.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-') {
        return Err("Apelido inválido.".into());
    }
    lidraughts(&format!("autocomplete?term={termo}&object=1"))
}

#[tauri::command(async)]
fn lidraughts_melhores() -> Result<String, String> {
    lidraughts("top/200/brazilian")
}

// Endereços que a tela Informações pode abrir. A interface manda só o nome, nunca um endereço.
#[tauri::command]
fn abre_link(nome: String) -> Result<(), String> {
    let url = match nome.as_str() {
        "perfil" => "https://github.com/JefteHub",
        "codigo" => "https://github.com/JefteHub/soberana",
        "problema" => "https://github.com/JefteHub/soberana/issues",
        "soberana3" => "https://github.com/JefteHub/soberana/blob/main/docs/SOBERANA3.md",
        "bot" => "https://lidraughts.org/@/Soberana",
        "lidraughts" => "https://lidraughts.org",
        "idf" => "https://idf64.org",
        "gpl" => "https://www.gnu.org/licenses/gpl-3.0.html",
        "aberturas" => "https://ru.wikipedia.org/wiki/%D0%A1%D0%BF%D0%B8%D1%81%D0%BE%D0%BA_%D0%B4%D0%B5%D0%B1%D1%8E%D1%82%D0%BE%D0%B2_(%D1%80%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B5_%D1%88%D0%B0%D1%88%D0%BA%D0%B8)",
        _ => return Err("Endereço desconhecido.".into()),
    };
    Command::new("explorer.exe").arg(url).spawn().map(|_| ()).map_err(|e| e.to_string())
}

// Página de uma versão no GitHub. Só aceita números, como 0.5.0.
#[tauri::command]
fn abre_versao(versao: String) -> Result<(), String> {
    if versao.len() > 12 || !versao.split('.').all(|p| !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit())) {
        return Err("Versão inválida.".into());
    }
    Command::new("explorer.exe").arg(format!("https://github.com/JefteHub/soberana/releases/tag/v{versao}-windows")).spawn().map(|_| ()).map_err(|e| e.to_string())
}

// Pasta da base baixada pelo próprio programa, junto dos outros dados locais.
fn pasta_baixada(app: &AppHandle) -> Result<PathBuf, String> {
    let dados = pasta_dados(app).map_err(|_| "Pasta de dados inacessível.")?;
    // Outro disco escolhido pela pessoa; se ele sumiu, volta ao lugar de sempre.
    let outro = std::fs::read_to_string(dados.join("destino.txt")).ok().map(PathBuf::from).filter(|p| p.parent().is_some_and(|p| p.is_dir()));
    Ok(outro.unwrap_or_else(|| dados.join("base")))
}

/// Escolhe onde instalar a base. Cria uma pasta própria lá dentro.
#[tauri::command]
async fn base_destino(app: AppHandle) -> Result<bool, String> {
    let Some(f) = rfd::AsyncFileDialog::new().set_title("Onde instalar a base de finais").pick_folder().await else { return Ok(false) };
    let erro = "Não foi possível usar essa pasta. Escolha outra.";
    let dados = pasta_dados(&app).map_err(|_| erro)?;
    std::fs::create_dir_all(&dados).map_err(|_| erro)?;
    std::fs::write(dados.join("destino.txt"), f.path().join("Soberana base de finais").to_str().ok_or(erro)?).map_err(|_| erro)?;
    Ok(true)
}

// Menu Exibir > Tela cheia (F11). Devolve o estado novo.
#[tauri::command]
fn tela_cheia(janela: tauri::WebviewWindow) -> Result<bool, String> {
    let nova = !janela.is_fullscreen().map_err(|e| e.to_string())?;
    janela.set_fullscreen(nova).map_err(|e| e.to_string())?;
    Ok(nova)
}

// Menu Arquivo > Sair. A engine é encerrada no evento de saída.
#[tauri::command]
fn sair(app: AppHandle) { app.exit(0); }

#[tauri::command]
fn fechar_visto(f: State<Fechar>) { f.visto.store(true, Ordering::SeqCst); }

#[tauri::command(async)]
fn atualizacao_espaco() -> Result<(u64, String, bool, u64), String> { atualiza::espaco().ok_or("Sem dados do disco.".into()) }

/// None: a base deste limite já está pronta. Senão, quanto falta baixar e o espaço em disco.
#[tauri::command(async)]
fn base_falta(app: AppHandle, limite: u8) -> Result<Option<baixa_base::Espaco>, String> {
    if limite <= 4 || pasta_base(&app, limite).is_ok() { return Ok(None); }
    Ok(Some(baixa_base::tamanho(&pasta_baixada(&app)?, limite)))
}

#[tauri::command(async)]
fn base_baixa(app: AppHandle, limite: u8) -> Result<(), String> {
    if !(5..=6).contains(&limite) { return Err("Limite inválido.".into()); }
    let pasta = pasta_baixada(&app)?;
    let base = atualiza::teste("SOBERANA_BASE_URL").unwrap_or_else(|| "https://github.com/JefteHub/soberana/releases/download/base-de-finais".into());
    baixa_base::baixa(&pasta, limite, &base, |fase, feito, total| { let _ = app.emit("base", (fase, feito, total)); })?;
    let erro = "Não foi possível guardar a pasta. Confira as permissões do programa.";
    let dados = pasta_dados(&app).map_err(|_| erro)?;
    std::fs::write(dados.join("base.txt"), pasta.to_str().ok_or(erro)?).map_err(|_| erro.into())
}

#[tauri::command]
fn base_para() { baixa_base::para(); }

#[tauri::command(async)]
fn atualizacao_baixa(app: AppHandle, versao: String) -> Result<(), String> {
    atualiza::baixa(&versao, |feito, total| { let _ = app.emit("atualizacao", (feito, total)); })
}

// Fecha as engines antes, para o arquivo delas poder ser trocado.
#[tauri::command(async)]
fn atualizacao_instala(app: AppHandle, motor: State<Motor>) -> Result<(), String> {
    motor.fecha(0);
    motor.fecha(1);
    if !atualiza::instala()? { return Err("A atualização não está mais disponível. Busque de novo.".into()); }
    app.exit(0);
    Ok(())
}

fn main() {
    // Versão baixada antes: instala agora, antes de abrir a janela. Se falhar, abre a atual.
    if atualiza::instala().unwrap_or(false) { return; }
    atualiza::comeca();
    tauri::Builder::default()
        .manage(Motor::default())
        .manage(Fechar::default())
        .on_window_event(|janela, ev| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = ev {
                let f = janela.state::<Fechar>();
                let travada = f.pedido.swap(true, Ordering::SeqCst) && !f.visto.swap(false, Ordering::SeqCst);
                if !travada && janela.emit("fechar", ()).is_ok() { api.prevent_close(); }
            }
        })
        .manage(dxp::Canal::default())
        .invoke_handler(tauri::generate_handler![dxp::dxp_abrir, dxp::dxp_enviar, dxp::dxp_fechar, verifica_processador, verifica_dados, escolhe_base, engine_liga, engine_envia, engine_desliga, arquivo_abre, arquivo_salva, gif_salva, livro_pdf, abre_jogo, abre_link, abre_versao, base_falta, base_baixa, base_para, base_destino, atualizacao_espaco, atualizacao_baixa, atualizacao_instala, lidraughts_nomes, lidraughts_melhores, tela_cheia, sair, fechar_visto])
        .build(tauri::generate_context!())
        .expect("a janela nao abriu")
        .run(|app, ev| {
            if let tauri::RunEvent::Exit = ev {
                let m = app.state::<Motor>();
                m.fecha(0);
                m.fecha(1);
            }
        });
}

#[cfg(test)]
mod testes {
    // Usa a internet: cargo test -- --ignored
    #[test]
    #[ignore]
    fn consultas_do_lidraughts() {
        assert!(super::lidraughts_nomes("nyav".into()).unwrap().contains("\"result\""));
        assert!(super::lidraughts_melhores().unwrap().contains("\"brazilian\""));
        assert!(super::lidraughts_nomes("a&b/../c".into()).is_err());
    }
}
