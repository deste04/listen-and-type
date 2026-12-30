// Progressi salvati nel browser.
const KEY = 'yt-cloze:v1';

export function load() {
  try {
    return { videos: {}, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { videos: {} };
  }
}

function update(fn) {
  const data = load();
  fn(data);
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* spazio esaurito o navigazione privata: si continua senza salvare */
  }
  return data;
}

export const saveProgress = (videoId, progress) =>
  update((d) => {
    d.videos[videoId] = progress;
  });
