import Konva from 'konva';
import { Application, Graphics } from 'pixi.js';

// Una sola representación geométrica para los tres renderizadores.
// 1000 x 1000 posiciones de 0.1 m por lado = 10 000 m² de plano lógico.
const N = 1000, CELL_M = 0.1, FLOORS = 3, VIEW_W = 1100, VIEW_H = 640;
const root = document.querySelector('#view');
const status = document.querySelector('#status');
const motor = document.querySelector('#motor');
const state = { engine:'canvas', floor:0, scale:12, x:180, y:110, selected:null, drag:null, occupations:[], dirty:true };
const samples = { frameMs:[], interactions:[], actions:[], firstPaintMs:null, rendered:0, visibleCells:0, lod:1 };
const bootTime=performance.now();
const rectsByFloor = Array.from({length:FLOORS},(_,floor)=>Array.from({length:1500},(_,i)=>{
  // Determinístico, sin uso de Math.random
  const x=(i*97+floor*173)%995, y=(i*139+floor*67)%995;
  return {x,y,w:1+(i%5),h:1+((i*3)%7),id:i};
}));
state.occupations = rectsByFloor;
let adapter, raf, lastFrame=0, latencyStart=null, loopRunning=false;
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function worldToScreen(x,y){return {x:state.x+x*state.scale,y:state.y+y*state.scale}}
function screenToWorld(x,y){return {x:(x-state.x)/state.scale,y:(y-state.y)/state.scale}}
function cellFromScreen(x,y){const p=screenToWorld(x,y);return {x:clamp(Math.floor(p.x),0,N-1),y:clamp(Math.floor(p.y),0,N-1)}}
function viewport(){const a=screenToWorld(0,0), b=screenToWorld(VIEW_W,VIEW_H);return {xmin:clamp(Math.floor(a.x),0,N),xmax:clamp(Math.ceil(b.x),0,N),ymin:clamp(Math.floor(a.y),0,N),ymax:clamp(Math.ceil(b.y),0,N)}}
function shapeData(){
  const v=viewport(), step=state.scale>=8?1:state.scale>=3?5:state.scale>=1?10:50;
  const cells=Math.max(0,v.xmax-v.xmin)*Math.max(0,v.ymax-v.ymin);
  const occ=state.occupations[state.floor].filter(r=>r.x+r.w>=v.xmin&&r.x<=v.xmax&&r.y+r.h>=v.ymin&&r.y<=v.ymax);
  samples.visibleCells=cells;samples.lod=step;samples.rendered=occ.length;
  return {v,step,occ,selection:state.selected};
}
function drawShapes(api,d){
  api.clear();
  api.rect(0,0,VIEW_W,VIEW_H,'#0e2131');
  const {v,step,occ,selection}=d;
  const gridStartX=Math.ceil(v.xmin/step)*step,gridStartY=Math.ceil(v.ymin/step)*step;
  // Dibujar líneas visibles, NO un objeto por celda.
  for(let x=gridStartX;x<=v.xmax;x+=step){const sx=state.x+x*state.scale;api.line(sx,0,sx,VIEW_H,'#29445a',0.6)}
  for(let y=gridStartY;y<=v.ymax;y+=step){const sy=state.y+y*state.scale;api.line(0,sy,VIEW_W,sy,'#29445a',0.6)}
  for(const r of occ){const s=worldToScreen(r.x,r.y);api.rect(s.x,s.y,r.w*state.scale,r.h*state.scale,'#ce8b46')}
  if(selection){const a=worldToScreen(selection.x,selection.y);api.strokeRect(a.x,a.y,selection.w*state.scale,selection.h*state.scale,'#51d8ff',2)}
}
function canvasAPI(ctx){
  return {clear(){ctx.clearRect(0,0,VIEW_W,VIEW_H)},rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)},line(x1,y1,x2,y2,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()},strokeRect(x,y,w,h,color,width){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.strokeRect(x,y,w,h)}};
}
function konvaAPI(ctx){const c=ctx._context;return canvasAPI(c)}
function pixiAPI(g){
  return {clear(){g.clear()},rect(x,y,w,h,color){g.rect(x,y,w,h).fill(color)},line(x1,y1,x2,y2,color,width){g.moveTo(x1,y1).lineTo(x2,y2).stroke({color,width})},strokeRect(x,y,w,h,color,width){g.rect(x,y,w,h).stroke({color,width})}};
}
async function mount(engine){
  if(adapter) await adapter.destroy();
  root.replaceChildren();
  state.engine=engine;
  if(engine==='canvas'){
    const c=document.createElement('canvas');c.width=VIEW_W;c.height=VIEW_H;c.style.width='100%';c.style.height='100%';root.append(c);
    const ctx=c.getContext('2d',{alpha:false});
    adapter={draw(d){drawShapes(canvasAPI(ctx),d)},destroy(){}};
  }else if(engine==='konva'){
    const stage=new Konva.Stage({container:root,width:VIEW_W,height:VIEW_H});
    const layer=new Konva.Layer({listening:false});
    layer.add(new Konva.Shape({listening:false,sceneFunc:(ctx)=>drawShapes(konvaAPI(ctx),shapeData())}));
    stage.add(layer);
    adapter={draw(){layer.batchDraw()},destroy(){stage.destroy()}};
  }else{
    const app=new Application();await app.init({width:VIEW_W,height:VIEW_H,background:'#0e2131',antialias:false,preference:'webgl'});
    root.append(app.canvas);
    app.ticker.stop();
    const g=new Graphics();app.stage.addChild(g);
    adapter={draw(d){drawShapes(pixiAPI(g),d);app.renderer.render(app.stage)},destroy(){app.destroy(true,{children:true})}};
  }
  state.dirty=true;
}
let framePending=false;
function frame(now){
  if(!loopRunning)return;
  // Medición de intervalo entre fotogramas durante el recorrido activo.
  if(lastFrame && window.__benchActive){samples.frameMs.push(now-lastFrame)}
  lastFrame=now;
  const d=shapeData();adapter.draw(d);
  if(latencyStart!=null){samples.interactions.push(performance.now()-latencyStart);latencyStart=null}
  if(samples.firstPaintMs===null)samples.firstPaintMs=performance.now()-bootTime;
  framePending=true;
  raf=requestAnimationFrame(frame);
}
function updateView(){state.dirty=true;latencyStart=performance.now()}
function setZoom(next,px=VIEW_W/2,py=VIEW_H/2){
  const before=screenToWorld(px,py);
  state.scale=clamp(next,0.08,70);
  state.x=px-before.x*state.scale;
  state.y=py-before.y*state.scale;updateView();
}
function selectCell(x,y){const p=cellFromScreen(x,y);state.selected={...p,w:1,h:1};updateView();return p}
function selectRect(x1,y1,x2,y2){
  const a=cellFromScreen(x1,y1),b=cellFromScreen(x2,y2);
  state.selected={x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x)+1,h:Math.abs(a.y-b.y)+1};updateView();return state.selected;
}
function occupy(){const p=state.selected;if(!p)return;state.occupations[state.floor].push({...p,id:'new-'+state.occupations[state.floor].length});updateView()}
function nextFloor(){state.floor=(state.floor+1)%FLOORS;state.selected=null;updateView()}
function pointer(e){const r=root.getBoundingClientRect();return {x:(e.clientX-r.left)*VIEW_W/r.width,y:(e.clientY-r.top)*VIEW_H/r.height}}
root.addEventListener('pointerdown',e=>{const p=pointer(e);root.setPointerCapture(e.pointerId);state.drag={...p,last:p,shift:e.shiftKey,moved:false};});
root.addEventListener('pointermove',e=>{if(!state.drag)return;const p=pointer(e),d=state.drag;if(Math.hypot(p.x-d.x,p.y-d.y)>3)d.moved=true;
  if(!d.shift){state.x+=p.x-d.last.x;state.y+=p.y-d.last.y;updateView()}else{selectRect(d.x,d.y,p.x,p.y)}
  d.last=p;
});
root.addEventListener('pointerup',e=>{if(!state.drag)return;const p=pointer(e),d=state.drag;if(d.shift)selectRect(d.x,d.y,p.x,p.y);else if(!d.moved)selectCell(p.x,p.y);state.drag=null;});
root.addEventListener('wheel',e=>{e.preventDefault();const p=pointer(e);setZoom(state.scale*(e.deltaY<0?1.12:1/1.12),p.x,p.y)},{passive:false});
window.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='p')nextFloor()});
function percentile(arr,p){if(!arr.length)return null;const a=[...arr].sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.ceil(p*a.length)-1)]}
function summary(){
  const fs=samples.frameMs.filter(x=>x>0), fps=fs.map(x=>1000/x);
  return {engine:state.engine,grid:{width:N,height:N,cell_m:CELL_M,logicalCells:N*N,floors:FLOORS},targetFPS:60,samples:fs.length,frameMsP50:percentile(fs,.5),frameMsP95:percentile(fs,.95),fpsP50:percentile(fps,.5),fpsP95:percentile(fps,.95),interactionLatencyP95Ms:percentile(samples.interactions,.95),firstPaintMs:samples.firstPaintMs,heapBytes:performance.memory?.usedJSHeapSize??null,visibleLogicalCells:samples.visibleCells,visibleOccupationShapes:samples.rendered,lodCells:samples.lod,selection:state.selected,floor:state.floor,actions:samples.actions};
}
function tickStatus(){status.textContent=JSON.stringify(summary(),null,2)}
setInterval(tickStatus,1000);
const waitFrames=(n=1)=>new Promise(resolve=>{let c=0;function next(){if(++c>=n)resolve();else requestAnimationFrame(next)}requestAnimationFrame(next)});
async function scriptedRun({durationMs=10000}={}){
  Object.assign(samples,{frameMs:[],interactions:[],actions:[],firstPaintMs:samples.firstPaintMs});
  window.__benchActive=true;const start=performance.now();let i=0;
  while(performance.now()-start<durationMs){
    const op=i%7;
    const t=performance.now();
    if(op===0){selectCell(200+(i*17)%600,120+(i*31)%350);samples.actions.push('cell')}
    if(op===1){selectRect(150,140,490+(i%4)*40,320);samples.actions.push('rectangle')}
    if(op===2){state.x+=24;state.y-=13;updateView();samples.actions.push('pan')}
    if(op===3){setZoom(state.scale*1.08);samples.actions.push('zoom+')}
    if(op===4){setZoom(state.scale/1.08);samples.actions.push('zoom-')}
    if(op===5){occupy();samples.actions.push('occupation')}
    if(op===6){nextFloor();samples.actions.push('floor')}
    await waitFrames(3);i++;
  }
  window.__benchActive=false;return summary();
}
window.benchmark={mount:async eng=>{await mount(eng);samples.firstPaintMs=null;return eng},run:scriptedRun,summary,selectCell,selectRect,setZoom,occupy,nextFloor,reset:()=>{state.scale=12;state.x=180;state.y=110;state.floor=0;state.selected=null;state.occupations=rectsByFloor.map(list=>list.map(o=>({...o})));updateView()}};
motor.addEventListener('change',async e=>{await mount(e.target.value)});
document.querySelector('#demo').addEventListener('click',()=>scriptedRun({durationMs:10000}));
document.querySelector('#reset').addEventListener('click',()=>window.benchmark.reset());
await mount('canvas');loopRunning=true;requestAnimationFrame(frame);window.__benchmarkReady=true;
