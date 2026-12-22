import {engravingTile,giftLogos} from './gift-art.js';
import {esc,logo} from './shared.js';
import {playGiftChime} from './gift-sound.js';

// Same folded red envelope, ivory seal and red heart as the launch film.
// Keep the flap in two planes so the actual gift can slide out between them.
const envelope=`
  <span class="gc-mail" aria-hidden="true">
    <span class="gc-sleeve">
      <span class="gc-liner"></span>
    </span>
    <canvas class="gc-surprise"></canvas>
    <span class="gc-pocket">
      <span class="gc-fold"></span>
      <span class="gc-flap"></span>
      <span class="gc-seal">
        <svg viewBox="0 0 52 46"><path d="M26 44 5 24C-10 8 13-8 26 8 39-8 62 8 47 24Z"/></svg>
      </span>
    </span>
  </span>`;

const soundIcon=`<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
  <path d="M3 9h4l5-5v16l-5-5H3Z"/><path class="gc-waves" d="M15.6 8.6q3 3.4 0 6.8M18.8 5.5q5.7 6.5 0 13"/>
  <path class="gc-silent" d="m16 10 5 5m0-5-5 5"/></svg>`;

function invitation({name,sender,claimed}){
  const long=name.length>23||sender?.length>30;
  return `<div class="gc-wrap" aria-hidden="true"><canvas></canvas><canvas></canvas></div>
    <div class="gc-top">
      ${logo()}
      <button type="button" class="gc-audio" aria-pressed="true" aria-label="Gift sound">${soundIcon}<span>Sound on</span></button>
      <button type="button" class="gc-skip">Skip</button>
    </div>
    <div class="gc-letter">
      <div class="gc-greeting${long?' gc-long':''}">
        <h2 id="gc-dedication">For ${esc(name)}<span>.</span></h2>
        ${sender?`<p>From ${esc(sender)}</p>`:''}
      </div>
      <button class="gc-open" type="button" autofocus>
        ${envelope}
        <span class="gc-prompt">${claimed?'Open gift check':'Open your gift'}</span>
      </button>
      <div class="gc-reveal-brands" role="group" aria-label="Participating brands">
        ${giftLogos.map(([file,brand])=>`<img src="/assets/gift/${file}.png" alt="${esc(brand)}">`).join('')}
      </div>
    </div>
    <div class="gc-shower" aria-hidden="true"></div>`;
}

function burst(layer,width,height){
  // Two fans of metallic paper. Approximate gravity with keyframes so the
  // compositor can finish the effect even on a busy mobile browser.
  const palette=['#d72126','#f25d44','#a81320','#d29c47','#f3cf8e'];
  const small=width<600;
  for(let i=0;i<(small?40:66);i++){
    const bit=document.createElement('i');
    const side=i%2?1:-1;
    const x=side*Math.min(width*.36,265);
    const vx=side*(Math.random()-.41)*Math.min(width,1000)*.86;
    const vy=(.9+Math.random()*.94)*height;
    const turn=(Math.random()-.5)*1460;
    bit.style.background=palette[i%palette.length];
    layer.append(bit);
    const frames=Array.from({length:18},(_,j)=>{
      const t=j/17;
      const px=x+vx*t+Math.sin(i+t*9)*16;
      const py=.1*height-vy*t+1.95*height*t*t;
      return {
        transform:`translate3d(${px}px,${py}px,0) rotate(${turn*t}deg) rotateY(${t*930+i*32}deg)`,
        opacity:j===0||j===17?0:j>13?(17-j)/4:1
      };
    });
    bit.animate(frames,{duration:1570+Math.random()*545,delay:850+Math.random()*160,fill:'both'});
  }
}

