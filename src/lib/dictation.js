// Logica del dettato: confronta quello che hai scritto con la frase del video.

const NUMBERS = ('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen ' +
  'fifteen sixteen seventeen eighteen nineteen twenty').split(' ');
const TENS = { 30: 'thirty', 40: 'forty', 50: 'fifty', 60: 'sixty', 70: 'seventy', 80: 'eighty', 90: 'ninety' };

// Grafie britanniche e americane equivalenti.
const VARIANTS = {
  programme: 'program', programmes: 'programs', colour: 'color', colours: 'colors', favourite: 'favorite',
  centre: 'center', theatre: 'theater', behaviour: 'behavior', neighbour: 'neighbor', neighbours: 'neighbors',
  humour: 'humor', flavour: 'flavor', travelling: 'traveling', grey: 'gray', okay: 'ok',
};

const WORD_RE = /[\p{L}\p{N}]+(?:['’‘.,][\p{L}\p{N}]+)*/gu;

// Maiuscole, apostrofi e "1,000" / "1000" non contano come errori.
export function canon(word) {
  let w = word.toLowerCase().replace(/['’‘.,]/g, '');
  if (/^\d+$/.test(w)) w = NUMBERS[Number(w)] || TENS[w] || w;
  w = VARIANTS[w] || w;
  return w.replace(/(..)is(e|es|ed|ing|ation)$/, '$1iz$2');
}

// Divide la frase in parole da scrivere e testo già dato (punteggiatura, parole con lettere non inglesi).
export function parseSentence(text) {
  const parts = [];
  let last = 0;
  let index = 0;
  for (const m of text.matchAll(WORD_RE)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index), word: false });
    if (/^[A-Za-z0-9'’‘.,]+$/.test(m[0])) parts.push({ text: m[0], word: true, index: index++ });
    else parts.push({ text: m[0], word: false });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), word: false });
  return { parts, words: parts.filter((p) => p.word).map((p) => p.text) };
}

export const isRight = (word, typed) => Boolean(typed) && canon(word) === canon(typed);

const letters = (s) => s.toLowerCase().replace(/['’‘.,]/g, '');

// Parola giusta e finita: "program" vale per "programme", ma potresti ancora stare scrivendo "me".
export const isComplete = (word, typed) =>
  isRight(word, typed) && (letters(word) === letters(typed) || !letters(word).startsWith(letters(typed)));

// Feedback mentre scrivi: 'right' parola giusta, 'wrong' lettere che non tornano, '' ancora in corso.
export function check(word, typed = '') {
  if (isRight(word, typed)) return 'right';
  const t = letters(typed);
  return letters(word).startsWith(t) || canon(word).startsWith(t) ? '' : 'wrong';
}

const LOOKAHEAD = 3;

// Prossima parola ancora da scrivere dopo `from`, ripartendo dall'inizio se serve (-1 se sono tutte giuste).
export function nextOpen(words, values, from) {
  for (let k = 1; k <= words.length; k++) {
    const i = (from + k) % words.length;
    if (!isRight(words[i], values[i])) return i;
  }
  return -1;
}

// Inserisce il testo scritto nello spazio `at`. Uno spazio conferma la parola e passa alla successiva.
// Se la parola confermata è una delle prossime (ne hai saltata una) finisce direttamente al posto giusto.
export function typeAt(words, values, at, raw) {
  if (!/\s/.test(raw)) return { values: { ...values, [at]: raw }, at, wrong: [] };
  const next = { ...values };
  const wrong = [];
  const tokens = raw.split(/\s+/).filter(Boolean);
  if (!tokens.length) return { values, at, wrong };
  next[at] = '';
  let pos = at;
  tokens.forEach((token, k) => {
    if (pos < 0) return;
    if (k === tokens.length - 1 && !/\s$/.test(raw)) {
      next[pos] = token;
      return;
    }
    let target = pos;
    if (!isRight(words[pos], token)) {
      for (let i = pos + 1; i <= pos + LOOKAHEAD && i < words.length; i++)
        if (isRight(words[i], token) && !isRight(words[i], next[i])) {
          target = i;
          break;
        }
      if (target === pos) wrong.push(pos);
    }
    next[target] = token;
    pos = nextOpen(words, next, target);
  });
  return { values: next, at: pos, wrong };
}
