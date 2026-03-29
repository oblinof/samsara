import React, { useState, useEffect, useRef, useCallback } from 'react';

const GEMATRIA_DICT: Record<string, { name: string, desc: string, apply: (p: any, w: number) => void }> = {
  'a': { name: 'Size', desc: 'Duración extendida', apply: (p, w) => p.duration *= (1 + 1.5 * w) },
  'b': { name: 'Density', desc: 'Granos cortos', apply: (p, w) => p.duration *= Math.max(0.1, 1 - 0.8 * w) },
  'c': { name: 'Overlap', desc: 'Superposición', apply: (p, w) => p.duration *= (1 + 0.5 * w) },
  'd': { name: 'Position', desc: 'Desplazamiento', apply: (p, w) => p.startOffset += 0.1 * w },
  'e': { name: 'Scan', desc: 'Escaneo rápido', apply: (p, w) => p.startOffset += Math.random() * 0.2 * w },
  'f': { name: 'Direction', desc: 'Filtro Inverso', apply: (p, w) => { if (w > 0.05) p.filter = { type: 'highpass', freq: 2000 * w } } },
  'g': { name: 'Pitch', desc: 'Transposición aguda', apply: (p, w) => p.playbackRate *= (1 + 0.5 * w) },
  'h': { name: 'Pitch Jitter', desc: 'Pitch aleatorio', apply: (p, w) => p.playbackRate *= (1 + (Math.random() - 0.5) * w) },
  'i': { name: 'Spray', desc: 'Jitter de posición', apply: (p, w) => p.startOffset += (Math.random() - 0.5) * 0.5 * w },
  'j': { name: 'Pan Spray', desc: 'Paneo aleatorio', apply: (p, w) => p.pan += (Math.random() * 2 - 1) * w },
  'k': { name: 'Density Jitter', desc: 'Timing aleatorio', apply: (p, w) => p.time += (Math.random() * 0.05 * w) },
  'l': { name: 'Size Jitter', desc: 'Tamaño aleatorio', apply: (p, w) => p.duration *= (1 + (Math.random() - 0.5) * w) },
  'm': { name: 'Volume Jitter', desc: 'Volumen aleatorio', apply: (p, w) => p.gain *= (1 + (Math.random() - 0.5) * 0.5 * w) },
  'n': { name: 'Attack', desc: 'Ataque lento', apply: (p, w) => p.attack += p.duration * 0.8 * w },
  'o': { name: 'Decay', desc: 'Decaimiento largo', apply: (p, w) => p.decay += p.duration * 0.8 * w },
  'p': { name: 'Shape', desc: 'Ventana cuadrada', apply: (p, w) => { p.attack *= (1 - 0.9 * w); p.decay *= (1 - 0.9 * w); } },
  'q': { name: 'Curve', desc: 'Asimetría', apply: (p, w) => { p.attack += p.duration * 0.9 * w; p.decay *= (1 - 0.9 * w); } },
  'r': { name: 'Speed', desc: 'Velocidad interna lenta', apply: (p, w) => p.playbackRate *= Math.max(0.1, 1 - 0.5 * w) },
  's': { name: 'Freeze', desc: 'Congelar posición', apply: (p, w) => p.startOffset = p.startOffset * (1 - w) + 0.5 * w },
  't': { name: 'Loop', desc: 'Loop extendido', apply: (p, w) => p.duration *= (1 + 2 * w) },
  'u': { name: 'Rev Prob', desc: 'Filtro paso bajo', apply: (p, w) => { if (w > 0.05) p.filter = { type: 'lowpass', freq: Math.max(200, 20000 - 19600 * w) } } },
  'v': { name: 'Pan', desc: 'Paneo extremo', apply: (p, w) => p.pan = p.pan * (1 - w) + (Math.random() > 0.5 ? 1 : -1) * w },
  'w': { name: 'Spread', desc: 'Ancho estéreo', apply: (p, w) => p.pan += (Math.random() * 2 - 1) * 0.8 * w },
  'x': { name: 'Output Gain', desc: 'Saturación', apply: (p, w) => p.gain *= (1 + w) },
  'y': { name: 'Key Track', desc: 'Seguimiento', apply: (p, w) => p.playbackRate *= (1 + 0.2 * w) },
  'z': { name: 'Filter', desc: 'Filtro resonante', apply: (p, w) => { if (w > 0.05) p.filter = { type: 'bandpass', freq: 1000 + Math.random() * 2000 * w } } },
};

const GematriaDisplay = React.memo(({ text }: { text: string }) => {
  const cleanText = text.toLowerCase().replace(/[^a-z]/g, '');
  if (cleanText.length === 0) return null;

  const counts: Record<string, number> = {};
  for (const char of cleanText) {
    counts[char] = (counts[char] || 0) + 1;
  }

  const uniqueChars = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);

  return (
    <div className="mt-2 flex flex-wrap gap-1 max-h-16 overflow-y-auto pointer-events-auto">
      {uniqueChars.map(c => {
        const g = GEMATRIA_DICT[c];
        if (!g) return null;
        const weight = counts[c] / cleanText.length;
        const intensity = Math.round(weight * 100);
        return (
          <div key={c} className="text-[8px] border border-white/20 px-1 py-0.5 bg-white/5 text-white/60 flex items-center gap-1" title={g.desc}>
            <span className="text-white font-bold uppercase">{c}</span>
            <span>{g.name}</span>
            <div className="w-8 h-1 bg-black border border-white/20 ml-1">
              <div className="h-full bg-white/60" style={{ width: `${intensity}%` }} />
            </div>
            <span className="text-[7px] opacity-50">{intensity}%</span>
          </div>
        );
      })}
    </div>
  );
});

// --- Motor de Audio Granular Avanzado ---
class GranularSamsaraEngine {
  ctx: any;
  masterBus: any;
  limiter: any;
  bpm: number;
  currentStep: number;
  nextNoteTime: number;
  isPlaying: boolean;
  channels: any;
  timerID: any;
  duckingBus: any;
  kickSidechain: number = 0.5;
  kickDistortion: number = 0.0;
  recorderNode: any;
  audioChunks: Float32Array[][] = [[], []];
  isRecording: boolean = false;

