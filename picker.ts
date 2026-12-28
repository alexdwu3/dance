import order from "./level-order.json";
import {revisions} from "./levels";
import {scorePercent, type Song} from "./game";
const arrowCount = (song:Song) => song.notes.reduce((sum,n)=>sum+n[1].length,0);
function scoreLabel(points:number, song:Song) {
  const arrows=arrowCount(song);
  const label=points.toLocaleString("en-US");
  return points>arrows*1000 ? label : label+" ("+scorePercent(points,arrows)+")";
}
import featuredSong from "./featured-song.json";
import {renderTrackAbout} from "./track-info";
import {isCompleteInitials, isLetterInitials, normalizeInitialChar, takeInitials} from "./initials";
const api = "https://alexwu-dance-scores.ample-cod-8725.chatgpt.site/scores?level=";
type Row = {points:number; initials:string; run:string};
async function scores(level:number, entry?:Row):Promise<Row[]> {
  const id = order[level-1];
  const response = await fetch(api+id+"&revision="+revisions[id-1],{
    method:entry?"POST":"GET",body:entry && JSON.stringify(entry),
    signal:AbortSignal.timeout(5500),credentials:"omit",
  });
  if(!response.ok) throw Error();
  const data=await response.json();
  if(!Array.isArray(data)) throw Error();
  return data;
}
function initialsForm(score:number, song:Song, save:(initials:string)=>void){
  const form=document.createElement("form");
  form.className="saveScore";
  form.innerHTML=`<p class="saveLead"><span>Top 5</span><b>${scoreLabel(score,song)}</b></p>
    <div class="initials" role="group" aria-label="Three initials">
      <input maxlength="1" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="First initial">
      <input maxlength="1" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Second initial">
      <input maxlength="1" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Third initial">
    </div>
    <p class="saveNote" hidden></p>
    <button type="submit">Save score</button>`;
  const inputs=[...form.querySelectorAll<HTMLInputElement>("input")];
  const note=form.querySelector<HTMLElement>(".saveNote")!;
  const letters=()=>inputs.map(input=>input.value).join("");
  const fill=(value:string, from=0)=>{
    const chars=takeInitials(value, 3-from);
    chars.forEach((char,i)=>{inputs[from+i].value=char});
    inputs[Math.min(2, from+chars.length)]?.focus();
  };
  inputs.forEach((input,i)=>{
    input.oninput=()=>{
      input.value=normalizeInitialChar(input.value);
      note.hidden=true;
      if(input.value && i<2) inputs[i+1].focus();
    };
    input.onkeydown=e=>{
      if(e.key==="Backspace" && !input.value && i>0){
        inputs[i-1].focus();
        inputs[i-1].value="";
        e.preventDefault();
      }
      if(e.key==="ArrowLeft" && i>0){inputs[i-1].focus();e.preventDefault()}
      if(e.key==="ArrowRight" && i<2){inputs[i+1].focus();e.preventDefault()}
    };
    input.onpaste=e=>{
      e.preventDefault();
      fill(e.clipboardData?.getData("text")||"", i);
    };
    input.onfocus=()=>input.select();
  });
  form.onsubmit=e=>{
    e.preventDefault();
    const initials=letters();
    if(!isCompleteInitials(initials) || inputs.some(input=>!input.value)){
      note.hidden=true;
      (inputs.find(input=>!input.value)??inputs[0]).focus();
      return;
    }
    if(!isLetterInitials(initials)){
      note.hidden=false;
      note.textContent="The leaderboard only saves three letters A–Z.";
      return;
    }
    note.hidden=true;
    save(initials);
  };
  queueMicrotask(()=>inputs[0].focus());
  return form;
}
export function picker(songs:Song[], current:number, start:(i:number)=>void, points=0, run=crypto.randomUUID(), completed=false){
  const dialog=document.querySelector("dialog")!;
  const article=document.querySelector("article")!;
  dialog.classList.add("picker");
  if (completed) dialog.classList.add("results");
  dialog.setAttribute("aria-label","Select level");
  dialog.addEventListener("close",()=>{
    dialog.classList.remove("picker");
    dialog.classList.remove("results");
  },{once:true});
  article.innerHTML=`
    <h2>Select level</h2>
    <div class="choices"></div>
    <section class="selection"><div class="tune"></div><button class="launch"></button></section>
    <section class="played" hidden>
      <div class="tune"></div>
      <button type="button" class="aboutTrack" aria-haspopup="dialog">About this track</button>
    </section>
    <section class="trackInfo" hidden></section>
    <section class="rank"><h3>Global top 5</h3><div class="results" aria-live="polite"></div></section>`;
  const get=(s:string)=>article.querySelector<HTMLElement>(s)!;
  const buttons=songs.map((_,i)=>{
    const b=document.createElement("button");
    b.textContent=String(i+1).padStart(2,"0");
    b.setAttribute("aria-label","Level "+(i+1));
    b.onclick=()=>choose(i);
    get(".choices").append(b);
    return b;
  });
  let submitted=false;
  function choose(i:number){
    buttons.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
    const song=songs[i];
    get(".tune").textContent=song.title+" — "+song.artist;
    const meta=document.createElement("div");
    meta.textContent=song.duration+" SEC   /   "+arrowCount(song)+" ARROWS";
    get(".tune").append(meta);
    get(".launch").textContent="Play "+(i+1)+" →";
    get(".launch").onclick=()=>{dialog.close();start(i)};
    get("h3").textContent="Global top 5  ·  Level "+(i+1);
    const results=document.createElement("div");
    get(".results").replaceChildren(results);
    const score=i===current?points:0;
    async function refresh(entry?:Row){
      results.textContent=entry?"Saving…":"Loading…";
      try {
        const rows=await scores(i+1,entry);
        if(!results.isConnected) return;
        if(entry) submitted=true;
        results.replaceChildren();
        const place=rows.findIndex(r=>r.run===run);
        if(score && place<0 && !submitted && (rows.length<5 || score>rows[4].points)){
          results.append(initialsForm(score, song, (initials)=>refresh({initials,points:score,run})));
        } else if(score) results.append(place>=0?"Saved · #"+(place+1):"Your score · "+scoreLabel(score,song));
        for(let n=0;n<5;n++){
          const row=document.createElement("div");
          row.className="standing";
          if(place===n) row.classList.add("mine");
          for(const value of ["0"+(n+1),rows[n]?.initials??"—",rows[n]?scoreLabel(rows[n].points,song):"—"]){
            const cell=document.createElement("span");
            cell.textContent=value;
            row.append(cell);
          }
          results.append(row);
        }
      }catch{
        const retry=document.createElement("button");
        retry.textContent=(entry?"Save failed":"Scores unavailable")+" · Retry ↻";
        retry.onclick=()=>refresh(entry);
        results.replaceChildren(retry);
      }
    }
    refresh();
  }
  const back = document.querySelector<HTMLButtonElement>("#back")!;
  const previousBack = back.onclick;
  let showingAbout = false;
  const played = songs[current];
  function showResults() {
    showingAbout = false;
    get(".trackInfo").hidden = true;
    get("h2").hidden = false;
    get(".played").hidden = false;
    get(".roundActions").hidden = false;
    get(".rank").hidden = false;
    dialog.setAttribute("aria-label", "Level results");
    get(".aboutTrack").focus();
  }
  function showAbout() {
    showingAbout = true;
    renderTrackAbout(get(".trackInfo"), played, featuredSong);
    get("h2").hidden = true;
    get(".played").hidden = true;
    get(".roundActions").hidden = true;
    get(".rank").hidden = true;
    get(".trackInfo").hidden = false;
    dialog.setAttribute("aria-label", "About " + played.title);
    dialog.scrollTop = 0;
    back.focus();
  }
  if (completed) {
    const final = current === songs.length - 1;
    dialog.setAttribute("aria-label", "Level results");
    const percent = document.createElement("span");
    percent.className = "resultPercent";
    percent.textContent = "(" + scorePercent(points,arrowCount(played)) + ")";
    get("h2").replaceChildren(points.toLocaleString("en-US"), percent);
    get(".choices").hidden = get(".selection").hidden = true;
    get(".played .tune").textContent = played.title + " — " + played.artist;
    get(".played").hidden = false;
    get(".aboutTrack").onclick = showAbout;
    const actions = document.createElement("div");
    actions.className = "roundActions";
    actions.innerHTML = `<button class="launch">${final ? "Play Level 1" : "Next level"} →</button>
      <button>Replay</button><button>Level select</button>`;
    const [next, replay, select] = actions.querySelectorAll("button");
    next.onclick = () => { dialog.close(); start(final ? 0 : current + 1); };
    replay.onclick = () => { dialog.close(); start(current); };
    select.onclick = () => {
      actions.remove();
      get(".played").hidden = true;
      dialog.classList.remove("results");
      dialog.setAttribute("aria-label", "Select level");
      get("h2").textContent = "Select level";
      get(".choices").hidden = get(".selection").hidden = false;
      buttons[current].focus();
    };
    get(".rank").before(actions);
    back.onclick = (event) => {
      if (showingAbout) {
        event.preventDefault();
        showResults();
        return;
      }
      previousBack?.call(back, event);
    };
    dialog.addEventListener("close", () => {
      back.onclick = previousBack;
    }, {once:true});
  }
  choose(current);
  dialog.showModal();
  dialog.scrollTop=0;
}
