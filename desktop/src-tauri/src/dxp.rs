use std::{
    io::{self, Read, Write},
    net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream},
    sync::{
        mpsc::{self, Receiver, SyncSender, TryRecvError},
        Mutex,
    },
    thread,
    time::Duration,
};
use tauri::{AppHandle, Emitter, State};

#[derive(Default)]
pub struct Canal(Mutex<Option<(u32, SyncSender<String>)>>);

fn abrir(
    endereco: SocketAddr,
    ouvir: bool,
    fila: &Receiver<String>,
) -> Result<TcpStream, &'static str> {
    if !ouvir {
        return TcpStream::connect_timeout(&endereco, Duration::from_secs(5)).map_err(|_| {
            "Sem conexão. Confira o IP, a porta e se o outro programa está aguardando."
        });
    }
    let servidor = TcpListener::bind(endereco)
        .map_err(|_| "Porta indisponível. Tente outra nos dois programas.")?;
    servidor
        .set_nonblocking(true)
        .map_err(|_| "Não foi possível aguardar a conexão.")?;
    loop {
        if let Err(TryRecvError::Disconnected) = fila.try_recv() {
            return Err("Cancelado.");
        }
        match servidor.accept() {
            Ok((s, origem))
                if origem.ip().is_loopback()
                    || matches!(origem.ip(), std::net::IpAddr::V4(ip) if ip.is_private()) =>
            {
                return Ok(s)
            }
            Ok(_) => continue,
            Err(e) if e.kind() == io::ErrorKind::WouldBlock => {
                thread::sleep(Duration::from_millis(40))
            }
            Err(_) => return Err("Falha ao receber a conexão."),
        }
    }
}

fn conversar(
    mut s: TcpStream,
    fila: Receiver<String>,
    mut recebe: impl FnMut(String),
) -> io::Result<()> {
    s.set_read_timeout(Some(Duration::from_millis(30)))?;
    s.set_write_timeout(Some(Duration::from_secs(2)))?;
    s.set_nodelay(true)?;
    let mut bytes = [0; 512];
    let mut quadro = Vec::new();
    loop {
        loop {
            match fila.try_recv() {
                Ok(mut msg) => {
                    msg.push('\0');
                    s.write_all(msg.as_bytes())?;
                }
                Err(TryRecvError::Disconnected) => return Ok(()),
                Err(TryRecvError::Empty) => break,
            }
        }
        match s.read(&mut bytes) {
            Ok(0) => return Err(io::ErrorKind::UnexpectedEof.into()),
            Ok(n) => {
                for &b in &bytes[..n] {
                    if b == 0 {
                        if !quadro.is_empty() {
                            recebe(String::from_utf8_lossy(&quadro).into_owned());
                            quadro.clear();
                        }
                    } else if quadro.len() < 1024 {
                        quadro.push(b);
                    } else {
                        return Err(io::ErrorKind::InvalidData.into());
                    }
                }
            }
            Err(e)
                if matches!(
                    e.kind(),
                    io::ErrorKind::WouldBlock | io::ErrorKind::TimedOut
                ) =>
            {
                ()
            }
            Err(e) => return Err(e),
        }
    }
}

#[tauri::command]
pub fn dxp_abrir(
    app: AppHandle,
    canal: State<Canal>,
    id: u32,
    ip: String,
    porta: u16,
    ouvir: bool,
) -> Result<(), &'static str> {
    let host = ip
        .parse::<Ipv4Addr>()
        .map_err(|_| "Informe um endereço IPv4.")?;
    if porta == 0 || !(host.is_loopback() || host.is_private() || ouvir && host.is_unspecified()) {
        return Err("Use o IP da rede local ou 127.0.0.1 e uma porta válida.");
    }
    let (tx, rx) = mpsc::sync_channel(16);
    *canal.0.lock().unwrap() = Some((id, tx));
    thread::spawn(move || {
        let avisa = |tipo: &str, texto: &str| {
            let _ = app.emit("dxp", (id, tipo, texto));
        };
        match abrir((host, porta).into(), ouvir, &rx) {
            Ok(s) => {
                avisa("conectado", "");
                if conversar(s, rx, |m| avisa("dados", &m)).is_err() {
                    avisa(
                        "erro",
                        "Conexão encerrada pelo outro programa ou mensagem inválida.",
                    );
                }
            }
            Err(e) => avisa("erro", e),
        }
    });
    Ok(())
}

#[tauri::command]
pub fn dxp_enviar(canal: State<Canal>, id: u32, texto: String) -> Result<(), &'static str> {
    if texto.len() > 1024 || !texto.is_ascii() || texto.contains('\0') {
        return Err("Mensagem inválida.");
    }
    let guarda = canal.0.lock().unwrap();
    let (_, tx) = guarda
        .as_ref()
        .filter(|(i, _)| *i == id)
        .ok_or("Conexão encerrada.")?;
    tx.try_send(texto)
        .map_err(|_| "Falha ao enviar mensagem DXP.")
}

#[tauri::command]
pub fn dxp_fechar(canal: State<Canal>, id: u32) {
    let mut guarda = canal.0.lock().unwrap();
    if guarda.as_ref().is_some_and(|(i, _)| *i == id) {
        *guarda = None;
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    #[test]
    fn tcp_local() {
        let servidor = TcpListener::bind("127.0.0.1:0").unwrap();
        let (tx, rx) = mpsc::sync_channel(4);
        let mut par = abrir(servidor.local_addr().unwrap(), false, &rx).unwrap();
        par.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
        let (envia, recebe) = mpsc::channel();
        let tarefa = thread::spawn(move || {
            conversar(servidor.accept().unwrap().0, rx, |m| envia.send(m).unwrap())
        });
        par.write_all(b"M0001").unwrap();
        tx.send("K1".into()).unwrap();
        let mut b = [0; 3];
        par.read_exact(&mut b).unwrap();
        assert_eq!(&b, b"K1\0");
        par.write_all(b"211700\0E20\0").unwrap();
        for m in ["M0001211700", "E20"] {
            assert_eq!(recebe.recv_timeout(Duration::from_secs(2)).unwrap(), m);
        }
        drop(tx);
        tarefa.join().unwrap().unwrap();
    }
}
