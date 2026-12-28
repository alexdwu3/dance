export type Song = {
  title: string;
  artist: string;
  audio: string;
  bpm: number;
  offset: number;
  duration: number;
  notes: [number, string][];
};
// DDR-style grading: Perfect near the beat, Good on either side, Miss only
// after the note leaves the late window. 180 ms keeps late taps hittable
// without letting a press land on the neighbouring step at 180 BPM.
export const PERFECT_WINDOW = 0.095;
export const HIT_WINDOW = 0.18;
export const EARLY_WINDOW = HIT_WINDOW;
export const LATE_WINDOW = HIT_WINDOW;
// A press with no open note of that direction is a ghost tap: break combo,
// subtract points, and show Miss so mashing cannot match a clean chart.
export const GHOST_PENALTY = 100;
export const FADE_SECONDS = 0.6;
export function judgeOffset(delta: number) {
  const offset = Math.abs(delta);
  if (offset <= PERFECT_WINDOW) return "Perfect";
  if (delta < 0 ? offset <= EARLY_WINDOW : offset <= LATE_WINDOW) return "Good";
  return "";
}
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
          n.time > song.duration - LATE_WINDOW - 0.01,
      )
    )
      throw Error("Invalid chart");
  }
  miss(t: number) {
    let missed = false;
    for (const n of this.notes)
      if (!n.done && t > n.time + LATE_WINDOW) {
        n.done = missed = true;
        this.combo = 0;
      }
    return missed;
  }
  hit(key: string, t: number) {
    this.miss(t);
    const n = this.notes
      .filter((n) => {
        if (n.done || n.key !== key) return false;
        const delta = t - n.time;
        return delta < 0 ? -delta <= EARLY_WINDOW : delta <= LATE_WINDOW;
      })
      .sort((a, b) => Math.abs(a.time - t) - Math.abs(b.time - t))[0];
    if (!n) {
      this.combo = 0;
      this.score = Math.max(0, this.score - GHOST_PENALTY);
      return "Miss";
    }
    n.done = true;
    this.max = Math.max(this.max, ++this.combo);
    this.hits++;
    const rating = judgeOffset(t - n.time);
    this.score += rating === "Perfect" ? 1000 : 650;
    return rating;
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
  paused = false;
  pausedHeard = 0;
  pausedClock = 0;
  heldBuffer?: AudioBuffer;
  playDuration = 0;
  playLastHit = 0;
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
    this.heldBuffer = buffer;
    this.playDuration = duration;
    this.playLastHit = lastHitTime;
    const c = this.ctx!;
    this.startBuffer(0, c.currentTime + 0.12);
  }
  async playUrl(url: string, duration: number, lastHitTime: number) {
    this.stop();
    this.playDuration = duration;
    this.playLastHit = lastHitTime;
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
  latency() {
    const c = this.ctx;
    if (!c) return 0;
    return c.outputLatency || c.baseLatency || 0;
  }
  clock() {
    if (this.usingMedia && this.media) return this.media.currentTime;
    const c = this.ctx!;
    return c.currentTime - this.start;
  }
  time() {
    // Align judgment with heard audio. Media currentTime is the decode
    // clock, so subtract output latency the same way buffer playback does.
    if (this.paused) return this.pausedHeard;
    const delay = this.latency();
    if (this.usingMedia && this.media)
      return Math.max(0, this.media.currentTime - delay);
    const c = this.ctx!;
    return c.currentTime - this.start - delay;
  }
  ended() {
    return !this.paused && !!(this.usingMedia && this.media?.ended);
  }
  pause() {
    if (this.paused) return;
    this.pausedHeard = this.time();
    this.pausedClock = this.clock();
    this.paused = true;
    this.holdFade();
    if (this.usingMedia) this.media?.pause();
    else {
      try {
        this.source?.stop();
      } catch {}
      this.source = undefined;
    }
  }
  resume() {
    if (!this.paused) return;
    this.paused = false;
    if (this.usingMedia && this.media) {
      const c = this.ctx;
      if (c) this.start = c.currentTime - this.media.currentTime;
      this.rescheduleFade();
      void this.media.play();
      return;
    }
    if (this.heldBuffer) this.startBuffer(this.pausedClock);
  }
  stop() {
    this.paused = false;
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
    this.heldBuffer = undefined;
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
  private startBuffer(offset: number, when = this.ctx!.currentTime) {
    const c = this.ctx!,
      s = (this.source = c.createBufferSource()),
      fade = (this.fade = c.createGain());
    s.buffer = this.heldBuffer!;
    s.connect(fade).connect(this.gain!);
    this.start = when - offset;
    this.scheduleFade(fade, this.playDuration, this.playLastHit);
    s.start(when, offset, Math.max(0, this.playDuration - offset));
  }
  private holdFade() {
    if (!this.fade || !this.ctx) return;
    const gain = this.fade.gain,
      now = this.ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
  }
  private rescheduleFade() {
    if (!this.fade) return;
    this.holdFade();
    this.scheduleFade(this.fade, this.playDuration, this.playLastHit);
  }
  private scheduleFade(fade: GainNode, duration: number, lastHitTime: number) {
    const begin = fadeStart(duration, lastHitTime);
    const now = this.ctx?.currentTime ?? this.start;
    if (this.start + begin > now)
      fade.gain.setValueAtTime(1, this.start + begin);
    else fade.gain.setValueAtTime(1, now);
    if (begin < duration)
      fade.gain.linearRampToValueAtTime(0, Math.max(now, this.start + duration));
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

export const counts = [17,26,34,42,50,58,65,72,78,84];
export const chordCounts = [0,0,2,4,6,8,11,14,17,20];
// Level 1 keeps the original 1.22s travel. Later levels speed up faster and
// level 10 finishes well below the old 0.932s approach.
export const approachTimes = [1.22,1.14,1.06,0.98,0.90,0.83,0.76,0.70,0.65,0.60];
const offbeatRatios = [0,0,0.28,0.32,0.36,0.40,0.44,0.48,0.50,0.52];
export function approachSeconds(level: number) {
  return approachTimes[level] ?? approachTimes[0];
}
type Track = Pick<Song,"title"|"artist"|"audio"|"bpm"|"offset">;
function claimSlot(slot: number, used: Set<number>, maxSlot: number) {
  if (!used.has(slot)) return slot;
  for (let d = 1; d <= maxSlot; d++) {
    if (slot + d <= maxSlot && !used.has(slot + d)) return slot + d;
    if (slot - d >= 0 && !used.has(slot - d)) return slot - d;
  }
  throw Error("Chart grid is too small");
}
function placeSlots(attacks: number, maxSlot: number, div: number, ratio: number) {
  const used = new Set<number>();
  const slots: number[] = [];
  for (let j = 0; j < attacks; j++) {
    const slot = claimSlot(Math.round(j * maxSlot / Math.max(1, attacks - 1)), used, maxSlot);
    used.add(slot);
    slots.push(slot);
  }
  slots.sort((a, b) => a - b);
  if (ratio > 0 && div >= 2) {
    const target = Math.max(1, Math.round(attacks * ratio));
    const isOffbeat = (slot: number) => slot % div !== 0;
    let have = slots.filter(isOffbeat).length;
    for (let i = 1; i < slots.length - 1 && have < target; i++) {
      if (isOffbeat(slots[i])) continue;
      const next = [slots[i] + 1, slots[i] - 1].find((slot) =>
        slot > slots[i - 1] &&
        slot < slots[i + 1] &&
        slot >= 0 &&
        slot <= maxSlot &&
        !used.has(slot) &&
        isOffbeat(slot),
      );
      if (next === undefined) continue;
      used.delete(slots[i]);
      slots[i] = next;
      used.add(next);
      have++;
    }
  }
  return slots;
}
export function buildLevels(full: Song, tracks: (Track|null)[] = []): Song[] {
  return counts.map((total,i) => {
    const track = tracks[i] ?? full;
    const {bpm,offset} = track;
    const notes: Song["notes"] = [];
    if (!i && !tracks[i]) {
      // Retain the exact original easy chart, including the two quick pairs.
      let previous = -Infinity;
      for (const [beat,key] of full.notes) {
        const t = offset + beat * 60 / bpm;
        if (t > 19.6) break;
        if (t-previous < (t<10 ? .47 : notes.length%4===2 ? 1.45 : .95)) continue;
        notes.push([beat,key[0]]);
        previous=t;
      }
      if (notes.length===total) return {...full,duration:20,notes};
      notes.length=0;
    }
    if (!(bpm>=90 && bpm<=180 && Number.isFinite(offset))) throw Error("Invalid track timing");
    // Level 1 stays 20 seconds. Levels 2-10 use 29 seconds of the ~30s preview.
    const duration = i ? 29 : 20;
    // Levels 1-2 stay on whole beats when they fit. Later levels add offbeats,
    // then half or quarter steps if the track needs a denser grid.
    const chords = chordCounts[i];
    const attacks = total-chords;
    const first = Math.ceil((1.65-offset)*bpm/60);
    const last = Math.floor((duration-0.4-offset)*bpm/60);
    const span = last-first;
    let div = 1;
    if (i >= 2) div = 2;
    while (span * div < attacks - 1 && div < 4) div *= 2;
    if (!i) div = span >= attacks - 1 ? 1 : 2;
    const placed = i < 2 ? null : placeSlots(attacks, span * div, div, offbeatRatios[i]);
    const phrase = "LRDURULDURLDLURD";
    let previous="";
    for(let j=0;j<attacks;j++){
      const pos = j*span/(attacks-1);
      const beat = placed
        ? first + placed[j] / div
        : first + (span>=attacks-1 ? Math.round(pos) : Math.round(pos*2)/2);
      let k=j+i;
      while(previous.includes(phrase[k%phrase.length])) k++;
      let key=phrase[k%phrase.length];
      if(Math.floor((j+1)*chords/attacks)>Math.floor(j*chords/attacks)){
        const opposite = "RLDU"["LRUD".indexOf(key)];
        key += previous.includes(opposite) ? [..."LRUD"].find(c=>c!==key&&!previous.includes(c))! : opposite;
      }
      notes.push([beat,key]);
      previous=key;
    }
    return {...track,notes,duration};
  });
}
