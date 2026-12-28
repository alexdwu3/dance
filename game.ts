export type Song = {
  title: string;
  artist: string;
  audio: string;
  bpm: number;
  offset: number;
  duration: number;
  notes: [number, string][];
};
export const HIT_WINDOW = 0.2;
export const FADE_SECONDS = 0.6;
export function isRemoteAudio(audio: string) {
  return /^https?:\/\//i.test(audio);
}
export function lastNoteTime(song: Song) {
  return Math.max(
    ...song.notes.map(([beat]) => song.offset + (beat * 60) / song.bpm),
  );
}
// Keep the original 0.6s ending fade unless it would cover the last note's
// hit window. In that case, start fading only after the note can still be hit.
export function fadeStart(duration: number, lastHitTime: number) {
  return Math.min(
    duration,
    Math.max(duration - FADE_SECONDS, lastHitTime + HIT_WINDOW),
  );
}
export class Round {
  score = 0;
  combo = 0;
  max = 0;
  hits = 0;
  notes: { time: number; key: string; done: boolean }[];
  constructor(song: Song) {
    this.notes = song.notes.flatMap(([beat, keys]) =>
      [...keys].map((key) => ({
        time: song.offset + (beat * 60) / song.bpm,
        key,
        done: false,
      })),
    );
    if (
      !this.notes.length ||
      this.notes.some(
        (n) =>
          !Number.isFinite(n.time) ||
          !["U", "L", "R", "D"].includes(n.key) ||
          n.time < 1 ||
          n.time > song.duration - 0.21,
      )
    )
      throw Error("Invalid chart");
  }
  miss(t: number) {
    let missed = false;
    for (const n of this.notes)
      if (!n.done && t > n.time + HIT_WINDOW) {
        n.done = missed = true;
        this.combo = 0;
      }
    return missed;
  }
  hit(key: string, t: number) {
    this.miss(t);
    const n = this.notes
      .filter((n) => !n.done && n.key === key && Math.abs(n.time - t) <= HIT_WINDOW)
      .sort((a, b) => Math.abs(a.time - t) - Math.abs(b.time - t))[0];
    if (!n) return "";
    n.done = true;
    this.max = Math.max(this.max, ++this.combo);
    this.hits++;
    const perfect = Math.abs(n.time - t) < 0.095;
    this.score += perfect ? 1000 : 650;
    return perfect ? "Perfect" : "Good";
  }
}
export class Music {
  ctx?: AudioContext;
  gain?: GainNode;
  source?: AudioBufferSourceNode;
  media?: HTMLAudioElement;
  mediaNode?: MediaElementAudioSourceNode;
  fade?: GainNode;
  muted = false;
  start = 0;
  usingMedia = false;
  activate() {
    this.ctx ??= new AudioContext({ latencyHint: "interactive" });
    this.gain ??= this.ctx.createGain();
    this.gain.connect(this.ctx.destination);
    this.volume();
    return this.ctx.resume();
  }
  volume() {
    if (this.gain)
      this.gain.gain.setTargetAtTime(
        this.muted ? 0 : 0.8,
        this.ctx!.currentTime,
        0.015,
      );
    if (this.media && !this.mediaNode)
      this.media.volume = this.muted ? 0 : 0.8;
  }
  preload(url: string) {
    const audio = this.ensureMedia();
    if (audio.src !== url) {
      audio.src = url;
      audio.load();
    }
  }
  play(buffer: AudioBuffer, duration: number, lastHitTime = duration) {
    this.stop();
    this.usingMedia = false;
    const c = this.ctx!,
      s = (this.source = c.createBufferSource()),
      fade = (this.fade = c.createGain());
    s.buffer = buffer;
    s.connect(fade).connect(this.gain!);
    this.start = c.currentTime + 0.12;
    this.scheduleFade(fade, duration, lastHitTime);
    s.start(this.start, 0, duration);
  }
  async playUrl(url: string, duration: number, lastHitTime: number) {
    this.stop();
    const audio = this.ensureMedia();
    if (audio.src !== url) audio.src = url;
    audio.currentTime = 0;
    const started = audio.play();
    await this.activate();
    this.connectMedia(duration, lastHitTime);
    await started;
    this.usingMedia = true;
    if (audio.error) throw Error("Preview unavailable");
  }
  time() {
    if (this.usingMedia && this.media) return this.media.currentTime;
    const c = this.ctx!;
    return c.currentTime - this.start - (c.outputLatency || 0);
  }
  ended() {
    return !!(this.usingMedia && this.media?.ended);
  }
  stop() {
    try {
      this.source?.stop();
    } catch {}
    this.source = undefined;
    try {
      this.fade?.disconnect();
    } catch {}
    this.fade = undefined;
    if (this.media) {
      this.media.pause();
      try {
        this.media.currentTime = 0;
      } catch {}
    }
    this.usingMedia = false;
  }
  private ensureMedia() {
    if (!this.media) {
      const audio = new Audio();
      audio.crossOrigin = "anonymous";
      audio.preload = "auto";
      audio.setAttribute("playsinline", "");
      this.media = audio;
    }
    return this.media;
  }
  private connectMedia(duration: number, lastHitTime: number) {
    const audio = this.media!,
      c = this.ctx!;
    try {
      this.mediaNode ??= c.createMediaElementSource(audio);
      try {
        this.mediaNode.disconnect();
      } catch {}
      const fade = (this.fade = c.createGain());
      this.mediaNode.connect(fade).connect(this.gain!);
      this.start = c.currentTime - audio.currentTime;
      this.scheduleFade(fade, duration, lastHitTime);
    } catch {
      audio.volume = this.muted ? 0 : 0.8;
    }
  }
  private scheduleFade(fade: GainNode, duration: number, lastHitTime: number) {
    const begin = fadeStart(duration, lastHitTime);
    fade.gain.setValueAtTime(1, this.start + begin);
    if (begin < duration)
      fade.gain.linearRampToValueAtTime(0, this.start + duration);
  }
}