function unwrap(dialog,front){
  const get=s=>dialog.querySelector(s);
  const w=dialog.clientWidth,h=dialog.clientHeight;
  const copy=get('.gc-surprise');
  // Use the real artwork, keeping the temporary texture light on small phones.
  copy.width=Math.min(front.width,Math.round(Math.min(w,850)*2));
  copy.height=Math.round(copy.width*.6);
  copy.getContext('2d').drawImage(front,0,0,copy.width,copy.height);
  const motion=(target,frames,duration,delay=0,easing='cubic-bezier(.33,0,.18,1)')=>
    get(target).animate(frames,{duration,delay,easing,fill:'both'});
  const mail=get('.gc-mail');
  dialog.classList.add('gc-unwrapping');
  const base=mail.getBoundingClientRect();
  const target=front.closest('.gc-stage').getBoundingClientRect();
  const middleX=w/2-base.left-base.width/2;
  const middleY=h/2-base.top-base.height/2;
  const endX=target.x+target.width/2-base.left-base.width/2;
  const endY=target.y+target.height/2-base.top-base.height/2;
  const scale=Math.min(.87*w,.92*h,760)/copy.offsetWidth;
  const finalScale=target.width/copy.offsetWidth;
  const down=h-base.top+base.height;
  motion('.gc-greeting',[{opacity:1},{opacity:0,transform:'translateY(-22px)'}],300);
  motion('.gc-prompt',[{opacity:1},{opacity:0,transform:'translateY(12px)'}],220);
  motion('.gc-reveal-brands',[{opacity:1},{opacity:0}],220);
  motion('.gc-seal',[
    {transform:'scale(1)'},{transform:'scale(.91)',offset:.2},
    {transform:'translateY(-26%) scale(1.32) rotate(-12deg)',opacity:1,offset:.6},
    {transform:'translateY(-50%) scale(1.52) rotate(-18deg)',opacity:0}
  ],440);
  motion('.gc-flap',[{transform:'perspective(1050px) rotateX(0deg)'},{transform:'perspective(1050px) rotateX(90deg)'}],310,225,'ease-in');
  motion('.gc-liner',[{transform:'perspective(1050px) rotateX(90deg)'},{transform:'perspective(1050px) rotateX(180deg)'}],340,535,'ease-out');
  for(const sel of ['.gc-sleeve','.gc-pocket']){
    motion(sel,[
      {transform:'translateY(0)'},
      {transform:'translateY(18%)',offset:.35,easing:'cubic-bezier(.6,0,.88,.54)'},
      {transform:`translateY(${down}px) rotate(7deg)`}
    ],1120,460);
  }
  burst(get('.gc-shower'),w,h);
  motion('.gc-wrap',[{opacity:1},{opacity:0}],460,2630);
  motion('.gc-top',[{opacity:1},{opacity:0}],300,2410);
  return motion('.gc-surprise',[
    {transform:'translate(0,0)',offset:0},
    {transform:'translate(0,0)',offset:.205,easing:'ease-in-out'},
    {transform:'translateY(-45%) rotate(-5deg)',offset:.37,easing:'cubic-bezier(.2,.73,.23,1)'},
    {transform:`translate(${middleX}px,${middleY}px) scale(${scale}) rotate(1.5deg)`,offset:.55,easing:'ease-in-out'},
    {transform:`translate(${middleX}px,${middleY}px) scale(${scale*1.025}) rotate(-1deg)`,offset:.73,easing:'cubic-bezier(.61,0,.15,1)'},
    {transform:`translate(${endX}px,${endY}px) perspective(1450px) scale(${finalScale}) rotateZ(-3.8deg) rotateY(-6deg) rotateX(5deg)`,boxShadow:'0 18px 20px -8px #3e2d1e55,0 6px 7px -5px #3e2d1e50',offset:1}
  ],3120,0,'linear');
}

// Called only after the private view endpoint confirms the link. Opening the
// envelope is a visual action. It never pays, redeems or changes a gift.
export async function presentGift(root,front,check){
  const dialog=document.createElement('dialog');
  if(!dialog.showModal)return;
  dialog.className='gc-reveal';
  dialog.setAttribute('aria-labelledby','gc-dedication');
  dialog.innerHTML=invitation(check);
  const sound=dialog.querySelector('.gc-audio');
  const open=dialog.querySelector('.gc-open');
  const skip=dialog.querySelector('.gc-skip');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const audio=window.AudioContext||window.webkitAudioContext;
  sound.hidden=!audio;
  let player,timeout,started=false,enabled=Boolean(audio);
  // The decorative wordmark shouldn't navigate away from an unopened gift.
  dialog.querySelector('.bk-wordmark').removeAttribute('href');
  root.append(dialog);
  try{
    dialog.showModal();
    for(const corner of dialog.querySelectorAll('.gc-wrap canvas')){
      corner.width=corner.height=750;
      corner.getContext('2d').drawImage(engravingTile(1000),0,0,750,750);
    }
    await new Promise(resolve=>{
      const finish=()=>{player?.stop();resolve();};
      skip.onclick=finish;
      dialog.oncancel=e=>{e.preventDefault();finish();};
      dialog.onclose=finish;
      sound.onclick=()=>{
        enabled=!enabled;
        sound.setAttribute('aria-pressed',String(enabled));
        sound.querySelector('span').textContent=enabled?'Sound on':'Sound off';
        player?.mute(!enabled);
      };
      open.onclick=()=>{
        if(started)return;
        started=true;
        // Start within the trusted click, including Safari's first user gesture.
        const simple=reduce.matches||!open.animate;
        if(enabled)player=playGiftChime(audio,simple);
        else sound.disabled=true;
        if(simple){resolve();return;}
        open.setAttribute('aria-disabled','true');
        timeout=setTimeout(finish,3900);
        try{unwrap(dialog,front).finished.then(resolve,finish);}
        catch{finish();}
      };
    });
  }catch{
    // A rendering or audio failure must never block access to a valid check.
    player?.stop();
  }finally{
    clearTimeout(timeout);
    dialog.onclose=null;
    dialog.close();
    dialog.remove();
    // Free the reveal surfaces before allocating the two-sided JPEG on phones.
    for(const canvas of dialog.querySelectorAll('canvas'))canvas.width=canvas.height=0;
  }
}