  createReverbIR(ctx: AudioContext, duration: number, decay: number) {
    const length = ctx.sampleRate * duration;
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);
    for (let i = 0; i < length; i++) {
      left[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      right[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
    }
    return impulse;
  }

  constructor() {
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    this.ctx = new AudioContext();
    
    this.masterBus = this.ctx.createGain();
    this.masterBus.gain.value = 1.0;
    
    this.duckingBus = this.ctx.createGain();
    this.duckingBus.connect(this.masterBus);

    this.kickSidechain = 0.5;
    this.kickDistortion = 0.0;
    
    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.setValueAtTime(-1, this.ctx.currentTime);
    this.limiter.knee.setValueAtTime(5, this.ctx.currentTime);
    this.limiter.ratio.setValueAtTime(15, this.ctx.currentTime);
    this.limiter.attack.setValueAtTime(0.005, this.ctx.currentTime);
    this.limiter.release.setValueAtTime(0.1, this.ctx.currentTime);
    
    this.masterBus.connect(this.limiter);
    
    this.recorderNode = this.ctx.createScriptProcessor(4096, 2, 2);
    this.limiter.connect(this.recorderNode);
    this.recorderNode.connect(this.ctx.destination);
    
    this.audioChunks = [[], []];
    this.isRecording = false;
    
    this.recorderNode.onaudioprocess = (e: any) => {
      const inputL = e.inputBuffer.getChannelData(0);
      const inputR = e.inputBuffer.getChannelData(1);
      const outputL = e.outputBuffer.getChannelData(0);
      const outputR = e.outputBuffer.getChannelData(1);

      // Pasar el audio a la salida para que se siga escuchando
      outputL.set(inputL);
      outputR.set(inputR);

      if (this.isRecording) {
        this.audioChunks[0].push(new Float32Array(inputL));
        this.audioChunks[1].push(new Float32Array(inputR));
      }
    };

    this.bpm = 90;
    this.currentStep = 0;
    this.nextNoteTime = 0;
    this.isPlaying = false;
    
    this.channels = {};
    const ids = ['ritmo', 'bajo', 'melodia', 'fx', 'synth_kick', 'synth_bass'];
    const reverbIR = this.createReverbIR(this.ctx, 3.0, 5.0);

    ids.forEach(id => {
      const input = this.ctx.createGain();
      const delay = this.ctx.createDelay(2.0);
      const delayFeedback = this.ctx.createGain();
      const delayWet = this.ctx.createGain();
      const reverb = this.ctx.createConvolver();
      const reverbWet = this.ctx.createGain();
      const dry = this.ctx.createGain();
      const gain = this.ctx.createGain();

      reverb.buffer = reverbIR;

      input.connect(dry);
      input.connect(delay);
      delay.connect(delayFeedback);
      delayFeedback.connect(delay);
      delay.connect(delayWet);
      input.connect(reverb);
      reverb.connect(reverbWet);

      const targetBus = id === 'synth_kick' ? this.masterBus : this.duckingBus;

      dry.connect(gain);
      delayWet.connect(gain);
      reverbWet.connect(gain);
      gain.connect(targetBus);

      delay.delayTime.value = (60 / this.bpm) * 0.75;
      delayFeedback.gain.value = 0.4;
      delayWet.gain.value = 0.5 * 0.8;
      reverbWet.gain.value = 0.5 * 1.0;
      dry.gain.value = 1 - (0.5 * 0.3 + 0.5 * 0.3);
      gain.gain.value = 0.8;

      this.channels[id] = {
        type: id.startsWith('synth') ? 'synth' : 'sampler',
        text: "", pool: [], chaos: { x: 0.5, y: 0.5 }, activePattern: [], buffer: null,
        steps: 16, direction: 1,
        input, delay, delayFeedback, delayWet, reverb, reverbWet, dry, gain
      };
    });
  }

  distortionCurves: { [key: number]: Float32Array } = {};

  makeDistortionCurve(amount: number) {
    const roundedAmount = Math.round(amount);
    if (this.distortionCurves[roundedAmount]) return this.distortionCurves[roundedAmount];
    const k = typeof roundedAmount === 'number' ? roundedAmount : 50;
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < n_samples; ++i) {
      const x = i * 2 / n_samples - 1;
      curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
    }
    this.distortionCurves[roundedAmount] = curve;
    return curve;
  }

  setMasterVolume(val: any) {
    this.masterBus.gain.value = val;
  }

  setChannelVolume(id: any, val: any) {
    this.channels[id].gain.gain.value = val;
  }

  setChannelSteps(id: any, val: any) {
    this.channels[id].steps = val;
    this.permutePatterns();
  }

  setChannelDirection(id: any, val: any) {
    this.channels[id].direction = val;
  }

  setBPM(val: any) {
    this.bpm = Math.max(1, Math.min(999, val));
    const delayTime = (60 / this.bpm) * 0.75;
    Object.values(this.channels).forEach((ch: any) => {
      if (ch.delay) {
        ch.delay.delayTime.setTargetAtTime(delayTime, this.ctx.currentTime, 0.1);
      }
    });
  }

  async loadSample(id, file) {
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    this.channels[id].buffer = audioBuffer;
  }

  updateChannel(id, text) {
    this.channels[id].text = text;
    this.channels[id].cleanText = text.toLowerCase().replace(/[^a-z]/g, '');
    this.channels[id].pool = text.replace(/\s+/g, '').split('');
    this.permutePatterns();
  }

