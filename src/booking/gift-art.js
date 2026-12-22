// Draw the preview and both printed pages from the same 1200 × 720 layout.
import mark from './gift-wordmark.js';
const red='#d42121', ink='#151312';
export const giftLogos=[
  ['laugh','Laugh Tale Tattoo & Barber Shop'],
  ['halon','Halon Café & Car Spa'],
  ['hayfa','Hayfa Skin & Body Care'],
  ['mozitech','Mozitech I.T. Solutions'],
  ['ramen-logo','Ramen Fuujin'],
  ['cakao','Cakao MNL'],
  ['barcraft','Barcraft by Fuujin']
];
const names=giftLogos.map(([name])=>name);
const logos={};
export const price=value=>'₱'+value.toLocaleString('en-PH');
const mozitechMobile='0942 691 2674';
export const directory=[
 ['Laugh Tale Tattoo & Barber Shop','CW53+R6G, Advincula Ave.','San Sebastian, Kawit','Daily 9 AM–9 PM','0998 955 7374'],
 ['Halon Café & Car Spa (Auto Detailing)','2640 Advincula Ave.','Kawit, Cavite','Daily 8 AM–2 AM next day','0998 955 7374'],
 ['Hayfa Skin & Body Care','M.O. Rieta Bldg., Advincula Ave.','San Sebastian, Kawit','Daily 10 AM–9 PM','0927 322 5092'],
 ['Mozitech I.T. Solutions','Arnaldo Hwy., Brgy. Santiago','General Trias, Cavite','Mon–Sat 9 AM–5 PM',mozitechMobile],
 ['Ramen Fuujin & Cakao','Shopwise Lancaster food court, Imus • Daily 9 AM–9 PM','Southbro Complex, Kawit • Daily 11 AM–10 PM','9124 Arnaldo Hwy., General Trias • Daily 11 AM–10 PM','0998 298 0171'],
 ['Barcraft by Fuujin','9124 Arnaldo Hwy., Brgy. Santiago','General Trias, Cavite','Daily 7 PM–4 AM next day',mozitechMobile,'Live Entertainment every weekend']
];

// Public destinations only. Never include the private gift URL in an outbound link.
const locations={
  'Laugh Tale Tattoo & Barber Shop':{
    url:'https://maps.app.goo.gl/SvHkHnZc9zhYviLN7',
    page:'laughtaletattooshop'
  },
  'Halon Café & Car Spa (Auto Detailing)':{
    url:'https://maps.app.goo.gl/P7Dt86mpCZzhiSvH7',
    page:'haloncarspa'
  },
  'Hayfa Skin & Body Care':{
    url:'https://maps.app.goo.gl/YxA8E8VHainUy9A49',
    page:'hayfaskincare'
  },
  'Mozitech I.T. Solutions':{
    url:'https://www.google.com/maps/place/MoziTech+I.T.+Solutions/@14.3355676,120.9088757,17z/data=!4m6!3m5!1s0x33962becbb8882e3:0x60c0270ad2ab9818!8m2!3d14.3355676!4d120.9088757!16s%2Fg%2F11rc01bcsj',
    page:'mozitechsolutions'
  },
  'Ramen Fuujin & Cakao':{
    url:'https://linktr.ee/ramenfuujin',
    page:'ramenfuujin', facebookName:'Ramen Fuujin', label:'View locations'
  },
  'Barcraft by Fuujin':{
    url:'https://www.google.com/maps/place/Barcraft+Resto+%26+Sports+Bar/@14.3354829,120.9088101,17z/data=!4m6!3m5!1s0x3397d500341541b3:0xd7816e95f08c2ba1!8m2!3d14.3354829!4d120.9088101!16s%2Fg%2F11x5d0nscp',
    page:'barcraft.ph'
  },
};
export function brandLinks([brand]){
  const {url,page,facebookName=brand,label='Google Maps'}=locations[brand];
  return {url,label,facebookName,facebook:'https://www.facebook.com/'+page};
}

export async function prepareArtwork(){
  await Promise.all([document.fonts.load('700 48px Caslon'),document.fonts.load('400 32px Caslon'),
    ...names.map(async name=>{
      const image=new Image();
      image.src='/assets/gift/'+name+'.png';
      await image.decode();
      logos[name]=image;
    })]);
}

