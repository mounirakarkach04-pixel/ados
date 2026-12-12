'use strict';
/* Based on Innerscene's CC0 generic cast, not an STL or patient scan. */
window.PigaDentalStudy=(()=>{
  let inFlight;
  const variants=new Map();
  const sha='1f6d071def67b5c52d4dadb09d7d3ce235e31a1b010f26c7af7cc27914cf460c';
  const labels={1:'enamel',2:'gingiva',4:'stone'};
  const assetUrl=new URL('./dental-study-v1.bin.gz',document.currentScript.src);
  async function decode(){
    const res=await fetch(assetUrl,{credentials:'same-origin'});
    if(!res.ok)throw Error('Studienmodell nicht erreichbar.');
    const content=await res.arrayBuffer(), header=new Uint8Array(content,0,Math.min(2,content.byteLength));
    if(content.byteLength>700000)throw Error('Dateigröße des Studienmodells ist ungültig.');
    const raw=header[0]===31&&header[1]===139 ? await new Response(new Blob([content]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : content;
    if(raw.byteLength!==664742)throw Error('Dateilänge des Studienmodells ist ungültig.');
    const actual=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(x=>x.toString(16).padStart(2,'0')).join('');
    if(actual!==sha)throw Error('Prüfsumme des Studienmodells stimmt nicht.');
    const d=new DataView(raw),parts=[];
    if(d.getUint32(0,true)!==0x31474450||d.getUint32(4,true)!==6)throw Error('Unbekanntes Format des Studienmodells.');
    let pos=8;
    for(let i=0;i<6;i++){
      const n=d.getUint32(pos,true),f=d.getUint32(pos+4,true),m=d.getUint32(pos+8,true);
      pos+=12;
      if(!n||!f||!labels[m]||n>65535||f>30000||pos+6*(n+f)>raw.byteLength)throw Error('Unzulässige Modelldetails.');
      const positions=new Float32Array(n*3);
      for(let j=0;j<positions.length;j++,pos+=2)positions[j]=d.getInt16(pos,true)/100;
      const indices=new Uint16Array(f*3);
      for(let j=0;j<indices.length;j++,pos+=2){const k=d.getUint16(pos,true);if(k>=n)throw Error('Modellindex ungültig.');indices[j]=k;}
      parts.push({positions,indices,material:m,arch:i<3?'lower':'upper'});
    }
    if(pos!==raw.byteLength)throw Error('Überzählige Geometriedaten.');
    return parts;
  }
  async function build(arch='both'){
    if(!['both','upper','lower'].includes(arch))throw Error('Unbekannte Kieferansicht.');
    if(variants.has(arch))return variants.get(arch);
    inFlight??=decode().catch(error=>{inFlight=null;throw error;});
    const parts=(await inFlight).filter(g=>arch==='both'||g.arch===arch);
    if(variants.has(arch))return variants.get(arch);
    const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity],vertices=[];
    let faces=0;
    const fallback=[];
    for(const g of parts){
      const {positions:p,indices:i,material:m}=g;
      for(let k=0;k<p.length;k++){const a=k%3;min[a]=Math.min(p[k],min[a]);max[a]=Math.max(p[k],max[a]);}
      faces+=i.length/3;
      fallback.push([p,i,m]);
    }
    const model={name:'KFO-Studienmodell · Innerscene',arch,study:true,synthetic:true,ok:false,sha,
      min,max,bounds:max.map((x,j)=>x-min[j]),triangles:faces,groups:parts,get vertices(){
        if(vertices.length)return vertices;
        const step=Math.max(1,Math.ceil(faces/20000));
        for(const [p,idx,m] of fallback){
          const pt=i=>[p[i*3],p[i*3+1],p[i*3+2]];
          for(let k=0;k<idx.length;k+=step*3){const tr=[pt(idx[k]),pt(idx[k+1]),pt(idx[k+2])];tr.material=labels[m];vertices.push(tr);}
        }
        return vertices;
      }};
    variants.set(arch,model);
    return model;
  }
  return {build};
})();