  setChaos(id: any, x: any, y: any) {
    const ch = this.channels[id];
    ch.chaos = { x, y };
    
    const bl = (1 - x) * (1 - y);
    const br = x * (1 - y);
    const tl = (1 - x) * y;
    const tr = x * y;

    let delayAmt = 0;
    let reverbAmt = 0;
    let dryAmt = 1;

    if (id === 'ritmo') {
      delayAmt = tr * 0.8;
      dryAmt = bl + br + tl;
    } else if (id === 'bajo') {
      // Delay and Reverb mapped to X and Y for "paneos locos a traves del delay reverb"
      delayAmt = x * 0.9;
      reverbAmt = y * 0.9;
      dryAmt = 0.8;
    } else if (id === 'melodia') {
      delayAmt = br * 0.8;
      reverbAmt = (tl + tr) * 0.8;
      dryAmt = bl;
    } else if (id === 'fx') {
      reverbAmt = (tl + tr) * 0.8;
      dryAmt = bl + br;
    } else if (id === 'synth_kick') {
      delayAmt = 0;
      reverbAmt = tr * 0.2;
      dryAmt = 1;
    } else if (id === 'synth_bass') {
      delayAmt = tr * 0.4;
      reverbAmt = tr * 0.2;
      dryAmt = 1;
    }

    ch.delayWet.gain.setTargetAtTime(delayAmt, this.ctx.currentTime, 0.05);
    ch.reverbWet.gain.setTargetAtTime(reverbAmt, this.ctx.currentTime, 0.05);
    ch.dry.gain.setTargetAtTime(dryAmt, this.ctx.currentTime, 0.05);
  }

  permutePatterns() {
    const ids = ['ritmo', 'bajo', 'melodia', 'fx', 'synth_kick', 'synth_bass'];
    ids.forEach(id => {
      const ch = this.channels[id];
      if (ch.pool.length === 0) return;
      const len = ch.pool.length;
      const offset = Math.floor(ch.chaos.x * len) + Math.floor(this.currentStep / ch.steps);
      const stride = Math.floor(ch.chaos.y * 5) + 1;
      
      let newPattern = [];
      for (let i = 0; i < ch.steps; i++) {
        newPattern.push(ch.pool[(offset + i * stride) % len]);
      }
      ch.activePattern = newPattern;
    });
  }

