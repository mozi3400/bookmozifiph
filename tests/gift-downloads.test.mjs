import {test} from 'node:test';
import assert from 'node:assert/strict';
import {giftJPEG,prepareDownloads} from '../dist/booking/gift-downloads.js';
import {PDFDocument} from '../dist/booking/vendor/pdf-lib.js';

// A real 1x1 grayscale JPEG lets the built PDF encoder run without a DOM library.
const image=new Blob([Buffer.from(
  '/9j/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAJgABAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQAAPwA//9k=',
  'base64')],{type:'image/jpeg'});
const check={code:'SAMPLE-XYZ1',amount:100,mode:'test',claimed:true};
const messenger='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) [FBAN/MessengerForiOS;FBAV/480]';

function fixture(){
  const draws=[];
  const canvas={
    getContext(){return {fillRect(){},drawImage(...args){draws.push(args);}};},
    toBlob(done,type,quality){
      this.encoded=[this.width,this.height,type,quality];
      done(image);
    }
  };
  const page=Object.assign(new EventTarget(),{requestAnimationFrame:setImmediate,setTimeout,File,
    navigator:{userAgent:'',platform:''},
    location:new URL('https://book.example/giftcheck?order=private#gift=sample&extra=private')});
  const doc={
    defaultView:page,
    createElement:tag=>tag==='canvas'?canvas:{
      isConnected:true,...(tag==='a'?{download:''}:{}),
      setAttribute(key,value){this[key]=value;},
      removeAttribute(key){delete this[key];}
    }
  };
  const front={width:2400,height:1440,ownerDocument:doc,toBlob:canvas.toBlob};
  const back={...front};
  const container={ownerDocument:doc,append(link){this[link.id||'more']=link;}};
  return {front,back,canvas,draws,page,container};
}

// Mock browser capabilities, not the download or file generation code.
async function controls(t,nav={},recipient=true,canShareLink=false){
  const {front,back,page,container}=fixture();
  const shares=[],dialogs=[];
  Object.assign(page.navigator,{userAgent:messenger,canShare:()=>true,share:async data=>shares.push(data)},nav);
  function showDialog(html){
    const modal={html,input:{hidden:true,focus(){},select(){this.selected=true;}}};
    dialogs.push(modal);
    return {querySelector(selector){return modal[selector]??={};}};
  }
  t.after(()=>page.dispatchEvent(new Event('pagehide')));
  await prepareDownloads(container,front,back,check,{recipient,showDialog,canShareLink});
  return {page,shares,dialogs,pdf:container['save-gift'],jpeg:container['save-gift-jpeg'],more:container.more};
}

function tap(link,expectIntercept=true){
  let intercepted=false;
  const result=link.onclick({currentTarget:link,preventDefault(){intercepted=true;}});
  assert.equal(intercepted,expectIntercept,link.textContent);
  return result;
}

test('JPEG stacks the original faces upright at print resolution and frees the canvas',async()=>{
  const {front,back,canvas,draws}=fixture();
  assert.equal(await giftJPEG(front,back),image);
  assert.deepEqual(draws,[[front,0,0,2400,1440],[back,0,1464,2400,1440]]);
  assert.deepEqual(canvas.encoded,[2400,2904,'image/jpeg',.97]);
  assert.equal(canvas.width*canvas.height,0);
});

test('A low-memory phone retries with both faces at half scale',async()=>{
  const {front,back,canvas,draws}=fixture();
  const encode=canvas.toBlob;
  canvas.toBlob=done=>{canvas.toBlob=encode;done(null);};
  assert.equal(await giftJPEG(front,back),image);
  assert.deepEqual(draws.slice(2),[[front,0,0,1200,720],[back,0,732,1200,720]]);
  assert.deepEqual(canvas.encoded,[1200,1452,'image/jpeg',.97]);
  assert.equal(canvas.width*canvas.height,0);
});

test('A failed encoder or browser PNG fallback never becomes a mislabeled JPEG',async()=>{
  for(const file of [null,new Blob([],{type:'image/jpeg'}),new Blob(['png'],{type:'image/png'})]){
    const {front,back,canvas}=fixture();
    canvas.toBlob=done=>done(file);
    await assert.rejects(giftJPEG(front,back),/JPEG unavailable/);
    assert.equal(canvas.width*canvas.height,0);
  }
});

test('JPEG has independent retry, retains the test suffix and works after a cached back navigation',async()=>{
  const {front,back,canvas,container,page}=fixture();
  const encode=canvas.toBlob;
  canvas.toBlob=done=>done(null);
  await prepareDownloads(container,front,back,check);
  const pdf=container['save-gift'];
  assert.equal(pdf.textContent,'Download PDF');
  const jpeg=container['save-gift-jpeg'];
  assert.equal(jpeg.textContent,'Retry JPEG');
  canvas.toBlob=encode;
  await tap(jpeg);
  assert.equal(jpeg.textContent,'Download JPEG');
  assert.equal(jpeg.download,'Bad-Ideas-Gift-Check-100-XYZ1-TEST.jpg');
  tap(jpeg,false);
  assert.match(jpeg.href,/^blob:/);
  page.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:true}));
  assert.equal((await fetch(jpeg.href)).headers.get('content-type'),'image/jpeg');
  page.dispatchEvent(new Event('pagehide'));
  await assert.rejects(fetch(jpeg.href));
  await assert.rejects(fetch(pdf.href));
});

