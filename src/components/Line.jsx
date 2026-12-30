import { memo } from 'react';
import { Button } from '@astryxdesign/core/Button';
import { normalize } from '../lib/words.js';
import { hasOpenGaps } from '../lib/loop.js';

function mmss(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function focusNext(input) {
  const all = [...input.closest('.transcript').querySelectorAll('input.gap:not([readonly])')];
  all[all.indexOf(input) + 1]?.focus();
}

function Line({ index, line, active, answers, onChange, onCheck, onFocusGap, onRevealLine, onSeek }) {
  return (
    <li className={`line${active ? ' active' : ''}`} data-line={index}>
      <button className="time" onClick={() => onSeek(index)} title="Ascolta questa riga">
        {mmss(line.start)}
      </button>
      <p className="text">
        {line.tokens.map((t, i) => {
          if (!t.gap) return <span key={i}>{t.text}</span>;
          const a = answers[t.key] || {};
          const done = a.state === 'ok' || a.state === 'revealed';
          return (
            <input
              key={i}
              data-key={t.key}
              className={`gap ${a.state || ''}`}
              style={{ width: `${Math.max(t.text.length, 3) + 1.2}ch` }}
              value={a.state === 'revealed' ? t.text : a.value || ''}
              readOnly={done}
              aria-label={`Parola mancante di ${t.text.length} lettere`}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              onFocus={() => onFocusGap(t.key)}
              onChange={(e) => {
                const v = e.target.value;
                onChange(t.key, v, t.norm);
                if (normalize(v) === t.norm) focusNext(e.currentTarget); // giusta: passa alla successiva
              }}
              onBlur={() => {
                onCheck(t.key, t.norm);
                onFocusGap(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onCheck(t.key, t.norm);
              }}
            />
          );
        })}
      </p>
      {hasOpenGaps(line, answers) && (
        <Button size="sm" variant="ghost" label="Mostra" onClick={() => onRevealLine(index)} />
      )}
    </li>
  );
}

export default memo(Line);
