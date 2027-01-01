import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
const [fold,K]=process.argv.slice(2).map(Number),H=36;let sem=7+fold;const R=()=>{sem=(sem*1664525+1013904223)>>>0;return sem/4294967296};
const im=[...new Set(readdirSync('feat').map(f=>f.split('.')[0]))].sort(),fora=im.filter((_,i)=>i%K===fold);
const le=(f,n)=>JSON.parse(readFileSync(`feat/${f}.${n}.json`));
let X=[],y=[];for(const f of im)if(!fora.includes(f))for(const n of ['o','c','e','m','g','h','p']){const d=le(f,n);d.X.forEach((r,i)=>{if(d.y[i]<0)return;if(d.y[i]===0&&R()>(n==='o'?.8:.4))return;X.push(r);y.push(d.y[i])})}
const D=X[0].length,m=new Float64Array(D),e=new Float64Array(D);for(const r of X)for(let i=0;i<D;i++)m[i]+=r[i]/X.length;for(const r of X)for(let i=0;i<D;i++)e[i]+=(r[i]-m[i])**2/X.length;for(let i=0;i<D;i++)e[i]=Math.sqrt(e[i])+1e-6;
const Z=new Float32Array(X.length*D);X.forEach((r,k)=>{for(let i=0;i<D;i++)Z[k*D+i]=Math.max(-6,Math.min(6,(r[i]-m[i])/e[i]))});
const P=D*H+H+H+1,w=new Float64Array(P),M=new Float64Array(P),S=new Float64Array(P);for(let i=0;i<D*H;i++)w[i]=(R()+R()+R()-1.5)*.8/Math.sqrt(D);for(let j=0;j<H;j++)w[D*H+H+j]=(R()-.5)*.6;
const np=y.filter(v=>v).length,peso=Math.sqrt((y.length-np)/np);let t=0;const ord=[...y.keys()],B=64,E=14,g=new Float64Array(P),h=new Float64Array(H);
for(let ep=0;ep<E;ep++){for(let i=ord.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[ord[i],ord[j]]=[ord[j],ord[i]]}const lr=.0016*(1-ep/E)+.00005;
for(let b=0;b<ord.length;b+=B){g.fill(0);const n=Math.min(B,ord.length-b);for(let q=0;q<n;q++){const k=ord[b+q],o=k*D;let s=w[P-1];for(let j=0;j<H;j++){let a=w[D*H+j];const c=j*D;for(let i=0;i<D;i++)a+=w[c+i]*Z[o+i];h[j]=a;if(a>0&&R()>=.15)s+=w[D*H+H+j]*a/.85;else h[j]=0}const p=1/(1+Math.exp(-s)),d=(p-y[k])*(y[k]?peso:1)/n;g[P-1]+=d;for(let j=0;j<H;j++)if(h[j]>0){g[D*H+H+j]+=d*h[j];const u=d*w[D*H+H+j];g[D*H+j]+=u;const c=j*D;for(let i=0;i<D;i++)g[c+i]+=u*Z[o+i]}}
t++;const c1=1-.9**t,c2=1-.999**t;for(let i=0;i<P;i++){const q=g[i]+(i<D*H?2e-4*w[i]:0);M[i]=.9*M[i]+.1*q;S[i]=.999*S[i]+.001*q*q;w[i]-=lr*(M[i]/c1)/(Math.sqrt(S[i]/c2)+1e-8)}}}
const f4=(v)=>+v.toFixed(4),net={m:[...m].map(f4),e:[...e].map(f4),w1:Array.from({length:H},(_,j)=>[...w.slice(j*D,j*D+D)].map(f4)),b1:[...w.slice(D*H,D*H+H)].map(f4),w2:[...w.slice(D*H+H,D*H+2*H)].map(f4),b2:f4(w[P-1])};
writeFileSync(`net${fold}.json`,JSON.stringify({net,fora}));console.log(fold,X.length,np,'ok');
