// Original, synthesized score and effects. No media assets are loaded.
const SCORES = {
  lobby: {
    bpm: 78,
    roots: [45, 41, 48, 43],
    arpeggios: [[57, 64, 60, 67], [57, 65, 60, 64], [55, 64, 60, 67], [55, 62, 59, 65]],
    melody: [[76, 72, 71], [69, 72, 74], [76, 79, 76], [74, 71, 67]],
  },
  battle: {
    bpm: 124,
    roots: [45, 43, 41, 43],
    arpeggios: [[57, 64, 60, 67], [55, 62, 59, 65], [53, 60, 57, 64], [55, 62, 58, 65]],
    melody: [[76, 79, 72], [74, 77, 71], [72, 76, 69], [74, 77, 70]],
  },
  boss: {
    bpm: 148,
    roots: [40, 40, 41, 46],
    arpeggios: [[52, 59, 55, 62], [52, 58, 55, 64], [53, 60, 56, 63], [58, 64, 61, 67]],
    melody: [[76, 79, 82], [76, 74, 70], [77, 80, 84], [82, 79, 76]],
  },
};

const SKILLS = {
  jinwoo: [[42, 35, 0, .3, 'triangle'], [64, 52, .08, .23, 'sine'], [72, 67, .17, .22, 'sine']],
  haein: [[74, 81, 0, .095, 'triangle'], [81, 86, .06, .15, 'sine'], [93, 81, .12, .19, 'sine']],
  jongin: [[49, 33, 0, .28, 'sawtooth'], [55, 48, .07, .23, 'triangle'], [64, 57, .14, .17, 'sine']],
  yoonho: [[36, 30, 0, .25, 'triangle'], [50, 42, .055, .21, 'triangle'], [38, 31, .14, .18, 'sine']],
};
const HUNTERS = Object.keys(SKILLS);

const CHIMES = {
  upgrade: [[60, 60, 0, .16], [65, 65, .075, .19], [69, 69, .15, .24], [74, 74, .24, .31]],
  victory: [[60, 60, 0, .23], [67, 67, .11, .25], [69, 69, .22, .27], [76, 76, .37, .66], [72, 72, .37, .62]],
  defeat: [[62, 62, 0, .27], [58, 58, .15, .26], [53, 53, .31, .4], [46, 46, .48, .74]],
  summon: [[47, 42, 0, .2], [59, 64, .1, .23], [74, 71, .19, .35]],
  warning: [[76, 75, 0, .08], [76, 75, .13, .08]],
  boss: [[37, 32, 0, .36], [49, 44, .13, .33], [56, 49, .25, .36]],
  stage: [[62, 62, 0, .12], [67, 67, .11, .2], [74, 74, .19, .28]],
  select: [[65, 65, 0, .1], [72, 72, .06, .13]],
  critical: [[76, 88, 0, .065], [89, 77, .045, .12]],
  kill: [[52, 32, 0, .09]],
  bossKill: [[45, 33, 0, .4], [62, 62, .1, .24], [69, 69, .22, .3], [81, 81, .34, .5]],
  perfectDodge: [[77, 87, 0, .07], [87, 94, .055, .15]],
  promotion: [[52, 64, 0, .3], [64, 67, .14, .28], [71, 74, .29, .34], [81, 81, .46, .6]],
  extract: [[37, 32, 0, .22], [52, 59, .10, .24], [71, 76, .25, .42]],
  gear: [[74, 74, 0, .09], [81, 81, .08, .20]],
  legendary: [[69, 69, 0, .12], [76, 76, .07, .14], [83, 83, .14, .2], [88, 88, .25, .45]],
  bossPhase: [[45, 37, 0, .24], [60, 48, .11, .28]],
};

const EFFECT_COOLDOWNS = {
  parryContact: .16, meteorLand: .25, attack: .18, hit: .105, lightHit:.29, finishHit:.32, dashTrail:.22, guarded:.35, hurt: .16, dodge: .13, skill: .24, summon: .28,
  critical:.17, kill:.17, bossKill:.65, ultimate:.48, perfectDodge:.25, promotion:1, gear:.25, legendary:.65, extract:.35, bossPhase:.4,
  warning: .32, select: .12, upgrade: .28, victory: 1, defeat: 1, stage: .65, boss: .75,
};
const EFFECT_ALIASES = { telegraph: 'warning', choose: 'select', crit:'critical', levelUp:'upgrade', loot:'gear', legendaryLoot:'legendary' };
const MASTER_GAIN = .8;
const MUSIC_GAIN = .29;
const TICK_MS = 33;

