import {shareGift} from './gift-share.js';
import {api,logo,privateKey,esc} from './shared.js';
import {prepareArtwork,price,front,back,directory,giftPDF} from './gift-art.js';

const support='<a href="mailto:alfarochester@gmail.com">alfarochester@gmail.com</a>';
const arrow='<span aria-hidden="true">→</span>';
const post=(action,data)=>api('/public/booking/gifts/'+action,'POST',data);
const terms=`<h2>Gift check terms</h2>
  <p>Bad Ideas Ventures terms and conditions apply. Each digital gift check is sold at face value. Discounts and promo codes do not reduce the purchase price of the check.</p>
  <p>Show your printed or digital copy at any branch listed on the back. Present the code in person. Pay any excess on site. Keep your code private. Copies share one balance.</p>
  <p>Use the check across as many visits as needed. There is no expiry and no cash change from the check. Any remaining value stays available. Applicable promotions, loyalty benefits, senior and PWD discounts, warranties, returns and statutory rights still apply.</p>
  <p>After payment, download the gift check or share its private link using your own email or messaging app. Anyone with the link can see the names, note and code. Disable the link in the original purchase tab to stop future access. This does not cancel existing downloads. We store the recipient’s name, optional sender name and note with your order to personalize the PDF. PayMongo handles payment details.</p>
  <p>For download issues or other concerns, contact ${support}.</p>`;
const flipIcon='<svg viewBox="0 0 28 24" width="24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 11C3 3 19 1 25 8m0-6v6h-6M26 13c-1 8-17 10-23 3m0 6v-6h6"/></svg>';

