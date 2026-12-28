import "@fontsource/orbitron/latin-900.css";
import "@fontsource/chakra-petch/latin-500.css";
import "@fontsource/chakra-petch/latin-700-italic.css";
import "@fontsource/jersey-10/latin-400.css";
import "@fontsource/bungee/latin-400.css";
import "./style.css";
import featured from "./featured.json";
import featuredSong from "./featured-song.json";
import { Music, Round, fromChart, isRemoteAudio, lastNoteTime, type Song } from "./game";
import { pages, labels } from "./content";
const el = (id: string) => document.getElementById(id)!;
const body = document.body,
  dialog = document.querySelector("dialog")!,
  article = document.querySelector("article")!;
const music = new Music(),
  keys = "ULRD",
  letters = "WADS",
  angles = [0, -90, 90, 180];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let song: Song,
  round: Round,
  seq = 0,
  active = false,
  buffer: AudioBuffer | undefined,
  judgement = 0;
const state = () => body.dataset.page;
function page(p: string) {
  body.dataset.page = p;
  el("board").inert = p === "intro";
  el("intro").inert = p !== "intro";
  el("end").inert = p !== "menu";
  el("skip").inert = p === "menu";
}
page("intro");
const targets = [...keys].map((key, i) => {
  const b = document.createElement("button");
  b.className = "target dir" + key;
  b.innerHTML = `<span class="disc" style="--rot:${angles[i]}deg"></span><kbd>${letters[i]}</kbd><em>${labels[i]}</em>`;
  b.setAttribute("aria-label", key + " " + letters[i]);
  b.onpointerdown = (e) => {
    if (active) {
      e.preventDefault();
      press(i);
    }
  };
  b.onclick = (e) => {
    if (state() === "menu") openPage(i);
    else if (!e.detail) press(i);
  };
  el("targets").append(b);
  return b;
});
function openPage(i: number) {
  article.innerHTML = "<h2>" + labels[i] + "</h2>" + pages[i];
  dialog.setAttribute("aria-label", labels[i]);
  dialog.showModal();
  dialog.scrollTop = 0;
  if (i === 2)
    el("demo").onclick = () => {
      dialog.close();
      start();
    };
}
el("back").onclick = () => dialog.close();
el("sound").onclick = () => {
  music.muted = !music.muted;
  music.volume();
  el("sound").setAttribute(
    "aria-label",
    music.muted ? "Unmute audio" : "Mute audio",
  );
  el("waves").setAttribute(
    "d",
    music.muted ? "M16 9l6 6m0-6-6 6" : "M16 8q4 4 0 8M19 5q7 7 0 14",
  );
};
let demo: Song | undefined;
const previewTrack = fromChart(featuredSong, featuredSong.audio.url);
function selectSong(next: Song, decoded?: AudioBuffer) {
  buffer = decoded;
  song = next;
  el("track").textContent = "tune: " + next.title + " — " + next.artist;
}
selectSong(previewTrack);
music.preload(previewTrack.audio);
const ready = fetch("./song.json")
  .then((r) => r.json())
  .then((s) => {
    demo = s;
    return true;
  })
  .catch(() => false);
