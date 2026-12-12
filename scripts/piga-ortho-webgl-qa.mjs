import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const base='piga-ortho-3d/',read=f=>fs.readFileSync(base+f,'utf8');
const source=read('dental-webgl-study-v1.js'),app=read('app-study-v2.js'),html=read('studio.html'),sw=read('sw.js');
new vm.Script(source,{filename:'dental-webgl-study-v1.js'});
assert(html.includes('id="jawWebgl"')&&html.includes('src="./dental-webgl-study-v1.js"'));
assert(html.indexOf('dental-webgl-study-v1.js')<html.indexOf('src="./app-study-v2.js"'),'GPU renderer should load before app');
assert(sw.includes("'./dental-webgl-study-v1.js'"),'Offline PWA must package GPU shader');
assert(app.includes('PigaDentalWebGL?.render?.('),'GPU viewer not wired to desktop/mobile');
assert(app.includes('capture.drawImage(overlay,0,0)'),'PNG must composite visible GPU geometry');
assert(!/\bfetch\s*\(/.test(source),'3D rendering must never send data to network');
assert(!/setInterval\s*\(/.test(source),'No GPU busy render loop');
const anatomy={window:{}};
vm.runInNewContext(read('dental-anatomy.js'),anatomy);
const model=anatomy.window.PigaDentalAnatomy.build();
assert.equal(model.teeth,28);
function makeContext(gl){
 const canvas={hidden:true,width:780,height:500,getContext:()=>gl,
  addEventListener:()=>{}};
 const window={};
 vm.runInNewContext(source,{window,document:{getElementById:id=>id==='jawWebgl'?canvas:null},Math,Float32Array,Map,Array,Infinity,Number});
 return {window,canvas};
}
const missing=makeContext(null);
assert.equal(missing.window.PigaDentalWebGL.render({model,angleX:0,angleY:0,zoom:1,width:780,height:500}),false);
let drawn=0,uploaded=0,buffers=0;
const gl=new Proxy({
 VERTEX_SHADER:1,FRAGMENT_SHADER:2,COMPILE_STATUS:3,LINK_STATUS:4,ARRAY_BUFFER:5,
 STATIC_DRAW:6,FLOAT:7,TRIANGLES:8,COLOR_BUFFER_BIT:9,DEPTH_BUFFER_BIT:10,
 DEPTH_TEST:11,LEQUAL:12,CULL_FACE:13,ELEMENT_ARRAY_BUFFER:14,UNSIGNED_INT:15,
 createShader:()=>({}),shaderSource(){},compileShader(){},getShaderParameter:()=>true,
 createProgram:()=>({}),attachShader(){},linkProgram(){},deleteShader(){},getProgramParameter:()=>true,
 createVertexArray:()=>({}),bindVertexArray(){},createBuffer:()=>({}),
 bindBuffer(){},enableVertexAttribArray(){},vertexAttribPointer(){},
 enable(){},depthFunc(){},disable(){},viewport(){},clearColor(){},clear(){},
 useProgram(){},getUniformLocation:()=>({}),uniform3f(){},uniform2f(){},uniform1f(){},
 bufferData:(target,data)=>{uploaded=data.length;buffers++},
 drawArrays:(mode,first,count)=>{assert.equal(mode,8);drawn=count},
 drawElements:(mode,count,type,offset)=>{assert.equal(mode,8);assert.equal(type,15);assert.equal(offset,0);drawn=count}
},{get:(target,key)=>target[key]});
const gpu=makeContext(gl);
const view={model,angleX:-.13,angleY:.3,zoom:1,width:780,height:500};
assert.equal(gpu.window.PigaDentalWebGL.render(view),true,'GPU path should activate with available WebGL2');
assert.equal(gpu.canvas.hidden,false);
assert.equal(drawn,model.vertices.length*3);
assert.equal(uploaded,model.vertices.length*3*7);
assert(uploaded*4<8*1024*1024,'GPU geometry must fit device budget');
assert.equal(gpu.window.PigaDentalWebGL.render({...view,angleY:.62}),true);
assert.equal(buffers,1,'Do not reupload geometry on every user gesture');
gpu.window.PigaDentalWebGL.hide();assert.equal(gpu.canvas.hidden,true);
console.log('PIGA ORTHO GPU QA PASS: 28-tooth offline render, bounded GPU bytes, single mesh upload, 2D fallback, capture layers.');

const {webcrypto:crypto}=await import('node:crypto');
const raw=fs.readFileSync(base+'dental-study-v1.bin.gz');
assert.equal(raw.length,428569,'sample has predictable network size');
const studyCtx={
 window:{},document:{currentScript:{src:'https://example.test/ortho/dental-study-v1.js'}},
 URL,Blob,Response,DecompressionStream,crypto,fetch:async(url,params)=>{
  assert.equal(url.href,'https://example.test/ortho/dental-study-v1.bin.gz');
  assert.equal(params.credentials,'same-origin'); return new Response(raw);
 }};
vm.runInNewContext(read('dental-study-v1.js'),studyCtx);
const {build}=studyCtx.window.PigaDentalStudy;
const [drawFull,upper,lower]=await Promise.all([build(),build('upper'),build('lower')]);
assert.equal(drawFull.triangles,73879);
assert.equal(upper.triangles+lower.triangles,drawFull.triangles);
assert.equal(drawFull.groups.length,6);
assert.equal(upper.groups.length,3); assert.equal(lower.groups.length,3);
assert(drawFull.synthetic&&!drawFull.ok,'Generic study casts may not open the clinical gate');
assert(drawFull.vertices.length>15000&&drawFull.vertices.length<21000,'Canvas fallback work must be bounded');
assert.equal(gpu.window.PigaDentalWebGL.render({...view,model:drawFull}),true);
assert.equal(drawn,73879*3);
assert.equal(gpu.window.PigaDentalWebGL.render({...view,model:lower}),true);
assert.equal(drawn,lower.triangles*3);
assert.equal(gpu.window.PigaDentalWebGL.render(view),true);
assert.equal(drawn,model.vertices.length*3);
console.log('PIGA ORTHO CC0 STUDY MODEL PASS: digest, separate arches, bounded Canvas and indexed WebGL, legacy STL preserved.');

assert(sw.includes("'./dental-study-raster-v1.js'"),'offline software fallback not cached');
assert(app.includes('PigaDentalRaster?.render(ctx'),'software fallback not wired in studio');
let rasterFrame,rasterDraws=0;
const rasterCanvas={getContext:()=>({createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:frame=>{rasterFrame=frame}})};
const rasterCtx={window:{},document:{createElement:()=>rasterCanvas},Float32Array,Math,Infinity};
vm.runInNewContext(read('dental-study-raster-v1.js'),rasterCtx);
assert(rasterCtx.window.PigaDentalRaster.render({drawImage:()=>rasterDraws++},{...view,model:drawFull,zoom:1.22}));
assert.equal(rasterDraws,1);
const opaque=rasterFrame.data.filter((v,i)=>i%4===3&&v===255).length;
assert(opaque>38000&&opaque<150000,'model silhouette must have a substantial bounded opaque area');
const y=Math.floor(rasterFrame.height/2),row=[];
for(let x=0;x<rasterFrame.width;x++)if(rasterFrame.data[(y*rasterFrame.width+x)*4+3])row.push(x);
assert(row.length>200&&row.length/(row.at(-1)-row[0]+1)>.91,'casters have no sparse triangle sampling gaps in central scanline');
console.log('PIGA ORTHO CPU RASTER PASS: opaque model, complete central silhouette, no WebGL required.',opaque);
