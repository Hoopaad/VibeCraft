import {chromium} from 'playwright';
import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.argv[2];
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.ico':'image/x-icon','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{try{let p=path.join(root,new URL(req.url,'http://localhost').pathname);if((await fs.stat(p)).isDirectory())p=path.join(p,'index.html');res.setHeader('content-type',mime[path.extname(p)]||'application/json');res.end(await fs.readFile(p));}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 for(const route of ['','v01/','v02/','v03/','v04/','v05/','versions/']){
  const page=await browser.newPage({viewport:{width:1280,height:900}}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/'+route,{waitUntil:'domcontentloaded'});
  let n=0;try{if(route==='v01/')await page.locator('#canvas svg').waitFor({timeout:12000});else if(route!=='versions/')await page.locator('.world-label').first().waitFor({timeout:25000}); n=await page.locator('.world-label').count();}catch(e){errors.push(e.message.split('\n')[0])}
  console.log(JSON.stringify({route:route||'/',title:await page.title(),nodes:n,errors}));
  await page.close();
 }
}finally{await browser?.close();server.close()}