const hz = note => 440 * 2 ** ((note - 69) / 12);

export class GameAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.musicVolume = 1;
    this.sfxVolume = 1;
    this.currentScene = 'lobby';
    this.interval = null;
    this.score = null;
    this.lastEffect = new Map();
    this.activeEffects = new Set();
    this.effectVariation = 0;
    this.disposed = false;
    this.onVisibility = this.onVisibility.bind(this);
  }

  // Call directly from a click or other trusted user-input handler.
  async unlock() {
    if (this.disposed) return false;
    if (!this.context) {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) return false;

      try {
        this.context = new AudioContext();
      } catch {
        return false;
      }

      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : MASTER_GAIN;
      this.master.connect(this.context.destination);
      this.effects = this.context.createGain();
      this.effects.gain.value = .68 * this.sfxVolume;
      this.effects.connect(this.master);
      this.noiseBuffer = this.createNoise();
      document.addEventListener('visibilitychange', this.onVisibility);
    }
    return this.ensureRunning();
  }

  async ensureRunning() {
    if (!this.context || this.disposed || document.hidden) return false;
    try {
      if (this.context.state !== 'running') await this.context.resume();
    } catch {
      return false;
    }
    if (this.disposed || document.hidden || this.context.state !== 'running') return false;
    this.startScore();
    return true;
  }

  onVisibility() {
    if (document.hidden) {
      this.stopScore();
      this.stopEffects();
      this.context.suspend().catch(() => {});
    } else {
      void this.ensureRunning();
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (!this.context || this.disposed) return;
    this.master.gain.value = this.muted ? 0 : MASTER_GAIN;
    if (this.muted) {
      this.stopScore();
      this.stopEffects();
    } else {
      this.startScore();
    }
  }

  setVolumes(music, effects) {
    if (Number.isFinite(music)) this.musicVolume = Math.max(0, Math.min(1, music));
    if (Number.isFinite(effects)) this.sfxVolume = Math.max(0, Math.min(1, effects));
    if (this.score) this.score.output.gain.value = MUSIC_GAIN * this.musicVolume;
    if (this.effects) this.effects.gain.value = .68 * this.sfxVolume;
  }

  scene(name) {
    if (this.disposed || !['lobby', 'battle', 'boss', 'pause'].includes(name)) return;
    if (name === this.currentScene) return;
    this.currentScene = name;
    this.stopScore();
    this.startScore();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stopScore();
    this.stopEffects();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.context?.close().catch(() => {});
  }

  createNoise() {
    const count = Math.ceil(this.context.sampleRate * .32);
    const buffer = this.context.createBuffer(1, count, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < count; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  startScore() {
    if (this.score || this.disposed || this.muted || document.hidden || this.context?.state !== 'running') return;
    const arrangement = SCORES[this.currentScene];
    if (!arrangement) return;

    const output = this.context.createGain();
    output.gain.value = MUSIC_GAIN * this.musicVolume;
    output.connect(this.master);
    this.score = {
      arrangement,
      output,
      voices: new Set(),
      step: 0,
      next: this.context.currentTime + .03,
    };
    this.scheduleScore();
    this.interval = setInterval(() => this.scheduleScore(), TICK_MS);
  }

  stopScore() {
    clearInterval(this.interval);
    this.interval = null;
    if (!this.score) return;
    this.score.output.disconnect();
    this.stopVoices(this.score.voices);
    this.score = null;
  }

  stopEffects() {
    this.stopVoices(this.activeEffects);
    this.lastEffect.clear();
  }

  stopVoices(voices) {
    for (const source of voices) {
      source.stop();
    }
    voices.clear();
  }

  scheduleScore() {
    const score = this.score;
    if (!score || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const beat = 60 / score.arrangement.bpm;
    if (score.next < now) {
      // Recover from timer throttling without playing missed notes together.
      score.step += Math.ceil((now - score.next) / (beat / 2));
      score.next = now + .025;
    }
    while (score.next < now + .12) {
      this.scoreStep(score, beat);
      score.step += 1;
      score.next += beat / 2;
    }
  }

  scoreStep(score, beat) {
    const bar = Math.floor(score.step / 8);
    const chord = bar % score.arrangement.roots.length;
    const step = score.step % 8;
    const root = score.arrangement.roots[chord];
    const arpeggio = score.arrangement.arpeggios[chord];
    const melody = score.arrangement.melody[chord];
    const at = score.next;
    const play = (note, length, gain, type = 'sine', attack = .009) => {
      this.tone(score.output, score.voices, note, note, at, length, gain, type, attack);
    };

    if (this.currentScene === 'lobby') {
      if (step === 0) {
        play(root - 12, beat * 3.8, .24, 'sine', .25);
        play(arpeggio[2], beat * 3.3, .11, 'triangle', .36);
        play(arpeggio[3], beat * 3.3, .07, 'sine', .43);
      }
      if (step % 2 === 0) play(arpeggio[step / 2], beat * 1.4, .13, 'triangle', .025);
      if (step === 1 || step === 5) play(melody[step === 1 ? 0 : bar % 2 + 1], beat * 1.1, .095);
      return;
    }

    const boss = this.currentScene === 'boss';
    const offbeat = step % 2 === 1;
    const accented = step === 0 || step === 4 || (boss && step === 6);
    if (accented) {
      this.tone(score.output, score.voices, 40, 24, at, .15, .27, 'sine');
    }
    if (step === 2 || step === 6) {
      this.noise(score.output, score.voices, at, .075, .09, boss ? 1650 : 2150);
    }
    if (offbeat) this.noise(score.output, score.voices, at, .036, step === 7 ? .08 : .048, 5600);
    if (!offbeat || step === 7) play(root + (step === 7 ? 7 : 0), beat * .68, .19, 'triangle');
    if (offbeat || boss) play(arpeggio[(step + bar) % 4], beat * .44, .075, boss ? 'triangle' : 'sine');
    const melodySlot = [0, 3, 5].indexOf(step);
    if (melodySlot >= 0 && (bar % 2 === 0 || boss)) {
      play(melody[melodySlot], beat * .8, .092, 'triangle');
    }
  }

  play(event, hunter) {
    let eventType = event;
    if (event && typeof event === 'object') {
      eventType = event.type === 'result' ? (event.won ? 'victory' : 'defeat') : event.type;
      if (eventType === 'counter' && event.id === 'haein_e2') eventType='parryContact';
      if (eventType === 'kill' && event.boss) eventType = 'bossKill';
      if (eventType === 'hit') {
        if (!(event.damage>0)) return;
        const quiet = ['auto','shadow','dot'].includes(event.source);
        if (quiet) eventType='lightHit';
        else if (event.source==='manual' && event.finale && event.key==='r') eventType='finishHit';
        else if (event.critical) eventType='critical';
      }
      hunter = event.hunter ?? hunter;
    }
    if (Object.hasOwn(EFFECT_ALIASES, eventType)) eventType = EFFECT_ALIASES[eventType];
    if (!Object.hasOwn(EFFECT_COOLDOWNS, eventType) || this.sfxVolume === 0 || this.muted || this.disposed || document.hidden || this.context?.state !== 'running') return;

    const at = this.context.currentTime;
    const last = this.lastEffect.get(eventType) ?? -Infinity;
    if (at - last < EFFECT_COOLDOWNS[eventType]) return;
    // Keep space for warnings and player damage even amid rapid auto-attacks.
    if (['attack','hit','lightHit','kill','critical'].includes(eventType) && this.activeEffects.size >= 8) return;
    this.lastEffect.set(eventType, at);
    const variation = [0, 1, -1, 2][this.effectVariation++ % 4];
    const tone = (note, end, delay, length, gain, wave = 'triangle') => {
      this.tone(this.effects, this.activeEffects, note, end, at + delay, length, gain, wave);
    };
    const noise = (length, gain, filter, delay = 0) => {
      this.noise(this.effects, this.activeEffects, at + delay, length, gain, filter);
    };

    switch (eventType) {
      case 'attack':
      case 'dashTrail': {
        const dash=eventType==='dashTrail';
        const pitch={jinwoo:71,haein:82,yoonho:43,jongin:55}[hunter] || 64;
        const filter={jinwoo:2600,haein:4200,yoonho:540,jongin:1100}[hunter] || 2100;
        tone(pitch+variation, pitch+(dash?6:-9), 0, dash?.075:.045, .08, hunter==='jongin'?'sawtooth':'triangle');
        noise(dash?.11:.042, dash?.12:.065, filter);
        break;
      }
      case 'parryContact':
        tone(88,93,0,.060,.15,'sine');
        tone(80,72,.045,.15,.12,'triangle');
        noise(.06,.10,4100);
        break;
      case 'meteorLand':
        tone(40,24,0,.32,.26,'sine');
        noise(.16,.21,760);
        noise(.065,.08,2200,.07);
        break;
      case 'guarded':
        tone(73,58,0,.08,.075,'triangle');
        break;
      case 'lightHit':
        tone(event.source==='shadow'?45:56,39,0,.045,.052,'sine');
        break;
      case 'hit':
      case 'finishHit': {
        const final=eventType==='finishHit';
        const note={jinwoo:67,haein:82,yoonho:39,jongin:48}[hunter] || 52;
        tone(note+variation,note-(final?14:7),0,final?.19:.067,final?.23:.11,hunter==='haein'?'sine':'triangle');
        if(hunter==='yoonho'||hunter==='jongin') noise(final?.13:.05,final?.19:.075,hunter==='yoonho'?410:850);
        if(final)tone(note-12,note-19,.025,.22,.18,'sine');
        break;
      }
      case 'hurt':
        tone(58, 38, 0, .22, .24, 'triangle');
        noise(.13, .19, 720);
        break;
      case 'dodge':
        tone(54 + variation, 74, 0, .14, .16, 'sine');
        noise(.14, .14, 3100);
        break;
      case 'skill':
      case 'ultimate': {
        const key = typeof hunter === 'number' ? HUNTERS[hunter] : hunter;
        if (event.id === 'jinwoo_q4') {
          noise(.065,.13,4200);
          tone(60,43,.055,.14,.14,'triangle');
          break;
        }
        if (event.id === 'haein_e2') {
          tone(79,81,0,.085,.12,'sine');
          break;
        }
        if (event.id === 'yoonho_q3') {
          tone(42,28,0,.17,.22,'sine');
          noise(.10,.17,680);
          noise(.08,.09,1450,.065);
          break;
        }
        if (event.id === 'jongin_r1') {
          tone(64,42,0,.36,.18,'triangle');
          noise(.27,.13,1640);
          break;
        }
        const phrase = Object.hasOwn(SKILLS, key) ? SKILLS[key] : SKILLS.jinwoo;
        phrase.forEach(([note, end, delay, length, wave], index) => {
          const detune = event.key === 'w' ? 3 : event.key === 'e' ? -4 : 0;
          tone(note + detune, end + detune, delay, length, .23 - index * .055, wave);
        });
        if (eventType === 'ultimate') {
          const root = {jinwoo:38,haein:57,jongin:45,yoonho:32}[key] || 40;
          tone(root - 7, root - 12, 0, .48, .31, 'sine');
          tone(root + 12, root + 19, .14, .28, .17);
          tone(root + 24, root + 31, .32, .4, .14, 'sine');
        }
        if (key === 'jongin' || key === 'yoonho') noise(.19, .2, key === 'jongin' ? 880 : 460);
        break;
      }
      default:
        CHIMES[eventType].forEach(([note, end, delay, length], index) => {
          tone(note, end, delay, length, eventType === 'warning' ? .27 : .21 - index * .018);
        });
    }
  }

  tone(output, voices, note, end, at, span, gain, wave, attack = .007) {
    const oscillator = this.context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(hz(note), at);
    if (note !== end) oscillator.frequency.exponentialRampToValueAtTime(hz(end), at + span);
    this.voice(oscillator, output, voices, at, span, gain, attack);
  }

  noise(output, voices, at, span, gain, filterHz) {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterHz;
    filter.Q.value = .7;
    this.voice(source, output, voices, at, span, gain, .008, filter);
  }

  voice(source, output, voices, at, span, volume, attack, filter) {
    const envelope = this.context.createGain();
    envelope.gain.setValueAtTime(.0001, at);
    envelope.gain.linearRampToValueAtTime(volume, at + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + span);
    if (filter) {
      source.connect(filter);
      filter.connect(envelope);
    } else {
      source.connect(envelope);
    }
    envelope.connect(output);
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      filter?.disconnect();
      envelope.disconnect();
    };
    source.start(at);
    source.stop(at + span + .015);
  }
}