el("title").onclick = () => {
  if (el("dance").hasAttribute("aria-busy")) return;
  article.innerHTML = `<h2>Track select</h2>
    <h3>Altogether — Warpstr</h3>
    <p>The default track is the official 30-second preview from <i>Only Because I Want To</i>. The chart starts 3.028 seconds into that excerpt. You can optionally use a matching local copy instead.</p>
    <button id="usePreview">Use the Altogether preview</button>
    <label class="filepick">Choose audio file<input id="audioFile" type="file" accept="audio/*,.m4a,.wav,.mp3"></label>
    <p id="notice" role="status">A local file stays on this device until you reload.</p>
    <button id="useDemo">Use the demo track</button>`;
  dialog.setAttribute("aria-label", "Track select");
  dialog.showModal();
  dialog.scrollTop = 0;
  const input = el("audioFile") as HTMLInputElement;
  const notice = el("notice");
  const useDemo = el("useDemo") as HTMLButtonElement;
  const usePreview = el("usePreview") as HTMLButtonElement;
  usePreview.onclick = () => {
    selectSong(previewTrack);
    music.preload(previewTrack.audio);
    dialog.close();
    el("dance").focus();
  };
  useDemo.onclick = async () => {
    await ready;
    if (!demo) { notice.textContent = "Demo unavailable."; return; }
    selectSong(demo);
    dialog.close();
  };
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    input.disabled = useDemo.disabled = usePreview.disabled = true;
    notice.textContent = "Checking audio…";
    try {
      if (file.size > 32 * 1024 * 1024) throw Error();
      music.ctx ??= new AudioContext({latencyHint: "interactive"});
      const decoded = await music.ctx.decodeAudioData(await file.arrayBuffer());
      const next = fromChart(featured, previewTrack.audio);
      if (decoded.duration < next.duration - .05 || decoded.duration > next.duration + .5) {
        notice.textContent = "Choose the matching 29.976-second excerpt. A full song will not line up.";
        return;
      }
      await ready;
      if (!dialog.open || !input.isConnected) return;
      selectSong(next, decoded);
      dialog.close();
      el("dance").focus();
    } catch {
      notice.textContent = "Couldn’t read that clip. Try a playable MP3, M4A or WAV under 32 MB.";
    } finally {
      input.value = "";
      input.disabled = useDemo.disabled = usePreview.disabled = false;
    }
  };
};
function finish(completed = false, error = false) {
  seq++;
  active = false;
  music.stop();
  page("menu");
  if (error) el("skip").inert = false;
  el("lanes").replaceChildren();
  el("judge").textContent = "";
  targets.forEach((b, i) => b.setAttribute("aria-label", labels[i]));
  let text = error ? "Audio unavailable · Try again below" : "";
  if (completed) {
    let best = round.score;
    try {
      let key = "best:" + JSON.stringify(song);
      best = Math.max(best, Number(localStorage.getItem(key)) || 0);
      localStorage.setItem(key, String(best));
    } catch {}
    text = `${round.score} pts · ${Math.round((round.hits / round.notes.length) * 100)}% hit · ${round.max}× combo · Best ${best}`;
  }
  el("summary").textContent = text;
  el("again").textContent = completed
    ? "↻  Play again"
    : error
      ? "↻  Try again"
      : "▶  Dance";
  el("dance").removeAttribute("aria-busy");
}
el("skip").onclick = () => finish();
el("again").onclick = el("dance").onclick = () => start();
async function start() {
  if (active || el("dance").hasAttribute("aria-busy")) return;
  const id = ++seq;
  el("dance").setAttribute("aria-busy", "true");
  el("again").textContent = "Loading…";
  const remote = !buffer && isRemoteAudio(song.audio);
  const timer = setTimeout(() => {
    if (id === seq) finish(false, true);
  }, remote ? 15000 : 8500);
  try {
    const previewPlayback = remote
      ? music.playUrl(song.audio, song.duration, lastNoteTime(song))
      : undefined;
    await music.activate();
    if (previewPlayback) await previewPlayback;
    else {
      if (!buffer) {
        if (!(await ready) || !song.audio) throw Error();
        buffer = await music.ctx!.decodeAudioData(
          await (await fetch("./" + song.audio)).arrayBuffer(),
        );
      }
      if (!(song.duration <= buffer.duration + 0.05)) throw Error();
    }
    if (id !== seq) return;
    if (remote && music.media?.duration && song.duration > music.media.duration + 0.5)
      throw Error();
    round = new Round(song);
    targets.forEach((b, i) =>
      b.setAttribute(
        "aria-label",
        ["Up or W", "Left or A", "Right or D", "Down or S"][i],
      ),
    );
    const notes = round.notes.map((n) => {
      const a = document.createElement("div");
      a.className = "note dir" + n.key;
      a.setAttribute("aria-hidden", "true");
      a.style.setProperty("--rot", angles[keys.indexOf(n.key)] + "deg");
      el("lanes").append(a);
      return a;
    });
    page("play");
    active = true;
    if (!remote) music.play(buffer!, song.duration, lastNoteTime(song));
    paint();
    function tick() {
      if (id !== seq) return;
      const t = music.time();
      if (music.ended() && t < song.duration - 0.25) return finish(false, true);
      if (t >= song.duration || music.ended()) return finish(true);
      if (round.miss(t)) paint("Miss");
      const phase = ((t - song.offset) * song.bpm) / 60;
      el("core").style.transform =
        "scale(" +
        (reduced.matches
          ? 1
          : 1 + 0.25 * Math.exp(-6 * (phase - Math.floor(phase)))) +
        ")";
      el("progress").style.width = Math.max(0, (100 * t) / song.duration) + "%";
      round.notes.forEach((n, i) => {
        const p = 1 + (t - n.time) / 1.22,
          a = notes[i];
        a.hidden = n.done || p < 0;
        if (!a.hidden) {
          a.style.setProperty("--p", String(Math.min(1.09, p)));
          a.style.opacity = String(Math.min(1, p * 5));
        }
      });
      requestAnimationFrame(tick);
    }
    tick();
  } catch {
    if (id === seq) finish(false, true);
  } finally {
    clearTimeout(timer);
  }
}
function paint(word = "") {
  el("score").textContent = String(round.score).padStart(5, "0");
  el("combo").textContent = round.combo + "×";
  const label = el("judge");
  clearTimeout(judgement);
  label.getAnimations().forEach((animation) => animation.cancel());
  label.textContent = word;
  label.dataset.rating = word;
  if (!word) return;
  const miss = word === "Miss";
  const perfect = word === "Perfect";
  const duration = perfect ? 540 : 460;
  if (!reduced.matches) {
    const frames = miss
      ? [
          { transform: "translateX(-9%) rotate(-6deg)", opacity: 0.3 },
          { transform: "translateX(7%) rotate(3deg)", opacity: 1, offset: 0.15 },
          { transform: "translateX(-4%) rotate(-2deg)", offset: 0.29 },
          { transform: "translateX(0)", opacity: 1, offset: 0.66 },
          { transform: "translateY(75%) rotate(7deg)", opacity: 0 }
        ]
      : [
          { transform: "translateY(30%) scale(.45) skew(-15deg)", opacity: 0 },
          { transform: perfect ? "scale(1.26) skew(-12deg)" : "scale(1.09) skew(-12deg)", opacity: 1, offset: .16 },
          { transform: "scale(1) skew(-12deg)", offset: .32 },
          { transform: "translateY(-8%) skew(-12deg)", opacity: 1, offset: .64 },
          { transform: "translateY(-70%) skew(-12deg)", opacity: 0 }
        ];
    label.animate(frames, { duration, easing: "ease-out", fill: "forwards" });
  }
  judgement = window.setTimeout(() => (label.textContent = ""), duration);
}

