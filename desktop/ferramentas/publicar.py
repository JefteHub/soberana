"""Publicador da Soberana para Windows. Consulte PUBLICAR.md."""
import argparse, base64, hashlib, http.client, json, os, re, subprocess, sys, urllib.parse
from pathlib import Path

D = Path(__file__).resolve().parents[1]
DONO, REPO = 'JefteHub', 'JefteHub/soberana'
BASE = '/repos/' + REPO
# Fotos dos cartões de novidades e dos mestres: só WebP pequeno, sem metadados.
FOTO = re.compile(r'desktop/ui/(?:novidades|mestres)/[\w-]+\.webp')
# Fontes livres do programa: só estes arquivos, conferidos pelo conteúdo.
FONTES = {'desktop/ui/fontes/Quicksand.ttf':'39c9b64223561f56aaff6062a6f04063c4fc86809ad6768722c06614d977e1cc',
          'desktop/ui/fontes/Nunito.ttf':'bb55a5ca5c2042335b3991af27c4d0705d0ef41cac6164ac737fd8f2a1e85207'}
LICENCAS = ('desktop/ui/fontes/Quicksand-OFL.txt','desktop/ui/fontes/Nunito-OFL.txt')
# Engine e prova de força: código-fonte (exigido pela GPL), redes, scripts de compilação e documentos com os resultados brutos.
ENGINE = re.compile(r'src/(?:[\w-]+\.(?:cpp|h)|Makefile)|scripts/[\w-]+\.(?:py|ps1)|docs/[\w-]+\.md|docs/[\w-]+/[\w.-]+\.json')
# Redes neurais: binárias, só no formato da Soberana (SNN), até 20 MB.
REDE = re.compile(r'nets/[\w-]+\.snn\d')

def exige(ok, mensagem):
    if not ok:
        raise ValueError(mensagem)

def sha(b):
    return hashlib.sha256(b).hexdigest()

def blob(b):
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()

class Github:
    def __init__(self):
        # Conta explícita, sem fallback para a conta padrão do Git ou do editor.
        env = {**os.environ, 'GCM_INTERACTIVE':'never', 'GIT_TERMINAL_PROMPT':'0'}
        r = subprocess.run(['git','credential-manager','get'], input='protocol=https\nhost=github.com\nusername='+DONO+'\n\n',
                           text=True, capture_output=True, env=env, timeout=35)
        campos = dict(s.split('=',1) for s in r.stdout.splitlines() if '=' in s)
        exige(not r.returncode and campos.get('password'), 'Use ENTRAR-GITHUB.bat para entrar em JefteHub.')
        self._auth = 'Bearer '+campos['password']
        usuario = self.api('/user')['login']
        exige(usuario.lower()==DONO.lower(), 'Conta diferente de JefteHub. Envio bloqueado.')
        repo = self.api(BASE)
        exige(repo['full_name'].lower()==REPO.lower() and repo['permissions']['push'] and repo['default_branch']=='main',
              'Confira o repositório, a branch e a permissão de escrita.')
        print('GitHub confirmou a conta JefteHub e acesso de escrita a '+REPO+'.',flush=True)

    def api(self, caminho, metodo='GET', dados=None, upload=False):
        conn = http.client.HTTPSConnection('uploads.github.com' if upload else 'api.github.com', timeout=150)
        cab = {'Authorization':self._auth, 'User-Agent':'Soberana-Windows', 'Accept':'application/vnd.github+json'}
        if dados is not None:
            cab['Content-Type']='application/octet-stream' if upload else 'application/json'
            if not upload:
                dados=json.dumps(dados).encode()
        try:
            conn.request(metodo,caminho,body=dados,headers=cab)
            r=conn.getresponse()
            b=r.read()
            exige(200<=r.status<300, f'GitHub HTTP {r.status} em {metodo} {caminho.split("?")[0]}. Confira a conta e a conexão.')
            return json.loads(b)
        finally:
            conn.close()

    def head(self):
        return self.api(BASE+'/git/ref/heads/main')['object']['sha']

    def arvore(self, head):
        tree=self.api(BASE+'/git/trees/'+head+'?recursive=1')
        exige(not tree['truncated'],'Árvore incompleta.')
        return {x['path']:x['sha'] for x in tree['tree'] if x['type']=='blob'}

