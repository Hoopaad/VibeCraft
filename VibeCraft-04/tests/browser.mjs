import {createRequire} from 'node:module'; const puppeteer=createRequire(import.meta.url)(process.env.PUPPETEER_CORE_MODULE||'puppeteer-core');
import assert from 'node:assert/strict';
const b=await puppeteer.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const p=await b.newPage();let errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')console.log('console:',m.text().slice(0,180))});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
try{
 await p.setViewport({width:1280,height:900});await p.goto('http://127.0.0.1:18320/',{waitUntil:'networkidle0',timeout:45000});await p.waitForSelector('.world-label');await wait(800);
 assert.equal(await p.$eval('#canvas-wrap',e=>e.classList.contains('hidden')),false);
 await p.screenshot({path:'/tmp/vc04-night.jpg',type:'jpeg',quality:80});
 await p.click('#theme');await wait(400);await p.screenshot({path:'/tmp/vc04-day.jpg',type:'jpeg',quality:80});
 await p.click('#settings');assert(await p.$('#menu [data-flow="ai"]'));await p.$eval('#menu .close',e=>e.click());
 await p.$eval('[data-node=core]',e=>e.click());assert.equal(await p.$eval('#detail',e=>e.classList.contains('hidden')),false);
 await p.type('.progress-form input','95');await p.click('.progress-form button[type=submit]');assert.equal(await p.$eval('[data-node=core] .unit-progress',e=>e.dataset.status),'ready');await p.click('.progress-form .secondary');assert.equal(await p.$eval('[data-node=core] .unit-progress',e=>e.dataset.status),'unknown');await p.select('.maturity-form select','5');await p.type('.maturity-form input','Test evidence only');await p.click('.maturity-form button[type=submit]');assert.equal(await p.$eval('[data-node=core] .maturity-chip',e=>e.textContent),'M5');assert.equal(await p.$eval('[data-node=core] .maturity-chip',e=>e.style.getPropertyValue('--maturity')),'#A020FF');await p.screenshot({path:'/tmp/vc04-maturity.jpg',type:'jpeg',quality:83});await p.select('.maturity-form select','');await p.click('.maturity-form button[type=submit]');assert.equal(await p.$eval('[data-node=core] .maturity-chip',e=>e.textContent),'M?');const sticky=await p.$eval('#detail .overlay-head',e=>getComputedStyle(e).position);assert.equal(sticky,'sticky');
 await p.$eval('#detail .close',e=>e.click());assert.equal(await p.$eval('#detail',e=>e.classList.contains('hidden')),true);
 await p.click('#demo');await p.waitForFunction(()=>location.hash==='#demo'&&document.querySelector('.tour'),{timeout:45000});await p.waitForSelector('.agent-bubble');await wait(500);
 await p.$eval('.agent-bubble',e=>e.click());await p.$eval('[data-node=pi]',e=>e.click());assert(await p.$eval('#toast',e=>e.textContent.includes('Simulated agent moving')));
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});await wait(500);await p.screenshot({path:'/tmp/vc04-mobile.jpg',type:'jpeg',quality:82});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await p.click('#demo');await p.waitForFunction(()=>location.hash===''&&document.querySelector('.snapshot')?.textContent==='Snapshot',{timeout:45000});
 assert.deepEqual(errors,[]);console.log('PASS day/night, settings, sticky inspector, simulation move, mobile viewport, demo exit');
}finally{await b.close()}

