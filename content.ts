import "./panels.css";
import featured from "./featured-song.json";

export const labels = ["About Alex", "Experience & Résumé", "Projects", "Gallery"];
const link = (href: string, name: string) =>
  `<a href="${href}" target="_blank" rel="noopener">${name} ↗</a>`;

const favorite = [featured.artist, featured.title].map(encodeURIComponent);
const trackName = [featured.title, featured.artist].join(" — ")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

const jobs = [
  ["AT&T", "Jan 2024 – Present", "Senior Software Engineer",
    "I lead a team of five engineers building tools that help developers ship software. <strong>85% of AT&T applications</strong> use our modern developer platform. We use Backstage and GitHub Actions to standardize builds, security scans and artifact publishing.",
    "I launched a release portal that checks deployment policies and led the first rollout of a new CI/CD platform. This work earned <strong>two AT&T Connection Awards.</strong>"],
  ["AT&T", "Jul 2023 – Jan 2024", "Software Engineer",
    "I built an Angular interface that showed developers which artifacts violated policy, alongside scan results and code quality metrics."],
  ["AT&T", "Summer 2022", "Software Engineering Intern",
    "I built hiring analytics features in React and Spring and led UX for a Wi-Fi optimization project that placed second out of 27 teams in AT&T’s intern innovation challenge."],
  ["Tapioca", "Summer 2021", "Software Engineering Intern",
    "I shipped analytics dashboards that helped a hiring startup grow monthly revenue from $0 to $11K in three months."],
];

export const photos = [
  ["7", "Crossing toward Chinese Hispanic Grocery at night", "1.3333"],
  ["8", "Vintage lace gown reflected in an ornate gilt mirror", "0.86"],
  ["9", "Two friends walking at night sharing a grocery bag", "0.7495"],
  ["4", "Browsing a record store", "1.4545"],
  ["5", "Ruby and Juju on a checkered rug", "0.75"],
  ["3", "Runners in the mist at Daytona", "1.6313"],
  ["2", "Boats near the shore", "1.5083"],
  ["6", "Ferris wheel at dusk", "1.3333"],
  ["0", "Sunset on the beach", "1.5085"],
].map(([id, alt, ratio]) => ({src: `./gallery/${id}.webp`, alt, ratio}));

const crateUrl = "https://alexdwu3.github.io/crate/";

// Keep portraits paired and give occasional landscapes a row of their own.
function galleryRows() {
  const rows: string[] = [];
  for (let start = 0; start < photos.length;) {
    const wide = rows.length % 3 === 2 && Number(photos[start].ratio) >= 1.2;
    const row = photos.slice(start, start + (wide ? 1 : 2));
    const total = row.reduce((sum, photo) => sum + Number(photo.ratio), 0);
    rows.push(`<div class="gallery-band" style="--row-ratio:${total}">${row.map(({src, alt, ratio}, offset) =>
      `<button data-photo="${start + offset}" style="--ratio:${ratio};--share:${Number(ratio) / total >= 0.6 ? 2 : 1}"><img src="${src}" alt="${alt}" loading="lazy" /></button>`
    ).join("")}</div>`);
    start += row.length;
  }
  return rows.join("");
}

export const pages = [
  `<div class="folio bio">
    <div>
      <h2>hey, i'm alex •ᴗ•</h2>
      <p>I'm a software engineer with a bunch of hobbies.</p>
      <p>In 2026, I started leading a team of five engineers, started DJing, ran a mile in under six minutes, and went to 45 shows and festivals.</p>
      <div class="opening"><small>Current favorite</small>
        ${link(`https://www.last.fm/music/${favorite[0]}/_/${favorite[1]}`, trackName)}
      </div>
      <footer>${link("mailto:alexdwu3@gmail.com","Email")} ${link("https://github.com/alexdwu3","GitHub")} ${link("https://www.linkedin.com/in/alexdwu3/","LinkedIn")}</footer>
    </div>
    <figure><img src="./alex.webp" alt="Alex Wu" width="2048" height="1408" /></figure>
  </div>`,
  `<div class="folio experience">
    <footer><a href="./Alexander_Wu_Resume.pdf" download>Download résumé ↓</a> ${link("./Alexander_Wu_Resume.pdf","Open PDF")}</footer>
    ${jobs.map(([company,date,title,...copy])=>`
      <section><small>${company} &nbsp; / &nbsp; ${date}</small><h3>${title}</h3>
        ${copy.map(text=>`<p>${text}</p>`).join("")}
      </section>`).join("")}
    <section><small>University of Wisconsin–Madison · Dec 2022</small><h3>BS in Computer Sciences</h3><p>Letters &amp; Sciences Honors Program</p></section>
  </div>`,
  `<div class="folio projects">
    <section>
      <div class="project-preview">
        <iframe src="${crateUrl}" inert tabindex="-1" aria-hidden="true" title="Crate preview" width="1280" height="720"></iframe>
      </div>
      <h3>Crate</h3>
      <small>JavaScript · Spotify · Rekordbox</small>
      <p>Find your most-played Spotify tracks in music stores and build Rekordbox playlists. Your library stays in your browser.</p>
      <footer>${link(crateUrl, "Open Crate")}</footer>
    </section>
    <section>
      <div class="project-preview dance-preview" aria-hidden="true">
        ${[0, 90, 180, 270].map((angle,i) =>
          `<span style="--angle:${angle}deg; --delay:${-i * .5}s"></span>`).join("")}
        <b>Perfect</b>
      </div>
      <h3>Dance</h3>
      <small>TypeScript · Web Audio · Three.js</small>
      <p>Hit the arrows to the beat, then explore my portfolio. I built a level editor to map out the notes and playtest each track.</p>
      <footer><button id="demo">Play Dance →</button> ${link("https://github.com/alexdwu3/dance","View source")}</footer>
    </section>
  </div>`,
  `<div class="folio gallery">${galleryRows()}</div>`,
];
