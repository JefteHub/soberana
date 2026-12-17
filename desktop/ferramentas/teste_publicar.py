"""GitHub simulado. Não acessa contas nem usa a rede."""
from publicar import BASE, DONO, publicar, sha, blob
import base64, unittest

codigo={'README.md':b'exemplo'}
assets={k:k.encode() for k in ('app.zip','app.zip.sig','setup.exe','setup.exe.sig')}
class Simulado:
    def __init__(self):
        self.rev='origem'
        self.arq={}
        self.r=None
        self.falha=True
        self.commits=0

    def head(self):return self.rev
    def arvore(self,head):return self.arq
    def api(self,path,metodo='GET',dados=None,upload=False):
        if path.startswith(BASE+'/releases?'):return [self.r] if self.r else []
        if '/matching-refs/' in path:return []
        if path==BASE+'/releases':
            assert not self.r and dados['draft']
            self.r=dict(dados,id=1,assets=[],author={'login':DONO},html_url='simulado')
        elif upload:
            if len(self.r['assets'])==2 and self.falha:
                self.falha=False
                raise TimeoutError()
            nome=path.split('=')[1]
            self.r['assets'].append(dict(name=nome,state='uploaded',size=len(dados),digest='sha256:'+sha(dados)))
        elif path=='/graphql':
            i=dados['variables']['i']
            assert i['expectedHeadOid']==self.rev and len(self.r['assets'])==4 and self.r['draft']
            self.commits+=1
            self.arq={x['path']:blob(base64.b64decode(x['contents'])) for x in i['fileChanges']['additions']}
            self.rev='novo'
            return {'data':{'createCommitOnBranch':{'commit':{'oid':self.rev}}}}
        elif '/commits/' in path:return {'author':{'login':DONO}}
        elif '/git/ref/tags/' in path:return {'object':{'sha':self.rev}}
        elif metodo=='PATCH':
            assert self.rev=='novo' and self.r['draft']
            self.r.update(dados)
        return self.r

class Teste(unittest.TestCase):
    def setUp(self):self.git=Simulado()
    def envia(self):publicar(self.git,'0.5.4','origem',codigo,assets,'Notas')
    def test_retomar(self):
        with self.assertRaises(TimeoutError):self.envia()
        self.assertTrue(self.git.r['draft'])
        self.envia()
        self.envia()
        self.assertFalse(self.git.r['draft'])
        self.assertEqual(self.git.commits,1)
    def test_alterado(self):
        with self.assertRaises(TimeoutError):self.envia()
        self.git.r['assets'][0]['digest']='diferente'
        with self.assertRaises(ValueError):self.envia()
        self.assertTrue(self.git.r['draft'])
        self.assertEqual(self.git.commits,0)
    def test_branch(self):
        self.git.rev='outro'
        with self.assertRaises(ValueError):self.envia()
        self.assertIsNone(self.git.r)
if __name__=='__main__':unittest.main()