  playGrain(id: string, char: string, time: number, duration: number, playbackRate = 1.0, isPercussive = false) {
    const ch = this.channels[id];
    if (!ch.buffer) return;

    const charCode = char.toLowerCase().charCodeAt(0) || 0;
    
    const x = ch.chaos.x;
    const y = ch.chaos.y;
    const bl = (1 - x) * (1 - y);
    const br = x * (1 - y);
    const tl = (1 - x) * y;
    const tr = x * y;

    let params = {
      time: time,
      duration: duration,
      playbackRate: playbackRate * (1 + (y - 0.5) * 0.5),
      startOffset: ((charCode % 100) / 100) * ch.buffer.duration,
      pan: (Math.random() * 2 - 1) * x,
      gain: 1.0,
      attack: isPercussive ? 0.005 : duration / 2,
      decay: isPercussive ? duration : duration / 2,
      filter: null as any
    };

    if (id === 'ritmo') {
      if (tl > 0.1) params.filter = { type: 'highpass', freq: 500 + tl * 3000 };
      if (br > 0.1) params.gain *= (1 + br * 2);
    } else if (id === 'bajo') {
      // NO DOWNPITCH. Force playbackRate to 1.0 (original pitch)
      params.playbackRate = 1.0; 
      
      // Make it louder
      params.gain *= 2.5;
      
      // Gate Arpeggiator: Slices the buffer sequentially
      const numSlices = 32;
      const sequenceIndex = (charCode + Math.floor(time * 16)) % numSlices;
      params.startOffset = (sequenceIndex / numSlices) * ch.buffer.duration;

      // Crazy Panning base
      const panLFO = Math.sin(time * (10 + x * 40)); 
      params.pan = panLFO * (0.5 + x * 0.5);

      // Effects based on corners (focused on Gate Arp and stereo width)
      if (bl > 0.1) { 
        params.pan = (Math.random() > 0.5 ? 1 : -1) * bl; // Hard random panning
      }
      if (br > 0.1) { 
        params.duration *= 0.5; // Tighter cuts
      }
      if (tl > 0.1) {
        params.duration *= 0.2; // Ultra staccato cuts
        params.pan = Math.cos(time * 50) * tl; // Ultra fast pan
      }
      if (tr > 0.1) {
        params.filter = { type: 'highpass', freq: 500 + tr * 4000 };
        params.duration *= 1.5; // Legato smear
      }
    } else if (id === 'melodia') {
      if (tr > 0.1) params.playbackRate *= (1 + tr);
    } else if (id === 'fx') {
      if (bl > 0.1) params.filter = { type: 'lowpass', freq: 2000 - bl * 1500 };
      if (br > 0.1) params.filter = { type: 'highpass', freq: 1000 + br * 4000 };
      if (tr > 0.1) { params.startOffset += Math.random() * tr; params.duration *= (0.1 + Math.random() * 0.9); }
    }

    const g = GEMATRIA_DICT[char.toLowerCase()];
    if (g) {
      const cleanText = ch.cleanText || '';
      let count = 0;
      for (const c of cleanText) {
        if (c === char.toLowerCase()) count++;
      }
      const weight = cleanText.length > 0 ? count / cleanText.length : 0;
      g.apply(params, weight);
    }

    let scatterMultiplier = 1;
    if (id === 'fx') {
      const wTR = ch.chaos.x * ch.chaos.y;
      scatterMultiplier = 1 + wTR * 5;
    }

    const jitter = (Math.random() - 0.5) * ch.chaos.x * 0.2 * scatterMultiplier;
    params.pan = params.pan * scatterMultiplier;
    params.startOffset = Math.max(0, Math.min(ch.buffer.duration - params.duration, params.startOffset + jitter));

    const source = this.ctx.createBufferSource();
    source.buffer = ch.buffer;
    source.playbackRate.value = Math.max(0.1, params.playbackRate);

    const env = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan)), params.time);

    const peakGain = Math.max(0.001, params.gain * (isPercussive ? 0.3 : 0.15));
    env.gain.setValueAtTime(0.001, params.time);
    env.gain.linearRampToValueAtTime(peakGain, params.time + params.attack);
    env.gain.exponentialRampToValueAtTime(0.001, params.time + params.attack + params.decay);

    let lastNode: any = source;

    if (params.filter) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = params.filter.type;
      filter.frequency.value = Math.max(10, Math.min(20000, params.filter.freq));
      filter.Q.value = 2;
      lastNode.connect(filter);
      lastNode = filter;
    }

    lastNode.connect(env);
    env.connect(panner);
    panner.connect(ch.input);

    source.start(params.time, params.startOffset, params.duration);
    source.stop(params.time + params.duration + 0.1);
  }

  playSynth(id: string, char: string, time: number, duration: number, playbackRate = 1.0) {
    const ch = this.channels[id];
    const charCode = char.toLowerCase().charCodeAt(0) || 0;
    
    const x = ch.chaos.x;
    const y = ch.chaos.y;
    const bl = (1 - x) * (1 - y);
    const br = x * (1 - y);
    const tl = (1 - x) * y;
    const tr = x * y;

    let params = {
      time: time,
      duration: duration,
      playbackRate: playbackRate * (1 + (y - 0.5) * 0.5),
      pan: (Math.random() * 2 - 1) * x,
      startOffset: 0,
      gain: 1.0,
      attack: 0.01,
      decay: duration,
      filter: null as any
    };

    const g = GEMATRIA_DICT[char.toLowerCase()];
    if (g) {
      const cleanText = ch.cleanText || '';
      let count = 0;
      for (const c of cleanText) {
        if (c === char.toLowerCase()) count++;
      }
      const weight = cleanText.length > 0 ? count / cleanText.length : 0;
      g.apply(params, weight);
    }

    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, params.pan)), params.time);

    let lastNode: any = osc;

    if (id === 'synth_kick') {
      osc.type = 'sine';
      const startFreq = 150 + (tl * 300) + (tr * 800);
      const endFreq = 40 - (bl * 10);
      const dropTime = 0.05 + (bl * 0.1) - (tl * 0.03) - (tr * 0.04);
      
      osc.frequency.setValueAtTime(startFreq, params.time);
      osc.frequency.exponentialRampToValueAtTime(Math.max(10, endFreq), params.time + Math.max(0.01, dropTime));
      
      params.decay = 0.1 + (bl * 0.4);
      
      if (br > 0.1 || this.kickDistortion > 0) {
         const dist = this.ctx.createWaveShaper();
         const distAmount = (br * 100) + (this.kickDistortion * 100);
         dist.curve = this.makeDistortionCurve(distAmount);
         dist.oversample = '4x';
         lastNode.connect(dist);
         lastNode = dist;
      }

      if (this.kickSidechain > 0) {
        const duckAmount = Math.max(0.01, 1 - this.kickSidechain);
        this.duckingBus.gain.cancelScheduledValues(params.time);
        this.duckingBus.gain.setValueAtTime(this.duckingBus.gain.value, params.time);
        this.duckingBus.gain.linearRampToValueAtTime(duckAmount, params.time + 0.02);
        this.duckingBus.gain.exponentialRampToValueAtTime(1.0, params.time + 0.3);
      }
    } else if (id === 'synth_bass') {
      osc.type = br > 0.5 ? 'sawtooth' : (bl > 0.5 ? 'sine' : 'square');
      
      const scale = [32.7, 36.7, 41.2, 49.0, 55.0, 65.4, 73.4];
      let baseFreq = scale[charCode % scale.length] * params.playbackRate;
      if (bl > 0.3) baseFreq *= 0.5;
      
      osc.frequency.setValueAtTime(baseFreq, params.time);
      
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      
      const cutoff = baseFreq + (br * 4000) + (tl * 2000);
      filter.frequency.setValueAtTime(Math.max(10, Math.min(20000, cutoff)), params.time);
      filter.Q.value = (br * 10) + (tl * 2);
      
      if (tr > 0.1) {
         const lfo = this.ctx.createOscillator();
         lfo.type = 'sine';
         lfo.frequency.value = 2 + (tr * 12);
         const lfoGain = this.ctx.createGain();
         lfoGain.gain.value = cutoff * 0.8;
         lfo.connect(lfoGain);
         lfoGain.connect(filter.frequency);
         lfo.start(params.time);
         lfo.stop(params.time + params.duration);
      } else if (tl > 0.1 || br > 0.1) {
         filter.frequency.exponentialRampToValueAtTime(baseFreq, params.time + 0.1 + (br * 0.2));
      }
      
      lastNode.connect(filter);
      lastNode = filter;
    }

    const peakGain = Math.max(0.001, params.gain * 0.25);
    env.gain.setValueAtTime(0.001, params.time);
    env.gain.linearRampToValueAtTime(peakGain, params.time + params.attack);
    env.gain.exponentialRampToValueAtTime(0.001, params.time + params.attack + params.decay);

    lastNode.connect(env);
    env.connect(panner);
    panner.connect(ch.input);

    osc.start(params.time);
    osc.stop(params.time + params.attack + params.decay + 0.1);
  }

  scheduler() {
    while (this.nextNoteTime < this.ctx.currentTime + 0.1) {
      if (this.currentStep % 64 === 0) this.permutePatterns();
      this.processStep(this.currentStep, this.nextNoteTime);
      const secondsPerBeat = 60 / this.bpm;
      const secondsPerStep = secondsPerBeat / 4;
      this.nextNoteTime += secondsPerStep;
      this.currentStep++;
    }
    this.timerID = setTimeout(() => this.scheduler(), 25);
  }

  processStep(step: any, time: any) {
    const ids = ['ritmo', 'bajo', 'melodia', 'fx', 'synth_kick', 'synth_bass'];
    ids.forEach(id => {
      const ch = this.channels[id];
      if (!ch.activePattern.length) return;
      
      let currentStepIndex = step % ch.steps;
      if (ch.direction === -1) {
        currentStepIndex = (ch.steps - 1) - currentStepIndex;
      } else if (ch.direction === 2) {
        currentStepIndex = Math.floor(Math.random() * ch.steps);
      }

      const char = ch.activePattern[currentStepIndex];
      if (!char) return;

      if (id === 'ritmo') {
        const isAcento = /[aeiouAEIOU0-9]/.test(char);
        if (isAcento || Math.random() < ch.chaos.x) {
          this.playGrain(id, char, time, 0.05 + (ch.chaos.y * 0.1), isAcento ? 0.8 : 1.5, true);
        }
      } else if (id === 'bajo') {
        // Gate Speed controlled by X axis
        const speed = ch.chaos.x > 0.8 ? 1 : (ch.chaos.x > 0.4 ? 2 : 4);
        if (step % speed === 0) {
          // Gate Time controlled by Y axis
          const gateTime = 0.05 + (ch.chaos.y * 0.3);
          this.playGrain(id, char, time, gateTime, 1.0, false);
        }
      } else if (id === 'melodia') {
        if (Math.random() < 0.3 + (ch.chaos.y * 0.4)) {
          this.playGrain(id, char, time, 0.15, 1.0 + ch.chaos.x, false);
        }
      } else if (id === 'fx') {
        if (Math.random() < ch.chaos.x) {
          this.playGrain(id, char, time, 0.1, 0.2 + (Math.random() * 4), false);
        }
      } else if (id === 'synth_kick') {
        const isAcento = /[aeiouAEIOU0-9]/.test(char);
        if (isAcento || step % 4 === 0) {
          this.playSynth(id, char, time, 0.25, 1.0);
        }
      } else if (id === 'synth_bass') {
        if (Math.random() < 0.8) {
          this.playSynth(id, char, time, 0.15, 1.0);
        }
      }
    });
  }

  startRecording() {
    this.audioChunks = [[], []];
    this.isRecording = true;
  }

  stopRecording() {
    this.isRecording = false;
    const blob = this.exportWAV();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = `samsara_rec_${new Date().getTime()}.wav`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    }, 100);
  }

  exportWAV() {
    const leftChunks = this.audioChunks[0];
    const rightChunks = this.audioChunks[1];
    let totalLength = 0;
    for (let i = 0; i < leftChunks.length; i++) totalLength += leftChunks[i].length;

    const left = new Float32Array(totalLength);
    const right = new Float32Array(totalLength);
    let offset = 0;
    for (let i = 0; i < leftChunks.length; i++) {
      left.set(leftChunks[i], offset);
      right.set(rightChunks[i], offset);
      offset += leftChunks[i].length;
    }

    const interleaved = new Float32Array(totalLength * 2);
    for (let i = 0; i < totalLength; i++) {
      interleaved[i * 2] = left[i];
      interleaved[i * 2 + 1] = right[i];
    }

    const buffer = new ArrayBuffer(44 + interleaved.length * 2);
    const view = new DataView(buffer);

    const writeString = (view: DataView, offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + interleaved.length * 2, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 2, true);
    view.setUint32(24, this.ctx.sampleRate, true);
    view.setUint32(28, this.ctx.sampleRate * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    writeString(view, 36, 'data');
    view.setUint32(40, interleaved.length * 2, true);

    let p = 44;
    for (let i = 0; i < interleaved.length; i++) {
      let s = Math.max(-1, Math.min(1, interleaved[i]));
      view.setInt16(p, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
      p += 2;
    }

    return new Blob([view], { type: 'audio/wav' });
  }

  start() {
    if (this.isPlaying) return;
    this.ctx.resume();
    this.isPlaying = true;
    this.nextNoteTime = this.ctx.currentTime;
    this.scheduler();
  }
}

const PAD_LABELS: any = {
  ritmo: { bl: 'DRY', br: 'DISTORT', tl: 'HIPASS', tr: 'DELAY' },
  bajo: { bl: 'CHOP', br: 'STUTTER', tl: 'ECHO', tr: 'SPACE' },
  melodia: { bl: 'DRY', br: 'ECHO', tl: 'REVERB', tr: 'SHIMMER' },
  fx: { bl: 'LOPASS', br: 'HIPASS', tl: 'REVERB', tr: 'SCATTER' },
  synth_kick: { bl: 'DEEP', br: 'DISTORT', tl: 'PUNCH', tr: 'CLICK' },
  synth_bass: { bl: 'SUB', br: 'ACID', tl: 'PLUCK', tr: 'WOBBLE' }
};

const TactilePad = React.memo(({ id, engineRef }: { id: string, engineRef: any }) => {
  const padRef = useRef(null);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 });
  const [isDragging, setIsDragging] = useState(false);
  const labels = PAD_LABELS[id];

  const handleMove = useCallback((clientX, clientY) => {
    if (!padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    let x = (clientX - rect.left) / rect.width;
    let y = 1 - ((clientY - rect.top) / rect.height);
    x = Math.max(0, Math.min(1, x));
    y = Math.max(0, Math.min(1, y));
    setPos({ x, y });
    if (engineRef.current) engineRef.current.setChaos(id, x, y);
  }, [id, engineRef]);

  const onStart = (e) => { setIsDragging(true); const t = e.touches ? e.touches[0] : e; handleMove(t.clientX, t.clientY); };
  const onMove = (e) => { if (isDragging) { const t = e.touches ? e.touches[0] : e; handleMove(t.clientX, t.clientY); } };

  useEffect(() => {
    const stop = () => setIsDragging(false);
    window.addEventListener('mouseup', stop);
    window.addEventListener('touchend', stop);
    return () => { window.removeEventListener('mouseup', stop); window.removeEventListener('touchend', stop); };
  }, []);

  return (
    <div className="absolute top-2 right-2 w-24 h-24 border border-white/20 bg-black/60 backdrop-blur-md cursor-crosshair z-30"
         ref={padRef} onMouseDown={onStart} onMouseMove={onMove} onTouchStart={onStart} onTouchMove={onMove}>
      <div className="absolute inset-0 grid grid-cols-4 grid-rows-4 opacity-10 pointer-events-none">
        {Array(16).fill(0).map((_, i) => <div key={i} className="border-[0.5px] border-white" />)}
      </div>
      <div className="absolute bottom-0 left-1 text-[6px] text-white/50 pointer-events-none mb-0.5 font-bold tracking-widest">{labels.bl}</div>
      <div className="absolute bottom-0 right-1 text-[6px] text-white/50 pointer-events-none mb-0.5 font-bold tracking-widest">{labels.br}</div>
      <div className="absolute top-1 left-1 text-[6px] text-white/50 pointer-events-none font-bold tracking-widest">{labels.tl}</div>
      <div className="absolute top-1 right-1 text-[6px] text-white/50 pointer-events-none font-bold tracking-widest">{labels.tr}</div>
      <div className="absolute w-2 h-2 bg-white rounded-full -ml-1 -mb-1 shadow-[0_0_15px_white]" 
           style={{ left: `${pos.x * 100}%`, bottom: `${pos.y * 100}%` }} />
    </div>
  );
});