// Uploaded charts already contain one row per key, including both halves of chords.
// Their timestamps are absolute, so remove the grid offset when converting to beats.
export function fromChart(
  chart: {
    title: string;
    artist: string;
    bpm: number;
    offsetSeconds: number;
    playbackDurationSeconds: number;
    notes: { time: number; direction: string }[];
  },
  audio = "",
): Song {
  const keys = new Map([["left", "L"], ["right", "R"], ["up", "U"], ["down", "D"]]);
  const { title, artist, bpm, offsetSeconds: offset, playbackDurationSeconds: duration } = chart;
  const notes: Song["notes"] = chart.notes.map(({time, direction}) => {
    const key = keys.get(direction);
    if (!key) throw Error("Unknown direction");
    return [((time - offset) * bpm) / 60, key];
  });
  return { title, artist, bpm, offset, duration, audio, notes };
}

// Higher levels use their own opening phrase, then rejoin the existing chart.
// Count backwards from the first main-section beat so the join stays in time.
function withOpening(song: Song, pattern: string[]): Song {
  const tail = song.notes.filter(([beat]) => song.offset + beat * 60 / song.bpm >= 10);
  if (!tail.length) return song;
  const endBeat = Math.ceil((10 - song.offset) * song.bpm / 60 - 1e-8);
  const notes: Song["notes"] = [];
  for (const [i, keys] of pattern.entries()) {
    const beat = endBeat - pattern.length + i;
    if (keys && song.offset + beat * 60 / song.bpm >= 1.8) notes.push([beat, keys]);
  }
  return { ...song, notes: [...notes, ...tail] };
}

export function buildLevels(full: Song): Song[] {
  function singles(seconds: number, easy: boolean): Song {
    const duration = Math.min(seconds, full.duration);
    const notes: Song["notes"] = [];
    let previous = -Infinity;
    let lastGap = Infinity;
    for (const [beat, keys] of full.notes) {
      const t = full.offset + beat * 60 / full.bpm;
      if (t > duration - .4) break;
      const gap = t - previous;
      if (gap < .47) continue;
      if (t >= 10) {
        // Rest after each quick pair. Vary the easy spacing to avoid alternating
        // between the same two directions on repeating four-note patterns.
        const minimum = easy ? (notes.length % 4 === 2 ? 1.45 : .95)
                             : (lastGap < .95 ? .95 : .47);
        if (gap < minimum) continue;
      }
      notes.push([beat, keys[0]]);
      lastGap = gap;
      previous = t;
    }
    return { ...full, notes, duration };
  }
  // Each entry is one beat. Empty entries give a rest between pairs.
  const medium = withOpening(singles(25, false), [
    "D", "R", "", "U", "L", "", "D", "R",
    "", "D", "U", "", "L", "R", "", "U",
  ]);
  const hard = withOpening(full, [
    "L", "R", "D", "U", "LR", "D", "L", "R",
    "U", "D", "R", "L", "DU", "R", "D", "U",
  ]);
  return [singles(20, true), medium, hard];
}
