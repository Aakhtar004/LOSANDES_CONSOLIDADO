import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import os from 'node:os';

const args = new Set(process.argv.slice(2));
const headed = args.has('--headed');
const cpuSlowdown = Number(process.env.BENCH_CPU_SLOWDOWN || 1);
const durationMs = Number(process.env.BENCH_DURATION_MS || 12000);
const repeats = Number(process.env.BENCH_REPEATS || 3);
const port = 5179, url = 'http://127.0.0.1:'+port;
const vite = spawn(process.platform==='win32'?'npm.cmd':'npm',['run','dev','--','--port',String(port),'--strictPort'],{stdio:'pipe'});
let viteErr='';vite.stderr.on('data',d=>viteErr+=String(d));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(){for(let i=0;i<90;i++){if(vite.exitCode!==null)throw Error('Vite terminó: '+viteErr);try{const r=await fetch(url);if(r.ok)return}catch{}await sleep(500)}throw Error('Vite no inició: '+viteErr)}
let browser;
try{
  await ready();
  browser=await chromium.launch({headless:!headed});
  const all=[];
  const engines=['canvas','konva','pixi'];
  const osinfo={platform:process.platform,arch:process.arch,cpus:os.cpus().length,model:os.cpus()[0]?.model,ramBytes:os.totalmem(),node:process.version,cpuSlowdown,durationMs,repeats};
  for(const engine of engines){
    for(let repeat=1;repeat<=repeats;repeat++){
      const context=await browser.newContext({viewport:{width:1280,height:900},deviceScaleFactor:1});
      const page=await context.newPage();
      const cdp=await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpuSlowdown});
      const errors=[];page.on('pageerror',err=>errors.push(err.message));
      try {
        // A cold navigation per sample includes module initialization.
        await page.goto(url+'/?engine='+engine,{waitUntil:'networkidle'});
        await page.waitForFunction(()=>window.__benchmarkReady===true,{timeout:30000});
        await page.evaluate(e=>window.benchmark.mount(e),engine);
        const measured=await page.evaluate(ms=>window.benchmark.run({durationMs:ms}),durationMs);
        const heap=await cdp.send('Performance.getMetrics').catch(()=>null);
        all.push({...measured,engine,repeat,errors,cdpMetrics:heap?.metrics?.filter(x=>['JSHeapUsedSize','Nodes','LayoutCount'].includes(x.name))||[]});
        console.log(engine,repeat, 'FPS p50:',measured.fpsP50?.toFixed(1),'FPS p95:',measured.fpsP95?.toFixed(1),'lat p95:',measured.interactionLatencyP95Ms?.toFixed(1),'ms');
      }catch(e){all.push({engine,repeat,error:String(e),errors});console.error(engine,repeat,e)}
      finally{await context.close()}
    }
  }
  await mkdir(resolve('results'),{recursive:true});
  const path=resolve('results','benchmark-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
  await writeFile(path,JSON.stringify({at:new Date().toISOString(),environment:osinfo,results:all},null,2));
  console.log('Archivo de evidencia:',path);
  if(all.some(r=>r.error||r.errors?.length))process.exitCode=1;
}catch(e){console.error('Benchmark no completado:',e);process.exitCode=1}
finally{if(browser)await browser.close();vite.kill('SIGTERM')}