export async function mountGift(root){
  document.title='Gift Check · Bad Ideas Ventures';
  const configPromise=api('/public/booking/gifts/config');
  root.innerHTML=`<header class="bk-header bk-shell">${logo()}<a href="/" class="gc-back">← Back to booking</a></header>
  <main class="gc-main">
    <div class="gc-stage">
      <button class="gc-tilt" type="button" aria-label="Flip gift check">
        <span class="gc-card"><canvas class="gc-front" aria-hidden="true"></canvas><canvas class="gc-reverse" aria-hidden="true"></canvas></span>
      </button>
      <div class="gc-controls"><button class="gc-flip">${flipIcon} <span>View back</span></button><button class="gc-enlarge">View details</button></div>
    </div>
    <section class="gc-form"><p role="status">Preparing your gift check…</p></section>
  </main><dialog class="gc-modal" aria-label="Gift check details"></dialog>`;
  const find=s=>root.querySelector(s), stage=find('.gc-stage'), tilt=find('.gc-tilt'), card=find('.gc-card'),
    frontPage=find('.gc-front'), backPage=find('.gc-reverse'), panel=find('.gc-form'), modal=find('dialog');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function showDialog(html){
    modal.innerHTML='<button type="button" aria-label="Close" class="gc-close">×</button>'+html;
    modal.querySelector('button').onclick=()=>modal.close();
    modal.showModal();
  }
  modal.onclick=e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  };
  function flip(toBack){
    card.classList.toggle('turned',toBack);
    find('.gc-flip span').textContent=toBack?'View front':'View back';
    find('.gc-enlarge').textContent=toBack?'All branches':'View details';
    stage.classList.toggle('reading',toBack);
  }
  find('.gc-flip').onclick=tilt.onclick=()=>flip(!card.classList.contains('turned'));
  function showBranches(){
    showDialog('<h2>All branches</h2>'+directory.map(([brand,a,b,c,mobile])=>
    `<section><h3>${brand}</h3><p>${a}<br>${b}<br>${c}<br><a href="tel:${mobile.replaceAll(' ','')}">${mobile}</a></p></section>`).join('')+`<p>For support, contact ${support}.</p>`);
  }
  tilt.onpointermove=e=>{
    if(reduced.matches||e.pointerType!=='mouse'||card.classList.contains('turned'))return;
    const r=stage.getBoundingClientRect();
    tilt.style.setProperty('--x',((e.clientX-r.left)/r.width-.5)*12+'deg');
    tilt.style.setProperty('--y',(.5-(e.clientY-r.top)/r.height)*12+'deg');
  };
  tilt.onpointerleave=()=>{tilt.style.removeProperty('--x');tilt.style.removeProperty('--y');};
  const [config]=await Promise.all([configPromise,prepareArtwork()]);
  const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const demo=config.mode==='demo', disabled=config.mode==='disabled'||(!local && config.mode!=='live');
  let check={amount:1000,name:'',sender:'',note:'',mode:config.mode};
  const statusLabel=()=>check.status==='complimentary'?'COMPLIMENTARY':'PAID';
  find('.gc-enlarge').onclick=()=>{
    if(card.classList.contains('turned'))return showBranches();
    showDialog('<h2>'+price(check.amount)+' gift check</h2>'+
      (check.name.trim()?'<p>For '+esc(check.name.trim())+'</p>':'')+
      (check.note?.trim()?'<p class="gc-personal">'+esc(check.note.trim())+'</p>':'')+
      (check.sender?.trim()?'<p>From '+esc(check.sender.trim())+'</p>':'')+
      (check.code?'<p>Code '+esc(check.code)+' · '+statusLabel()+(check.mode==='live'?'':' · TEST • VOID')+'</p>':'<p>Code issued after payment</p>')+
      '<p>No expiry · Valid at all branches</p>');
  };
  const draw=()=>{front(frontPage,check);back(backPage,check);};
  const params=new URLSearchParams(location.search);
  const order=params.get('order');
  const shared=new URLSearchParams(location.hash.slice(1)).get('gift');
  window.addEventListener('hashchange',()=>location.reload());
  const storeKey=id=>'gift-check:'+id;
  const warning=demo?'Local preview · No real payment':config.mode==='test'?'PayMongo test mode · No real payment':disabled?'Checkout is currently unavailable.':'';
  function editor(message=''){
    draw();
    panel.innerHTML=`<h1>Give something good<span>.</span></h1>
      ${disabled?'<p class="gc-unavailable" role="status">Preview only · Online purchases are currently unavailable.</p>':''}
      <form><fieldset><legend>Choose an amount</legend><div class="gc-grid">
      ${config.amounts.map(n=>`<label><input type="radio" name="amount" value="${n}" ${check.amount===n?'checked':''}><span>${price(n)}</span></label>`).join('')}
      </div></fieldset>
      <div class="gc-names"><div>
      <label for="gift-name" class="gc-label">Recipient’s name</label>
      <input id="gift-name" name="recipient" value="${esc(check.name)}" maxlength="60" required autocomplete="off" placeholder="Recipient name">
      </div><div>
      <label for="gift-from" class="gc-label">From <span>(optional)</span></label>
      <input id="gift-from" name="sender" value="${esc(check.sender)}" maxlength="60" autocomplete="off" placeholder="Your name">
      </div></div>
      <div class="gc-message">
        <label for="gift-note" class="gc-label">Personal note <span>(optional)</span></label>
        <span id="gift-count">${check.note.length}/100</span>
      </div>
      <textarea id="gift-note" name="note" rows="2" maxlength="100" aria-describedby="gift-count" placeholder="Write a message for them…">${esc(check.note)}</textarea>
      <div class="gc-agree"><input type="checkbox" id="agree" aria-labelledby="gc-accept gc-terms" required><label id="gc-accept" for="agree">I agree to the</label> <button type="button" id="gc-terms" class="gc-terms">terms and conditions</button></div>
      <button class="gc-pay" ${disabled?'disabled hidden':''}>Pay ${price(check.amount)} ${arrow}</button>
      <p role="status" class="gc-error">${esc(message)}</p>
      <p class="gc-note">${disabled?'':warning||'Secure checkout with PayMongo'}</p></form>`;
    find('.gc-terms').onclick=()=>showDialog(terms);
    const name=find('#gift-name'), pay=find('.gc-pay'), form=find('form');
    window.addEventListener('pageshow',event=>{
      if(event.persisted && pay.isConnected){
        pay.disabled=disabled;
        pay.innerHTML='Pay '+price(check.amount)+' '+arrow;
      }
    });
    form.onchange=e=>{
      if(e.target.name!=='amount')return;
      check.amount=Number(e.target.value);flip(false);
      front(frontPage,check);pay.innerHTML='Pay '+price(check.amount)+' '+arrow;
      if(!reduced.matches)frontPage.animate([{filter:'brightness(1.08)',transform:'translateY(-5px)'},{filter:'none',transform:'none'}],{duration:360});
    };
    name.oninput=()=>{name.setCustomValidity('');check.name=name.value;flip(false);front(frontPage,check);};
    const sender=find('#gift-from'), note=find('#gift-note');
    sender.oninput=()=>{check.sender=sender.value;flip(false);front(frontPage,check);};
    note.oninput=()=>{
      check.note=note.value;
      find('#gift-count').textContent=check.note.length+'/100';
      flip(false);front(frontPage,check);
    };
    form.onsubmit=async e=>{
      e.preventDefault();
      if(!name.value.trim()){name.setCustomValidity('Enter a recipient’s name.');name.reportValidity();return;}
      if(pay.disabled)return;
      const key=privateKey();
      pay.disabled=true;pay.textContent='Preparing checkout…';
      try{
        sessionStorage.setItem('gift-check:pending',key);
        const result=await post('checkout',{amount:check.amount,name:name.value.trim(),sender:sender.value.trim(),note:note.value.trim(),accepted:find('#agree').checked,key});
        sessionStorage.setItem(storeKey(result.id),key);
        sessionStorage.removeItem('gift-check:pending');
        if(result.checkoutUrl){location.assign(result.checkoutUrl);return;}
        if(!demo || result.mode!=='demo')throw Error('Unable to open checkout.');
        location.assign('/giftcheck?order='+result.id);
      }catch(err){find('.gc-error').textContent=err.message;pay.disabled=false;pay.innerHTML='Pay '+price(check.amount)+' '+arrow;}
    };
  }
  function paid(recipient=false){
    draw();flip(false);
    const testCopy=check.mode!=='live';
    const heading=check.claimed?'Already claimed':recipient?'A gift for you':'Your gift is ready';
    panel.innerHTML=`<h1>${heading}<span>.</span></h1>
      <p class="gc-summary">${price(check.amount)} for ${esc(check.name)}</p>
      ${recipient && check.note?'<p class="gc-personal">'+esc(check.note)+'</p>':''}
      ${check.sender?'<p>From '+esc(check.sender)+'</p>':''}
      <p class="gc-issued"><strong>${statusLabel()}${check.claimed?' · CLAIMED':''}</strong> · Code ${esc(check.code)}</p>
      ${testCopy?`<p class="gc-error">Test only. This copy cannot be redeemed.</p>`:''}
      <p>${check.claimed?'This code has already been used in full. For help, contact '+support+'.':'Print both sides or show the digital copy in person at any branch.'}</p>
      <a class="gc-pay" id="save-gift" aria-disabled="true">Preparing PDF…</a>
      ${!recipient && !check.claimed?'<button class="gc-share" type="button">Share gift check ↗</button>':''}
      <p class="gc-note" role="status">Both sides included · PDF</p>
      <a class="gc-another" href="/giftcheck">Buy another gift check</a>`;
    const share=find('.gc-share');
    if(share)share.onclick=()=>shareGift({button:share,modal,showDialog,post,access:{id:order,key}});
    const link=find('#save-gift');
    async function prepare(){
      try{
        const url=URL.createObjectURL(await giftPDF(frontPage,backPage));
        link.href=url;link.download='Bad-Ideas-Gift-Check-'+check.amount+'-'+check.code.slice(-4)+(testCopy?'-TEST':'')+'.pdf';
        link.removeAttribute('aria-disabled');link.textContent='Download PDF ↓';
        link.onclick=()=>{find('.gc-note').textContent='Need another copy? Download the same PDF again.';};
        window.addEventListener('pagehide',e=>{if(!e.persisted)URL.revokeObjectURL(url);},{once:true});
      }catch{
        link.href='#';link.textContent='Retry PDF';
        link.onclick=e=>{e.preventDefault();prepare();};
        find('.gc-note').innerHTML='Payment saved. Try again or contact '+support+'.';
      }
    }
    prepare();
  }
  if(shared!==null){
    document.title='A gift for you · Bad Ideas Ventures';
    try{
      check=await post('view',{token:shared});
      paid(true);
    }catch{
      stage.hidden=true;
      panel.innerHTML=`<h1>Gift unavailable<span>.</span></h1><p>Check the link with the sender or try again. For help, contact ${support}.</p>`;
    }
    return;
  }
  if(!order){editor();return;}
  const key=sessionStorage.getItem(storeKey(order));
  draw();
  if(!key){
    panel.innerHTML=`<h1>Open the original tab<span>.</span></h1><p>Open the purchase in the browser tab you used to pay, or ask the sender for the private gift link. For help, contact ${support}.</p>`;return;
  }
  async function status(attempt=0){
    panel.innerHTML='<h1>Checking payment<span>.</span></h1><p role="status">Please keep this tab open.</p>';
    try{
      check=await post('status',{id:order,key});
      if(check.status==='paid'){paid();return;}
      draw();
      if(demo){
        panel.innerHTML=`<h1>Test checkout<span>.</span></h1><p class="gc-summary">${price(check.amount)} for ${esc(check.name)}</p>
          <p>This local simulation makes no charge. The sample gift check cannot be redeemed.</p>
          <button class="gc-pay">Simulate payment ${arrow}</button><p role="status" class="gc-error"></p><button class="gc-another">Cancel</button>`;
        find('.gc-pay').onclick=async e=>{
          const button=e.currentTarget;button.disabled=true;
          try{check=await post('simulate',{id:order,key});paid();}
          catch(err){button.disabled=false;find('.gc-error').textContent=err.message;}
        };
        find('.gc-another').onclick=()=>{history.replaceState(null,'','/giftcheck');editor('Checkout cancelled.');};
        return;
      }
      if(params.has('cancel')){history.replaceState(null,'','/giftcheck');editor('Checkout cancelled.');return;}
      if(attempt<10){setTimeout(()=>status(attempt+1),3000);return;}
    }catch{/* Keep the original order available to retry. */}
    panel.innerHTML=`<h1>Payment pending<span>.</span></h1><p>Keep this tab open. If you’ve paid, please don’t pay again. Contact ${support} with reference ${esc(order)} if you need help.</p><button class="gc-pay">Check payment again</button>`;
    find('.gc-pay').onclick=()=>status();
  }
  await status();
}
