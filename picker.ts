import type {Song} from "./game";
const api = "https://alexwu-dance-scores.ample-cod-8725.chatgpt.site/scores?level=";
type Row = {points:number; initials:string; run:string};
async function scores(level:number, entry?:Row):Promise<Row[]> {
  const response = await fetch(api+level,{
    method:entry?"POST":"GET",body:entry && JSON.stringify(entry),
    signal:AbortSignal.timeout(5500),credentials:"omit",
  });
  if(!response.ok) throw Error();
  const data=await response.json();
  if(!Array.isArray(data)) throw Error();
  return data;
}
export function picker(songs:Song[], current:number, start:(i:number)=>void, points=0, run=crypto.randomUUID(), completed=false){
  const dialog=document.querySelector("dialog")!;
  const article=document.querySelector("article")!;
  dialog.classList.add("picker");
  dialog.setAttribute("aria-label","Select level");
  dialog.addEventListener("close",()=>dialog.classList.remove("picker"),{once:true});
  article.innerHTML=`
    <h2>Select level</h2>
    <div class="choices"></div>
    <section class="selection"><div class="tune"></div><button class="launch"></button></section>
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
    meta.textContent="20 SEC   /   "+song.notes.reduce((sum,n)=>sum+n[1].length,0)+" ARROWS";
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
          const form=document.createElement("form");
          form.innerHTML=`<label>Top 5! · ${score} pts <input required pattern="[A-Za-z]{3}" maxlength="3" placeholder="AAA" autocomplete="off" aria-label="Three initials"></label><button>Post</button>`;
          const input=form.querySelector("input")!;
          input.oninput=()=>input.value=input.value.toUpperCase().replace(/[^A-Z]/g,"");
          form.onsubmit=e=>{e.preventDefault();refresh({initials:input.value,points:score,run})};
          results.append(form);
        } else if(score) results.append(place>=0?"Saved · #"+(place+1):"Your score · "+score);
        for(let n=0;n<5;n++){
          const row=document.createElement("div");
          row.className="standing";
          if(place===n) row.classList.add("mine");
          for(const value of ["0"+(n+1),rows[n]?.initials??"—",rows[n]?.points.toLocaleString("en-US")??"—"]){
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
  if (completed) {
    const final = current === songs.length - 1;
    dialog.setAttribute("aria-label", "Level results");
    get("h2").textContent = points.toLocaleString("en-US") + " pts";
    get(".choices").hidden = get(".selection").hidden = true;
    const actions = document.createElement("div");
    actions.className = "roundActions";
    actions.innerHTML = `<button class="launch">${final ? "Play Level 1" : "Next level"} →</button>
      <button>Replay</button><button>Level select</button>`;
    const [next, replay, select] = actions.querySelectorAll("button");
    next.onclick = () => { dialog.close(); start(final ? 0 : current + 1); };
    replay.onclick = () => { dialog.close(); start(current); };
    select.onclick = () => {
      actions.remove();
      dialog.setAttribute("aria-label", "Select level");
      get("h2").textContent = "Select level";
      get(".choices").hidden = get(".selection").hidden = false;
      buttons[current].focus();
    };
    get(".rank").before(actions);
  }
  choose(current);
  dialog.showModal();
  dialog.scrollTop=0;
}
