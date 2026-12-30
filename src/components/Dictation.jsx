import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import { Kbd } from '@astryxdesign/core/Kbd';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Text } from '@astryxdesign/core/Text';
import Player from './Player.jsx';
import { check, isComplete, isRight, nextOpen, parseSentence, typeAt } from '../lib/dictation.js';
import { load, saveProgress } from '../lib/storage.js';

const RATES = [0.5, 0.75, 1];

export default function Dictation({ videoId, lines, showSlots, onExit }) {
  const sentences = useMemo(
    () => lines.map((l) => ({ ...l, ...parseSentence(l.text) })).filter((l) => l.words.length > 0),
    [lines],
  );
  const total = sentences.length;

  const [saved] = useState(() => load().videos[videoId]);
  const [idx, setIdx] = useState(() => (saved && saved.idx < total ? saved.idx : 0));
  const [stats, setStats] = useState(() =>
    saved && saved.idx < total ? { right: saved.right, words: saved.words } : { right: 0, words: 0 },
  );
  const [values, setValues] = useState({}); // testo scritto in ogni spazio
  const [current, setCurrent] = useState(0);
  const [missed, setMissed] = useState(() => new Set()); // parole sbagliate, suggerite o mostrate
  const [done, setDone] = useState(false);
  const [rate, setRate] = useState(1);

  const player = useRef(null);
  const inputs = useRef({});
  const advanced = useRef(false); // appena passati da soli alla parola dopo
  const videoBox = useRef(null);
  const segment = useRef(null);
  const sentence = sentences[idx];
  const finished = idx >= total;

  const playSentence = useCallback((s) => {
    const start = Math.max(0, s.start - 0.15);
    segment.current = { start, end: Math.max(s.end + 0.15, start + 1), armed: false };
    player.current?.seek(start);
  }, []);
  const play = useCallback(() => {
    if (sentence) playSentence(sentence);
  }, [sentence, playSentence]);

  // Ferma il video a fine frase. "armed" ignora il tempo vecchio letto mentre il player sta ancora cercando.
  const handleTime = useCallback((t) => {
    const s = segment.current;
    if (!s) return;
    if (t >= s.start - 0.5 && t < s.end) s.armed = true;
    else if (s.armed && t >= s.end) {
      segment.current = null;
      player.current?.pause();
    }
  }, []);

  function focusWord(i) {
    setCurrent(i);
    inputs.current[i]?.focus({ preventScroll: true });
  }

  useEffect(() => {
    play();
    inputs.current[0]?.focus({ preventScroll: true });
  }, [play]);

  // Scorciatoie attive in tutta la pagina, non solo quando il cursore è nel testo.
  useEffect(() => {
    function onKey(e) {
      if (finished) return;
      if (e.key === 'Escape' || (e.code === 'Space' && e.ctrlKey)) {
        e.preventDefault();
        if (!e.repeat) play();
      } else if (e.key === 'Enter' && !e.target.closest?.('button, a')) {
        e.preventDefault();
        if (e.repeat) return;
        if (done) goTo(idx + 1);
        else play();
      }
    }
    // Dopo un click sul video i tasti andrebbero a YouTube: riporta il cursore sul testo.
    function onBlur() {
      setTimeout(() => {
        if (document.activeElement?.tagName !== 'IFRAME' || !videoBox.current?.matches(':hover')) return;
        document.activeElement.blur();
        window.focus();
        inputs.current[current]?.focus({ preventScroll: true });
      }, 0);
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', onBlur);
    };
  });

  function changeRate(r) {
    setRate(r);
    player.current?.setRate(r);
    inputs.current[current]?.focus({ preventScroll: true });
  }

  function complete(firstMissed) {
    const next = {
      right: stats.right + sentence.words.length - firstMissed.size,
      words: stats.words + sentence.words.length,
    };
    setStats(next);
    setMissed(firstMissed);
    setDone(true);
    saveProgress(videoId, { idx: idx + 1, total, ...next });
  }

  function apply(nextValues, nextMissed) {
    setValues(nextValues);
    setMissed(nextMissed);
    if (sentence.words.every((w, i) => isRight(w, nextValues[i]))) complete(nextMissed);
  }

  function onType(i, raw) {
    // Lo spazio battuto per abitudine dopo il passaggio automatico non conta.
    const habit = advanced.current && /\s/.test(raw) && ['', values[i] || ''].includes(raw.trim());
    advanced.current = false;
    if (habit) return;
    const r = typeAt(sentence.words, values, i, raw);
    apply(r.values, r.wrong.length ? new Set([...missed, ...r.wrong]) : missed);
    if (r.at < 0) return;
    if (isComplete(sentence.words[r.at], r.values[r.at])) {
      const next = nextOpen(sentence.words, r.values, r.at);
      if (next < 0) return;
      focusWord(next);
      advanced.current = true;
    } else if (r.at !== i) focusWord(r.at);
  }

  function onWordKey(e, i) {
    const { selectionStart: a, selectionEnd: b, value } = e.currentTarget;
    // Spazio a vuoto (o su una parola rossa tutta selezionata): non cambia niente e la selezione resta.
    if (e.key === ' ' && !e.ctrlKey && (advanced.current || (a === 0 && b === value.length))) {
      e.preventDefault();
      advanced.current = false;
      return;
    }
    let to = -1;
    if (e.key === 'ArrowRight' && a === value.length) to = nextOpen(sentence.words, values, i);
    else if ((e.key === 'ArrowLeft' && b === 0) || (e.key === 'Backspace' && !value))
      for (let k = i - 1; k >= 0 && to < 0; k--) if (!isRight(sentence.words[k], values[k])) to = k;
    if (to < 0) return;
    e.preventDefault();
    focusWord(to);
  }

  // Aggiunge una lettera a quelle già giuste della parola corrente.
  function hint() {
    const i = isRight(sentence.words[current], values[current])
      ? nextOpen(sentence.words, values, current)
      : current;
    const word = sentence.words[i];
    const typed = values[i] || '';
    let n = 0;
    while (n < typed.length && n < word.length && typed[n].toLowerCase() === word[n].toLowerCase()) n++;
    const next = { ...values, [i]: word.slice(0, n + 1) };
    apply(next, new Set(missed).add(i));
    const to = isComplete(word, next[i]) ? nextOpen(sentence.words, next, i) : i;
    if (to >= 0) focusWord(to);
  }

  function reveal() {
    complete(
      new Set(
        [...missed, ...sentence.words.keys()].filter(
          (i) => missed.has(i) || !isRight(sentence.words[i], values[i]),
        ),
      ),
    );
  }

  function goTo(i) {
    setValues({});
    setCurrent(0);
    setMissed(new Set());
    setDone(false);
    setIdx(i);
    if (i >= total) {
      segment.current = null;
      player.current?.pause();
    }
  }

  function restart() {
    setStats({ right: 0, words: 0 });
    saveProgress(videoId, { idx: 0, total, right: 0, words: 0 });
    goTo(0);
  }

  const accuracy = stats.words ? Math.round((stats.right / stats.words) * 100) : null;
  const keepFocus = (e) => e.preventDefault(); // i pulsanti non tolgono il cursore dal testo

  function renderWord(p) {
    const i = p.index;
    if (done)
      return (
        <span key={`w${i}`} className={`word ${missed.has(i) ? 'missed' : 'right'}`}>
          {p.text}
        </span>
      );
    const value = values[i] || '';
    const state = check(p.text, value);
    const locked = state === 'right' && i !== current;
    const size = Math.max(showSlots ? p.text.length : 5, value.length);
    return (
      <input
        key={`w${i}`}
        ref={(el) => {
          inputs.current[i] = el;
        }}
        className={`word ${state}`}
        style={{ width: `${size + 1}ch` }}
        value={value}
        readOnly={locked}
        tabIndex={locked ? -1 : undefined}
        aria-label={`Parola ${i + 1} di ${sentence.words.length}`}
        aria-invalid={state === 'wrong'}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onFocus={(e) => {
          setCurrent(i);
          if (state === 'wrong') e.currentTarget.select();
        }}
        onChange={(e) => onType(i, e.target.value)}
        onKeyDown={(e) => onWordKey(e, i)}
      />
    );
  }

  return (
    <main className="study dictation">
      <section className="side">
        <div className="player-box" ref={videoBox}>
          <Player
            ref={player}
            videoId={videoId}
            onTime={handleTime}
            onReady={() => {
              player.current?.setRate(rate);
              play();
            }}
          />
        </div>
        <ProgressBar
          label="Avanzamento"
          isLabelHidden
          variant="success"
          value={Math.min(idx + (done ? 1 : 0), total)}
          max={Math.max(total, 1)}
        />
        {idx > 0 && (
          <ol className="history" aria-label="Frasi precedenti" onMouseDown={keepFocus}>
            {sentences
              .slice(0, idx)
              .map((s, i) => (
                <li key={i}>
                  <button onClick={() => playSentence(s)} title="Riascolta questa frase" lang="en">
                    {s.text}
                  </button>
                </li>
              ))
              .reverse()}
          </ol>
        )}
      </section>

      {finished ? (
        <Card padding={5}>
          <VStack gap={4}>
            <Heading level={2}>Video completato</Heading>
            <Text as="p">
              {accuracy !== null
                ? `Hai capito al primo colpo il ${accuracy}% delle parole. `
                : 'In questo video non ci sono altre frasi da scrivere. '}
            </Text>
            <HStack gap={2} wrap="wrap">
              <Button variant="primary" label="Scegli un altro video" onClick={onExit} />
              <Button label="Ricomincia questo" onClick={restart} />
            </HStack>
          </VStack>
        </Card>
      ) : (
        <Card padding={6} height="100%">
          <VStack gap={5} height="100%" justify="between">
            <HStack justify="between" align="center" gap={3}>
              <Text weight="semibold">
                Frase {idx + 1} di {total}
              </Text>
              {accuracy !== null && <Text color="secondary">{accuracy}% al primo colpo</Text>}
            </HStack>

            <VStack gap={4}>
              <p className="sentence" lang="en">
                {sentence.parts.map((p, i) => (p.word ? renderWord(p) : <span key={i}>{p.text}</span>))}
              </p>

              <div role="status">
                {done && (
                  <Text color="secondary">
                    {missed.size === 0
                      ? 'Tutto giusto al primo colpo.'
                      : 'Frase completata. Riascoltala leggendo le parole evidenziate.'}
                  </Text>
                )}
              </div>
            </VStack>

            <VStack gap={4}>
              <HStack gap={2} wrap="wrap" onMouseDown={keepFocus}>
                {done && <Button variant="primary" size="lg" label="Avanti" onClick={() => goTo(idx + 1)} />}
                <Button variant={done ? 'secondary' : 'primary'} size="lg" label="Riascolta" onClick={play} />
                {!done && (
                  <>
                    <Button variant="ghost" size="lg" label="Suggerisci una lettera" onClick={hint} />
                    <Button variant="ghost" size="lg" label="Mostra la frase" onClick={reveal} />
                    <Button variant="ghost" size="lg" label="Salta" onClick={() => goTo(idx + 1)} />
                  </>
                )}
              </HStack>

              <HStack gap={3} wrap="wrap" justify="between" align="center">
                <SegmentedControl
                  label="Velocità"
                  size="sm"
                  value={String(rate)}
                  onChange={(v) => changeRate(Number(v))}
                >
                  {RATES.map((r) => (
                    <SegmentedControlItem
                      key={r}
                      value={String(r)}
                      label={`${String(r).replace('.', ',')}x`}
                    />
                  ))}
                </SegmentedControl>
                <Text type="supporting" color="secondary">
                  {done ? (
                    <>
                      <Kbd keys="enter" /> va avanti, <Kbd keys="escape" /> riascolta
                    </>
                  ) : (
                    <>
                      <Kbd keys="enter" /> riascolta, <Kbd keys="space" /> salta alla parola dopo
                    </>
                  )}
                </Text>
              </HStack>
            </VStack>
          </VStack>
        </Card>
      )}
    </main>
  );
}
