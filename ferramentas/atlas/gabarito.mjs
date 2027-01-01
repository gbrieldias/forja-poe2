// O gabarito do The Grand Project não lista os mapas de moldura prateada (Expedition no mar e chefes mais fortes): só o ícone deles. Todo ícone fica 25 pontos acima de um mapa.
import {readFileSync} from 'node:fs';
export const D=import.meta.dirname+'/refatlas/the-grand-project/atlas_test_data/';
/** [arquivo, pasta, gabarito], na ordem do nome */
export function capturas(){const l=[];for(const [t,p] of [['truth','random_samples'],['truth_ocean','ocean']]){const T=JSON.parse(readFileSync(D+t+'/truth.json'));for(const f of Object.keys(T)){const x=T[f],ja=[...x.maps,...x.maybe];
for(const b of x.badges)if(/^(Expedition|MapBossSpecial)$/.test(b.name)&&!ja.some(m=>Math.hypot(m.x-b.x,m.y-b.y-25)<30))x.maps.push({x:b.x,y:b.y+25,flags:[],prata:true});l.push([f,p,x])}}return l.sort((a,b)=>a[0]<b[0]?-1:1)}
