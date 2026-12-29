# Refaz dados/icones-gemas.json: uma amostra borrada do ícone de cada gema (16 por 16 pontos nos suportes, 12 por 12 nas habilidades), para reconhecer os suportes na foto do jogo.
# Uso, na raiz do projeto: python ferramentas/icones-gemas.py <pasta para guardar as imagens baixadas>. Precisa de numpy e Pillow.
# As imagens ficam só na pasta indicada: nenhuma arte do jogo entra no repositório nem no programa.
import json,sys,os,base64,urllib.request,urllib.parse,concurrent.futures as cf,numpy as np
from PIL import Image,ImageFilter
S=sys.argv[1]; c=json.load(open('dados/imagens.json',encoding='utf-8')); G=json.load(open('dados/gemas.json',encoding='utf-8'))
low={n.lower():n for n in G}; sup={};ati={}
for n,x in c['gemas'].items():
    if n not in low: continue
    k='s' if G[low[n]]['sup'] else 'a'; i=x.get(k,x.get('a' if k=='s' else 's'))
    if i is not None: (sup if k=='s' else ati).setdefault(i,[]).append(low[n])
def g(i):
    a=c['a'][i]; f=f'{S}/{i}.img'
    if not os.path.exists(f):
        u={'r':'https://repoe-fork.github.io/poe2/','p':'https://cdn.poe2db.tw/image/'}[a[0]]+urllib.parse.quote(a[1:])+'.webp'
        try: open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'forja-poe2'}),timeout=12).read())
        except Exception as e: return i,str(e)[:50]
    return i,None
with cf.ThreadPoolExecutor(8) as p: R=dict(p.map(g,list(sup)+list(ati)))
print('sup',len(sup),'ati',len(ati),'erros',[(c['a'][i],e) for i,e in R.items() if e][:6])
def im(i):
    x=Image.open(f'{S}/{i}.img').convert('RGBA'); b=Image.new('RGBA',x.size,(0,0,0,255)); b.alpha_composite(x); return b.convert('RGB').resize((88,88),Image.LANCZOS)
def dig(i,k,n=12,b=3,f=Image.LANCZOS): return base64.b64encode(np.asarray(im(i).filter(ImageFilter.GaussianBlur(b)).resize((n,n),f,box=(44-k,44-k,44+k,44+k))).tobytes()).decode()
# os desenhos conferidos numa foto do jogo não saem da arte: ficam como estão
vistos=json.load(open('dados/icones-gemas.json',encoding='utf-8')).get('vistos',[])
o={'n':12,'suportes':[[sorted(v),dig(i,31.2,16,2.5,Image.BILINEAR)] for i,v in sorted(sup.items()) if not R[i]],'habilidades':[[sorted(v),dig(i,40)] for i,v in sorted(ati.items()) if not R[i]],'vistos':vistos}
s=json.dumps(o,ensure_ascii=False,separators=(',',':')); open('dados/icones-gemas.json','w',encoding='utf-8').write(s); print(len(s)//1024,'KB')