test('Desktop Chromium, Firefox, Safari and Android Chrome retain direct downloads',async t=>{
  for(const userAgent of ['Windows NT 10.0 Chrome/134.0','X11; Linux Firefox/135.0',
      'Macintosh; Intel Mac OS X Version/18 Safari/605.1.15','Linux; Android 15 Chrome/134 Mobile Safari/537.36']){
    const {pdf,jpeg,shares,dialogs,more}=await controls(t,{userAgent});
    assert.equal(more.hidden,true);
    tap(pdf,false);
    tap(jpeg,false);
    assert.equal(shares.length,0,userAgent);
    assert.equal(dialogs.length,0,userAgent);
    assert.equal(more.hidden,false);
    more.onclick();
    assert.equal(dialogs[0].img.src,jpeg.href);
  }
});

test('Messenger, iOS Safari, desktop-mode iPadOS and Android WebView share one named file in the tap',async t=>{
  for(const nav of [{userAgent:messenger},{userAgent:'iPhone Version/18 Mobile Safari/605'},
      {userAgent:'Macintosh; Intel Mac OS X Safari/605',platform:'MacIntel',maxTouchPoints:5},
      {userAgent:'Android 15; Pixel; wv) Version/4.0 Chrome/134 Mobile Safari/537'}]){
    const {pdf,jpeg,shares,dialogs}=await controls(t,nav);
    for(const [link,type,suffix] of [[pdf,'application/pdf','.pdf'],[jpeg,'image/jpeg','.jpg']]){
      const done=tap(link);
      const payload=shares.shift();
      assert.deepEqual(Object.keys(payload),['files']);
      assert.equal(payload.files.length,1);
      const [file]=payload.files;
      assert.equal(file.name,'Bad-Ideas-Gift-Check-100-XYZ1-TEST'+suffix);
      assert.equal(file.type,type);
      assert.deepEqual(await file.arrayBuffer(),await (await fetch(link.href)).arrayBuffer());
      if(link===pdf)assert.equal((await PDFDocument.load(await file.arrayBuffer())).getPageCount(),2);
      await done;
    }
    assert.equal(dialogs.length,0);
  }
});

test('A JPEG-only share sheet still offers a PDF viewer and direct PDF download',async t=>{
  const {pdf,jpeg,shares,dialogs}=await controls(t,{canShare:({files})=>files[0].type==='image/jpeg'});
  await tap(jpeg);
  await tap(pdf);
  assert.equal(shares.length,1);
  assert.equal(shares[0].files[0].type,'image/jpeg');
  assert.equal(dialogs[0]['[data-view]'].href,pdf.href);
  assert.equal(dialogs[0]['[data-download]'].download,pdf.download);
  assert.equal(dialogs[0]['[data-download]'].href,pdf.href);
});

test('Missing or blocked file support never strands a tap or shares just the page URL',async t=>{
  for(const nav of [{canShare:undefined},{canShare(){throw Error('Blocked');}},{share(){throw Error('Blocked');}}]){
    const {pdf,jpeg,dialogs,shares}=await controls(t,nav);
    await tap(pdf);
    await tap(jpeg);
    assert.equal(shares.length,0);
    assert.equal(dialogs[0]['[data-view]'].href,pdf.href);
    assert.equal(dialogs[1].img.src,jpeg.href);
  }
});

test('Cancel keeps help available without opening it. Permission denial opens it immediately',async t=>{
  for(const name of ['AbortError','NotAllowedError']){
    const {jpeg,dialogs,more}=await controls(t,{share:async()=>{throw new DOMException('Share failed',name);}});
    await tap(jpeg);
    assert.equal(more.hidden,false);
    if(name==='AbortError'){
      assert.equal(dialogs.length,0);
      more.onclick();
    }
    assert.equal(dialogs.length,1);
    assert.equal(dialogs[0].img.src,jpeg.href);
    assert.match(dialogs[0].html,/Press and hold/);
  }
});

test('Without file sharing, only recipients can copy a clean private URL or select it manually',async t=>{
  const copied=[];
  const nav={share:undefined,clipboard:{writeText:async value=>copied.push(value)}};
  const {pdf,dialogs,page}=await controls(t,nav);
  await tap(pdf);
  const [modal]=dialogs;
  assert.match(modal.html,/Safari/);
  await modal['[data-copy]'].onclick();
  assert.deepEqual(copied,['https://book.example/giftcheck#gift=sample']);
  page.navigator.clipboard=undefined;
  await modal['[data-copy]'].onclick();
  assert.equal(modal.input.hidden,false);
  assert.equal(modal.input.selected,true);
  assert.equal(modal.input.value,copied[0]);
  const buyer=await controls(t,nav,false);
  await tap(buyer.jpeg);
  assert.doesNotMatch(buyer.dialogs[0].html,/data-copy|order=|#gift=/);
  assert.match(buyer.dialogs[0].html,/purchase tab/);
  assert.doesNotMatch(buyer.dialogs[0].html,/Share gift check/);
  const shareable=await controls(t,nav,false,true);
  await tap(shareable.pdf);
  assert.match(shareable.dialogs[0].html,/Share gift check/);
  assert.doesNotMatch(shareable.dialogs[0].html,/data-copy|order=|#gift=/);
});
