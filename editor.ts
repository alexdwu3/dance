import order from "./level-order.json";
import { clip, projectAudio } from "./editor-audio";
import "@fontsource/orbitron/latin-900.css";
import "@fontsource/chakra-petch/latin-500.css";
import "@fontsource/chakra-petch/latin-700-italic.css";
import "./editor.css";
import { levels, loadPublishedCharts, originals, revisions } from "./levels";
import {
  admin,
  SCORES_HOST,
  type HistoryData,
  type Published,
} from "./charts-api";
import { Round, fitsClip } from "./game";
import {
  applyChart,
  clean,
  readChart,
  snap,
  type Chart,
  type Tap,
} from "./chart";
const el = (id: string) => document.getElementById(id)!;
const field = (id: string) => el(id) as HTMLInputElement;
const num = (id: string) => Number(field(id).value);
const keys = "ULRD",
  glyph = "↑←→↓";
const grid = el("grid"),
  timeline = el("timeline"),
  scroll = el("scroll");
const preview = el("preview") as HTMLDialogElement;
const ctx = new AudioContext({ latencyHint: "interactive" });
let index = 0,
  base = levels[0],
  draft: Chart,
  audio: AudioBuffer | undefined;
let past: Chart[] = [],
  future: Chart[] = [],
  selected = -1,
  position = 0;
let transport: AudioBufferSourceNode | undefined,
  recording = false,
  origin = 0,
  from = 0,
  rate = 1;
let frame = 0,
  loadToken = 0;
let chordStart = -1,
  chordTime = 0;
