import {canvasJPEG,giftPDF} from './gift-art.js';

// Keep both faces upright and preserve the code and TEST or CLAIMED markings.
async function stackFaces(front,back,scale){
  const canvas=front.ownerDocument.createElement('canvas');
  const gap=Math.round(front.width*scale/100);
  canvas.width=Math.max(front.width,back.width)*scale;
  canvas.height=(front.height+back.height)*scale+gap;
  try{
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)throw Error('JPEG unavailable');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(front,0,0,front.width*scale,front.height*scale);
    ctx.drawImage(back,0,front.height*scale+gap,back.width*scale,back.height*scale);
    return await canvasJPEG(canvas);
  }finally{
    canvas.width=canvas.height=0;
  }
}
export async function giftJPEG(front,back){
  // Try the print resolution first. On low-memory phones the smaller canvas
  // still has the full 1200 x 720 design per face and uses a quarter of the pixels.
  try{return await stackFaces(front,back,1);}
  catch{return stackFaces(front,back,.5);}
}

function appleMobile(nav){
  return /iPhone|iPad|iPod/i.test(nav.userAgent) ||
    (/Macintosh|MacIntel/i.test(nav.userAgent+' '+nav.platform) && nav.maxTouchPoints>1);
}

// Some in-app browsers expose anchor.download but silently ignore blob taps.
// Keep ordinary downloads in standalone desktop and Android browsers.
function preferSystemSave(nav){
  return appleMobile(nav) || /FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|; wv\b/i.test(nav.userAgent);
}

function saveOptions(page,{showDialog,recipient,canShareLink},{label,url,filename}){
  const image=label==='JPEG';
  const browser=appleMobile(page.navigator)?'Safari':'your browser';
  const press=preferSystemSave(page.navigator)||page.navigator.maxTouchPoints?'Press and hold':'Right-click';
  const gift=recipient && new URLSearchParams(page.location.hash.slice(1)).get('gift');
  const modal=showDialog(`<h2>Save your ${label}</h2>
    <div class="gc-save-options">
      ${image?`<p>${press} the gift check to save the image.</p>
        <img alt="Front and back of your gift check">`:
        `<p>Open the PDF and use the viewer’s Share or Save button.</p>
        <a data-view target="_blank" rel="noopener noreferrer">Open PDF</a>`}
      <a data-download>Download ${label} directly</a>
      ${gift?`<p>If this app blocks saving, copy your private gift link and paste it into ${browser}. Anyone with the link can see your code.</p>
        <button type="button" data-copy>Copy gift link</button>
        <input class="gc-link" aria-label="Private gift link" readonly hidden>
        <p role="status"></p>`:canShareLink?
        `<p>Keep this purchase tab open. If saving is blocked, use Share gift check to get a private link you can open in ${browser}.</p>`:
        '<p>Keep this purchase tab open while saving your copy.</p>'}
    </div>`);
  const find=selector=>modal.querySelector(selector);
  if(image)find('img').src=url;
  else find('[data-view]').href=url;
  const direct=find('[data-download]');
  direct.href=url;
  direct.download=filename;
  if(!gift)return;
  // Only an existing recipient link can move between browsers. Orders rely
  // on the original tab's sessionStorage. Never share an order URL or key.
  find('[data-copy]').onclick=async()=>{
    const link=new URL('/giftcheck',page.location.origin);
    link.hash=new URLSearchParams({gift}).toString();
    const status=find('[role="status"]');
    try{
      await page.navigator.clipboard.writeText(link.href);
      status.textContent='Link copied. Paste it into '+browser+'.';
    }catch{
      const input=find('input');
      input.value=link.href;
      input.hidden=false;
      input.focus();
      input.select();
      status.textContent='Copy the selected link and paste it into '+browser+'.';
    }
  };
}

export async function prepareDownloads(container,front,back,check,options){
  const basename='Bad-Ideas-Gift-Check-'+check.amount+'-'+check.code.slice(-4)+(check.mode==='live'?'':'-TEST');
  const doc=container.ownerDocument;
  const page=doc.defaultView;
  const nav=page.navigator;
  const urls=[];
  let disposed=false;
  function cleanup(event){
    if(event.persisted)return; // Keep downloads working when restored from the back/forward cache.
    disposed=true;
    page.removeEventListener('pagehide',cleanup);
    for(const url of urls)URL.revokeObjectURL(url);
  }
  page.addEventListener('pagehide',cleanup);

  // A browser can ignore a download without firing an error. Leave a visible
  // way to get help for the last file tapped, even if a share sheet was cancelled.
  const more=doc.createElement('button');
  more.type='button';
  more.className='gc-save-help';
  more.setAttribute('aria-haspopup','dialog');
  more.hidden=true;
  function save(event,blob,details,direct){
    const fallback=()=>saveOptions(page,options,details);
    more.textContent='More ways to save '+details.label;
    more.onclick=fallback;
    more.hidden=false;
    if(direct)return;
    event.preventDefault();
    try{
      const file=new page.File([blob],details.filename,{type:blob.type});
      const data={files:[file]};
      // Feature-test each format and call share synchronously in the trusted tap.
      // Only the file is handed off, never a private URL or an order credential.
      if(nav.share && nav.canShare?.(data)){
        return nav.share(data).catch(error=>{
          if(error?.name!=='AbortError' && !disposed && more.onclick===fallback)fallback();
        });
      }
    }catch{ /* File sharing may be unavailable or blocked by the host app. */ }
    fallback();
  }

  function control(id,label,extension,encode){
    const link=doc.createElement('a');
    const direct='download' in link && !preferSystemSave(nav);
    link.className='gc-pay';
    link.id=id;
    link.setAttribute('aria-live','polite');
    container.append(link);
    function pending(){
      link.removeAttribute('href');
      link.setAttribute('aria-disabled','true');
      link.textContent='Preparing '+label+'…';
      link.onclick=null;
    }
    pending();
    return async function prepare(){
      if(disposed||!link.isConnected)return;
      try{
        const blob=await encode(front,back);
        if(disposed||!link.isConnected)return;
        const url=URL.createObjectURL(blob);
        urls.push(url);
        const filename=basename+extension;
        link.download=filename;
        link.href=url;
        link.textContent='Download '+label;
        link.onclick=event=>save(event,blob,{url,filename,label},direct);
      }catch{
        link.href='#';
        link.textContent='Retry '+label;
        link.onclick=event=>{
          event.preventDefault();
          pending();
          return prepare();
        };
      }
      link.removeAttribute('aria-disabled');
    };
  }
  const pdf=control('save-gift','PDF','.pdf',giftPDF);
  const jpeg=control('save-gift-jpeg','JPEG','.jpg',giftJPEG);
  container.append(more);
  // Paint the gift before encoding. Release the temporary canvas before preparing the PDF.
  await new Promise(resolve=>page.requestAnimationFrame(()=>page.setTimeout(resolve,0)));
  await jpeg();
  await pdf();
}
