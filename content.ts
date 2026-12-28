import "./portfolio.css";

export const labels = ["About Alex", "Experience", "Projects", "Résumé"];
const routes = ["portfolio", "experience", "projects", "resume"];
const pdf = "./Alexander_Wu_Resume.pdf";
const link = (url:string, text:string) =>
  `<a href="${url}" target="_blank" rel="noopener">${text} ↗</a>`;
const contact = `<div class="contact"><a href="mailto:alexdwu3@gmail.com">alexdwu3@gmail.com</a>
  ${link("https://github.com/alexdwu3","GitHub")} ${link("https://www.linkedin.com/in/alexdwu3/","LinkedIn")}</div>`;
const download = `<a class="primary" href="${pdf}" download>Download résumé ↓</a>`;
const roles = [
  ["AT&T","Senior Software Engineer","Jan 2024 – Present",
    "I lead a team building tools for software delivery. I set priorities, run one-on-ones and coach the team.",
    "I built Backstage and GitHub Actions templates that standardized builds, security scans and artifact publishing for half of AT&T’s applications.",
    "I launched a release portal that checks software policies during deployments and led AT&T’s first rollout of a new CI/CD platform. This work earned two AT&T Connection Awards."],
  ["AT&T","Software Engineer","Jul 2023 – Jan 2024",
    "I built an Angular interface that showed developers which artifacts violated policy, alongside scan results and code quality metrics."],
  ["AT&T","Software Engineering Intern","Jun – Aug 2022",
    "I built hiring analytics features in React and Spring. I also led UX for a Wi-Fi optimization project that placed second out of 27 teams in AT&T’s intern innovation challenge."],
  ["Tapioca","Software Engineering Intern","May – Aug 2021",
    "I built analytics dashboards for a hiring startup as its monthly revenue grew from $0 to $11K in three months."]
];
const pages = [
  `<div class="hero">
    <div class="portrait"><img src="https://alexdwu3.github.io/images/dj-set.jpg" alt="Alex DJing outdoors" /></div>
    <div class="identity">
      <div class="kicker">AT&T &nbsp; / &nbsp; Atlanta, GA</div>
      <h2>Alexander<br>Wu</h2>
      <h3>Senior Software Engineer</h3>
      <p>I lead a team building tools that help developers ship software. Outside work, I DJ and build music apps.</p>
      <div class="links">${download}<a href="#experience">View experience →</a></div>
      ${contact}
    </div>
  </div>
  <section class="impact"><div><b>50%</b><span>of AT&T applications use our standardized templates for builds, scans and artifact publishing</span></div>
    <div><b>2×</b><span>AT&T Connection Awards for developer tooling and platform modernization</span></div></section>`,
  `<h2>Experience</h2>
    ${roles.map(([org,title,date,...details],i)=>`<details ${i===0?"open":""}>
    <summary><span class="kicker">${date}</span><strong>${title} <span>· ${org}</span></strong></summary>
    <div>${details.map(t=>`<p>${t}</p>`).join("")}</div></details>`).join("")}
    <div class="links">${download} ${link("https://www.linkedin.com/in/alexdwu3/","LinkedIn")}</div>`,
  `<h2>Projects</h2>
    <section class="project">
      <div class="sleeve vinyl" aria-hidden="true"></div>
      <div><div class="kicker">Music discovery & DJ preparation</div><h3>Crate</h3>
      <p>I built Crate to turn my Spotify listening history into a DJ library. It helps DJs find their most-played tracks in music stores and organize Rekordbox playlists. Library data stays in the browser.</p>
      ${link("https://alexdwu3.github.io/work/dj-crate/","See my DJ workflow")}</div>
    </section>
    <section class="project">
      <div class="sleeve rhythm" aria-hidden="true"><i></i><i></i><i></i></div>
      <div><div class="kicker">TypeScript · Web Audio</div><h3>Dance</h3>
      <p>I built this rhythm game and its level editor. Each level stores note times separately from the audio, so I can adjust and playtest patterns without changing the game engine.</p>
      <div class="links">${link("https://github.com/alexdwu3/dance","View source")}<button id="demo">Play Dance →</button></div></div>
    </section>`,
  `<div class="paper"><h2>Résumé</h2><div class="links">${download}${link(pdf,"Open PDF")}</div></div>${contact}
   <object data="${pdf}#view=FitH" type="application/pdf" aria-label="Alexander Wu résumé">${link(pdf,"Read résumé")}</object>
   <div class="mobileCV"><h3>Alexander Wu</h3>${roles.map(([org,title,date,...details])=>`<section><strong>${title} · ${org}</strong><div class="kicker">${date}</div>${details.map(t=>`<p>${t}</p>`).join("")}</section>`).join("")}
   <h3>Education</h3><p>BS in Computer Sciences, University of Wisconsin–Madison · 2022</p>
   <h3>Skills</h3><p>JavaScript, Python, Java, SQL, React, Angular, Spring, GitHub Actions, Backstage, Kubernetes, Azure</p></div>`,
];

export function portfolio(play:()=>void) {
  const panel = document.createElement("dialog");
  panel.id = "portfolio";
  panel.innerHTML = `<header><nav aria-label="Portfolio">
    <a class="monogram" href="#portfolio" aria-label="Alexander Wu">AW</a>
    <div>${labels.map((name,i)=>`<a href="#${routes[i]}">${name}</a>`).join("")}</div>
    <button aria-label="Close portfolio">Game menu ×</button></nav></header>
    <div class="sheet" tabindex="-1"></div>`;
  document.body.append(panel);
  const sheet = panel.querySelector<HTMLElement>(".sheet")!;
  function open(i:number) {
    panel.setAttribute("aria-label",labels[i]);
    panel.querySelectorAll("nav div a").forEach((a,j)=>a.setAttribute("aria-current",i===j?"page":"false"));
    sheet.innerHTML=pages[i];
    if (i===3 && !navigator.pdfViewerEnabled) {
      sheet.querySelector("object")?.remove();
      sheet.querySelector<HTMLElement>(".mobileCV")!.style.display="block";
    }
    if (!panel.open) panel.showModal();
    panel.scrollTop=0;
    sheet.focus({preventScroll:true});
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      sheet.animate([{transform:["translateY(-12px)","translateX(-16px)","translateX(16px)","translateY(12px)"][i],opacity:.7}, {transform:"none",opacity:1}],{duration:180});
    const demo=sheet.querySelector<HTMLButtonElement>("#demo");
    if(demo) demo.onclick=()=>{close();play()};
    history.replaceState(null,"","#"+routes[i]);
  }
  function close(){
    history.replaceState(null,"",location.pathname+location.search);
    panel.close();
    sheet.replaceChildren();
  }
  panel.oncancel=e=>{e.preventDefault();close()};
  panel.querySelector("button")!.onclick=close;
  panel.addEventListener("click",e=>{
    const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) return;
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    open(routes.indexOf(a.hash.slice(1)));
  });
  return {panel,open,initial:routes.indexOf(location.hash.slice(1))};
}
