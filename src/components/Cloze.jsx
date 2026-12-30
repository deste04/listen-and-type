import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import Player from './Player.jsx';
import Line from './Line.jsx';
import { normalize, tokenizeLine } from '../lib/words.js';
import { decideLoop, isDone } from '../lib/loop.js';

export default function Cloze({ videoId, lines, level, density }) {
  const [answers, setAnswers] = useState({});
  const [activeIdx, setActiveIdx] = useState(-1);

  const playerRef = useRef(null);
  const lastTime = useRef(0);
  const lastActive = useRef(-1);
  const guard = useRef(0); // evita salti ripetuti mentre il player sta ancora cercando
  const focusedKey = useRef(null);

  const view = useMemo(
    () =>
      lines.map((line, i) => {
        const tokens = tokenizeLine(line.text, i, level, density);
        return {
          ...line,
          end: Math.max(line.end, line.start + 1.5),
          tokens,
          gaps: tokens.filter((t) => t.gap),
        };
      }),
    [lines, level, density],
  );

  const viewRef = useRef(view);
  viewRef.current = view;
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const total = view.reduce((n, l) => n + l.gaps.length, 0);
  const correct = Object.values(answers).filter((a) => a.state === 'ok').length;
  const revealed = Object.values(answers).filter((a) => a.state === 'revealed').length;

  // Chiamata dal player ogni ~150 ms: aggiorna la riga attiva e ripete la riga finché non è completa.
  const handleTime = useCallback((t) => {
    const { idx, loop } = decideLoop({
      view: viewRef.current,
      answers: answersRef.current,
      t,
      prevT: lastTime.current,
      prevIdx: lastActive.current,
    });
    lastTime.current = t;
    const now = performance.now();
    let active = idx;
    if (loop >= 0 && now - guard.current > 900) {
      guard.current = now;
      playerRef.current?.seek(viewRef.current[loop].start);
      active = loop;
    }
    lastActive.current = active;
    setActiveIdx(active);
  }, []);

  const seekLine = useCallback((i) => {
    guard.current = performance.now();
    playerRef.current?.seek(viewRef.current[i].start);
  }, []);

  const repeatLine = () => seekLine(Math.max(lastActive.current, 0));

  const setValue = useCallback((key, value, norm) => {
    setAnswers((a) => ({
      ...a,
      [key]: { value, state: normalize(value) === norm ? 'ok' : undefined },
    }));
  }, []);

  const checkGap = useCallback((key, norm) => {
    setAnswers((a) => {
      const cur = a[key];
      if (!cur?.value?.trim() || isDone(cur)) return a;
      const state = normalize(cur.value) === norm ? 'ok' : 'wrong';
      return cur.state === state ? a : { ...a, [key]: { ...cur, state } };
    });
  }, []);

  const trackFocus = useCallback((key) => {
    focusedKey.current = key;
  }, []);

  const revealLine = useCallback((i) => {
    const gaps = viewRef.current[i].gaps;
    setAnswers((a) => {
      const next = { ...a };
      for (const g of gaps)
        if (next[g.key]?.state !== 'ok') next[g.key] = { value: g.text, state: 'revealed' };
      return next;
    });
  }, []);

  // Suggerimento: aggiunge una lettera in più rispetto a quelle già giuste.
  function giveHint() {
    const v = viewRef.current;
    const a = answersRef.current;
    const open = (g) => !isDone(a[g.key]);
    let gap = v.flatMap((l) => l.gaps).find((g) => g.key === focusedKey.current && open(g));
    for (let i = Math.max(lastActive.current, 0); !gap && i < v.length; i++) gap = v[i].gaps.find(open);
    if (!gap) return;
    const typed = normalize(a[gap.key]?.value || '');
    let p = 0;
    while (p < typed.length && p < gap.norm.length && typed[p] === gap.norm[p]) p++;
    const n = Math.min(p + 1, gap.norm.length - 1); // l'ultima lettera la scrivi tu
    setAnswers((prev) => ({ ...prev, [gap.key]: { value: gap.text.slice(0, n), state: undefined } }));
    requestAnimationFrame(() =>
      document.querySelector(`input.gap[data-key="${gap.key}"]`)?.focus({ preventScroll: true }),
    );
  }

  // Scorre la trascrizione sulla riga attiva e mette il cursore sul primo buco libero.
  useEffect(() => {
    if (activeIdx < 0) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const row = document.querySelector(`[data-line="${activeIdx}"]`);
    row?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    if (!document.activeElement?.matches?.('input.gap:not([readonly])'))
      row?.querySelector('input.gap:not([readonly])')?.focus({ preventScroll: true });
  }, [activeIdx]);

  const keepFocus = (e) => e.preventDefault(); // i pulsanti non tolgono il cursore dal buco

  return (
    <main className="study">
      <section className="side">
        <div className="player-box">
          <Player ref={playerRef} videoId={videoId} onTime={handleTime} />
        </div>

        <HStack gap={2} onMouseDown={keepFocus}>
          <Button variant="primary" label="Ripeti frase" onClick={repeatLine} />
          <Button label="Suggerimento" onClick={giveHint} />
        </HStack>

        <VStack gap={1}>
          <ProgressBar label="Avanzamento" isLabelHidden value={correct + revealed} max={Math.max(total, 1)} />
          <Text color="secondary">
            {correct} corrette su {total}
            {revealed > 0 && ` (${revealed} mostrate)`}
          </Text>
        </VStack>
      </section>

      <ol className="transcript">
        {view.map((l, i) => (
          <Line
            key={i}
            index={i}
            line={l}
            active={i === activeIdx}
            answers={answers}
            onChange={setValue}
            onCheck={checkGap}
            onFocusGap={trackFocus}
            onRevealLine={revealLine}
            onSeek={seekLine}
          />
        ))}
      </ol>
    </main>
  );
}
