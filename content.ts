import "./panels.css";

export const labels = ["About Alex", "Work Experience", "Projects", "Résumé"];
const link = (href: string, name: string) =>
  `<a href="${href}" target="_blank" rel="noopener">${name} ↗</a>`;

const jobs = [
  ["AT&T", "Jan 2024 – Present", "Senior Software Engineer",
    "I lead a team building tools that help developers ship software. Our Backstage and GitHub Actions templates standardized builds, security scans and artifact publishing for <strong>50% of AT&T applications.</strong>",
    "I launched a release portal that checks deployment policies and led the first rollout of a new CI/CD platform. This work earned <strong>two AT&T Connection Awards.</strong>"],
  ["AT&T", "Jul 2023 – Jan 2024", "Software Engineer",
    "I built an Angular interface that showed developers which artifacts violated policy, alongside scan results and code quality metrics."],
  ["AT&T", "Summer 2022", "Software Engineering Intern",
    "I built hiring analytics features in React and Spring and led UX for a Wi-Fi optimization project that placed second out of 27 teams in AT&T’s intern innovation challenge."],
  ["Tapioca", "Summer 2021", "Software Engineering Intern",
    "I shipped analytics dashboards that helped a hiring startup grow monthly revenue from $0 to $11K in three months."],
];

export const pages = [
  `<div class="folio bio">
    <div class="portrait" role="img" aria-label="Alex DJing outdoors"></div>
    <small>AT&T &nbsp; / &nbsp; Atlanta, GA</small>
    <h3>Senior Software Engineer</h3>
    <p>I’m Alex. I lead a team building tools that help developers ship software.</p>
    <p>Outside work, I DJ house and UK garage, make beats in Ableton and race triathlons.</p>
    <footer>${link("mailto:alexdwu3@gmail.com","Email")} ${link("https://github.com/alexdwu3","GitHub")} ${link("https://www.linkedin.com/in/alexdwu3/","LinkedIn")}</footer>
  </div>`,
  `<div class="folio experience">
    ${jobs.map(([company,date,title,...copy],i)=>`
      <details ${i===0?"open":""}>
        <summary><span><small>${company} &nbsp; / &nbsp; ${date}</small>${title}</span></summary>
        ${copy.map(text=>`<p>${text}</p>`).join("")}
      </details>`).join("")}
  </div>`,
  `<div class="folio projects">
    <section>
      <div class="cover crate" aria-hidden="true"><b>Crate</b></div>
      <div><small>DJ preparation</small><h3>Crate</h3>
        <p>I built Crate to help DJs find their most-played Spotify tracks in music stores and organize Rekordbox playlists. Library data stays in the browser.</p>
        ${link("https://alexdwu3.github.io/work/dj-crate/","See the workflow")}
      </div>
    </section>
    <section>
      <div class="cover rhythm" aria-hidden="true"><b>Dance</b></div>
      <div><small>TypeScript · Web Audio</small><h3>Dance</h3>
        <p>I built this rhythm game and its level editor. The game uses the audio clock to keep notes in sync, and the editor lets me change patterns and playtest them.</p>
        <footer>${link("https://github.com/alexdwu3/dance","View source")} <button id="demo">Play Dance →</button></footer>
      </div>
    </section>
  </div>`,
  `<div class="folio resume">
    <footer><a href="./Alexander_Wu_Resume.pdf" download>Download PDF ↓</a> ${link("./Alexander_Wu_Resume.pdf","Open PDF")}</footer>
    <object type="application/pdf" data="./Alexander_Wu_Resume.pdf" aria-label="Alexander Wu résumé">
      <div class="summary">
        <small>Alexander Wu · AT&amp;T</small><h3>Senior Software Engineer</h3>
        <p>${jobs[0][3]}</p>
        <small>Skills</small><p>JavaScript, TypeScript, Python, Java, SQL, React, Angular, Spring, GitHub Actions, Backstage, Kubernetes, Azure</p>
        <small>Education</small><p>BS in Computer Sciences, University of Wisconsin–Madison</p>
      </div>
    </object>
  </div>`,
];
