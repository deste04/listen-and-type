// Logica del loop: una riga con buchi ancora da completare si ripete finché non è tutta giusta.
export const isDone = (a) => a?.state === 'ok' || a?.state === 'revealed';
export const hasOpenGaps = (line, answers) => line.gaps.some((g) => !isDone(answers[g.key]));

const SLACK = 0.2; // secondi oltre la fine della riga prima di tornare indietro

export function computeActive(view, t) {
  for (let i = view.length - 1; i >= 0; i--) if (view[i].start <= t) return i;
  return -1;
}

// Restituisce la riga attiva e, se serve ripetere una riga, il suo indice in `loop` (altrimenti -1).
export function decideLoop({ view, answers, t, prevT, prevIdx }) {
  const idx = computeActive(view, t);
  const natural = t >= prevT && t - prevT < 1.5; // riproduzione normale, non un salto
  let loop = -1;
  if (idx >= 0 && hasOpenGaps(view[idx], answers) && t >= view[idx].end + SLACK) loop = idx;
  else if (natural && prevIdx >= 0 && idx > prevIdx && hasOpenGaps(view[prevIdx], answers)) loop = prevIdx;
  return { idx, loop };
}
