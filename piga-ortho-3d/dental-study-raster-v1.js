'use strict';
/* Opaque, full-index-buffer CPU alternative when WebGL2 is absent. No uploads. */
window.PigaDentalRaster=(()=>{
 let surface=null,context=null,lastWidth=0,lastHeight=0,frame=null,depth=null;
 function render(dst,{model,angleX,angleY,zoom,width,height,interactive=false}){
  if(!model?.study||!model.groups?.length)return false;
  try{
   if(!surface){surface=document.createElement('canvas');context=surface.getContext('2d',{alpha:true});}
   if(!context)return false;
   const limit=interactive?600:1000,ratio=Math.min(1,limit/Math.max(width,height));
   const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
   if(lastWidth!==w||lastHeight!==h){
     surface.width=w;surface.height=h;frame=context.createImageData(w,h);depth=new Float32Array(w*h);lastWidth=w;lastHeight=h;
   }
   depth.fill(-Infinity);const pix=frame.data;pix.fill(0);
   const cx=Math.cos(angleX),sx=Math.sin(angleX),cy=Math.cos(angleY),sy=Math.sin(angleY);
   const scale=Math.min(w,h)*.62/Math.max(...model.bounds,1)*zoom,middle=model.min.map((x,j)=>(x+model.max[j])/2);
   const palette={1:[249,244,225],2:[190,118,132],4:[204,195,181]};
   for(const g of model.groups){
    const p=g.positions,index=g.indices,pr=new Float32Array(p.length),base=palette[g.material];
    for(let i=0;i<p.length;i+=3){
      const x=p[i]-middle[0],y=p[i+1]-middle[1],z=p[i+2]-middle[2],side=-x*sy+z*cy;
      pr[i]=w/2+(x*cy+z*sy)*scale;pr[i+1]=h/2-(y*cx-side*sx)*scale;pr[i+2]=(y*sx+side*cx)*scale;
    }
    for(let t=0;t<index.length;t+=3){
     const a=index[t]*3,b=index[t+1]*3,c=index[t+2]*3,ax=pr[a],ay=pr[a+1],az=pr[a+2];
     const bx=pr[b],by=pr[b+1],bz=pr[b+2],cx=pr[c],cy=pr[c+1],cz=pr[c+2];
     const ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,area=ux*vy-uy*vx;
     if(Math.abs(area)<.00001)continue;
     const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxX=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx)));
     const minY=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxY=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
     if(minX>maxX||minY>maxY)continue;
     const sign=area>0?1:-1,nx=sign*(uy*vz-uz*vy),ny=sign*(uz*vx-ux*vz),nz=Math.abs(area),n=Math.hypot(nx,ny,nz)||1;
     const key=Math.max(0,(-.35*nx-.43*ny+.83*nz)/n);
     const fill=Math.max(0,(.58*nx+.32*ny+.64*nz)/n);
     const light=.48+.43*key+.15*fill;
     const r=Math.min(255,base[0]*light+4),green=Math.min(255,base[1]*light+5),blue=Math.min(255,base[2]*light+8);
     const inv=1/area;
     for(let y=minY;y<=maxY;y++){
      const dy=y+.5-ay;
      let u=((minX+.5-ax)*vy-dy*vx)*inv, v=(ux*dy-uy*(minX+.5-ax))*inv;
      for(let x=minX;x<=maxX;x++,u+=vy*inv,v-=uy*inv){
       if(u<-.00001||v<-.00001||u+v>1.00001)continue;
       const z=az+u*uz+v*vz,k=y*w+x;
       if(z<=depth[k])continue;
       depth[k]=z;const q=k*4;pix[q]=r;pix[q+1]=green;pix[q+2]=blue;pix[q+3]=255;
      }
     }
    }
   }
   context.putImageData(frame,0,0);
   dst.drawImage(surface,0,0,width,height);
   return true;
  }catch{return false;}
 }
 return {render};
})();