def conta():
    gh=Github()
    print('main',gh.head())


def versao():
    v=json.loads((D/'src-tauri/tauri.conf.json').read_text('utf8'))['version']
    exige(re.fullmatch(r'\d+\.\d+\.\d+',v),'Versão inválida.')
    return v

def pastas(v):
    return (Path.home()/'SoberanaData'/('app_'+v),D.parents[1]/('soberana-envio-'+v),
            D/'fotos'/('publicacao-'+v+'.json'))

def pacote(v):
    app,src,_=pastas(v)
    nomes=[f'Soberana_{v}_sem_instalar.zip',f'Soberana_{v}_x64-setup.exe']
    assets={a:(app/a).read_bytes() for n in nomes for a in (n,n+'.sig')}
    notas=(app/f'NOTAS_{v}.md').read_text('utf-8-sig').strip()
    exige(notas and all(n in notas for n in nomes),'Confira as notas da versão.')
    arquivos={}
    for p in sorted(src.rglob('*')):
        if p.is_dir():
            continue
        nome=p.relative_to(src).as_posix()
        exige(p.resolve().is_relative_to(src.resolve()) and
              (nome in ('README.md','docs/GUIA.md','desktop/ui/novidades/novidades.json') or FOTO.fullmatch(nome) or ENGINE.fullmatch(nome) or REDE.fullmatch(nome) or nome in FONTES or nome in LICENCAS or re.fullmatch(
              r'desktop/(?:ui/[\w.-]+\.(?:js|css|html|txt)|src-tauri/(?:Cargo\.toml|Cargo\.lock|tauri\.conf\.json|src/[\w-]+\.rs)|ferramentas/[\w.-]+\.(?:py|md|js|rs)|PUBLICAR\.md|(?:PUBLICAR|ENTRAR-GITHUB)\.bat)',nome)),
              'Arquivo fora da lista de envio: '+nome)
        data=p.read_bytes()
        if nome.startswith('desktop/'):
            exige(data==(D.parent/nome).read_bytes(), 'Arquivo mudou após preparar: '+nome)
        arquivos[nome]=data
    exige(arquivos and len(arquivos)<=100,'Confira a pasta de código.')
    for nome,data in arquivos.items():
        exige(nome not in FONTES or sha(data)==FONTES[nome],'Fonte diferente da conferida: '+nome)
        if FOTO.fullmatch(nome):
            exige(data[:4]==b'RIFF' and data[8:12]==b'WEBP' and len(data)<=400_000 and b'EXIF' not in data and b'XMP ' not in data,'Foto inválida: '+nome)
        if REDE.fullmatch(nome):
            exige(data[:3]==b'SNN' and len(data)<=20_000_000,'Rede inválida: '+nome)
        exige(len(data)<=20_000_000,'Arquivo grande demais: '+nome)
    for data in [*(b for n,b in arquivos.items() if not FOTO.fullmatch(n) and not REDE.fullmatch(n) and n not in FONTES),notas.encode()]:
        s=data.decode('utf-8-sig')
        exige(not re.search(r'(?i)([A-Z]:[\\/]Users[\\/]|github_pat_[a-z0-9_]{10}|gh[pousr]_[\w]{20}|BEGIN [A-Z ]*PRIVATE KEY|[\w.+-]+@[\w.-]+\.[a-z]{2,})',s),
              'Possível dado privado no texto. Verifique o pacote.')
    return arquivos,assets,notas

def resumo(arquivos,assets,notas):
    return {k:sha(b) for k,b in {**arquivos,**assets,'notas':notas.encode()}.items()}