function wordmark(c,x,y,width){
  c.save();
  c.translate(x,y);
  c.scale(width/mark.width,width/mark.width);
  c.fillStyle='#0e0e0e';
  for(const glyph of mark.glyphs){
    c.save();c.translate(glyph.x,-glyph.y);c.scale(mark.scale,-mark.scale);
    c.fill(new Path2D(glyph.path));c.restore();
  }
  // The red dot is part of the issuer's wordmark, independent of the merchant logos.
  c.fillStyle=red;c.beginPath();c.arc(mark.dot.x,mark.dot.y,mark.dot.r,0,2*Math.PI);c.fill();
  c.restore();
}
function type(c,value,x,y,font,max,color=ink,align='left'){
  c.save();c.fillStyle=color;c.textAlign=align;c.font=font;
  c.fillText(value,x,y,max);c.restore();
}
function rule(c,x,y,x2,y2){
  c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=1.25;c.strokeStyle='#857665';c.stroke();
}

// Only the front changes with the amount. Every reverse uses the same ivory stock.
export const designs={
  100:   {paper:'#d9efe3',ink:'#147059',petals:7},
  500:   {paper:'#dbeafb',ink:'#235fa5',petals:10},
  1000:  {paper:'#f9f1e5',ink:'#c21814',petals:16},
  2000:  {paper:'#ebe2f8',ink:'#7342a6',petals:12},
  5000:  {paper:'#f8dee6',ink:'#a9345e',petals:18},
  10000: {paper:'#fae8ba',ink:'#965910',petals:24}
};
let grain;
function background(c,paper){
  if(!grain){
    grain=document.createElement('canvas');grain.width=grain.height=256;
    const ctx=grain.getContext('2d'),p=ctx.createImageData(256,256);
    for(let i=0;i<p.data.length;i+=4){
      p.data[i]=p.data[i+1]=p.data[i+2]=Math.random()*255;
      p.data[i+3]=255;
    }
    ctx.putImageData(p,0,0);
  }
  c.save();c.fillStyle=paper;c.fillRect(0,0,1200,720);
  c.globalAlpha=.065;c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,1200,720);c.restore();
}
const engraving=new Map();
export function engravingTile(amount){
  if(!engraving.has(amount)){
    const tile=document.createElement('canvas');tile.width=tile.height=1200;
    const g=tile.getContext('2d');g.scale(2,2);g.translate(300,300);
    const {petals,ink:lineColor}=designs[amount];
    g.lineWidth=.92;g.strokeStyle=lineColor+'ad';
    for(let ring=0;ring<2;ring++){
      for(let i=0;i<30;i++){
        const phase=Math.PI*2*i/30;
        g.beginPath();
        for(let j=0;j<=720;j++){
          const t=j*Math.PI/360;
          const r=ring===0 ? 225+33*Math.sin(petals*t+phase)+15*Math.cos(phase)+10*Math.cos(t*petals/2+phase)
            : 139+64*Math.cos((petals+3)*t-phase)+18*Math.sin(phase);
          const a=t+.067*Math.cos(petals*t+phase);
          g.lineTo(Math.cos(a)*r,Math.sin(a)*r);
        }
        g.stroke();
      }
    }
    engraving.set(amount,tile);
  }
  return engraving.get(amount);
}
function rosette(c,amount){
  c.drawImage(engravingTile(amount),586,74,600,600);
  c.save();c.translate(753,286);c.scale(1.22,1.22);
  // Leaping studio cat chasing the red dot.
  c.fillStyle=ink;
  c.fill(new Path2D('M54 72 Q40 66 37 46 C32 19 13 10 2 24 C-3 30 3 33 8 29 C20 21 26 32 30 48 Q34 72 47 78 Q43 90 34 95 L9 116 C4 123 12 128 19 122 L47 105 60 104 36 125 C30 132 39 136 45 131 L80 108 Q92 97 109 105 L143 112 187 135 Q198 139 199 132 Q199 127 175 112 L158 101 205 119 Q218 122 215 113 Q215 109 165 88 L169 81 Q185 83 190 73 L196 68 186 57 185 37 171 45 166 34 155 50 Q143 58 130 65 C111 68 79 48 54 72Z'));
  c.fillStyle='#fff4e4';c.beginPath();c.ellipse(180,60,2.6,1.3,.28,0,7);c.fill();
  c.fillStyle=red;c.beginPath();c.arc(227,136,15,0,7);c.fill();c.restore();
}
function start(canvas,paper='#f9f1e5'){
  canvas.width=2400;canvas.height=1440;
  const c=canvas.getContext('2d',{alpha:false});c.scale(2,2);background(c,paper);return c;
}
function layoutNote(c,note){
  const width=520;
  c.save();
  c.fillStyle=ink;
  // Keep deliberate line breaks, and split long words without clipping the code below.
  const paragraphs=note.trim().split(/\r?\n/).filter(line=>line.trim());
  if(paragraphs.length>4)paragraphs.splice(3,Infinity,paragraphs.slice(3).join(' '));
  let lines;
  for(let size=27;size>=18;size--){
    c.font=size+'px Caslon,serif';
    lines=[];
    for(const text of paragraphs){
      let line='';
      for(const word of text.trim().split(/\s+/)){
        if(line && c.measureText(line+' '+word).width>width){
          lines.push(line);line='';
        }
        if(line)line+=' ';
        for(const ch of word){
          if(c.measureText(line+ch).width>width){lines.push(line);line='';}
          line+=ch;
        }
      }
      if(line)lines.push(line);
    }
    if(lines.length<=4 && (lines.length<4 || size<=21))break;
    if(size===18){
      const chars=Array.from(note.replace(/\s+/g,' '));
      const span=Math.ceil(chars.length/4);
      lines=[];
      for(let i=0;i<chars.length;i+=span)lines.push(chars.slice(i,i+span).join(''));
    }
  }
  const font=c.font;
  c.restore();
  return {lines,font,step:lines.length>3?26:33};
}
export function front(canvas,{name,amount,code,mode,note='',sender='',claimed=false,status}){
  const c=start(canvas,designs[amount].paper);
  wordmark(c,51,85,370);
  type(c,'D I G I T A L',1148,48,'bold 20px Caslon',290,ink,'right');
  type(c,'G I F T   C H E C K',1148,82,'bold 24px Caslon',380,ink,'right');
  rosette(c,amount);
  c.letterSpacing='-6px';
  const signed=Boolean(sender.trim());
  const message=note.trim()?layoutNote(c,note):null;
  const lift=signed && message ? Math.max(0,(message.lines.length-1)*message.step-44) : 0;
  type(c,price(amount),43,394-lift,'700 165px Caslon,serif',532);
  c.letterSpacing='0px';
  const offset=note.trim()?64+lift:signed?24:0;
  type(c,'F O R',54,515-offset,'bold 18px Arial',80);
  rule(c,126,508-offset,563,508-offset);
  type(c,name.trim() || 'Recipient name',52,567-offset,'italic 40px Caslon,serif',520);
  let baseline=567-offset;
  if(message){
    baseline+=38;
    for(const [i,line] of message.lines.entries()){
      if(i)baseline+=message.step;
      type(c,line,53,baseline,message.font,520);
    }
  }
  if(signed)type(c,'From '+sender.trim(),53,baseline+43,'italic 28px Caslon,serif',524);
  if(claimed)type(c,'CLAIMED',52,135,'bold 27px Arial',210,red);

  type(c,'No expiry',52,679,'25px Caslon',158);
  if(!code){
    type(c,'Code issued after payment',233,679,'22px Caslon',420);
    type(c,'Preview',1148,679,'bold 23px Arial',160,ink,'right');
    return;
  }
  type(c,'CODE',221,678,'bold 18px Arial',64);
  type(c,code,295,680,'bold 26px monospace',480);
  if(status==='complimentary'){
    type(c,mode==='live'?'COMPLIMENTARY':'COMPLIMENTARY · VOID',1148,679,'bold 24px Arial',345,red,'right');
    return;
  }
  if(mode!=='live')type(c,'TEST • VOID',1000,679,'bold 22px Arial',164,red,'right');
  c.save();
  c.strokeStyle=red;c.lineWidth=3;
  c.strokeRect(1022,641,126,54);
  type(c,'PAID',1085,680,'bold 32px Arial',104,red,'center');
  c.restore();
}
function merchant(c,name,x,y,w,h){
  const img=logos[name];
  if(!img)return;
  const ratio=Math.min(w/img.width,h/img.height),width=img.width*ratio,height=img.height*ratio;
  // Monochrome PNGs carry their own alpha. Draw the same pixels on mobile, desktop and PDF.
  c.drawImage(img,x+(w-width)/2,y+(h-height)/2,width,height);
}
export function back(canvas,{code,mode,claimed,status}){
  const c=start(canvas);
  wordmark(c,46,64,290);
  type(c,'Accepted at all brands',1155,64,'bold 29px Caslon',580,ink,'right');
  rule(c,44,90,1156,90);
  for(let i=0;i<4;i++){
    const x=i%2?620:40, y=i<2?98:234;
    merchant(c,names[i],x,y+5,154,118);
    const [title,line,city,hours,tel]=directory[i];
    [title,line,city,hours,tel].forEach((v,j)=>type(c,v,x+175,y+22+j*25,j===0?'bold 21px Caslon':j===4?'bold 21px Arial':'21px Arial',365));
  }
  rule(c,44,370,1156,370);
  merchant(c,'ramen-logo',45,394,205,62);
  merchant(c,'cakao',276,394,154,62);
  const rowPhone=(number,y)=>type(c,number,1155,y,'bold 21px Arial',155,ink,'right');
  const [,imus,kawit,trias,sharedPhone]=directory[4];
  type(c,imus,462,398,'21px Arial',693);
  type(c,kawit,462,432,'21px Arial',693);
  type(c,trias,462,466,'21px Arial',518);
  rowPhone(sharedPhone,466);
  rule(c,44,480,1156,480);
  merchant(c,'barcraft',104,488,268,40);
  const [,street,city,hours,phone,highlight]=directory[5];
  type(c,highlight,238,552,'bold 20px Arial',382,'#a62220','center');
  type(c,street+', '+city,462,512,'21px Arial',693);
  type(c,hours,462,543,'21px Arial',363);
  rowPhone(phone,543);
  rule(c,44,566,1156,566);
  type(c,'Use at one brand and branch per transaction. Pay any excess on site.',45,604,'22px Arial',1110);
  type(c,'No cash change. Unused value stays on this check. Terms apply.',45,636,'22px Arial',1110);
  type(c,'alfarochester@gmail.com',45,683,'bold 22px Arial',285);
  type(c,'·  badideas.mozifi.ph',337,683,'bold 22px Arial',217);
  type(c,code ? (claimed?'CLAIMED  ·  ':'')+(mode!=='live'?'VOID  ·  ':status==='complimentary'?'GIFT  ·  ':'PAID  ·  ')+code : 'Preview',1155,683,'bold 22px monospace',573,code?red:ink,'right');
}
// Avoid holding a base64 copy of each full-resolution face in memory. A stalled
// encoder must not leave the other download stuck on "Preparing".
export function canvasJPEG(canvas){
  return new Promise((resolve,reject)=>{
    const failed=()=>reject(Error('JPEG unavailable'));
    const timer=setTimeout(failed,10000);
    try{
      canvas.toBlob(blob=>{
        clearTimeout(timer);
        if(blob?.type==='image/jpeg' && blob.size)resolve(blob);
        else failed();
      },'image/jpeg',.97);
    }catch(error){
      clearTimeout(timer);
      reject(error);
    }
  });
}
export async function giftPDF(frontPage,backPage){
  const {PDFDocument}=await import('./vendor/pdf-lib.js');
  const pdf=await PDFDocument.create();
  pdf.setTitle('Bad Ideas Ventures — Gift Check');
  for(const face of [frontPage,backPage]){
    const jpeg=await canvasJPEG(face);
    const image=await pdf.embedJpg(await jpeg.arrayBuffer());
    pdf.addPage([720,432]).drawImage(image,{x:0,y:0,width:720,height:432});
  }
  return new Blob([await pdf.save()],{type:'application/pdf'});
}
