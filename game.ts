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
// Decoders may trim a fraction of a second from the end of a clip.
// This allowance stays inside the chart's reserved outro.
export function fitsClip(seconds: number, duration: number) {
  return seconds + 0.15 >= duration;
}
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
const PERFECT_POINTS = 1000;
export function scorePercent(score: number, arrows: number) {
  const maximum = arrows * PERFECT_POINTS;
  if (score === maximum) return "100%";
  return Math.min(99.9, Math.round(1000 * score / maximum) / 10) + "%";
}
export class Round {
  score = 0;
  combo = 0;
  max = 0;
  hits = 0;
  get percentage() {
    return scorePercent(this.score, this.notes.length);
  }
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
    this.score += rating === "Perfect" ? PERFECT_POINTS : 650;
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

// Playable travel time for every chart. Slot order no longer speeds notes up.
export const approachTimes = [1.22,1.22,1.22,1.22,1.22,1.22,1.22,1.22,1.22,1.22];
export function approachSeconds(_level: number) {
  return 1.22;
}
type Track = Pick<Song,"title"|"artist"|"audio"|"bpm"|"offset">;
// Charts follow each song's whole-beat accents. Slot order is not a difficulty target.
const songCharts: Record<string, Song["notes"]> = {
  "Into the Groove": [[2,"D"],[4,"R"],[7,"U"],[10,"D"],[12,"R"],[16,"D"],[20,"D"],[22,"U"],[24,"D"],[26,"U"],[28,"R"],[30,"D"],[32,"R"],[34,"U"],[36,"D"],[37,"R"]],
  "Music and Me": [[3,"L"],[4,"D"],[5,"U"],[7,"L"],[8,"D"],[9,"U"],[11,"L"],[12,"D"],[13,"U"],[15,"L"],[16,"D"],[17,"UD"],[19,"L"],[20,"D"],[21,"U"],[23,"L"],[24,"DU"],[25,"U"],[27,"L"],[28,"D"],[29,"U"],[31,"L"],[32,"D"],[33,"U"],[35,"L"],[36,"D"],[37,"U"],[39,"L"],[40,"D"],[41,"U"],[43,"L"],[44,"D"],[45,"U"]],
  "claws": [[5,"U"],[7,"L"],[8,"D"],[9,"U"],[13,"D"],[17,"U"],[21,"D"],[24,"L"],[25,"U"],[29,"D"],[32,"L"],[33,"U"],[34,"R"],[36,"DU"],[37,"U"],[38,"R"],[39,"L"],[40,"D"],[41,"U"],[42,"R"],[44,"D"],[46,"R"],[47,"L"],[48,"D"],[49,"U"],[50,"R"],[52,"D"],[53,"U"],[54,"R"],[55,"L"],[56,"D"],[57,"U"],[58,"RL"],[60,"D"],[62,"R"],[63,"L"],[64,"D"],[65,"U"]],
  "On Your Mind": [[4,"D"],[5,"U"],[8,"D"],[9,"U"],[10,"R"],[12,"D"],[13,"U"],[15,"L"],[17,"U"],[18,"R"],[20,"D"],[21,"U"],[22,"R"],[24,"D"],[25,"U"],[26,"R"],[28,"D"],[29,"U"],[31,"L"],[33,"U"],[34,"R"],[35,"L"],[37,"U"],[38,"R"],[39,"L"],[40,"D"],[41,"U"],[43,"LR"],[44,"D"],[45,"U"],[46,"R"],[47,"L"],[49,"U"],[51,"L"],[53,"U"],[54,"R"],[55,"L"],[56,"D"],[57,"U"],[58,"R"],[59,"L"],[61,"U"],[62,"R"],[63,"L"],[65,"UD"],[66,"R"],[67,"L"],[69,"U"],[70,"R"]],
  "Under Your Spell": [[4,"D"],[7,"L"],[8,"D"],[11,"L"],[12,"D"],[15,"L"],[16,"D"],[19,"L"],[20,"D"],[23,"L"],[24,"D"],[27,"L"],[28,"D"],[31,"L"],[32,"DU"],[33,"U"],[35,"L"],[36,"D"],[39,"L"],[40,"D"],[43,"L"],[44,"D"],[47,"L"],[48,"D"],[51,"L"],[52,"D"],[55,"L"],[56,"D"],[59,"L"],[60,"DU"],[63,"L"],[64,"D"],[65,"U"],[67,"L"],[68,"D"],[69,"U"],[71,"L"]],
  "Love$ick": [[7,"L"],[11,"R"],[15,"L"],[19,"R"],[23,"L"],[27,"R"],[31,"L"],[33,"U"],[35,"L"],[36,"DU"],[37,"U"],[39,"L"],[40,"D"],[41,"U"],[42,"R"],[43,"L"],[44,"D"],[46,"R"],[47,"L"],[48,"D"],[49,"U"],[50,"RL"],[51,"L"],[52,"D"],[53,"U"],[55,"L"],[56,"D"],[57,"U"],[58,"R"],[59,"L"],[60,"D"],[62,"R"],[63,"L"],[64,"D"],[65,"U"],[66,"R"],[67,"L"],[68,"D"],[69,"U"],[71,"L"],[72,"D"],[73,"U"],[74,"R"],[75,"L"],[76,"D"],[78,"R"],[79,"L"],[80,"D"],[81,"U"],[83,"L"],[84,"D"],[85,"U"],[87,"L"]],
  "Sfire 6": [[3,"U"],[4,"D"],[5,"L"],[7,"R"],[8,"D"],[9,"L"],[10,"R"],[11,"U"],[12,"D"],[13,"L"],[15,"UD"],[16,"D"],[17,"R"],[18,"U"],[19,"L"],[20,"D"],[21,"R"],[23,"U"],[24,"D"],[25,"L"],[27,"RL"],[28,"D"],[29,"R"],[31,"U"],[32,"D"],[33,"L"],[34,"R"],[35,"U"],[36,"D"],[37,"L"],[39,"UD"],[40,"D"],[41,"R"],[43,"U"],[44,"D"],[45,"L"],[47,"R"],[48,"D"],[49,"U"],[51,"RL"],[52,"D"],[53,"L"],[55,"U"],[56,"D"],[57,"R"],[59,"L"],[60,"D"],[61,"U"],[62,"D"]],
  "Nothing Baby": [[4,"D"],[5,"U"],[6,"R"],[7,"L"],[8,"D"],[10,"R"],[12,"DU"],[14,"R"],[15,"L"],[16,"D"],[18,"R"],[20,"D"],[21,"U"],[22,"RL"],[24,"D"],[26,"R"],[28,"D"],[29,"U"],[30,"R"],[32,"D"],[34,"R"],[36,"D"],[38,"R"],[40,"D"],[42,"R"],[44,"D"],[46,"R"],[48,"D"],[50,"R"],[52,"D"],[54,"R"],[56,"D"],[58,"R"],[60,"D"],[62,"R"],[64,"D"]],
  "Underground": [[6,"R"],[8,"D"],[10,"R"],[12,"D"],[13,"U"],[14,"RL"],[16,"D"],[18,"R"],[20,"D"],[22,"R"],[24,"D"],[26,"R"],[28,"D"],[29,"U"],[30,"RL"],[32,"D"],[34,"R"],[36,"D"],[37,"U"],[38,"R"],[40,"D"],[42,"R"],[44,"D"],[50,"R"],[54,"U"],[56,"D"],[60,"L"],[63,"R"],[64,"D"],[65,"U"],[68,"D"],[69,"U"],[70,"R"],[72,"D"],[74,"R"],[76,"D"],[77,"U"],[78,"R"],[80,"D"],[84,"L"],[86,"D"],[87,"U"]],
  "perfect": [[4,"D"],[5,"U"],[6,"R"],[7,"L"],[8,"D"],[10,"R"],[12,"D"],[14,"R"],[16,"D"],[18,"R"],[20,"D"],[22,"R"],[24,"D"],[25,"U"],[26,"R"],[28,"D"],[30,"R"],[32,"D"],[34,"R"],[38,"U"],[40,"DU"],[42,"R"],[44,"D"],[46,"R"],[48,"D"],[50,"R"],[52,"D"],[54,"R"],[56,"D"],[58,"R"],[60,"D"],[62,"R"],[64,"D"],[66,"R"],[68,"D"],[70,"RL"],[72,"D"],[74,"R"],[76,"D"],[78,"R"]],
};
function noteTime(beat: number, bpm: number, offset: number) {
  return offset + beat * 60 / bpm;
}
function inChartWindow(beat: number, bpm: number, offset: number, duration: number) {
  const t = noteTime(beat, bpm, offset);
  return t >= 1 && t <= duration - 0.4;
}
function fallbackChart(bpm: number, offset: number, duration: number): Song["notes"] {
  const first = Math.ceil((1.65-offset)*bpm/60);
  const last = Math.floor((duration-0.4-offset)*bpm/60);
  const step = bpm >= 120 ? 2 : 1;
  const phrase = "LRUD";
  const notes: Song["notes"] = [];
  for (let beat = first, i = 0; beat <= last; beat += step, i++)
    notes.push([beat, phrase[i % phrase.length]]);
  if (notes.length && notes[notes.length-1][0] !== last)
    notes.push([last, phrase[notes.length % phrase.length]]);
  return notes;
}
export function buildLevels(full: Song, tracks: (Track|null)[] = []): Song[] {
  return Array.from({length: 10}, (_, i) => {
    const track = tracks[i] ?? full;
    const {bpm,offset} = track;
    const notes: Song["notes"] = [];
    // Level 1 stays 20 seconds. Levels 2-10 last a clean 30 seconds.
    const duration = i ? 30 : 20;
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
      if (notes.length===17) return {...full,duration:20,notes};
      notes.length=0;
    }
    if (!(bpm>=90 && bpm<=180 && Number.isFinite(offset))) throw Error("Invalid track timing");
    const designed = songCharts[track.title];
    const source = designed ?? fallbackChart(bpm, offset, duration);
    for (const [beat, key] of source)
      if (inChartWindow(beat, bpm, offset, duration)) notes.push([beat, key]);
    if (!notes.length) throw Error("Invalid chart");
    return {...track,notes,duration};
  });
}
