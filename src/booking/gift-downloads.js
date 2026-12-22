import {giftPDF} from './gift-art.js';

// Use the original pixels, including the code and any TEST or CLAIMED markings.
// Both faces stay upright regardless of which side is visible in the preview.
export async function giftJPEG(front,back){
  const canvas=front.ownerDocument.createElement('canvas');
  const gap=Math.round(front.width/100);
  canvas.width=Math.max(front.width,back.width);
  canvas.height=front.height+gap+back.height;
  try{
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)throw Error('Canvas unavailable');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(front,0,0);
    ctx.drawImage(back,0,front.height+gap);
    const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.97));
    if(file?.type!=='image/jpeg')throw Error('JPEG unavailable');
    return file;
  }finally{
    // Release the large intermediate surface on memory-constrained phones.
    canvas.width=canvas.height=0;
  }
}

export async function prepareDownloads(container,front,back,check){
  const filename='Bad-Ideas-Gift-Check-'+check.amount+'-'+check.code.slice(-4)+(check.mode==='live'?'':'-TEST');
  const doc=container.ownerDocument;
  const page=doc.defaultView;
  const urls=[];
  let disposed=false;
  function cleanup(event){
    if(event.persisted)return; // Keep downloads working when restored from the back/forward cache.
    disposed=true;
    page.removeEventListener('pagehide',cleanup);
    for(const url of urls)URL.revokeObjectURL(url);
  }
  page.addEventListener('pagehide',cleanup);

  // A ready blob link keeps the actual download in the user's tap on iOS.
  function control(id,label,extension,encode){
    const link=doc.createElement('a');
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
        const file=await encode(front,back);
        if(disposed||!link.isConnected)return;
        const url=URL.createObjectURL(file);
        urls.push(url);
        link.download=filename+extension;
        link.href=url;
        link.textContent='Download '+label;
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
  // Paint the gift before encoding. Finish the temporary canvas before creating the PDF.
  await new Promise(resolve=>page.requestAnimationFrame(()=>page.setTimeout(resolve,0)));
  await jpeg();
  await pdf();
}