def preparar(gh,v):
    import zipfile,tomllib
    src,_,manifesto=pastas(v)
    arquivos,assets,notas=pacote(v)
    release=Path(os.environ.get('CARGO_TARGET_DIR',D/'src-tauri/target'))/'release'
    head=gh.head()
    tree=gh.arvore(head)
    exige(tomllib.loads((D/'src-tauri/Cargo.toml').read_text('utf8'))['package']['version']==v
          and "const VERSAO = '"+v+"';" in (D/'ui/atualizacoes.js').read_text('utf8')
          and json.loads((D/'ui/novidades/novidades.json').read_text('utf8'))['versao']==v,'Versões divergentes.')
    for pasta in ('ui','src-tauri/src'):
        for p in (D/pasta).rglob('*'):
            if not p.is_file():
                continue
            nome=p.relative_to(D.parent).as_posix()
            b=p.read_bytes()
            exige(nome in arquivos or tree.get(nome) in (blob(b),blob(b.replace(b'\r\n',b'\n'))),'Faltou enviar '+nome)
    for nome,b in assets.items():
        if nome.endswith('.sig'):
            continue
        if nome.endswith('.zip'):
            with zipfile.ZipFile(src/nome) as z:
                files={'Soberana/'+p.relative_to(D).as_posix():p for p in (D/'engine').rglob('*') if p.is_file()}
                files['Soberana/Soberana.exe']=release/'soberana-desktop.exe'
                files['Soberana/LICENCA.txt']=D/'LICENCA.txt'
                exige(len(z.namelist())==len(files)+1 and not z.testzip() and 'Soberana/LEIA-ME.txt' in z.namelist()
                      and all(z.read(n)==p.read_bytes() for n,p in files.items()),'ZIP diferente do build.')
        else:
            exige(b==(release/'bundle/nsis'/nome).read_bytes() and b[:2]==b'MZ','Instalador diferente do build.')
        r=subprocess.run(['cargo','test','--offline','--locked','--jobs','2','atualiza::testes::assinatura','--','--ignored'],
                         cwd=D/'src-tauri',env={**os.environ,'SOBERANA_TESTE_ASSINADO':str(src/nome)},capture_output=True)
        exige(not r.returncode and b'1 passed' in r.stdout,'Assinatura inválida ou teste indisponível: '+nome)
        print('Verificado:',nome,flush=True)
    manifesto.parent.mkdir(exist_ok=True)
    manifesto.write_text(json.dumps({'base':head,'hashes':resumo(arquivos,assets,notas)},indent=2),'utf8')
    print('Pacote conferido para',v)

def confere_assets(release,assets,completo=False):
    vistos=set()
    for a in release['assets']:
        nome=a['name']
        exige(nome in assets and nome not in vistos and a['state']=='uploaded' and
              a['size']==len(assets[nome]) and a.get('digest')=='sha256:'+sha(assets[nome]),
              'Anexo ausente, incompleto ou diferente no GitHub: '+nome)
        vistos.add(nome)
    exige(not completo or vistos==set(assets),'Faltam anexos.')
    return vistos