const status = (message: string) => (el("state").textContent = message);
const percent = (t: number) => (100 * t) / base.duration + "%";
const storage = () => "dance:chart:v1:" + index + ":" + base.title;
function original(): Chart {
  const { title, artist, duration, bpm, offset } = base;
  const taps = new Round(base).notes.map(({ time, key }) => ({ time, key }));
  return {
    level: index + 1,
    title,
    artist,
    duration,
    bpm,
    offset,
    taps: clean(taps, duration),
  };
}
function save() {
  try {
    localStorage.setItem(storage(), JSON.stringify(draft));
    el("save").textContent = "Saved locally";
  } catch {
    el("save").textContent = "Storage unavailable";
  }
}
function checkpoint() {
  past.push(structuredClone(draft));
  if (past.length > 80) past.shift();
  future = [];
}
function setTaps(taps: Tap[], message = "", history = true) {
  if (history) checkpoint();
  draft.taps = clean(taps, base.duration);
  selected = -1;
  save();
  drawNotes();
  status(message);
}
function update() {
  field("bpm").value = String(draft.bpm);
  field("offset").value = String(Math.round(draft.offset * 1000));
  selected = -1;
  save();
  draw();
}
function choose(i: number) {
  stop();
  index = i;
  field("level").value = String(i);
  try {
    sessionStorage.setItem("dance:editing", String(i));
  } catch {}
  base = levels[i];
  audio = undefined;
  position = 0;
  void loadAudio();
  draft = original();
  past = [];
  future = [];
  let msg = "Live chart copied";
  try {
    const raw = localStorage.getItem(storage());
    if (raw) {
      draft = readChart(JSON.parse(raw), base, i + 1);
      msg = "Draft restored";
    }
  } catch {}
  el("title").textContent = base.title;
  el("artist").textContent = base.artist;
  el("duration").textContent = "/ " + base.duration + " s";
  scroll.scrollLeft = 0;
  status(msg);
  update();
  cursor();
}
const displayLevel = () => order.indexOf(index + 1) + 1;
order.forEach((id, i) =>
  (el("level") as HTMLSelectElement).add(
    new Option("Level " + (i + 1), String(id - 1)),
  ),
);
el("level").onchange = () => choose(num("level"));
function cursor() {
  el("time").textContent = position.toFixed(3).padStart(6, "0");
  el("cursor").style.left = percent(position);
  const x = (position / base.duration) * timeline.clientWidth;
  if (
    transport &&
    (x > scroll.scrollLeft + scroll.clientWidth * 0.9 || x < scroll.scrollLeft)
  )
    scroll.scrollLeft = x - scroll.clientWidth * 0.15;
}
function drawNotes() {
  grid.querySelectorAll(".tap").forEach((n) => n.remove());
  draft.taps.forEach(({ key, time }, i) => {
    const tap = document.createElement("span");
    tap.className = "tap" + (i === selected ? " selected" : "");
    tap.dataset.index = String(i);
    tap.textContent = glyph[keys.indexOf(key)];
    tap.style.left = percent(time);
    tap.style.top = (keys.indexOf(key) + 0.5) * 25 + "%";
    tap.title = key + " · " + time.toFixed(3) + " s";
    grid.append(tap);
  });
  el("count").textContent = draft.taps.length + " arrows";
  (el("undo") as HTMLButtonElement).disabled = !past.length;
  (el("redo") as HTMLButtonElement).disabled = !future.length;
}
function draw() {
  timeline.style.width =
    Math.max(scroll.clientWidth, base.duration * 36) * num("zoom") + "px";
  const canvas = el("wave") as HTMLCanvasElement;
  canvas.width = timeline.clientWidth;
  canvas.height = 78;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#75d6f4";
  if (audio) {
    const samples = audio.getChannelData(0),
      step = (audio.sampleRate * base.duration) / canvas.width;
    for (let x = 0; x < canvas.width; x++) {
      let peak = 0;
      for (
        let j = Math.floor(x * step);
        j < (x + 1) * step && j < samples.length;
        j += 3
      )
        peak = Math.max(peak, Math.abs(samples[j]));
      g.fillRect(x, 49 - peak * 25, 1, Math.max(1, peak * 50));
    }
  } else {
    g.fillStyle = "#344273";
    g.fillRect(0, 49, canvas.width, 1);
  }
  const ruler = el("ruler");
  ruler.replaceChildren();
  grid.replaceChildren();
  for (let i = 0; i < base.duration; i++) {
    const mark = document.createElement("span");
    mark.style.left = percent(i);
    mark.textContent = String(i).padStart(2, "0");
    ruler.append(mark);
  }
  const division = num("snap") || 1,
    step = 60 / draft.bpm / division;
  for (
    let b = Math.ceil(-draft.offset / step);
    draft.offset + b * step < base.duration;
    b++
  ) {
    const line = document.createElement("i");
    line.style.left = percent(draft.offset + b * step);
    line.className = b % division ? "sub" : b % (4 * division) ? "" : "major";
    grid.append(line);
  }
  for (const [start, len] of [
    [0, 1],
    [base.duration - 0.4, 0.4],
  ]) {
    const shade = document.createElement("div");
    shade.className = "shade";
    shade.style.left = percent(start);
    shade.style.width = percent(len);
    grid.append(shade);
  }
  drawNotes();
}
const quant = (t: number) => snap(t, draft.bpm, draft.offset, num("snap"));
const valid = (t: number) => t >= 1 && t <= base.duration - 0.4;
function hitTime(t: number) {
  const q = quant(t);
  return valid(q) ? q : Math.min(base.duration - 0.4, Math.max(1, t));
}
function pointerTime(e: MouseEvent) {
  const r = timeline.getBoundingClientRect();
  return Math.min(
    base.duration,
    Math.max(0, ((e.clientX - r.left) / r.width) * base.duration),
  );
}
function lane(e: PointerEvent) {
  const r = grid.getBoundingClientRect();
  return keys[
    Math.max(0, Math.min(3, Math.floor(((e.clientY - r.top) * 4) / r.height)))
  ];
}
el("ruler").onpointerdown = (e) => {
  stop();
  position = pointerTime(e);
  cursor();
};
let drag: { id: number; x: number; y: number; moved: boolean } | undefined;
grid.onpointerdown = (e) => {
  if (e.button !== 0 || recording) return;
  const id = Number((e.target as HTMLElement).dataset.index);
  const time = pointerTime(e);
  if (Number.isNaN(id)) {
    if (!valid(time)) return status("Leave the shaded intro and outro clear.");
    setTaps([...draft.taps, { time: hitTime(time), key: lane(e) }]);
    return;
  }
  selected = id;
  drag = { id, x: e.clientX, y: e.clientY, moved: false };
  grid.setPointerCapture(e.pointerId);
  drawNotes();
  status(draft.taps[id].time.toFixed(3) + " s · Delete to remove");
};
grid.onpointermove = (e) => {
  if (
    !drag ||
    (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3 && !drag.moved)
  )
    return;
  drag.moved = true;
  const tap = grid.querySelector<HTMLElement>(".selected")!;
  const t = hitTime(pointerTime(e));
  tap.style.left = percent(t);
  tap.style.top = (keys.indexOf(lane(e)) + 0.5) * 25 + "%";
  status(t.toFixed(3) + " s");
};
grid.onpointerup = (e) => {
  const d = drag;
  drag = undefined;
  if (d?.moved)
    setTaps(
      draft.taps.map((n, i) =>
        i === d.id ? { key: lane(e), time: hitTime(pointerTime(e)) } : n,
      ),
    );
};
grid.onpointercancel = () => {
  drag = undefined;
  drawNotes();
};
function remove(id: number) {
  if (id >= 0 && !recording) setTaps(draft.taps.filter((_, i) => i !== id));
}
grid.oncontextmenu = (e) => {
  e.preventDefault();
  remove(Number((e.target as HTMLElement).dataset.index));
};
function undo(redo = false) {
  stop();
  const prev = (redo ? future : past).pop();
  if (!prev) return;
  (redo ? past : future).push(draft);
  draft = prev;
  status(redo ? "Redone" : "Undone");
  update();
}
el("undo").onclick = () => undo();
el("redo").onclick = () => undo(true);
el("clear").onclick = () => {
  stop();
  position = 0;
  cursor();
  setTaps([], "Ready for a new take");
};
el("live").onclick = () => {
  stop();
  checkpoint();
  draft = original();
  update();
  status("Live chart copied");
};
el("quantize").onclick = () => {
  if (!num("snap")) return status("Choose a snap interval first.");
  stop();
  const n = draft.taps.length;
  setTaps(draft.taps.map((t) => ({ ...t, time: hitTime(t.time) })));
  status("Quantized · " + (n - draft.taps.length) + " duplicates merged");
};
for (const id of ["offset", "bpm"])
  el(id).onchange = () => {
    stop();
    if (
      !field(id).value ||
      num("bpm") < 40 ||
      num("bpm") > 300 ||
      Math.abs(num("offset")) > base.duration * 1000
    ) {
      update();
      return status("Check BPM and offset.");
    }
    checkpoint();
    draft.bpm = num("bpm");
    draft.offset = num("offset") / 1000;
    update();
    status("Grid changed · Quantize to move notes");
  };
