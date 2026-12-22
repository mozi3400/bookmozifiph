import {prepareDownloads} from './gift-downloads.js';
import {presentGift} from './gift-reveal.js';
import {shareGift} from './gift-share.js';
import {giftCheckoutEnabled} from './gift-mode.js';
import {api,logo,privateKey,esc} from './shared.js';
import {prepareArtwork,price,front,back,directory,brandLinks} from './gift-art.js';

const support='<a href="mailto:alfarochester@gmail.com">alfarochester@gmail.com</a>';
const post=(action,data)=>api('/public/booking/gifts/'+action,'POST',data);
const terms=`<h2>Gift check terms</h2>
  <p>Bad Ideas Ventures terms and conditions apply. Purchased gift checks are sold at face value. Discounts and promo codes do not reduce the purchase price of the check.</p>
  <p>Present your printed or digital gift check in person. Each transaction must be with one participating brand at one branch. Pay any amount above the available balance on site.</p>
  <p>No cash change is given. Any unused balance stays on the same gift check for future purchases. It does not expire. All copies share one balance. Once the full value is used, the check is marked as claimed and cannot be used again at any brand or branch.</p>
  <p>Applicable promotions, loyalty benefits, senior and PWD discounts, warranties, returns and statutory rights still apply.</p>
  <p>Keep your code private. You can download the gift check as a PDF or JPEG. After payment, you can send a private link by email or messaging app. Anyone with the link can see the names, note and code. Disable the link in the original purchase tab to stop future access. This does not cancel existing downloads. We store the recipient’s name, optional sender name and note with your order to personalize the gift check. PayMongo handles payment details.</p>
  <p>For download issues or other concerns, contact ${support}.</p>`;