def publicar(gh,v,base,arquivos,assets,notas):
    tag='v'+v+'-windows'
    titulo='Soberana '+v+' para Windows'
    releases=gh.api(BASE+'/releases?per_page=100')
    atual=next((r for r in releases if r['tag_name']==tag),None)
    if atual and not atual['draft']:
        confere_assets(atual,assets,True)
        print('Já publicada:',atual['html_url'])
        return
    for r in releases:
        m=re.fullmatch(r'v(\d+\.\d+(?:\.\d+)?)-windows',r['tag_name'])
        if m and not r['draft'] and not r['prerelease']:
            exige(tuple(map(int,m[1].split('.')))<tuple(map(int,v.split('.'))),'Já há uma versão posterior.')
    refs=gh.api(BASE+'/git/matching-refs/tags/'+tag)
    exige(not any(r['ref']=='refs/tags/'+tag for r in refs),'A tag já existe. Confira antes de continuar.')
    head=gh.head()
    arv=gh.arvore(head)
    faltam={k:b for k,b in arquivos.items() if arv.get(k)!=blob(b)}
    exige(not faltam or head==base,'A main mudou. Recompare o código e prepare novamente.')
    if not atual:
        atual=gh.api(BASE+'/releases','POST',dict(tag_name=tag,name=titulo,body=notas,draft=True,target_commitish=head))
    exige(atual['body'].replace('\r\n','\n').strip()==notas and atual['author']['login'].lower()==DONO.lower()
          and atual['name']==titulo,'Este rascunho tem outro conteúdo ou autor.')
    url=BASE+'/releases/'+str(int(atual['id']))
    vistos=confere_assets(atual,assets)
    for nome,b in assets.items():
        if nome not in vistos:
            print('Enviando',nome,flush=True)
            gh.api(url+'/assets?name='+urllib.parse.quote(nome),'POST',b,upload=True)
    confere_assets(gh.api(url),assets,True)
    if faltam:
        # A API associa a autoria à conta autenticada e exige a revisão de origem.
        entrada={'branch':{'repositoryNameWithOwner':REPO,'branchName':'main'},'expectedHeadOid':head,
                 'message':{'headline':titulo},'fileChanges':{'additions':[
                     {'path':k,'contents':base64.b64encode(b).decode()} for k,b in faltam.items()]}}
        q='mutation($i:CreateCommitOnBranchInput!){createCommitOnBranch(input:$i){commit{oid}}}'
        resposta=gh.api('/graphql','POST',{'query':q,'variables':{'i':entrada}})
        exige(not resposta.get('errors'),'GitHub recusou o commit. Confira a main e as permissões. Rascunho preservado.')
        head=resposta['data']['createCommitOnBranch']['commit']['oid']
    commit=gh.api(BASE+'/commits/'+head)
    exige((commit.get('author') or {}).get('login','').lower()==DONO.lower() and gh.head()==head,
          'Autoria ou branch mudou. Confira o rascunho.')
    nova=gh.arvore(head)
    exige(all(nova.get(k)==blob(b) for k,b in arquivos.items()),'Código remoto divergente.')
    final=gh.api(url)
    exige(final['draft'] and final['tag_name']==tag and final['body'].replace('\r\n','\n').strip()==notas,'Rascunho alterado.')
    confere_assets(final,assets,True)
    final=gh.api(url,'PATCH',{'target_commitish':head,'draft':False,'prerelease':False,'make_latest':'true'})
    exige(not final['draft'] and not final['prerelease'],'Confira a publicação no GitHub.')
    confere_assets(final,assets,True)
    exige(gh.api(BASE+'/git/ref/tags/'+tag)['object']['sha']==head,'Confira o destino da tag.')
    print('Publicada e conferida:',final['html_url'])

def main():
    parser=argparse.ArgumentParser()
    op=parser.add_mutually_exclusive_group()
    op.add_argument('--conta',action='store_true')
    op.add_argument('--preparar',action='store_true')
    op.add_argument('--ia',metavar='VERSAO')
    op.add_argument('--conferir',action='store_true')
    args=parser.parse_args()
    if args.conta:
        return conta()
    v=versao()
    if args.preparar:
        return preparar(Github(),v)
    exige(args.ia is None or args.ia==v,'A versão autorizada não bate com o projeto.')
    manifesto=json.loads(pastas(v)[2].read_text('utf8'))
    arquivos,assets,notas=pacote(v)
    exige(manifesto['hashes']==resumo(arquivos,assets,notas),'Arquivos alterados depois da conferência. Prepare novamente.')
    print('Soberana',v,'|',len(arquivos),'arquivos de código e documentação |',len(assets),'anexos')
    if args.conferir:
        return
    gh=Github()
    if args.ia is None:
        print(notas)
        if input('Publicar agora em JefteHub/soberana? [s/N] ').strip().lower() not in ('s','sim'):
            print('Cancelado.')
            return
    publicar(gh,v,manifesto['base'],arquivos,assets,notas)

if __name__=='__main__':
    try:
        main()
    except FileNotFoundError as e:
        sys.exit('Falta '+Path(e.filename or 'arquivo').name+'. Confira a preparação da versão.')
    except (ValueError,OSError,KeyError,subprocess.SubprocessError,http.client.HTTPException) as e:
        sys.exit('Publicação interrompida. '+(str(e) if type(e) is ValueError else type(e).__name__))

