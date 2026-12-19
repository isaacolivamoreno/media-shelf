import type { LibraryTrack, MediaItem } from "../../../shared/types";

export type DeckId = "a" | "b";

export type DeckSnap = {
  itemId: string | null;
  title: string;
  artist: string;
  cover: string | null;
  source: "file" | "preview" | "demo" | null;
  tracks: LibraryTrack[];
  index: number;
  playing: boolean;
  current: number;
  duration: number;
  trim: number;
};

export type MixerSnap = {
  focus: DeckId;
  crossfade: number;
  volume: number;
  lampOn: boolean;
  decks: { a: DeckSnap; b: DeckSnap };
};

export type MixerLevels = { a: number; b: number; master: number; bass: number };

function emptyDeck(): DeckSnap {
  return {
    itemId: null,
    title: "",
    artist: "",
    cover: null,
    source: null,
    tracks: [],
    index: 0,
    playing: false,
    current: 0,
    duration: 0,
    trim: 0.85,
  };
}

export class BoothMixer {
  focus: DeckId = "a";
  crossfade = 0.5;
  volume = 0.9;
  lampOn = true;
  decks: { a: DeckSnap; b: DeckSnap } = { a: emptyDeck(), b: emptyDeck() };

  private audio: { a: HTMLAudioElement | null; b: HTMLAudioElement | null } = { a: null, b: null };
  private ctx: AudioContext | null = null;
  private trimGain: { a: GainNode | null; b: GainNode | null } = { a: null, b: null };
  private crossGain: { a: GainNode | null; b: GainNode | null } = { a: null, b: null };
  private analyser: { a: AnalyserNode | null; b: AnalyserNode | null; master: AnalyserNode | null } = {
    a: null,
    b: null,
    master: null,
  };
  private freq = new Uint8Array(128);
  private loops: { a: AudioScheduledSourceNode[]; b: AudioScheduledSourceNode[] } = { a: [], b: [] };
  private listeners = new Set<() => void>();
  private cache: MixerSnap = this.capture();

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  snapshot = () => this.cache;

  attach(a: HTMLAudioElement, b: HTMLAudioElement) {
    this.audio.a = a;
    this.audio.b = b;
    for (const deck of ["a", "b"] as const) {
      const element = this.audio[deck]!;
      element.addEventListener("timeupdate", () => this.onTime(deck));
      element.addEventListener("ended", () => this.onEnded(deck));
      element.addEventListener("durationchange", () => this.onTime(deck));
      const track = this.decks[deck].tracks[this.decks[deck].index];
      if (track && !element.src) element.src = track.streamUrl;
    }
  }

  load(deck: DeckId, item: MediaItem, tracks: LibraryTrack[]) {
    const element = this.audio[deck];
    element?.pause();
    this.stopDemo(deck);
    this.decks[deck] = {
      ...emptyDeck(),
      trim: this.decks[deck].trim,
      itemId: item.id,
      title: item.title,
      artist: item.creator,
      cover: item.coverFront,
      source: tracks.length ? "file" : null,
      tracks,
      duration: tracks[0]?.duration ?? 0,
    };
    if (element) {
      const track = tracks[0];
      if (track) element.src = track.streamUrl;
      else {
        element.removeAttribute("src");
        element.load();
      }
    }
    this.emit();
  }

  unlock() {
    this.ensureGraph();
    if (this.ctx && this.ctx.state !== "running") void this.ctx.resume();
  }

  async toggle(deck: DeckId = this.focus) {
    const state = this.decks[deck];
    const element = this.audio[deck];
    this.unlock();
    if (state.playing) {
      element?.pause();
      this.stopDemo(deck);
      state.playing = false;
      this.applyGains();
      this.emit();
      return;
    }
    if (state.tracks.length && element) {
      if (!element.src) {
        const track = state.tracks[state.index];
        if (track) element.src = track.streamUrl;
      }
      await element.play();
      state.playing = true;
      state.source = state.source === "preview" ? "preview" : "file";
    } else {
      state.playing = true;
      state.source = "demo";
      state.duration = 30;
      this.startDemo(deck);
      void this.tryPreview(deck);
    }
    this.applyGains();
    this.emit();
  }