export async function mountGift(root){
  document.title='Gift Check · Bad Ideas Ventures';
  const shared=new URLSearchParams(location.hash.slice(1)).get('gift');
  window.addEventListener('hashchange',()=>location.reload());
  // Resolve private links before mounting the card. Never flash its contents during loading.
  if(shared!==null){
    document.title='A gift for you · Bad Ideas Ventures';
    const loading=root.querySelector('[role="status"]');
    if(loading)loading.textContent='Preparing your gift…';
  }
  const [data]=await Promise.all([
    shared===null?api('/public/booking/gifts/config'):post('view',{token:shared}).catch(()=>null),
    prepareArtwork()
  ]);
  const config=shared===null?data:{};

  root.innerHTML=`<header class="bk-header bk-shell">${logo()}<a href="/" class="gc-back">Back to booking</a></header>
  <main class="gc-main">
    <div class="gc-stage">
      <button class="gc-tilt" type="button" aria-label="Flip gift check">
        <span class="gc-card"><canvas class="gc-front" aria-hidden="true"></canvas><canvas class="gc-reverse" aria-hidden="true"></canvas></span>
      </button>
      <div class="gc-controls">
        <button type="button" class="gc-flip">View back</button>
        <button type="button" class="gc-enlarge" aria-haspopup="dialog">View details</button>
        <button type="button" class="gc-brands" aria-haspopup="dialog">All brands</button>
      </div>
    </div>
    <section class="gc-form"><p role="status">Preparing your gift check…</p></section>
  </main><dialog class="gc-modal" aria-label="Gift check details"></dialog>`;
  const find=s=>root.querySelector(s), stage=find('.gc-stage'), tilt=find('.gc-tilt'), card=find('.gc-card'),
    frontPage=find('.gc-front'), backPage=find('.gc-reverse'), panel=find('.gc-form'), modal=find('dialog');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function showDialog(html){
    modal.innerHTML='<button type="button" aria-label="Close" class="gc-close">×</button>'+html;
    modal.querySelector('button').onclick=()=>modal.close();
    modal.setAttribute('aria-label',modal.querySelector('h2')?.textContent||'Gift check details');
    modal.showModal();
    modal.scrollTop=0;
    return modal;
  }
  modal.onclick=e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
  };
  function flip(toBack){
    card.classList.toggle('turned',toBack);
    find('.gc-flip').textContent=toBack?'View front':'View back';
    find('.gc-enlarge').hidden=toBack;
    stage.classList.toggle('reading',toBack);
  }
  find('.gc-flip').onclick=tilt.onclick=()=>flip(!card.classList.contains('turned'));
  find('.gc-brands').onclick=()=>{
    const pin='<svg width="16" height="18" viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M17.5 8.8C17.5 14 10 20 10 20S2.5 14 2.5 8.8a7.5 7.5 0 1 1 15 0Z"/><circle cx="10" cy="8.8" r="2.5"/></svg>';
    const rows=directory.map(row=>{
      const [brand,a,b,c,mobile,highlight]=row;
      const {url,label,facebook,facebookName}=brandLinks(row);
      return `<section>
        <div class="gc-branch-title"><h3>${esc(brand)}</h3>${highlight?`<span>${esc(highlight)}</span>`:''}</div>
        <p>${esc(a)}<br>${esc(b)}<br>${esc(c)}</p>
        <div class="gc-location">
          <a href="tel:${mobile.replaceAll(' ','')}">${mobile}</a>
          <a href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${label} for ${esc(brand)}">${pin}${label}</a>
          <a href="${esc(facebook)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(facebookName)} on Facebook">${facebookName===brand?'Facebook':esc(facebookName)+' on Facebook'}</a>
        </div>
      </section>`;
    }).join('');
    showDialog(`<h2>All brands</h2><div class="gc-directory">${rows}<p>For support, contact ${support}.</p></div>`);
  };
  tilt.onpointermove=e=>{
    if(reduced.matches||e.pointerType!=='mouse'||card.classList.contains('turned'))return;
    const r=stage.getBoundingClientRect();
    tilt.style.setProperty('--x',((e.clientX-r.left)/r.width-.5)*12+'deg');
    tilt.style.setProperty('--y',(.5-(e.clientY-r.top)/r.height)*12+'deg');
  };
  tilt.onpointerleave=()=>{tilt.style.removeProperty('--x');tilt.style.removeProperty('--y');};
  const demo=config.mode==='demo', disabled=!giftCheckoutEnabled(config.mode,location.hostname);
  let check={amount:1000,name:'',sender:'',note:'',mode:config.mode};
  const statusLabel=()=>check.status==='complimentary'?'COMPLIMENTARY':'PAID';
  find('.gc-enlarge').onclick=()=>{
    showDialog('<h2>'+price(check.amount)+' gift check</h2>'+
      (check.name.trim()?'<p>For '+esc(check.name.trim())+'</p>':'')+
      (check.note?.trim()?'<p class="gc-personal">'+esc(check.note.trim())+'</p>':'')+
      (check.sender?.trim()?'<p>From '+esc(check.sender.trim())+'</p>':'')+
      (check.code?'<p>Code '+esc(check.code)+' · '+statusLabel()+(check.mode==='live'?'':' · TEST • VOID')+'</p>':'<p>Code issued after payment</p>')+
      (check.claimed?'<p>Already claimed. This code cannot be used again.</p>':'<p>No expiry · Valid at all brands</p>'));
  };
  const draw=()=>{front(frontPage,check);back(backPage,check);};
  const params=new URLSearchParams(location.search);
  const order=params.get('order');
  const storeKey=id=>'gift-check:'+id;
  const warning=demo?'Local preview · No real payment':config.mode==='test'?'PayMongo test mode · No real payment':'';
  function editor(message=''){
    draw();
    panel.innerHTML=`<h1>Give something good<span>.</span></h1>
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
      <button class="gc-pay" ${disabled?'disabled':''}>Pay ${price(check.amount)}</button>
      <p role="status" class="gc-error">${esc(message)}</p>
      <p class="gc-note">${disabled?'':warning||'Secure checkout with PayMongo'}</p></form>`;
    find('.gc-terms').onclick=()=>showDialog(terms);
    const name=find('#gift-name'), pay=find('.gc-pay'), form=find('form');
    window.addEventListener('pageshow',event=>{
      if(event.persisted && pay.isConnected){
        pay.disabled=disabled;
        pay.textContent='Pay '+price(check.amount);
      }
    });
    form.onchange=e=>{
      if(e.target.name!=='amount')return;
      check.amount=Number(e.target.value);flip(false);
      front(frontPage,check);pay.textContent='Pay '+price(check.amount);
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
      if(disabled || pay.disabled)return;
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
      }catch(err){find('.gc-error').textContent=err.message;pay.disabled=false;pay.textContent='Pay '+price(check.amount);}
    };
  }
  async function paid(recipient=false){
    draw();flip(false);
    const testCopy=check.mode!=='live';
    const heading=check.claimed?'Already claimed':recipient?'A gift for you':'Your gift is ready';
    panel.innerHTML=`<h1 tabindex="-1">${heading}<span>.</span></h1>
      <p class="gc-summary">${price(check.amount)} for ${esc(check.name)}</p>
      ${recipient && check.note?'<p class="gc-personal">'+esc(check.note)+'</p>':''}
      ${check.sender?'<p>From '+esc(check.sender)+'</p>':''}
      <p class="gc-issued"><strong>${statusLabel()}${check.claimed?' · CLAIMED':''}</strong> · Code ${esc(check.code)}</p>
      ${testCopy?`<p class="gc-error">Test only. This copy cannot be redeemed.</p>`:''}
      <p>${check.claimed?'This code has already been used in full. For help, contact '+support+'.':'Print both sides or show the digital copy in person at any branch.'}</p>
      <div class="gc-downloads"></div>
      ${!recipient && !check.claimed?'<button class="gc-share" type="button">Share gift check</button>':''}
      <div class="gc-footer"><a class="gc-another" href="/giftcheck">Buy gift check</a>
        <button type="button" class="gc-terms" aria-haspopup="dialog">Gift check terms</button></div>`;
    find('.gc-terms').onclick=()=>showDialog(terms);
    const share=find('.gc-share');
    if(share)share.onclick=()=>shareGift({button:share,modal,showDialog,post,access:{id:order,key}});
    if(recipient){
      await presentGift(root,frontPage,check);
      panel.querySelector('h1').focus({preventScroll:true});
    }
    prepareDownloads(find('.gc-downloads'),frontPage,backPage,check,{showDialog,recipient,canShareLink:!!share});
  }
  if(shared!==null){
    if(!data){
      stage.hidden=true;
      panel.innerHTML=`<h1>Gift unavailable<span>.</span></h1><p>Check the link with the sender or try again. For help, contact ${support}.</p>`;
      return;
    }
    check=data;
    return paid(true);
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
          <button class="gc-pay">Simulate payment</button><p role="status" class="gc-error"></p><button class="gc-another">Cancel</button>`;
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
