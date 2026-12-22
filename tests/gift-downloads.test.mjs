import {test} from 'node:test';
import assert from 'node:assert/strict';
import {giftJPEG,prepareDownloads} from '../src/booking/gift-downloads.js';

function fixture(){
  const draws=[];
  const image=new Blob(['sample'],{type:'image/jpeg'});
  const canvas={
    getContext(){return {fillRect(){},drawImage(...args){draws.push(args);}};},
    toBlob(done,type,quality){
      this.encoded=[this.width,this.height,type,quality];
      done(image);
    }
  };
  const page=Object.assign(new EventTarget(),{requestAnimationFrame:setImmediate,setTimeout});
  const doc={
    defaultView:page,
    createElement:tag=>tag==='canvas'?canvas:{
      isConnected:true,
      setAttribute(key,value){this[key]=value;},
      removeAttribute(key){delete this[key];}
    }
  };
  const front={width:2400,height:1440,ownerDocument:doc};
  const back={...front};
  const container={ownerDocument:doc,append(link){this[link.id]=link;}};
  return {front,back,canvas,draws,image,page,container};
}

test('JPEG stacks the original faces upright at print resolution and frees the canvas',async()=>{
  const {front,back,canvas,draws,image}=fixture();
  assert.equal(await giftJPEG(front,back),image);
  assert.deepEqual(draws,[[front,0,0],[back,0,1464]]);
  assert.deepEqual(canvas.encoded,[2400,2904,'image/jpeg',.97]);
  assert.equal(canvas.width*canvas.height,0);
});

test('A failed encoder or browser PNG fallback never becomes a mislabeled JPEG',async()=>{
  for(const file of [null,new Blob([],{type:'image/png'})]){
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
  await prepareDownloads(container,front,back,{code:'SAMPLE-XYZ1',amount:100,mode:'test',claimed:true});
  const jpeg=container['save-gift-jpeg'];
  assert.equal(jpeg.textContent,'Retry JPEG');
  canvas.toBlob=encode;
  await jpeg.onclick({preventDefault(){}});
  assert.equal(jpeg.textContent,'Download JPEG');
  assert.equal(jpeg.download,'Bad-Ideas-Gift-Check-100-XYZ1-TEST.jpg');
  assert.equal(jpeg.onclick,null);
  assert.match(jpeg.href,/^blob:/);
  page.dispatchEvent(Object.assign(new Event('pagehide'),{persisted:true}));
  assert.equal((await fetch(jpeg.href)).headers.get('content-type'),'image/jpeg');
  page.dispatchEvent(new Event('pagehide'));
  await assert.rejects(fetch(jpeg.href));
});
