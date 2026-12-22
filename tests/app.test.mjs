import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createApp} from '../server/app.mjs';
async function start(server){await new Promise(r=>server.listen(0,'127.0.0.1',r));return `http://127.0.0.1:${server.address().port}`;}
async function stop(server){await new Promise(r=>server.close(r));}
test('serves production guest assets and never staff or finance files',async()=>{
 const server=createApp();const base=await start(server);
 try{
  const home=await fetch(base);assert.equal(home.status,200);const html=await home.text();assert.ok(html.includes('/booking/public.js'));assert.ok(!html.includes('data-preview="true"'));
  assert.equal((await fetch(base+'/booking/public.js')).status,200);
  const qrModule=await fetch(base+'/booking/vendor/qrcode.mjs');
  assert.equal(qrModule.status,200);
  assert.match(qrModule.headers.get('content-type'),/^text\/javascript\b/);
  assert.equal(qrModule.headers.get('x-content-type-options'),'nosniff');
  const qrSource=await qrModule.text();
  const {default:qrcode}=await import('data:text/javascript;base64,'+Buffer.from(qrSource).toString('base64'));
  const qr=qrcode(0,'M');qr.addData('booking-module-smoke-test');qr.make();
  assert.match(qr.createDataURL(),/^data:image\/gif;base64,/);
  assert.equal((await fetch(base+'/assets/LibreCaslonText-Variable.ttf')).status,200);
  for(const path of ['/booking/admin.html','/booking/admin.js','/booking/catalog.json','/.env','/server/app.mjs','/api/state','/api/login','/api/bookings/state','/api/loyalty/state','/api/loyalty/checkout'])assert.equal((await fetch(base+path)).status,404,path);
  assert.equal((await fetch(base+'/health')).status,200);
 }finally{await stop(server);}
});
test('forwards public requests once, preserves origin and drops sensitive request/response headers',async()=>{
 const calls=[];const upstream=createServer(async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;calls.push({url:req.url,headers:req.headers,body});res.writeHead(req.method==='POST'?409:200,{'Content-Type':'application/json','Set-Cookie':'staff=must-not-pass'});res.end(JSON.stringify({error:'Slot is unavailable.'}));});
 const backend=await start(upstream);const app=createApp({PAY_BACKEND_URL:backend,PUBLIC_URL:'https://book.mozifi.ph'});const base=await start(app);
 try{
  const response=await fetch(base+'/api/public/booking/reserve',{method:'POST',headers:{Origin:'https://book.mozifi.ph','Content-Type':'application/json',Cookie:'staff=secret',Authorization:'Bearer secret'},body:JSON.stringify({businessId:'halon',requestKey:'unique-id'})});
  assert.equal(response.status,409);assert.equal(response.headers.get('set-cookie'),null);assert.equal((await response.json()).error,'Slot is unavailable.');assert.equal(calls.length,1);assert.equal(calls[0].headers.cookie,undefined);assert.equal(calls[0].headers.authorization,undefined);assert.equal(calls[0].headers.origin,'https://book.mozifi.ph');assert.equal(JSON.parse(calls[0].body).requestKey,'unique-id');
  await fetch(base+'/api/public/booking/catalog');assert.equal(calls.length,2);
  const post=(path,body='{}',headers={})=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body});
  assert.equal((await post('/api/public/booking/reserve','{}',{Origin:'https://evil.example'})).status,403);
  assert.equal((await post('/api/public/booking/catalog')).status,405);
  assert.equal((await post('/api/public/booking/reserve','not json')).status,400);
  assert.equal((await post('/api/public/booking/reserve','"'+'x'.repeat(65536)+'"')).status,413);
  assert.equal((await post('/api/public/booking/unknown')).status,404);
  assert.equal(calls.length,2);
  const unlimited = '/api/public/booking/halon/unlimited-wash';
  const application = { name:'Manifest Test', planId:'4-wheel-1-month' };
  assert.equal((await post(unlimited, JSON.stringify(application), { Origin:'https://book.mozifi.ph' })).status,409);
  assert.equal(calls[2].url,unlimited);
  assert.deepEqual(JSON.parse(calls[2].body),application);
  assert.equal((await fetch(base+unlimited)).status,405);
  assert.equal((await post('/api/public/booking/hayfa/unlimited-wash')).status,404);
  assert.equal(calls.length,3);
 }finally{await stop(app);await stop(upstream);}
});
test('backend errors are visible and unsafe production configuration fails closed',async()=>{
 assert.throws(()=>createApp({NODE_ENV:'production',PAY_BACKEND_URL:'http://localhost'}),/HTTPS/);
 assert.throws(()=>createApp({PAY_BACKEND_URL:'https://name:password@example.com'}),/without credentials/);
 const upstream=createServer((_req,res)=>{res.writeHead(302,{Location:'https://example.com'});res.end();});const backend=await start(upstream);const app=createApp({PAY_BACKEND_URL:backend});const base=await start(app);
 try{const response=await fetch(base+'/api/public/booking/catalog');assert.equal(response.status,502);assert.match((await response.json()).error,/unavailable/);}finally{await stop(app);await stop(upstream);}
});

