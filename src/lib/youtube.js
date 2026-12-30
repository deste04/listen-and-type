export function parseVideoId(input = '') {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export async function fetchSubtitles(url, { lang = 'en', maxChars = 90 } = {}) {
  const res = await fetch(`/api/transcript?url=${encodeURIComponent(url)}&lang=${lang}&max=${maxChars}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Errore nel caricamento dei sottotitoli.');
  return data;
}

export async function fetchVideos() {
  const res = await fetch('/api/videos');
  if (!res.ok) return [];
  return (await res.json()).videos;
}