el("zoom").oninput = () => {
  draw();
  scroll.scrollLeft =
    (position / base.duration) * timeline.clientWidth - scroll.clientWidth / 2;
};
el("snap").onchange = draw;
window.onresize = draw;
function clock() {
  const heard =
    ctx.getOutputTimestamp?.().contextTime ||
    ctx.currentTime - (ctx.outputLatency || 0);
  return Math.max(
    from,
    Math.min(base.duration, from + (heard - origin) * rate),
  );
}
function stop() {
  if (!transport) return;
  position = clock();
  transport.stop();
  transport.disconnect();
  transport = undefined;
  cancelAnimationFrame(frame);
  recording = false;
  el("play").textContent = "▷ Play";
  el("rec").textContent = "● Record";
  el("rec").classList.remove("on");
  el("play").classList.remove("on");
  cursor();
  status("Stopped");
}
function play(record = false) {
  if (drag || loading) return;
  if (transport) {
    const same = recording === record;
    stop();
    if (same) return;
  }
  if (position >= base.duration - 0.05) position = 0;
  ctx.resume().catch(() => {
    stop();
    status("Audio could not start.");
  });
  transport = ctx.createBufferSource();
  rate = num("speed");
  recording = record;
  chordStart = -1;
  if (record) checkpoint();
  transport.buffer =
    audio ??
    ctx.createBuffer(1, ctx.sampleRate * base.duration, ctx.sampleRate);
  transport.playbackRate.value = rate;
  transport.connect(ctx.destination);
  from = position;
  origin = ctx.currentTime + 0.05;
  transport.start(origin, from);
  const button = el(record ? "rec" : "play");
  button.textContent = "■ Stop";
  button.classList.add("on");
  status(
    (record ? "Recording · WASD / arrows" : "Playing") +
      (audio ? "" : " · Silent"),
  );
  function tick() {
    position = clock();
    cursor();
    if (position >= base.duration) {
      stop();
      return;
    }
    frame = requestAnimationFrame(tick);
  }
  tick();
}
el("home").onclick = () => {
  stop();
  position = 0;
  scroll.scrollLeft = 0;
  cursor();
};
el("play").onclick = () => play();
el("rec").onclick = () => play(true);
el("speed").onchange = () => {
  if (transport) {
    const r = recording;
    stop();
    play(r);
  }
};
document.addEventListener("keydown", (e) => {
  if (
    document.body.dataset.locked === "true" ||
    preview.open ||
    lock.open ||
    versions.open ||
    busy ||
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLSelectElement
  )
    return;
  if (e.metaKey || e.ctrlKey) {
    if (e.key.toLowerCase() === "z") {
      e.preventDefault();
      undo(e.shiftKey);
    }
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) {
      if (transport) stop();
      else play();
    }
    return;
  }
  if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    remove(selected);
    return;
  }
  if (e.key === "Escape") {
    stop();
    return;
  }
  const i = [
    "ArrowUp",
    "ArrowLeft",
    "ArrowRight",
    "ArrowDown",
    "w",
    "a",
    "d",
    "s",
  ].indexOf(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  if (i < 0 || !recording) return;
  e.preventDefault();
  if (e.repeat) return;
  const key = keys[i % 4],
    time =
      clock() -
      rate *
        (Math.min(500, Math.max(-500, num("latency"))) / 1000 +
          Math.max(0, performance.now() - e.timeStamp) / 1000);
  const label = el("labels").children[(i % 4) + 1];
  label.classList.add("lit");
  setTimeout(() => label.classList.remove("lit"), 140);
  if (!valid(time)) return status("Outside playable area");
  if (time - chordStart > 0.045 * rate || time < chordStart) {
    chordStart = time;
    chordTime = hitTime(time);
  }
  setTaps(
    [...draft.taps, { key, time: chordTime }],
    "Recording · " + key + " " + chordTime.toFixed(3) + " s",
    false,
  );
});
let loading = false;
let request: AbortController | undefined;
const audioKey = () => JSON.stringify([base.artist, base.title, base.audio]);
function pending(on: boolean) {
  loading = on;
  for (const id of ["test", "play", "rec", "forget", "load"])
    (el(id) as HTMLButtonElement).disabled = on;
}
async function loadAudio(replacement?: File, remove = false) {
  const token = ++loadToken,
    key = audioKey();
  request?.abort();
  const controller = (request = new AbortController());
  const label = el("filename"),
    previous = label.textContent;
  stop();
  pending(true);
  if (!replacement) {
    el("forget").hidden = true;
    el("load").textContent = "＋ Load audio";
  }
  label.textContent = "Loading audio…";
  try {
    if (remove) {
      try {
        await clip(key, null);
      } catch {
        if (token === loadToken) {
          el("forget").hidden = false;
          label.textContent = previous;
          status("Could not remove saved audio.");
        }
        return;
      }
      if (token !== loadToken) return;
      audio = undefined;
      draw();
    }
    const file = replacement ?? (await clip(key).catch(() => undefined));
    if (token !== loadToken) return;
    if (file && !replacement) el("forget").hidden = false;
    let bytes: ArrayBuffer;
    if (file) bytes = await file.arrayBuffer();
    else {
      const url = projectAudio(base.audio);
      if (!url) {
        label.textContent = "Silent · Load a clip once to remember it here";
        return;
      }
      const response = await fetch(url, {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(10000),
        ]),
        redirect: "error",
      });
      if (!response.ok) throw Error();
      bytes = await response.arrayBuffer();
    }
    if (token !== loadToken) return;
    const decoded = await ctx.decodeAudioData(bytes);
    if (token !== loadToken) return;
    // Browser decode can report iTunes previews a little under 30 seconds.
    if (!fitsClip(decoded.duration, base.duration)) throw new RangeError();
    let remembered = true;
    if (replacement)
      try {
        await clip(key, replacement);
      } catch {
        remembered = false;
      }
    if (token !== loadToken) return;
    audio = decoded;
    position = 0;
    cursor();
    label.textContent = file
      ? file.name + (remembered ? " · Saved locally" : " · This session only")
      : "Game audio";
    el("forget").hidden = !file;
    el("load").textContent = "Replace audio";
    draw();
    if (replacement) status("Audio ready");
  } catch (error) {
    if (token !== loadToken) return;
    label.textContent = replacement
      ? previous
      : "Audio unavailable · Load a clip";
    status(
      error instanceof RangeError
        ? "Load a clip of at least " + base.duration + " s."
        : "Cannot load audio. Try WAV or MP3.",
    );
  } finally {
    if (token === loadToken) pending(false);
  }
}
el("forget").onclick = () => loadAudio(undefined, true);
el("load").onclick = () => field("file").click();
field("file").onchange = () => {
  const file = field("file").files?.[0];
  field("file").value = "";
  if (file) void loadAudio(file);
};
let game: HTMLIFrameElement | undefined;
el("test").onclick = () => {
  stop();
  if (!draft.taps.length) return status("Add an arrow first.");
  const chart = applyChart(draft, base, index + 1);
  const buffer =
    audio ??
    ctx.createBuffer(1, ctx.sampleRate * base.duration, ctx.sampleRate);
  const child = document.createElement("iframe");
  child.title = "Dance playtest";
  child.allow = "autoplay";
  child.src = "../?playtest";
  child.onload = () => {
    child.focus();
    child.contentWindow!.dispatchEvent(
      new CustomEvent("preview-chart", {
        detail: { chart, index: displayLevel() - 1, audio: buffer },
      }),
    );
  };
  game = child;
  preview.append(child);
  preview.showModal();
};
el("close").onclick = () => preview.close();
preview.onclose = () => {
  game?.remove();
  game = undefined;
};
window.onmessage = (e) => {
  if (
    e.origin !== location.origin ||
    e.source !== game?.contentWindow ||
    e.data?.type !== "chart-result"
  )
    return;
  preview.close();
  status(e.data.message);
};
const lock = el("lock") as HTMLDialogElement;
const versions = el("versions") as HTMLDialogElement;
const keyName = "dance:editor-access";
let key = "";
try {
  key ||= sessionStorage.getItem(keyName) ?? "";
} catch {}
let busy = false;
function signOut(message: string) {
  key = "";
  try {
    sessionStorage.removeItem(keyName);
  } catch {}
  stop();
  if (versions.open) versions.close();
  document.body.dataset.locked = "true";
  el("auth-status").textContent = message;
  if (!lock.open) lock.showModal();
  field("passcode").focus();
}
window.addEventListener("editor-expired", () =>
  signOut("Session expired. Enter your password again."),
);
lock.addEventListener("cancel", (e) => e.preventDefault());
el("logout").onclick = async () => {
  try {
    await admin(1, key, "logout");
  } finally {
    signOut("Editor locked.");
  }
};
const unlock = el("unlock") as HTMLFormElement;
unlock.onsubmit = async (event) => {
  event.preventDefault();
  const submit = unlock.querySelector("button")!;
  if (submit.disabled) return;
  submit.disabled = true;
  el("auth-status").textContent = "Checking password…";
  try {
    const response = await fetch(SCORES_HOST + "/editor-access", {
      method: "POST",
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ password: field("passcode").value }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok)
      throw Error(
        response.status === 401
          ? "Incorrect password."
          : "Editor access unavailable. Try again.",
      );
    const data = await response.json();
    if (typeof data.key !== "string" || !data.key)
      throw Error("Invalid response.");
    key = data.key;
    unlock.reset();
    await startEditor(true);
  } catch (error) {
    el("auth-status").textContent =
      error instanceof Error ? error.message : "Try again.";
    field("passcode").select();
  } finally {
    submit.disabled = false;
  }
};
async function startEditor(fresh = false) {
  document.body.dataset.locked = "true";
  if (!lock.open) lock.showModal();
  if (!key) {
    if (import.meta.env.DEV) {
      lock.close();
      document.body.dataset.locked = "false";
      for (const id of ["history", "draft", "logout", "publish"])
        el(id).hidden = true;
      choose(0);
      status("Local preview · Export JSON to keep a copy");
    }
    return;
  }
  el("auth-status").textContent = "Checking access…";
  try {
    if (!fresh) await admin(1, key, "verify");
    if (!(await loadPublishedCharts()))
      throw Error("Chart store unavailable. Reload to retry.");
    let remembered = 0;
    try {
      sessionStorage.setItem(keyName, key);
      remembered = Number(sessionStorage.getItem("dance:editing"));
    } catch {}
    lock.close();
    document.body.dataset.locked = "false";
    choose(Number.isInteger(remembered) && levels[remembered] ? remembered : 0);
  } catch (e) {
    el("auth-status").textContent =
      e instanceof Error ? e.message : "Sign in again.";
  }
}
async function task(message: string, run: () => Promise<void>) {
  if (busy) return;
  busy = true;
  stop();
  const main = document.querySelector("main")!;
  const header = document.querySelector("header")!;
  main.inert = header.inert = true;
  status(message);
  try {
    await run();
  } catch (e) {
    if (versions.open) versions.close();
    status(e instanceof Error ? e.message : "Request failed. Try again.");
  } finally {
    busy = false;
    main.inert = header.inert = false;
  }
}
el("draft").onclick = () =>
  task("Saving draft…", async () => {
    await admin(index + 1, key, "draft", {
      chart: readChart(draft, base, index + 1),
    });
    status("Private draft saved online");
  });
