import "@fontsource/orbitron/latin-900.css";
import "@fontsource/chakra-petch/latin-500.css";
import "@fontsource/chakra-petch/latin-700-italic.css";
import "@fontsource/jersey-10/latin-400.css";
import "@fontsource/bungee/latin-400.css";
import "./style.css";
import { levels as catalog, loadPublishedCharts } from "./levels";
import order from "./level-order.json";
import {picker} from "./picker";
import { Music, Round, fitsClip, approachSeconds, isRemoteAudio, lastNoteTime, type Song } from "./game";
import { pages, labels, photos } from "./content";
const el = (id: string) => document.getElementById(id)!;
const body = document.body,
  dialog = document.querySelector("dialog")!,
  article = document.querySelector("article")!;
const music = new Music(),
  keys = "ULRD",
  letters = "WADS",
  angles = [0, -90, 90, 180];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let round: Round,
  seq = 0,
  active = false,
  paused = false,
  buffer: AudioBuffer | undefined,
  bufferedUrl = "",
  judgement = 0;
const state = () => body.dataset.page;
function page(p: string) {
  body.dataset.page = p;
  el("board").inert = p === "intro";
  el("intro").inert = p !== "intro";
  el("end").inert = p !== "menu";
  el("skip").inert = p === "menu";
  el("pause").hidden = p !== "play";
  el("pause").inert = p !== "play";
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
      press(i, e.timeStamp);
    }
  };
  b.onclick = (e) => {
    if (state() === "menu") openPage(i);
    else if (!e.detail) press(i, e.timeStamp);
  };
  el("targets").append(b);
  return b;
});
const viewer = el("viewer") as HTMLDialogElement;
let photoIndex = 0;
function showPhoto(index: number) {
  photoIndex = (index + photos.length) % photos.length;
  const image = el("full-photo") as HTMLImageElement;
  Object.assign(image, photos[photoIndex]);
  el("position").textContent = `${photoIndex + 1} / ${photos.length}`;
  if (!viewer.open) viewer.showModal();
}
el("gallery-back").onclick = () => viewer.close();
el("previous-photo").onclick = () => showPhoto(photoIndex - 1);
el("next-photo").onclick = () => showPhoto(photoIndex + 1);
viewer.onkeydown = (event) => {
  if (event.key === "ArrowLeft") showPhoto(photoIndex - 1);
  if (event.key === "ArrowRight") showPhoto(photoIndex + 1);
};
const sections = ["about", "experience", "projects", "gallery"];
function openPage(i: number, push = true) {
  if (push) history.pushState(null, "", "#" + sections[i]);
  el("recap").hidden = true;
  article.innerHTML = (i === 0 || i === 3 ? "" : "<h2>" + labels[i] + "</h2>") + pages[i];
  article.querySelectorAll<HTMLButtonElement>("[data-photo]").forEach(button => {
    button.onclick = () => showPhoto(Number(button.dataset.photo));
  });
  dialog.setAttribute("aria-label", labels[i]);
  dialog.showModal();
  dialog.scrollTop = 0;
  const preview = article.querySelector("iframe");
  if (preview) {
    // Keep the entire desktop landing page visible at any card width.
    const resize = new ResizeObserver(([entry]) => {
      preview.style.transform = `scale(${entry.contentRect.width / Number(preview.width)})`;
    });
    resize.observe(preview.parentElement!);
    dialog.addEventListener("close", () => {
      resize.disconnect();
      preview.remove();
    }, { once: true });
  }
  if (i === 2)
    el("demo").onclick = () => {
      history.replaceState(null, "", "#menu");
      dialog.close();
      dance();
    };
}
function backToMenu() {
  if (sections.includes(location.hash.slice(1))) history.back();
  else dialog.close();
}
el("back").onclick = backToMenu;
dialog.addEventListener("cancel", event => {
  if (sections.includes(location.hash.slice(1))) {
    event.preventDefault();
    backToMenu();
  }
});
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
const testing = parent !== window && location.search === "?playtest";
// Keep chart and score IDs stable when the play order changes.
const orderedLevels = () => order.map(id => catalog[id - 1]);
let levels = orderedLevels();
let chartsReady = testing;
const chartLoad = testing ? Promise.resolve() : loadPublishedCharts().then(() => {
  levels = orderedLevels();
  chartsReady = true;
});
function waitForCharts(resume: () => void) {
  if (chartsReady) return false;
  const pending = seq;
  el("dance").setAttribute("aria-busy", "true");
  el("chart-status").textContent = "Loading charts…";
  if (state() === "menu") el("again").textContent = "Loading…";
  void chartLoad.then(() => {
    if (pending !== seq) return;
    el("dance").removeAttribute("aria-busy");
    el("chart-status").textContent = "";
    if (state() === "menu") el("again").textContent = "Dance →";
    if (!dialog.open) resume();
  });
  return true;
}
let level = 0;
const controls = el("controls") as HTMLDialogElement;
function dance() {
  if (dialog.open || controls.open || active || el("dance").hasAttribute("aria-busy")) return;
  controls.showModal();
}
el("close-controls").onclick = () => controls.close();
el("continue-dance").onclick = () => {
  controls.close();
  start(0);
};
let lastScore = 0, runId = crypto.randomUUID();
let song = levels[level];
if (!testing) music.preload(song.audio);
else {
  el("skip").textContent = "Back to editor";
  window.addEventListener("preview-chart", (event) => {
    const { chart, index, audio } = (event as CustomEvent).detail;
    levels[index] = {...chart, audio: ""};
    buffer = audio;
    bufferedUrl = "";
    start(index);
  });
}

