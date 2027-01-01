roda () 
{ 
    for i in 0 1 2 3 4;
    do
        node ponta.mjs $i 5 $1 &
    done;
    wait;
    node -e "const fs=require('fs');const t={};const w={};let ms=[];for(let i=0;i<5;i++){const r=JSON.parse(fs.readFileSync('p'+i+'.json'));for(const k in r)if(typeof r[k]==='number')t[k]=(t[k]??0)+r[k];ms.push(...r.ms);for(const k in r.w)w[k]=(w[k]??0)+r.w[k]}console.log('corte $1',JSON.stringify(t),'mapas recall',(t.ntp/(t.ntp+t.nfn)).toFixed(3),'prec',(t.ntp/(t.ntp+t.nfp)).toFixed(3),'icones recall',(t.itp/(t.itp+t.ifn)).toFixed(3),'prec',(t.itp/(t.itp+t.ifp+t.ierr)).toFixed(3),'ms',Math.min(...ms),Math.max(...ms));console.log(JSON.stringify(w))"
}