const SamsaraVisual = React.memo(({ activePattern, id, steps, direction, engineRef }: any) => {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let frame;
    let lastDrawnStep = -1;
    let lastChaosX = -1;
    let lastChaosY = -1;
    
    const render = () => {
      frame = requestAnimationFrame(render);
      
      const step = engineRef.current ? engineRef.current.currentStep : 0;
      const chaosX = engineRef.current ? engineRef.current.channels[id].chaos.x : 0.5;
      const chaosY = engineRef.current ? engineRef.current.channels[id].chaos.y : 0.5;

      if (step === lastDrawnStep && chaosX === lastChaosX && chaosY === lastChaosY) return;
      lastDrawnStep = step;
      lastChaosX = chaosX;
      lastChaosY = chaosY;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = 'rgba(0,0,0,0.1)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const radius = 50 + (chaosX * 30);

      ctx.beginPath();
      ctx.strokeStyle = `rgba(255,255,255,${0.05 + chaosY * 0.15})`;
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      let currentStepIndex = step % steps;
      if (direction === -1) {
        currentStepIndex = (steps - 1) - currentStepIndex;
      } else if (direction === 2) {
        currentStepIndex = (step * 7) % steps; 
      }

      activePattern.forEach((char, i) => {
        const angle = (i / steps) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;
        
        ctx.fillStyle = (currentStepIndex === i) ? 'white' : 'rgba(255,255,255,0.2)';
        ctx.font = `${10 + chaosY * 8}px monospace`;
        ctx.fillText(char, x - 5, y + 5);
        
        if (currentStepIndex === i) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(x, y);
          ctx.strokeStyle = 'rgba(255,255,255,0.3)';
          ctx.stroke();
        }
      });
    };
    render();
    return () => cancelAnimationFrame(frame);
  }, [activePattern, id, steps, direction, engineRef]);
  return <canvas ref={canvasRef} width={300} height={300} className="absolute inset-0 w-full h-full opacity-30 pointer-events-none" />;
});