function burst(target: HTMLElement, perfect: boolean) {
  const ring = document.createElement("i");
  ring.className = "burst";
  target.append(ring);
  ring.animate([{scale: ".48", opacity: 1}, {scale: "1.55", opacity: 0}],
    {duration: 330, easing: "ease-out"}).onfinish = () => ring.remove();
  if (!perfect) return;
  for (let k = 0; k < 8; k++) {
    const spark = document.createElement("i");
    spark.className = "spark";
    const axis = "rotate(" + (k * 45 + 18) + "deg)";
    target.append(spark);
    spark.animate([
      {transform: axis + " translateY(-150%)", opacity: 1},
      {transform: axis + " translateY(" + (k % 2 ? -540 : -710) + "%) scale(.2)", opacity: 0}
    ], {duration: 370, easing: "ease-out"}).onfinish = () => spark.remove();
  }
}
function press(i: number) {
  if (!active) return;
  const word = round.hit(keys[i], music.time());
  if (word) {
    paint(word);
    if (!reduced.matches) burst(targets[i], word === "Perfect");
  }
  if (!reduced.matches)
    targets[i]
      .querySelector("span")!
      .animate(
        [
          {
            scale: ".85",
            filter: word ? "brightness(1.55) drop-shadow(0 0 16px #ff38b6)" : "brightness(.76)",

          },
          { scale: "1" },
        ],
        { duration: 240 },
      );
}
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey || dialog.open) return;
  if (e.key === "Escape" && state() !== "menu") return finish();
  const i = Math.max(
    letters.indexOf(e.key.toUpperCase()),
    ["ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"].indexOf(e.key),
  );
  if (i >= 0) {
    e.preventDefault();
    if (!e.repeat) {
      if (active) press(i);
      else if (state() === "menu") openPage(i);
    }
  } else if (
    state() === "intro" &&
    ["Enter", " "].includes(e.key) &&
    e.target === body &&
    !e.repeat
  )
    start();
});
import("./glints").catch(() => {});
