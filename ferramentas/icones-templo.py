# Refaz dados/icones-templo.json: uma amostra borrada de 12 por 12 pontos do ícone de cada sala do Vaal Temple, para reconhecer as salas e as cartas na foto do console.
# Uso, na raiz do projeto: python ferramentas/icones-templo.py <pasta para guardar as imagens baixadas>. Precisa de numpy e Pillow.
# As imagens ficam só na pasta indicada: nenhuma arte do jogo entra no repositório nem no programa.
import json,sys,os,base64,urllib.request,numpy as np
from PIL import Image,ImageFilter
S=sys.argv[1]; U='https://cdn.poe2db.tw/image/Art/2DArt/UIImages/InGame/Incursion2/RoomIcons/'
SALAS={'garrison':'IconGarrison','commander':'IconCommander','armoury':'IconArmoury','smithy':'IconSmithy','generator':'IconGenerator','spymaster':'IconViperSpymaster','legion':'IconViperLegionBarracks',
 'synthflesh':'IconSynthflesh','surgeon':'IconFleshSurgeon','transcendent':'IconTranscendentBarracks','alchemy':'IconAlchemyLab','thaumaturge':'IconThaumaturge','golem':'IconGolemWorks','corruption':'IconCorruption',
 'sacrificial':'IconSacrificialChamber','vault':'IconVault','architect':'IconArchitect','atziri':'IconAtziri'}
# salas que a conta não conhece: ocupam a casa, e só
RESTRITAS='IconAccessChamber IconRewardCurrency IconRewardGem IconRewardSocketable IconRewardTablet IconRewardUnique IconRewardExtract IconBiomeWater IconBiomeMountain IconBiomeGrass IconBiomeForest IconBiomeSwamp IconBiomeDesert'.split()
def dig(n):
    f=f'{S}/{n}.webp'
    if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(U+n+'.webp',headers={'User-Agent':'Mozilla/5.0'}),timeout=12).read())
    x=Image.open(f).convert('RGBA'); b=Image.new('RGBA',x.size,(0,0,0,255)); b.alpha_composite(x)
    return base64.b64encode(np.asarray(b.convert('RGB').resize((88,88),Image.LANCZOS).filter(ImageFilter.GaussianBlur(4.4)).resize((12,12),Image.LANCZOS)).tobytes()).decode()
o={'n':12,'salas':[[k,dig(v)] for k,v in SALAS.items()]+[['restrita',dig(v)] for v in RESTRITAS]}
open('dados/icones-templo.json','w',encoding='utf-8').write(json.dumps(o,separators=(',',':'))); print(len(o['salas']),'desenhos')