const ChannelStepIndicator = React.memo(({ engineRef, id, steps, direction }: any) => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      if (engineRef.current) setStep(engineRef.current.currentStep);
    }, 50);
    return () => clearInterval(interval);
  }, [engineRef]);

  return (
    <div className="h-1 bg-white/5 flex gap-[1px]">
      {Array.from({length: steps}).map((_, i) => {
        let currentStepIndex = step % steps;
        if (direction === -1) currentStepIndex = (steps - 1) - currentStepIndex;
        const isActive = direction === 2 ? false : currentStepIndex === i;
        return (
          <div key={i} className={`flex-grow h-full transition-colors duration-100 ${isActive ? 'bg-white' : 'bg-transparent'}`} />
        )
      })}
    </div>
  );
});

const MasterStepIndicator = React.memo(({ engineRef }: any) => {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      if (engineRef.current) setStep(engineRef.current.currentStep);
    }, 50);
    return () => clearInterval(interval);
  }, [engineRef]);

  return (
    <div className="flex gap-1">
      {Array(8).fill(0).map((_, i) => (
        <div key={i} className={`w-3 h-1 ${Math.floor(step / 2) % 8 === i ? 'bg-white' : 'bg-white/10'}`} />
      ))}
    </div>
  );
});

export default function App() {
  const [started, setStarted] = useState(false);
  const [data, setData] = useState({ ritmo: "", bajo: "", melodia: "", fx: "", synth_kick: "", synth_bass: "" });
  const [hasBuffer, setHasBuffer] = useState({ ritmo: false, bajo: false, melodia: false, fx: false, synth_kick: true, synth_bass: true });
  const [bpm, setBpm] = useState(90);
  const [masterVolume, setMasterVolume] = useState(1.5);
  const [kickSidechain, setKickSidechain] = useState(0.5);
  const [kickDistortion, setKickDistortion] = useState(0.0);
  const [volumes, setVolumes] = useState({ ritmo: 0.8, bajo: 0.8, melodia: 0.8, fx: 0.8, synth_kick: 0.8, synth_bass: 0.8 });
  const [stepsConfig, setStepsConfig] = useState({ ritmo: 16, bajo: 16, melodia: 16, fx: 16, synth_kick: 16, synth_bass: 16 });
  const [directions, setDirections] = useState({ ritmo: 1, bajo: 1, melodia: 1, fx: 1, synth_kick: 1, synth_bass: 1 });
  const engine = useRef(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const recordingInterval = useRef<any>(null);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  useEffect(() => {
    if (engine.current) {
      engine.current.kickSidechain = kickSidechain;
      engine.current.kickDistortion = kickDistortion;
    }
  }, [kickSidechain, kickDistortion]);

  const toggleRecording = () => {
    if (!engine.current) return;
    if (isRecording) {
      engine.current.stopRecording();
      setIsRecording(false);
      if (recordingInterval.current) clearInterval(recordingInterval.current);
      setRecordingTime(0);
    } else {
      engine.current.startRecording();
      setIsRecording(true);
      setRecordingTime(0);
      recordingInterval.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    }
  };

  const start = () => {
    engine.current = new GranularSamsaraEngine();
    engine.current.setBPM(bpm);
    engine.current.setMasterVolume(masterVolume);
    engine.current.kickSidechain = kickSidechain;
    engine.current.kickDistortion = kickDistortion;
    Object.keys(volumes).forEach(id => engine.current.setChannelVolume(id, volumes[id]));
    Object.keys(stepsConfig).forEach(id => engine.current.setChannelSteps(id, stepsConfig[id]));
    Object.keys(directions).forEach(id => engine.current.setChannelDirection(id, directions[id]));
    engine.current.start();
    setStarted(true);
  };

  const handleBpmChange = (newBpm) => {
    const val = Math.max(1, Math.min(999, parseInt(newBpm) || 1));
    setBpm(val);
    if (engine.current) engine.current.setBPM(val);
  };

  const handleMasterVolumeChange = (val) => {
    const v = parseFloat(val);
    setMasterVolume(v);
    if (engine.current) engine.current.setMasterVolume(v);
  };

  const handleVolumeChange = (id, val) => {
    const v = parseFloat(val);
    setVolumes(prev => ({ ...prev, [id]: v }));
    if (engine.current) engine.current.setChannelVolume(id, v);
  };

  const handleStepsChange = (id, val) => {
    const v = Math.max(1, parseInt(val) || 1);
    setStepsConfig(prev => ({ ...prev, [id]: v }));
    if (engine.current) engine.current.setChannelSteps(id, v);
  };

  const handleDirectionChange = (id, val) => {
    const v = parseInt(val);
    setDirections(prev => ({ ...prev, [id]: v }));
    if (engine.current) engine.current.setChannelDirection(id, v);
  };

  const handleFileUpload = async (id, e) => {
    const file = e.target.files[0];
    if (file && engine.current) {
      await engine.current.loadSample(id, file);
      setHasBuffer(prev => ({ ...prev, [id]: true }));
    }
  };

  const handleInput = (id, val) => {
    setData(prev => ({ ...prev, [id]: val }));
    if (engine.current) engine.current.updateChannel(id, val);
  };

  if (!started) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center font-mono p-10 text-center" onClick={start}>
        <div className="border-4 border-white p-12 cursor-pointer hover:bg-white hover:text-black transition-all group max-w-2xl">
          <h1 className="text-7xl font-black tracking-tighter mb-4">SAMSARA V2</h1>
          <p className="tracking-[0.5em] text-xs opacity-50 uppercase mb-8">Granular Engine • Pro Sample Loading</p>
          <div className="flex flex-col items-center">
             <span className="text-[10px] mb-2 opacity-70">SET MASTER BPM</span>
             <input 
               type="number" 
               className="bg-transparent border-b-2 border-white text-5xl text-center w-32 outline-none font-black"
               value={bpm}
               onChange={(e) => setBpm(e.target.value)}
               onClick={(e) => e.stopPropagation()}
             />
          </div>
          <p className="mt-12 animate-pulse text-sm group-hover:invert">CLICK PARA ENTRAR EN LA MATRIZ</p>
        </div>
      </div>
    );
  }

  const channels = [
    { id: 'ritmo', label: 'RITMO GRANULAR', color: 'border-red-500', type: 'sampler' },
    { id: 'bajo', label: 'GATE ARP', color: 'border-blue-500', type: 'sampler' },
    { id: 'melodia', label: 'NUBE MELÓDICA', color: 'border-green-500', type: 'sampler' },
    { id: 'fx', label: 'GLITCH ESPACIAL', color: 'border-yellow-500', type: 'sampler' },
    { id: 'synth_kick', label: 'SYNTH KICK', color: 'border-orange-500', type: 'synth' },
    { id: 'synth_bass', label: 'SYNTH BASS', color: 'border-purple-500', type: 'synth' }
  ];

  return (
    <div className="h-screen bg-black text-white font-mono flex flex-col p-2 overflow-hidden">
      {/* Contenedor Principal de Cuadrantes */}
      <div className="flex-grow grid grid-cols-3 grid-rows-2 gap-2 mb-2">
        {channels.map(ch => (
          <div key={ch.id} className={`relative border border-white/10 flex flex-col bg-zinc-950 group overflow-hidden`}>
            {/* Visuales de fondo */}
            <SamsaraVisual 
              activePattern={engine.current?.channels[ch.id].activePattern || []} 
              id={ch.id}
              steps={stepsConfig[ch.id]}
              direction={directions[ch.id]}
              engineRef={engine}
            />

            {/* BARRA DE CARGA SUPERIOR (SIEMPRE DISPONIBLE) */}
            <div className="relative z-40 bg-black/80 border-b border-white/10 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="text-[10px] font-black tracking-widest text-white/40 uppercase">{ch.label}</span>
                <span className="text-[8px] opacity-30">ESTADO: {hasBuffer[ch.id] ? 'ONLINE' : 'WAITING FOR SAMPLE'}</span>
              </div>
              
              <div className="flex items-center gap-2">
                {/* Controles de Pasos y Dirección */}
                <div className="flex items-center bg-black border border-white/20 px-1">
                  <input 
                    type="number" 
                    min="1" 
                    max="128"
                    className="bg-transparent text-[10px] p-1 outline-none text-white/70 w-10 text-center"
                    value={stepsConfig[ch.id]}
                    onChange={(e) => handleStepsChange(ch.id, e.target.value)}
                  />
                  <span className="text-[10px] text-white/70 pr-1">PASOS</span>
                  <button 
                    onClick={() => {
                      const options = [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 15, 16, 24, 32, 64];
                      const randomStep = options[Math.floor(Math.random() * options.length)];
                      handleStepsChange(ch.id, randomStep);
                    }}
                    className="text-white/40 hover:text-white px-1"
                    title="Randomizar Pasos"
                  >
                    ⚄
                  </button>
                </div>

                <select 
                  className="bg-black border border-white/20 text-[10px] p-1 outline-none text-white/70"
                  value={directions[ch.id]}
                  onChange={(e) => handleDirectionChange(ch.id, e.target.value)}
                >
                  <option value={1}>ADELANTE</option>
                  <option value={-1}>ATRÁS</option>
                  <option value={2}>CAOS</option>
                </select>

                {/* Control de Volumen Individual */}
                <div className="flex items-center gap-1">
                  <span className="text-[8px] opacity-50">VOL</span>
                  <input 
                    type="range" min="0" max="1.5" step="0.01" 
                    value={volumes[ch.id]} 
                    onChange={(e) => handleVolumeChange(ch.id, e.target.value)}
                    className="w-16 h-1 bg-white/20 appearance-none cursor-pointer accent-white"
                  />
                </div>

                {ch.type === 'sampler' ? (
                  <label className="relative cursor-pointer group/btn ml-2">
                    <div className={`px-2 py-1 border text-[10px] font-bold transition-all flex items-center gap-1
                      ${hasBuffer[ch.id] 
                        ? 'border-emerald-500 text-emerald-500 hover:bg-emerald-500 hover:text-black' 
                        : 'border-white/40 text-white/40 hover:border-white hover:text-white'}`}>
                      {hasBuffer[ch.id] ? 'REEMPLAZAR' : 'CARGAR'}
                    </div>
                    <input type="file" className="hidden" accept="audio/*" onChange={(e) => handleFileUpload(ch.id, e)} />
                  </label>
                ) : (
                  <div className="ml-2 px-2 py-1 border border-white/10 text-white/30 text-[10px] font-bold">
                    GENERATIVO
                  </div>
                )}
              </div>
            </div>

            {ch.id === 'synth_kick' && (
              <div className="bg-orange-500/10 border-b border-orange-500/20 p-2 flex gap-4 z-20 relative">
                <div className="flex flex-col flex-1">
                  <div className="flex justify-between text-[8px] opacity-70 mb-1 text-orange-500 font-bold">
                    <span>SIDECHAIN (ALL)</span>
                    <span>{Math.round(kickSidechain * 100)}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="1" step="0.01" 
                    value={kickSidechain} 
                    onChange={(e) => setKickSidechain(parseFloat(e.target.value))}
                    className="w-full h-1 bg-white/20 appearance-none cursor-pointer accent-orange-500"
                  />
                </div>
                <div className="flex flex-col flex-1">
                  <div className="flex justify-between text-[8px] opacity-70 mb-1 text-orange-500 font-bold">
                    <span>DISTORSIÓN EXTRA</span>
                    <span>{Math.round(kickDistortion * 100)}%</span>
                  </div>
                  <input 
                    type="range" min="0" max="1" step="0.01" 
                    value={kickDistortion} 
                    onChange={(e) => setKickDistortion(parseFloat(e.target.value))}
                    className="w-full h-1 bg-white/20 appearance-none cursor-pointer accent-orange-500"
                  />
                </div>
              </div>
            )}

            {/* ÁREA CENTRAL DE TEXTO */}
            <div className="flex-grow flex flex-col p-4 relative z-10">
              <textarea
                className="flex-grow bg-transparent border-none outline-none resize-none text-2xl font-black tracking-tighter placeholder:opacity-5 text-white shadow-inner"
                placeholder="Escribe la secuencia de granos..."
                value={data[ch.id as keyof typeof data]}
                onChange={(e) => handleInput(ch.id, e.target.value)}
                spellCheck="false"
              />
              
              <GematriaDisplay text={data[ch.id as keyof typeof data]} />

              {/* Pad Táctil Flotante */}
              <TactilePad id={ch.id} engineRef={engine} />
            </div>

            {/* SECO METRO DE PASOS (SAMSARA) */}
            <ChannelStepIndicator engineRef={engine} id={ch.id} steps={stepsConfig[ch.id]} direction={directions[ch.id]} />
          </div>
        ))}
      </div>

      {/* PANEL MAESTRO INFERIOR */}
      <div className="bg-zinc-900 border border-white/10 p-4 flex items-center gap-8 shadow-2xl">
        <div className="border-r border-white/10 pr-8 flex flex-col items-center justify-center min-w-[80px]">
          <button
            onClick={toggleRecording}
            className={`flex flex-col items-center justify-center w-14 h-14 rounded-full border-2 transition-all ${
              isRecording
                ? 'border-red-500 bg-red-500/20 text-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]'
                : 'border-white/20 hover:border-red-500/50 hover:text-red-400 text-white/50'
            }`}
          >
            <div className={`w-3 h-3 rounded-full mb-1 ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-white/50'}`} />
            <span className="text-[9px] font-black tracking-widest">REC</span>
          </button>
          {isRecording && (
            <div className="text-red-500 font-mono text-[10px] font-bold mt-2 animate-pulse">
              {formatTime(recordingTime)}
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 border-r border-white/10 pr-8">
          <div className="text-center">
            <div className="text-[8px] opacity-40 uppercase tracking-widest mb-1">BPM Engine</div>
            <input 
              type="number" 
              value={bpm} 
              onChange={(e) => handleBpmChange(e.target.value)}
              className="bg-black border border-white/20 text-3xl font-black w-24 p-1 text-center outline-none focus:border-emerald-500 transition-colors"
            />
          </div>
          <input 
            type="range" 
            min="1" 
            max="999" 
            value={bpm} 
            onChange={(e) => handleBpmChange(e.target.value)}
            className="w-32 accent-white h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-4 border-r border-white/10 pr-8">
          <div className="text-center">
            <div className="text-[8px] opacity-40 uppercase tracking-widest mb-1">MASTER VOL</div>
            <div className="text-xl font-black">{Math.round(masterVolume * 100)}%</div>
          </div>
          <input 
            type="range" 
            min="0" 
            max="3" 
            step="0.01"
            value={masterVolume} 
            onChange={(e) => handleMasterVolumeChange(e.target.value)}
            className="w-32 accent-white h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
          />
        </div>

        <div className="flex-grow flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold tracking-tighter opacity-50">SAMSARA MASTER CLOCK</span>
            <div className="flex gap-2 mt-1">
              <MasterStepIndicator engineRef={engine} />
            </div>
          </div>
          
          <div className="text-[9px] opacity-20 text-right uppercase leading-tight">
            Algorithmic Granular Reincarnation<br/>Based on Character Permutation
          </div>
        </div>
      </div>
    </div>
  );
}