function setPaused(next: boolean) {
  if (!active || paused === next) return;
  paused = next;
  if (paused) music.pause();
  else music.resume();
  el("paused").hidden = !paused;
  el("pause").textContent = paused ? "Resume" : "Pause";
  el("pause").setAttribute("aria-label", paused ? "Resume" : "Pause");
}
function stopRound() {
  seq++;
  active = false;
  paused = false;
  el("paused").hidden = true;
  el("pause").textContent = "Pause";
  el("pause").setAttribute("aria-label", "Pause");
  music.stop();
}
function finish(completed = false, error = false) {
  stopRound();
  if (completed) round.miss(Infinity);
  if (testing) {
    parent.postMessage({type:"chart-result",message:error ? "Could not play this audio." :
      completed ? round.score.toLocaleString("en-US")+" ("+round.percentage+") · "+round.hits+"/"+round.notes.length+" hits · "+round.max+"× combo" : "Playtest stopped."},location.origin);
    return;
  }
  if (!location.hash) history.pushState(null, "", "#menu");
  page("menu");
  el("recap").hidden = true;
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
    const recap = el("recap");
    recap.textContent = `Level ${level + 1} complete\n${round.score.toLocaleString("en-US")} (${round.percentage})\n${round.max}× combo · Best ${best}`;
    recap.hidden = false;
    const finishedRun = seq;
    setTimeout(() => {
      if (seq === finishedRun) recap.hidden = true;
    }, 1600);
  }
  el("summary").textContent = text;
  const next = (level + 1) % levels.length;
  el("again").textContent = completed ? `Play level ${next + 1} →` : error ? "Try again" : "Dance →";
  el("dance").removeAttribute("aria-busy");
  el("again").onclick = completed ? () => start(next) : error ? () => start(level) : dance;
  lastScore = completed ? round.score : 0;
  el("levels").textContent = completed ? "Leaderboard & replay" : "Levels & leaderboard";
  el("levels").onclick = completed
    ? () => picker(levels, level, start, lastScore, runId, true)
    : selectLevel;
}
el("skip").onclick = () => finish();
el("pause").onclick = () => setPaused(!paused);
function selectLevel() {
  if(active || dialog.open || el("dance").hasAttribute("aria-busy")) return;
  if (!waitForCharts(selectLevel))
    picker(levels, level, start, lastScore, runId);
}
el("dance").onclick = dance;
async function start(index = 0) {
  if (active || el("dance").hasAttribute("aria-busy")) return;
  if (waitForCharts(() => start(index))) return;
  runId = crypto.randomUUID();
  lastScore = 0;
  level = index;
  song = levels[level];
  el("level").textContent = String(level + 1);
  el("recap").hidden = true;
  const id = ++seq;
  el("dance").setAttribute("aria-busy", "true");
  el("again").textContent = "Loading…";
  const remote = isRemoteAudio(song.audio);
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
      if (!buffer || bufferedUrl!==song.audio) {
        if (!song.audio) throw Error();
        const decoded = await music.ctx!.decodeAudioData(
          await (await fetch("./" + song.audio)).arrayBuffer(),
        );
        if (id!==seq) return;
        buffer=decoded;
        bufferedUrl=song.audio;
      }
      if (!fitsClip(buffer.duration, song.duration)) throw Error();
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
      a.innerHTML = '<span class="glyph"></span>';
      a.setAttribute("aria-hidden", "true");
      a.style.setProperty("--rot", angles[keys.indexOf(n.key)] + "deg");
      el("lanes").append(a);
      return a;
    });
    page("play");
    el("tune").textContent = "tune: " + song.title + " — " + song.artist;
    paused = false;
    el("paused").hidden = true;
    el("pause").textContent = "Pause";
    el("pause").setAttribute("aria-label", "Pause");
    active = true;
    if (!remote) music.play(buffer!, song.duration, lastNoteTime(song));
    paint();
    function tick() {
      if (id !== seq) return;
      if (paused) {
        requestAnimationFrame(tick);
        return;
      }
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
        const p = 1 + (t - n.time) / approachSeconds(level),
          a = notes[i];
        a.hidden = n.done || p < 0;
        if (!a.hidden) {
          a.style.setProperty("--p", String(.15 + .85*Math.min(1.1, p)));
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
  el("score").textContent = round.score.toLocaleString("en-US");
  el("percentage").textContent = "(" + round.percentage + ")";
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
  ring.animate([{scale: ".48", opacity: .55}, {scale: "1.55", opacity: 0}],
    {duration: 330, easing: "ease-out"}).onfinish = () => ring.remove();
  if (!perfect) return;
  for (let k = 0; k < 8; k++) {
    const spark = document.createElement("i");
    spark.className = "spark";
    const axis = "rotate(" + (k * 45 + 18) + "deg)";
    target.append(spark);
    spark.animate([
      {transform: axis + " translateY(-150%)", opacity: .7},
      {transform: axis + " translateY(" + (k % 2 ? -540 : -710) + "%) scale(.2)", opacity: 0}
    ], {duration: 370, easing: "ease-out"}).onfinish = () => spark.remove();
  }
}
function heardTime(stamp?: number) {
  const now = music.time();
  if (!stamp) return now;
  const delay = (performance.now() - stamp) / 1000;
  return delay > 0 && delay < 0.2 ? now - delay : now;
}
function press(i: number, stamp?: number) {
  if (!active || paused) return;
  const t = heardTime(stamp);
  const word = round.hit(keys[i], t);
  if (word) {
    paint(word);
    if (word !== "Miss" && !reduced.matches) burst(targets[i], word === "Perfect");
  }
  if (!reduced.matches)
    targets[i]
      .querySelector("span")!
      .animate(
        [
          {
            scale: ".93",
            filter: word && word !== "Miss" ? "brightness(1.09)" : "brightness(.9)",
          },
          { scale: "1" },
        ],
        { duration: 240 },
      );
}
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey || controls.open || dialog.open) return;
  if (e.key === "Escape" && state() === "play") {
    e.preventDefault();
    if (!e.repeat) setPaused(!paused);
    return;
  }
  if (e.key === "Escape" && state() !== "menu") return finish();
  const i = Math.max(
    letters.indexOf(e.key.toUpperCase()),
    ["ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"].indexOf(e.key),
  );
  if (i >= 0) {
    e.preventDefault();
    if (!e.repeat) {
      if (active) press(i, e.timeStamp);
      else if (state() === "menu") openPage(i);
    }
  } else if (
    state() === "intro" &&
    ["Enter", " "].includes(e.key) &&
    e.target === body &&
    !e.repeat
  )
    dance();
});
// Give a directly linked panel a menu entry so Back stays in the portfolio.
function restorePortfolio() {
  const section = sections.indexOf(location.hash.slice(1));
  if (viewer.open) viewer.close();
  if (dialog.open) dialog.close();
  if (controls.open) controls.close();
  if (!location.hash) {
    if (active || el("dance").hasAttribute("aria-busy")) {
      stopRound();
      el("lanes").replaceChildren();
      el("dance").removeAttribute("aria-busy");
      el("chart-status").textContent = "";
    }
    page("intro");
    return;
  }
  if (state() !== "menu") finish();
  if (section >= 0) openPage(section, false);
}
if (!testing) {
  const section = sections.indexOf(location.hash.slice(1));
  if (section >= 0) {
    history.replaceState(null, "", "#menu");
    finish();
    openPage(section);
  } else if (location.hash === "#menu") finish();
  window.addEventListener("popstate", restorePortfolio);
}
import("./glints").catch(() => {});
