"""python ferramentas/gera_ranking.py <homens.xlsx> <mulheres.xlsx>  ->  ui/ranking.txt
Lista oficial de rating das damas de 64 casas, da federação internacional (IDF): https://idf64.org/ratings-2016/
Linha "#": h ou m, data da lista. Outras linhas: nome, título, país, rating, mudança, partidas, lista (A ou B), código. Depois rode gera_campeonatos.js, que acrescenta os anos anteriores e as partidas. O ano de nascimento fica de fora de propósito."""
import re, sys, collections
from pathlib import Path
import openpyxl
PAIS = {}
for x in '''Russia=Rússia|Belarus=Belarus|Ukraine=Ucrânia|Moldova=Moldávia|Kazakhstan=Cazaquistão|Uzbekistan=Uzbequistão|Lithuania=Lituânia|Latvia=Letônia|Estonia=Estônia|Poland=Polônia|Germany=Alemanha|Bulgaria=Bulgária|Israel=Israel|Brazil=Brasil|Azerbaijan=Azerbaijão|Armenia=Armênia|Georgia=Geórgia|Turkmenistan=Turcomenistão|Tajikistan=Tajiquistão|Kyrgyzstan=Quirguistão|Mongolia=Mongólia|China=China|Netherlands=Holanda|Czech Republic=Tchéquia|Czech=Tchéquia|Italy=Itália|Portugal=Portugal|USA=Estados Unidos|Türkiye=Turquia|Turkey=Turquia|Egypt=Egito|Uganda=Uganda|Zambia=Zâmbia|Malawi=Malaui|Nigeria=Nigéria|Ghana=Gana|Ethiopia=Etiópia|South Africa=África do Sul|Kenya=Quênia|Tanzania=Tanzânia|Cameroon=Camarões|Barbados=Barbados|Trinidad and Tobago=Trinidad e Tobago|Jamaica=Jamaica|Vietnam=Vietnã|India=Índia|Japan=Japão|Greece=Grécia|France=França|Spain=Espanha|Belgium=Bélgica|Finland=Finlândia|Sweden=Suécia|Hungary=Hungria|Romania=Romênia|Slovakia=Eslováquia|Slovenia=Eslovênia|Croatia=Croácia|Serbia=Sérvia|Canada=Canadá|Argentina=Argentina|Uruguay=Uruguai|Suriname=Suriname|Haiti=Haiti|England=Inglaterra|Ireland=Irlanda|Scotland=Escócia|Wales=País de Gales|Great Britain=Reino Unido|Mozambique=Moçambique|Namibia=Namíbia|Botswana=Botsuana|Zimbabwe=Zimbábue|Lesotho=Lesoto|Swaziland=Essuatíni|Guinea=Guiné|Mali=Mali|Senegal=Senegal|Iran=Irã|Afghanistan=Afeganistão|Pakistan=Paquistão|Nepal=Nepal|Bangladesh=Bangladesh|Singapore=Singapura|Switzerland=Suíça|Austria=Áustria|Denmark=Dinamarca|Norway=Noruega|DR Congo=RD Congo|Malta=Malta|Marocco=Marrocos|Cyprus=Chipre|Republic of the Congo=Congo|Republic of South Africa=África do Sul|Angola=Angola|Cape Verde=Cabo Verde|Sao Tome and Principe=São Tomé e Príncipe|Macedonia=Macedônia do Norte|Burkina Faso=Burkina Faso|Italia=Itália|DPR Korea=Coreia do Norte'''.split('|'):
    a, b = x.split('='); PAIS[a] = b
TIT = {'IGM', 'IM', 'FM', 'CM', 'WIGM', 'WIM', 'WFM', 'WCM', 'NM', 'GM', 'MF', 'NGM'}
IGUAIS = str.maketrans('АВЕКМНОРСТХаеорсухі', 'ABEKMHOPCTXaeopcyxi')  # letras russas iguais às nossas, misturadas em alguns nomes
def soma(v):
    """A planilha guarda '=13+11' ou '=8-3' quando houve mais de um torneio."""
    if v is None: return None
    n = [int(x) for x in re.findall(r'[-+]?\d+', str(v).replace('−', '-').replace(' ', ''))]
    return sum(n) if n else None
def le(arq, aba):
    r = list(openpyxl.load_workbook(arq, read_only=True)[aba].iter_rows(values_only=True))
    data = next(re.search(r'\d\d\.\d\d\.\d{4}', str(x[1]))[0] for x in r[:5] if x[1] and re.search(r'\d\d\.\d\d\.\d{4}', str(x[1])))
    return data, [x for x in r[6:] if isinstance(x[2], int) and x[3] and isinstance(x[9], (int, float))]
if __name__ == '__main__':
    sai, outros = [], collections.Counter()
    for k, arq, aba in (('h', sys.argv[1], 'All ratings'), ('m', sys.argv[2], 'RL2026')):
        data, linhas = le(arq, aba); sai.append(f'#{k}\t{data}'); vistos = set(); tit = collections.Counter()
        for x in sorted(linhas, key=lambda x: -x[9]):
            if x[2] in vistos: continue
            vistos.add(x[2]); pais = ' '.join(str(x[6] or '').split()); t = str(x[5] or '').strip().upper(); tit[t] += 1
            if pais not in PAIS: outros[pais] += 1
            sai.append('\t'.join([' '.join(x[3].translate(IGUAIS).split()), t if t in TIT else '', PAIS.get(pais, pais), str(round(x[9])), '' if soma(x[8]) is None else str(soma(x[8])), '' if soma(x[7]) is None else str(soma(x[7])), str(x[10] or '').strip(), f'{k}{x[2]}']))
        a = [x for x in linhas if str(x[10]).strip() == 'A']; print(k, data, len(vistos), 'lista A', len(a), 'com partidas', sum(x[7] is not None for x in linhas), 'com partidas fora da A', sum(x[7] is not None and str(x[10]).strip() != 'A' for x in linhas), dict(tit))
    f = Path(__file__).resolve().parents[1] / 'ui/ranking.txt'; f.write_text('\n'.join(sai) + '\n', encoding='utf-8', newline='\n'); print(f.stat().st_size, 'países sem tradução', dict(outros))