el("export").onclick = () => {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(draft, null, 2) + "\n"], {
      type: "application/json",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "level-" + (index + 1) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
function publish(restore = false) {
  return task("Publishing…", async () => {
    const chart = restore ? undefined : readChart(draft, base, index + 1);
    if (chart && !chart.taps.length) throw Error("Add an arrow first.");
    const edited = chart
      ? applyChart(chart, originals[index], index + 1)
      : originals[index];
    new Round(edited);
    const result = await admin<{ revision: number; unchanged?: boolean }>(
      index + 1,
      key,
      restore ? "restore" : "publish",
      { chart, expected: revisions[index] },
    );
    revisions[index] = result.revision;
    levels[index] = base = edited;
    if (restore) {
      checkpoint();
      draft = original();
      update();
    }
    status(
      "Level " +
        displayLevel() +
        (result.unchanged
          ? " already live"
          : restore
            ? " restored to original"
            : " published") +
        " · " +
        (result.revision ? "v" + result.revision : "Original"),
    );
  });
}
el("publish").onclick = () => publish();
el("done").onclick = () => versions.close();
el("restore").onclick = () => {
  if (
    !confirm(
      "Replace the live chart for Level " +
        displayLevel() +
        " with its bundled original? The current version will stay in history.",
    )
  )
    return;
  versions.close();
  void publish(true);
};
function copyVersion(chart: Chart | null) {
  const next = chart
    ? readChart(chart, originals[index], index + 1)
    : {
        ...originals[index],
        level: index + 1,
        taps: clean(new Round(originals[index]).notes, base.duration),
      };
  checkpoint();
  draft = readChart(next, originals[index], index + 1);
  update();
  status("Loaded into editor · Live game unchanged");
}
el("history").onclick = () =>
  task("Loading history…", async () => {
    const level = index + 1;
    const data = await admin<HistoryData>(level, key, "history");
    el("version-title").textContent = "Level " + displayLevel() + " · History";
    const list = el("entries");
    list.replaceChildren();
    function row(label: string, load: () => void, revision?: number) {
      const button = document.createElement("button");
      button.textContent = "Load";
      button.onclick = () => {
        versions.close();
        load();
      };
      const line = document.createElement("div");
      const text = document.createElement("span");
      text.textContent = label;
      line.append(text, button);
      if (revision !== undefined) {
        const scores = document.createElement("button");
        scores.textContent = "Scores";
        scores.onclick = async () => {
          scores.disabled = true;
          try {
            const r = await fetch(
              SCORES_HOST + "/scores?level=" + level + "&revision=" + revision,
              {
                credentials: "omit",
                cache: "no-store",
                signal: AbortSignal.timeout(5500),
              },
            );
            if (!r.ok) throw Error();
            const rows = (await r.json()) as {
              initials: string;
              points: number;
            }[];
            const result = document.createElement("small");
            result.textContent =
              rows
                .map(
                  (r, i) =>
                    i +
                    1 +
                    ". " +
                    r.initials +
                    "  " +
                    r.points.toLocaleString(),
                )
                .join("   ·   ") || "No scores yet";
            text.append(result);
            scores.remove();
          } catch {
            scores.textContent = "Retry";
            scores.disabled = false;
          }
        };
        line.append(scores);
      }
      list.append(line);
    }
    if (data.draft)
      row("Private draft · " + new Date(data.updated!).toLocaleString(), () =>
        copyVersion(data.draft),
      );
    for (const v of data.versions) {
      row(
        "v" +
          v.id +
          (v.id === revisions[index] ? " · Live" : "") +
          (v.original ? " · Original" : "") +
          " · " +
          v.arrows +
          " arrows · " +
          new Date(v.created).toLocaleString(),
        () => {
          void task("Loading version…", async () => {
            const item = await admin<Published>(level, key, "version", {
              revision: v.id,
            });
            copyVersion(item.chart);
          });
        },
        v.id,
      );
    }
    row(
      "Bundled original" + (!data.versions.length ? " · Live" : ""),
      () => copyVersion(null),
      0,
    );
    status("");
    versions.showModal();
  });
void startEditor();
