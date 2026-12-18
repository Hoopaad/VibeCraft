import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));if(!p.startsWith(root+'/'))throw Error('bad path');res.setHeader('Content-Type',mime[extname(p)]||'application/octet-stream');res.end(await readFile(p))}catch{res.statusCode=404;res.end('Not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',...(process.env.CHROMIUM_PATH?['--single-process','--no-zygote']:[])]});
try{
 const page=await browser.newPage({viewport:{width:1440,height:820},deviceScaleFactor:1});let errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000);
 await page.goto('http://127.0.0.1:'+server.address().port+'/');await page.locator('.world-label').first().waitFor();assert.equal(await page.locator('.world-label').count(),14);assert(await page.locator('#canvas-wrap').isVisible());
 await page.screenshot({path:'night.png',timeout:60000});await page.locator('#theme').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'day');await page.screenshot({path:'day.png',timeout:60000});
 await page.locator('[data-node="pi"]').click();assert(await page.locator('#detail').getByText('Source architecture',{exact:true}).isVisible());await page.locator('#detail').getByRole('button',{name:'Pass simulated gate'}).click();assert(await page.locator('#detail').getByText('L0 · Discovery',{exact:true}).isVisible());await page.locator('#detail .close').click();
 await page.locator('#agent-list .agent-row').first().click();await page.locator('#chat input').fill('Test');await page.locator('#chat button[type=submit]').click();assert((await page.locator('#chat .messages').innerText()).includes('No real command was executed'));
 await page.locator('#chat select').selectOption('mu');assert((await page.locator('#chat').innerText()).includes('Target: Data sources'));await page.locator('#chat').getByText('Complete & archive').click();assert.equal(await page.locator('#agent-count').textContent(),'4');await page.locator('#chat .close').click();
 await page.locator('#command-input').fill('Inspect dependency');await page.locator('#command button').click();assert.equal(await page.locator('#agent-count').textContent(),'5');await page.locator('#chat .close').click();
 await page.locator('#rotate-left').click();await page.locator('#zoom-in').click();await page.locator('#fit').click();await page.locator('[data-view="top"]').click();assert(await page.locator('[data-view="top"]').evaluate(e=>e.classList.contains('active')));await page.locator('[data-view="list"]').click();assert.equal(await page.locator('tbody tr').count(),14);
 await page.reload();assert.equal(await page.locator('#agent-count').textContent(),'5');await page.locator('[data-panel="Tasks"]').click();assert((await page.locator('#detail').innerText()).includes('done'));assert.deepEqual(errors,[]);
 console.log('PASS: rendered 14 entities; day/night; node selection; gate; message, move, archive and create sessions; camera; registry; persistence; no JS errors.');
}finally{await browser.close();server.close()}
