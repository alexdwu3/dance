export type FeaturedTrack = {
  title: string;
  artist: string;
  album: string;
  albumReleaseDate: string;
  listening: { plays: number; days: number; ending: string };
};

const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

export function isFeaturedTrack(
  song: { title: string; artist: string },
  featured: { title: string; artist: string },
) {
  return song.title === featured.title && song.artist === featured.artist;
}

export function featuredListeningNote(featured: FeaturedTrack) {
  return `${featured.artist}’s “${featured.title}” was my most-played track in the ${featured.listening.days} days ending ${dateFormat.format(new Date(featured.listening.ending))}. I played it ${featured.listening.plays} times.`;
}

export function featuredReleaseDate(featured: FeaturedTrack) {
  return dateFormat.format(new Date(featured.albumReleaseDate));
}

export function renderTrackAbout(
  target: HTMLElement,
  song: { title: string; artist: string },
  featured: FeaturedTrack,
) {
  const heading = document.createElement("h2");
  heading.textContent = song.title;
  if (isFeaturedTrack(song, featured)) {
    const note = document.createElement("p");
    note.textContent = featuredListeningNote(featured);
    const release = document.createElement("p");
    const record = document.createElement("i");
    record.textContent = featured.album;
    release.append(
      "It’s on ",
      record,
      `, released ${featuredReleaseDate(featured)}.`,
    );
    target.replaceChildren(heading, note, release);
    return;
  }
  const artist = document.createElement("p");
  artist.textContent = song.artist;
  target.replaceChildren(heading, artist);
}
