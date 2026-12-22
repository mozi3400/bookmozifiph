// A quiet music-box phrase with a soft paper sweep. No sound file or
// network request, and no audio context until the recipient taps Open.
export function playGiftChime(Audio,simple){
  let ctx;
  try{
    ctx=new Audio();
    const stop=()=>{if(ctx.state!=='closed')ctx.close().catch(()=>{});};
    ctx.resume().catch(stop);
    const now=ctx.currentTime+.018;
    const output=ctx.createGain();
    output.gain.value=.38;
    output.connect(ctx.destination);
    function bell(delay,hz,volume,length){
      for(const [multiple,level,decay] of [[1,1,1],[2.01,.25,.58],[3.98,.072,.27]]){
        const tone=ctx.createOscillator(),env=ctx.createGain();
        const start=now+delay, end=start+length*decay;
        tone.frequency.value=hz*multiple;
        env.gain.setValueAtTime(0,start);
        env.gain.linearRampToValueAtTime(volume*level,start+.012);
        env.gain.exponentialRampToValueAtTime(.0001,end);
        tone.connect(env).connect(output);
        tone.start(start);tone.stop(end+.01);
      }
    }
    if(simple){
      bell(0,659.26,.22,.5);
      bell(.095,987.77,.19,.66);
    }else{
      const paper=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.68),ctx.sampleRate);
      const wave=paper.getChannelData(0);
      for(let i=0;i<wave.length;i++)wave[i]=2*Math.random()-1;
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      source.buffer=paper;
      filter.type='bandpass';
      filter.frequency.setValueAtTime(630,now+.19);
      filter.frequency.exponentialRampToValueAtTime(3350,now+.78);
      gain.gain.setValueAtTime(0,now+.19);
      gain.gain.linearRampToValueAtTime(.097,now+.46);
      gain.gain.exponentialRampToValueAtTime(.0001,now+.85);
      source.connect(filter).connect(gain).connect(output);
      source.start(now+.19);
      // Seal, fold, lift, then a sustained D major ninth as the card lands.
      bell(0,587.33,.24,.68);
      bell(.25,739.99,.15,.68);
      bell(.59,880,.17,.72);
      bell(.82,1108.73,.16,.85);
      bell(.99,1318.51,.16,1.01);
      bell(1.28,293.66,.24,1.55);
      bell(1.35,440,.18,1.45);
      bell(1.44,739.99,.22,1.28);
      bell(1.55,1174.66,.13,1.42);
      bell(1.72,1760,.07,1.07);
    }
    setTimeout(stop,simple?950:3170);
    return {stop,mute:muted=>output.gain.setTargetAtTime(muted?0:.38,ctx.currentTime,.015)};
  }catch{ctx?.close().catch(()=>{});}
}
