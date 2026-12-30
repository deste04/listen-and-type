import freq from '../data/english-frequency.txt?raw';

// Posizione di ogni parola nella lista delle parole inglesi più frequenti (1 = più comune).
const RANK = new Map();
freq.split(/\r?\n/).forEach((w, i) => {
  const k = w.trim().toLowerCase();
  if (k && !RANK.has(k)) RANK.set(k, i + 1);
});

// Si nascondono le parole meno comuni della soglia: più la soglia è bassa, più parole sono nascoste.
export const LEVELS = {
  easy: { label: 'Facile', cutoff: 6000 },
  mid: { label: 'Media', cutoff: 3000 },
  hard: { label: 'Difficile', cutoff: 1000 },
};

export const normalize = (s) => s.trim().toLowerCase().replace(/[’‘]/g, "'");

// Numero pseudo-casuale stabile (0..1) per decidere quali parole nascondere.
function rand(seed) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

const TOKEN_RE = /([A-Za-z]+(?:['’][A-Za-z]+)*)|([^A-Za-z]+)/g;

export function tokenizeLine(text, lineIndex, levelKey, density) {
  const cutoff = LEVELS[levelKey].cutoff;
  const tokens = [];
  let wordCount = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    if (!m[1]) {
      tokens.push({ text: m[2], gap: false });
      continue;
    }
    const word = m[1];
    const norm = normalize(word);
    const isFirst = wordCount === 0;
    wordCount++;
    const rank = RANK.get(norm);
    const isProperNoun = !isFirst && /^[A-Z]/.test(word);
    const candidate =
      word.length >= 4 && !word.includes("'") && !word.includes('’') && !isProperNoun &&
      (rank === undefined || rank > cutoff);
    const gap = candidate && rand(`${lineIndex}:${tokens.length}:${norm}`) < density / 100;
    tokens.push({ text: word, norm, gap, key: `${lineIndex}:${tokens.length}` });
  }
  return tokens;
}
