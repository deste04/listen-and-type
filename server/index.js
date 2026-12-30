import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  fetchTranscript,
  YoutubeTranscriptDisabledError,
  YoutubeTranscriptNotAvailableError,
  YoutubeTranscriptNotAvailableLanguageError,
  YoutubeTranscriptVideoUnavailableError,
  YoutubeTranscriptTooManyRequestError,
} from 'youtube-transcript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(__dirname, '..', 'dist');
const videosFile = path.join(__dirname, '..', 'videos.txt');
const PORT = process.env.PORT || 3001;

const app = express();
app.use(cors());

function extractVideoId(input = '') {
  const s = String(input).trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

// Il pacchetto restituisce millisecondi (formato srv3) oppure secondi (formato classico).
function toSeconds(items) {
  const hasDecimals = items.some(
    (i) => !Number.isInteger(i.offset) || !Number.isInteger(i.duration),
  );
  const div = hasDecimals ? 1 : 1000;
  return items.map((i) => ({
    text: i.text,
    start: i.offset / div,
    end: (i.offset + i.duration) / div,
  }));
}

function clean(text) {
  return text
    .replace(/&nbsp;/g, ' ')
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ') // [Music], (laughs)
    .replace(/[♪♫]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CREDITS = /^(transcriber|translator|reviewer|subtitles by|captions by)\b.*/i;

// Unisce i frammenti brevi in frasi/righe di lunghezza ragionevole.
function mergeLines(items, maxChars) {
  const lines = [];
  let cur = null;
  for (const e of items) {
    const text = clean(e.text);
    if (!text || CREDITS.test(text)) continue;
    if (!cur) cur = { start: e.start, end: e.end, text };
    else {
      cur.text += ' ' + text;
      cur.end = Math.max(cur.end, e.end);
    }
    const endsSentence = /[.?!…]["')\]]?$/.test(cur.text);
    if ((endsSentence && cur.text.length >= 25) || cur.text.length >= maxChars) {
      lines.push(cur);
      cur = null;
    }
  }
  if (cur) lines.push(cur);
  return lines.map((l, i) => ({
    start: Math.round(l.start * 100) / 100,
    // Nei sottotitoli automatici le righe si sovrappongono: la fine non supera l'inizio della successiva.
    end: Math.round(Math.min(l.end, lines[i + 1]?.start ?? Infinity) * 100) / 100,
    text: l.text,
  }));
}

function errorMessage(err) {
  if (err instanceof YoutubeTranscriptDisabledError)
    return [422, 'Questo video ha i sottotitoli disattivati.'];
  if (err instanceof YoutubeTranscriptNotAvailableLanguageError)
    return [404, 'Sottotitoli non disponibili in questa lingua. ' + err.message];
  if (err instanceof YoutubeTranscriptNotAvailableError)
    return [404, 'Questo video non ha sottotitoli disponibili.'];
  if (err instanceof YoutubeTranscriptVideoUnavailableError)
    return [404, 'Video non disponibile.'];
  if (err instanceof YoutubeTranscriptTooManyRequestError)
    return [429, 'YouTube sta limitando le richieste. Riprova tra qualche minuto.'];
  return [500, 'Impossibile scaricare i sottotitoli: ' + (err?.message || 'errore sconosciuto')];
}

// Se manca "en" generico usa una variante disponibile (en-GB, en-US...).
async function fetchWithVariants(videoId, lang) {
  try {
    return await fetchTranscript(videoId, { lang });
  } catch (err) {
    if (!(err instanceof YoutubeTranscriptNotAvailableLanguageError)) throw err;
    const available = err.message.split('Available languages:')[1] || '';
    const variant = available.split(/[\s,]+/).find((l) => l.startsWith(`${lang}-`));
    if (!variant) throw err;
    return fetchTranscript(videoId, { lang: variant });
  }
}

const titles = new Map();
async function videoInfo(id) {
  if (titles.has(id)) return titles.get(id);
  try {
    const link = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${link}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw new Error(`oembed ${r.status}`);
    const { title, author_name: author } = await r.json();
    titles.set(id, { id, title, author });
    return titles.get(id);
  } catch {
    return { id, title: id, author: '' };
  }
}

// Video consigliati: un link per riga in videos.txt, le righe con # sono i titoli dei gruppi.
app.get('/api/videos', async (req, res) => {
  const text = fs.existsSync(videosFile) ? fs.readFileSync(videosFile, 'utf8') : '';
  const groups = new Map(); // id del video -> titolo del gruppo
  let group = '';
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('#')) group = line.replace(/^#+\s*/, '').trim();
    else {
      const id = extractVideoId(line);
      if (id && !groups.has(id)) groups.set(id, group);
    }
  }
  const videos = await Promise.all([...groups].map(async ([id, g]) => ({ ...(await videoInfo(id)), group: g })));
  res.json({ videos });
});

app.get('/api/transcript', async (req, res) => {
  const videoId = extractVideoId(req.query.url);
  if (!videoId) return res.status(400).json({ error: 'Link YouTube non valido.' });
  const lang = String(req.query.lang || 'en');
  const maxChars = Math.min(200, Math.max(20, Number(req.query.max) || 90));
  try {
    const items = await fetchWithVariants(videoId, lang);
    if (!items.length) return res.status(404).json({ error: 'Nessun sottotitolo trovato.' });
    res.json({ videoId, lang, lines: mergeLines(toSeconds(items), maxChars) });
  } catch (err) {
    const [status, error] = errorMessage(err);
    console.error('[transcript]', videoId, err?.message);
    res.status(status).json({ error });
  }
});

if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => console.log(`Server su http://localhost:${PORT}`));