  async prev(deck: DeckId = this.focus) {
    await this.step(deck, -1);
  }

  async next(deck: DeckId = this.focus) {
    await this.step(deck, 1);
  }

  async playIndex(deck: DeckId, index: number) {
    const state = this.decks[deck];
    if (!state.tracks.length) return;
    const next = Math.min(state.tracks.length - 1, Math.max(0, index));
    const wasPlaying = state.playing || deck === this.focus;
    state.index = next;
    state.current = 0;
    state.duration = state.tracks[next]?.duration ?? 0;
    const element = this.audio[deck];
    const track = state.tracks[next];
    if (element && track) {
      element.src = track.streamUrl;
      if (wasPlaying) {
        this.unlock();
        await element.play();
        state.playing = true;
      }
    }
    this.focus = deck;
    this.emit();
  }

  seek(deck: DeckId, ratio: number) {
    const element = this.audio[deck];
    const state = this.decks[deck];
    const duration = element?.duration && Number.isFinite(element.duration) ? element.duration : state.duration;
    if (element && duration > 0) element.currentTime = Math.min(duration, Math.max(0, ratio)) * duration;
    state.current = (element?.currentTime ?? 0);
    this.emit();
  }

  setFocus(deck: DeckId) {
    this.focus = deck;
    this.emit();
  }

  setCrossfade(value: number) {
    this.crossfade = Math.min(1, Math.max(0, value));
    this.applyGains();
    this.emit();
  }

  setVolume(value: number) {
    this.volume = Math.min(1, Math.max(0, value));
    this.applyGains();
    this.emit();
  }

  setTrim(deck: DeckId, value: number) {
    this.decks[deck].trim = Math.min(1, Math.max(0, value));
    this.applyGains();
    this.emit();
  }

  setLamp(on: boolean) {
    this.lampOn = on;
    this.emit();
  }

  toggleLamp() {
    this.lampOn = !this.lampOn;
    this.emit();
  }

  sample(): MixerLevels | null {
    const master = this.analyser.master;
    const a = this.analyser.a;
    const b = this.analyser.b;
    if (!this.ctx || this.ctx.state !== "running" || !master || !a || !b) return null;
    const filePlaying = (deck: DeckId) => {
      const element = this.audio[deck];
      const state = this.decks[deck];
      if (!state.playing) return false;
      if (state.source === "demo") return true;
      return Boolean((state.tracks.length || state.source === "preview") && element && !element.paused);
    };
    if (!filePlaying("a") && !filePlaying("b")) return null;
    return {
      a: this.level(a, false),
      b: this.level(b, false),
      master: this.level(master, false),
      bass: this.level(master, true),
    };
  }

  private async step(deck: DeckId, direction: number) {
    const state = this.decks[deck];
    if (!state.tracks.length) return;
    const index = (state.index + direction + state.tracks.length) % state.tracks.length;
    const playing = state.playing;
    await this.playIndex(deck, index);
    if (!playing) {
      this.audio[deck]?.pause();
      this.decks[deck].playing = false;
      this.emit();
    }
  }

  private onTime(deck: DeckId) {
    const element = this.audio[deck];
    if (!element) return;
    const state = this.decks[deck];
    state.current = element.currentTime || 0;
    if (Number.isFinite(element.duration)) state.duration = element.duration;
    this.emit();
  }

  private onEnded(deck: DeckId) {
    const state = this.decks[deck];
    if (state.index < state.tracks.length - 1) {
      void this.playIndex(deck, state.index + 1);
      return;
    }
    state.playing = false;
    state.current = 0;
    this.stopDemo(deck);
    this.emit();
  }

  private async tryPreview(deck: DeckId) {
    const state = this.decks[deck];
    const query = `${state.artist} ${state.title}`.trim();
    if (!query || state.tracks.length) return;
    try {
      const response = await fetch(`/api/music/preview?q=${encodeURIComponent(query)}`);
      if (!response.ok) return;
      const hit = (await response.json()) as { streamUrl?: string; title?: string };
      if (!hit.streamUrl || !this.decks[deck].playing || this.decks[deck].source !== "demo") return;
      const element = this.audio[deck];
      if (!element) return;
      this.stopDemo(deck);
      element.src = hit.streamUrl;
      await element.play();
      this.decks[deck].source = "preview";
      this.decks[deck].duration = 30;
      this.emit();
    } catch {
      if (this.decks[deck].playing && this.decks[deck].source !== "preview") this.startDemo(deck);
    }
  }

