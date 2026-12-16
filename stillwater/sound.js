/* Stillwater. The shore and the score are synthesized locally with Web Audio.
   All times are elapsed session seconds. Nothing is fetched or recorded. */
(() => {
  'use strict';
  const TAU = 2 * Math.PI;
  const clamp = x => Math.min(1, Math.max(0, x));
  const fade = x => (x = clamp(x), x*x*(3 - 2*x));
  const random = seed => () => ((seed = (1664525*seed + 1013904223) >>> 0) / 4294967296);

  // A small bank of short swells is prepared once. Two filtered noise bands
  // make the wash. Tiny rising, damped oscillations suggest bubbles collapsing.
  function* swell(buf, rand, seconds) {
    const sr = 16000;
    const b = buf(Math.round(sr*seconds), sr);
    const data = b.getChannelData(0);
    let a = 0, m = 0, l = 0, slow = 0, crest = 0;
    for (let i=0; i<data.length; i++) {
      if((i & 8191)===8191) yield;
      const x = rand()*2 - 1;
      a += .49*(x-a); m += .098*(a-m); l += .019*(m-l);
      slow += .004*(l-slow);
      const f = i/data.length;
      crest += .0018*(Math.abs(m)-crest);
      const wash = (a-m)*.14 + (m-l)*.52 + (l-slow)*.94;
      data[i] = wash * (.5 + 3.4*crest) * fade(5*f)*fade(1.2-1.2*f);
    }
    for (let j=0; j<144; j++) {
      if((j & 15)===15) yield;
      const offset = Math.floor((.10 + .79*rand()**1.8)*data.length);
      const f = 331 + 1960*rand()**1.7;
      const duration = Math.round(sr*(.026 + .063*rand()));
      const step = TAU*f/sr;
      const amp = (.022 + .132*rand()**2) * (1-offset/data.length);
      for(let k=0; k<duration && k+offset<data.length; k++) {
        const q = k/duration, release = (1-q)*(1-q);
        data[k+offset] += amp * fade(q*12) * release*release * Math.sin(step*k*(1+.069*q));
      }
    }
    return b;
  }

  // Use idle slices before the listener enters VR. Replays share the same
  // 1.8 MB of immutable, context-independent noise and shallow-water samples.
  function* buildSamples(ctx) {
    const rand = random(214716);
    const buf = (length,sampleRate) => ctx ? ctx.createBuffer(1,length,sampleRate)
      : new AudioBuffer({numberOfChannels:1,length,sampleRate});
    const noise = buf(203977,22050);
    const raw = noise.getChannelData(0);
    for(let i=0; i<raw.length; i++) {
      raw[i] = rand()*2-1;
      if((i & 16383)===16383) yield;
    }
    const offsets = [rand()*noise.duration,rand()*noise.duration];
    const waves = [];
    for(const seconds of [2.17,3.68,2.71,3.16,4.08]) waves.push(yield* swell(buf,rand,seconds));
    return {noise, waves, offsets, rand};
  }
  let generator, bank;
  function samples(ctx,deadline) {
    if(bank) return bank;
    generator ||= buildSamples(ctx);
    do {
      const item = generator.next();
      if(item.done) {
        generator = null;
        bank = item.value;
        return bank;
      }
    } while(!deadline || deadline.timeRemaining()>5);
  }
  if(window.requestIdleCallback && window.AudioBuffer) {
    const prepare = deadline => {
      try { if(!samples(null,deadline)) requestIdleCallback(prepare); }
      catch { generator=null; } // Fall back to context-created buffers on start.
    };
    requestIdleCallback(prepare);
  }

  // A continuous just-intonation bank above D. Common tones remain alive
  // through changes of harmony, so there is no retrigger on the bar line.
  const pitches = [1/2, 2/3, 3/4, 5/6, 1, 9/8, 5/4, 3/2, 5/3, 2, 9/4, 5/2, 3];
  const tuning = pitches.map(ratio => ratio * (440 / 3));
  const voicings = [
    [0,4,7,6,10], [3,6,7,9,11], [1,4,8,7,9], [2,5,7,9,10],
    [0,4,6,7,11], [1,4,7,8,9], [0,2,4,5,7], [2,4,7,9,12]
  ];
  const progression = [0,1,2,4,5,3, 6,2,3,6,7,1,6,5,3,7,6,3, 2,1,5,4,3,0];
  const levels = [.004,.003,.0058,.005,.0048];

  function makeScene(ctx) {
    const {noise, waves, offsets, rand} = samples(ctx);
    const gain = (dest, value=1) => {
      const g = ctx.createGain(); g.gain.value = value; g.connect(dest); return g;
    };
    const pan = (dest, value) => {
      if (!ctx.createStereoPanner) return gain(dest);
      const p = ctx.createStereoPanner(); p.pan.value = value; p.connect(dest); return p;
    };
    const filter = (dest, type, f, q=.62) => {
      const b = ctx.createBiquadFilter(); b.type = type;
      b.frequency.value = f; b.Q.value = q; b.connect(dest); return b;
    };
    const volume = gain(ctx.destination, 0);
    const gate = gain(volume, 0);
    const end = gain(gate, 1);
    const room = filter(gain(end,3.15), 'highpass', 55);
    const space = ctx.createGain();
    // Unequal muted reflections across the water. The dry image stays still
    // when the listener turns their head or a controller sleeps.
    for(const [delay,side] of [[.161,-.55],[.257,.68],[.403,-.12]]) {
      const echo = ctx.createDelay(.5);
      echo.delayTime.value = delay;
      space.connect(echo);
      const d = filter(gain(pan(room,side),.19), 'lowpass', 1840);
      echo.connect(d);
      d.connect(gain(echo,.52));
    }
    const voices = gain(room);
    voices.connect(gain(space,.92));

    const banks = [];
    for (const side of [-1,1]) {
      const air = gain(pan(room,.64*side),0);
      const reeds = gain(pan(room,.42*side),0);
      const wind = filter(air,'lowpass',470);
      const water = filter(reeds,'lowpass',2200);
      const src = ctx.createBufferSource();
      src.buffer = noise; src.loop = true;
      src.playbackRate.value = 1 + side*.079;
      src.connect(filter(wind,'highpass',120));
      src.connect(filter(water,'highpass',610));
      src.start(0,offsets[side<0 ? 0 : 1]);
      banks.push({side,air,reeds,wind,water});
    }
    const warm = ctx.createPeriodicWave(new Float32Array(7),
      new Float32Array([0,1,.18,.054,.036,.02,.008]));
    const notes = tuning.map((pitch,i) => {
      const p = i<4?0:((i*7)%13-6)/11;
      const level = gain(voices,0);
      const o = ctx.createOscillator(); o.setPeriodicWave(warm);
      o.frequency.value = pitch;
      o.connect(pan(level,p)); o.start(ctx.currentTime + rand()*.06);
      if (i===4 || i===6 || i===7 || i===9) {
        const thread=ctx.createOscillator();
        thread.frequency.value = pitch*1.00238;
        thread.connect(gain(pan(level,-p),.32)); thread.start();
      }
      return {o,level};
    });

    function harp(f, amount, panX) {
      const spot = pan(voices,panX);
      spot.connect(space);
      const t=ctx.currentTime+.065;
      for(const [ratio,amp,len] of [[1,.78,12],[1.003,.33,7],[.5,.42,14],[2.001,.31,3.2],[3.001,.11,1.4],[5.002,.025,.48]]) {
        const o=ctx.createOscillator(), g=gain(spot,0);
        o.frequency.value=f*ratio;
        g.gain.setValueAtTime(0,t);
        g.gain.linearRampToValueAtTime(amp*amount,t+.048/ratio);
        g.gain.exponentialRampToValueAtTime(.000004,t+len);
        o.connect(g);o.start(t);o.stop(t+len+.05);
      }
    }

    function lap(day) {
      const source = ctx.createBufferSource();
      source.buffer = waves[Math.floor(rand()*waves.length)];
      source.playbackRate.value = .73 + .48*rand();
      const p = pan(room,rand()*1.4-.7);
      source.connect(gain(p, (.068 + .043*rand())*(.82+.18*day)));
      source.start(ctx.currentTime+.045);
    }
    function bowl(hz, strength, side) {
      const now = ctx.currentTime+.045;
      const spot = pan(voices, side);
      for (const [ratio,amount,length] of [
        [1,1,17],[1.002,.35,12],[2.006,.22,8],[2.687,.054,5],[3.99,.027,3]
      ]) {
        const o = ctx.createOscillator();
        const g = gain(spot,0);
        o.frequency.value = hz*ratio;
        g.gain.setValueAtTime(0,now);
        g.gain.linearRampToValueAtTime(strength*amount, now+.23/ratio);
        g.gain.exponentialRampToValueAtTime(.000003,now+length);
        o.connect(g); o.start(now); o.stop(now+length+.02);
      }
    }
    function call() {
      const left = rand()>.5;
      const p = pan(space, left?-.68:.68);
      p.connect(gain(room,.34));
      const key = 1190+rand()*440;
      const shape = left ? [[0,1,1.16,.22],[.30,1.12,.87,.24]]
                         : [[0,.93,1,.14],[.21,.88,1.08,.16],[.47,1.07,.84,.35]];
      const now = ctx.currentTime+.06;
      for(const [delay,lo,hi,len] of shape) {
        const t = now+delay;
        const o = ctx.createOscillator(), g = gain(p,0);
        o.frequency.setValueAtTime(key*lo,t);
        o.frequency.linearRampToValueAtTime(key*(hi+.058),t+len*.65);
        o.frequency.linearRampToValueAtTime(key*hi,t+len);
        g.gain.setValueAtTime(0,t);
        g.gain.linearRampToValueAtTime(.0058,t+.04);
        g.gain.exponentialRampToValueAtTime(.00001,t+len);
        o.connect(g); o.start(t); o.stop(t+len+.02);
      }
    }

    // Short answering phrases, with extra silence under the stars.
    const motifs = [
      [12,11,10], [9,7,10,9], [11,9,8], [7,9,11,9],
      [9,12,11], [10,9,7], [8,9,7,9], [12,9]
    ];
    let nextHarp=6.3, phrase=0, position=0;
    let last = -1, nextLap=.33, nextCall=35, nextBell=2, lastBell=false;
    const target = (param, value, k) => param.setTargetAtTime(value,ctx.currentTime,k);
    function tick(t) {
      if(t>=last && t-last<.24 && t<1200) return;
      if(t===last) return;
      if(last>=0 && (t < last || t-last>4)) {
        // Seeking must not produce a flurry of missed notes.
        position=0; nextHarp=t+4.8; nextLap=t+.52; nextCall=t+40; nextBell=t+17; lastBell=t>=1182;
      }
      last=t;
      const day = 1 - fade((t-90)/230) + fade((t-905)/238);
      const chord = voicings[progression[Math.min(23,Math.floor(t/50))]];
      target(end.gain,fade((1200-t)/22),t>=1200?.028:.3);
      for (const {side,air,reeds,wind,water} of banks) {
        const breeze = Math.sin(t*.213+side) + .63*Math.sin(t*.453+side*.82);
        const surf = Math.cos(.731*t+side) + .7*Math.sin(t*1.24+side*.23);
        target(air.gain,.023 + .008*breeze,.52);
        target(reeds.gain,(.011+.0035*surf)*(.74+.26*day),.31);
        target(wind.frequency,466+97*breeze,.77);
        target(water.frequency,1850 + 234*surf + 356*day,.46);
      }
      for (let i=0;i<notes.length;i++) {
        const rank = chord.indexOf(i);
        const swell = 1 + .34*Math.cos(t*.221+i) + .20*Math.sin(t*.343+2*i);
        const v = rank<0 ? 0 : levels[rank]*swell*(.78+.22*day);
        const {level,o} = notes[i];
        target(level.gain,v,3.4+1.16*(i%3));
        target(o.detune,2.8*Math.sin(t*.167+i*.9),1);
      }
      if(t>=nextHarp && t<1170) {
        const motif = motifs[phrase];
        harp(tuning[motif[position]],(.008+.012*day)*(.86+.14*rand()),.53*Math.sin(t*.72));
        nextHarp=t+1.18+rand()*2.71;
        if(++position===motif.length) {
          position=0;
          phrase=(phrase+1)%motifs.length;
          nextHarp+=6+16*rand()+15*(1-day);
        }
      }
      if(t>=nextLap && t<1196) {lap(day); nextLap=t+1.76+rand()*2.42}
      if(t>=nextCall && day>.55 && t<1176) {call(); nextCall=t+54+rand()*84}
      if(t>=nextBell && t<1144) {
        const degree = t<5?9:chord[1+Math.floor(rand()*4)];
        bowl(tuning[degree]*(degree<7?2:1),.015+.0075*day,rand()*.68-.34);
        nextHarp=Math.max(nextHarp,t+4.2);
        nextBell=t+31+28*rand()+27*(1-day);
      }
      if(t>=1182 && t<1184 && !lastBell) {bowl(tuning[9],.022,0);lastBell=true}
    }
    return {gate,volume,tick};
  }

  class LakeAudio {
    constructor() {
      this.level = .6;
      this.ctx = null;
      this.scene = null;
      this.playing = false;
      this.sleep = 0;
    }
    async start() {
      if(this.ctx) return this.resume();
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return false;
      let ctx;
      try {
        ctx = this.ctx = new AC({latencyHint:'playback'});
        const ready = ctx.resume().then(()=>true,()=>false);
        const scene = this.scene = makeScene(ctx);
        this.playing = true;
        scene.tick(0);
        scene.volume.gain.value = this.level;
        scene.gate.gain.setTargetAtTime(1,ctx.currentTime,1.3);
        const active = await ready;
        if(!active && ctx===this.ctx) this.stop();
        return active && ctx===this.ctx && this.playing;
      } catch {
        if(ctx===this.ctx) this.stop();
        return false;
      }
    }
    setVolume(level) {
      if(!Number.isFinite(level)) return;
      this.level = clamp(level);
      if(this.scene) this.scene.volume.gain.setTargetAtTime(this.level,this.ctx.currentTime,.045);
    }
    tick(secondsElapsed) {
      if(this.playing && this.scene && Number.isFinite(secondsElapsed)) {
        this.scene.tick(Math.max(0,Math.min(1200,secondsElapsed)));
      }
    }
    pause() {
      if(!this.playing || !this.scene) return;
      this.playing = false;
      const ctx = this.ctx;
      this.scene.gate.gain.setTargetAtTime(0,ctx.currentTime,.052);
      this.sleep = setTimeout(()=>{
        if(!this.playing && ctx===this.ctx) ctx.suspend().catch(()=>{});
      },410);
    }
    async resume() {
      if(!this.ctx || !this.scene || this.ctx.state==='closed') {
        this.ctx=null; this.scene=null;
        return this.start();
      }
      clearTimeout(this.sleep);
      const ctx = this.ctx;
      this.playing = true;
      this.scene.gate.gain.setTargetAtTime(1,ctx.currentTime,.43);
      try { await ctx.resume(); return ctx===this.ctx && this.playing }
      catch { return false }
    }
    stop() {
      clearTimeout(this.sleep);
      this.playing=false;
      const ctx=this.ctx;
      if(!ctx) return;
      if(this.scene) this.scene.gate.gain.setTargetAtTime(0,ctx.currentTime,.094);
      this.ctx=null;
      this.scene=null;
      setTimeout(()=>ctx.close().catch(()=>{}),800);
    }
  }
  window.LakeAudio = LakeAudio;
})();