test('serves the package module and forwards only the guest included-visit route',async()=>{
 const calls=[];
 const upstream=createServer((req,res)=>{calls.push(req.url);res.writeHead(200,{'Content-Type':'application/json'});res.end('{"slots":[]}');});
 const url=await start(upstream);const site=createApp({PAY_BACKEND_URL:url,PUBLIC_URL:'https://book.mozifi.ph'});const base=await start(site);
 try{
  assert.equal((await fetch(base+'/booking/packages.js')).status,200);
  for(const p of ['/api/public/booking/hayfa/visit','/api/bookings/hayfa/visit','/api/bookings/hayfa/packages/example/payment']){
    const res=await fetch(base+p,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    assert.equal(res.status,p.includes('/public/')?200:404);
  }
  assert.deepEqual(calls,['/api/public/booking/hayfa/visit']);
 }finally{await stop(site);await stop(upstream);}
});

test('gift checkout exposes public routes and art only, never the ledger, webhook or simulator', async()=>{
 const calls=[];
 const upstream=createServer((req,res)=>{calls.push(req.url);res.writeHead(200,{'Content-Type':'application/json'});res.end('{}');});
 const url=await start(upstream); const site=createApp({PAY_BACKEND_URL:url,PUBLIC_URL:'https://book.mozifi.ph'});const base=await start(site);
 try {
   for (const path of ['/giftcheck','/booking/gifts.js','/booking/gift-mode.js',
     '/booking/gift-reveal.js','/booking/gift-reveal.css','/booking/gift-sound.js',
     '/booking/gift-downloads.js','/booking/gift-downloads.css','/booking/vendor/pdf-lib.js',...['laugh','halon','hayfa','mozitech','ramen-logo','cakao','barcraft'].map(n=>'/assets/gift/'+n+'.png')])
     assert.equal((await fetch(base+path)).status,200,path);
   for(const old of ['/gift-check','/gift-check/','/giftcheck/','/giftchecks','/giftchecks/']){
     const redirect=await fetch(base+old+'?order=sample&cancel=1',{redirect:'manual'});
     assert.equal(redirect.status,308);
     assert.equal(redirect.headers.get('location'),'/giftcheck?order=sample&cancel=1');
   }
   const root='/api/public/booking/gifts/';
   for (const p of [root+'config',root+'checkout',root+'status',root+'share',root+'unshare',root+'view',root+'simulate','/api/gifts/claim','/api/gifts/lookup','/api/gifts','/api/gifts/webhook']){
     const result=await fetch(base+p,p===root+'config'?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
     assert.equal(result.status,[root+'config',root+'checkout',root+'status',root+'share',root+'unshare',root+'view'].includes(p)?200:404);
   }
   assert.deepEqual(calls,[root+'config',root+'checkout',root+'status',root+'share',root+'unshare',root+'view']);
 }finally{await stop(site);await stop(upstream);}
});

test('The gift opening and card artwork use the same seven individually named logos',async()=>{
 const {giftLogos}=await import('../src/booking/gift-art.js');
 assert.deepEqual(giftLogos.map(([file])=>file),['laugh','halon','hayfa','mozitech','ramen-logo','cakao','barcraft']);
 assert.equal(new Set(giftLogos.map(([,brand])=>brand)).size,7);
 assert.ok(giftLogos.every(([,brand])=>brand.trim()));
});

test('Barcraft is listed separately from Ramen Fuujin with Mozitech’s contact number',async()=>{
 const {directory}=await import('../src/booking/gift-art.js');
 const barcraft=directory.find(([name])=>name==='Barcraft by Fuujin');
 const mozitech=directory.find(([name])=>name==='Mozitech I.T. Solutions');
 assert.deepEqual(barcraft.slice(1,4),['9124 Arnaldo Hwy., Brgy. Santiago','General Trias, Cavite','Daily 7 PM–4 AM next day']);
 assert.equal(barcraft[4],mozitech[4]);
 assert.equal(barcraft[4],'0942 691 2674');
 assert.equal(barcraft[5],'Live Entertainment every weekend');
});

test('Each directory entry points to its own venue or the shared Ramen Fuujin and Cakao list',async()=>{
  const {directory,brandLinks}=await import('../src/booking/gift-art.js');
  const pins=new Set();
  for(const row of directory){
    const {url,label}=brandLinks(row);
    if(row[0]==='Ramen Fuujin & Cakao'){
      assert.equal(url,'https://linktr.ee/ramenfuujin');
      assert.equal(label,'View locations');
      continue;
    }
    const place=new URL(url);
    assert.equal(place.protocol,'https:');
    assert.equal(place.hash,'');
    assert.equal(place.search,'');
    assert.ok(place.hostname==='maps.app.goo.gl' ||
      (place.hostname==='www.google.com' && place.pathname.startsWith('/maps/place/')));
    assert.equal(label,'Google Maps');
    pins.add(url);
  }
  assert.equal(directory.length,6);
  assert.equal(pins.size,5);
});

test('Facebook links use each brand page, with Ramen Fuujin alone for the shared listing',async()=>{
  const {directory,brandLinks}=await import('../src/booking/gift-art.js');
  const links=directory.map(brandLinks);
  assert.deepEqual(links.map(link=>link.facebook),[
    'laughtaletattooshop','haloncarspa','hayfaskincare','mozitechsolutions','ramenfuujin','barcraft.ph'
  ].map(id=>'https://www.facebook.com/'+id));
  assert.equal(links[4].facebookName,'Ramen Fuujin');
});