  private startDemo(deck: DeckId) {
    this.ensureGraph();
    this.stopDemo(deck);
    const ctx = this.ctx;
    const dest = this.trimGain[deck];
    if (!ctx || !dest) return;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = deck === "a" ? 98 : 130.8;
    const tone = ctx.createGain();
    tone.gain.value = 0.035;
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      const crackle = Math.random() > 0.992 ? (Math.random() * 2 - 1) * 0.8 : 0;
      data[i] = (Math.random() * 2 - 1) * 0.08 + crackle;
    }
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1600;
    filter.Q.value = 0.7;
    const hiss = ctx.createGain();
    hiss.gain.value = 0.05;
    osc.connect(tone);
    tone.connect(dest);
    noise.connect(filter);
    filter.connect(hiss);
    hiss.connect(dest);
    osc.start();
    noise.start();
    this.loops[deck] = [osc, noise];
  }

  private stopDemo(deck: DeckId) {
    for (const node of this.loops[deck]) {
      try {
        node.stop();
      } catch {
        // Already stopped.
      }
      node.disconnect();
    }
    this.loops[deck] = [];
  }

  private ensureGraph() {
    const a = this.audio.a;
    const b = this.audio.b;
    if (!a || !b || this.ctx) return;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const trimA = ctx.createGain();
    const trimB = ctx.createGain();
    const crossA = ctx.createGain();
    const crossB = ctx.createGain();
    const master = ctx.createGain();
    const analyse = () => {
      const node = ctx.createAnalyser();
      node.fftSize = 256;
      node.smoothingTimeConstant = 0.72;
      return node;
    };
    const analyserA = analyse();
    const analyserB = analyse();
    const analyserM = analyse();
    ctx.createMediaElementSource(a).connect(trimA);
    ctx.createMediaElementSource(b).connect(trimB);
    trimA.connect(analyserA);
    trimB.connect(analyserB);
    analyserA.connect(crossA);
    analyserB.connect(crossB);
    crossA.connect(master);
    crossB.connect(master);
    master.connect(analyserM);
    analyserM.connect(ctx.destination);
    this.ctx = ctx;
    this.trimGain = { a: trimA, b: trimB };
    this.crossGain = { a: crossA, b: crossB };
    this.analyser = { a: analyserA, b: analyserB, master: analyserM };
    this.applyGains();
  }

  private applyGains() {
    if (!this.ctx || !this.trimGain.a || !this.trimGain.b || !this.crossGain.a || !this.crossGain.b) return;
    const now = this.ctx.currentTime;
    this.trimGain.a.gain.setTargetAtTime(this.decks.a.trim, now, 0.03);
    this.trimGain.b.gain.setTargetAtTime(this.decks.b.trim, now, 0.03);
    this.crossGain.a.gain.setTargetAtTime(Math.cos(this.crossfade * Math.PI * 0.5) * this.volume, now, 0.03);
    this.crossGain.b.gain.setTargetAtTime(Math.sin(this.crossfade * Math.PI * 0.5) * this.volume, now, 0.03);
  }

  private level(analyser: AnalyserNode, bass: boolean) {
    analyser.getByteFrequencyData(this.freq);
    const count = bass ? 8 : this.freq.length;
    let sum = 0;
    for (let i = 0; i < count; i += 1) sum += this.freq[i] ?? 0;
    return Math.min(1, sum / count / 170);
  }

  private capture(): MixerSnap {
    return {
      focus: this.focus,
      crossfade: this.crossfade,
      volume: this.volume,
      lampOn: this.lampOn,
      decks: {
        a: { ...this.decks.a, tracks: this.decks.a.tracks },
        b: { ...this.decks.b, tracks: this.decks.b.tracks },
      },
    };
  }

  private emit() {
    this.cache = this.capture();
    for (const listener of this.listeners) listener();
  }
}
