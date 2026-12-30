# Ascolta e scrivi

Impari l'inglese scrivendo quello che senti nei video YouTube.

## Avvio

Serve Node 20.19 o superiore.

```bash
npm install
npm run dev
```

Apri http://localhost:5173. Il frontend (Vite + React) usa un piccolo server Node (porta 3001) per scaricare i
sottotitoli, perché il browser non può farlo direttamente da YouTube.

Versione di produzione: `npm run build` e poi `npm start` (http://localhost:3001).

## Come funziona

Scegli un video dalla lista (un link per riga in `videos.txt`) oppure incolli un link, poi l'esercizio:

- **Dettato**: il video si ferma dopo ogni frase e tu la scrivi direttamente negli spazi. La parola diventa verde quando
  è giusta e rossa appena una lettera non torna. Maiuscole, punteggiatura e apostrofi non contano.
  Quando è giusta il cursore passa da solo alla parola dopo.
  Tasti: `Spazio` conferma e passa oltre, `Invio` riascolta (a frase finita va avanti), `Esc` riascolta sempre.
  Velocità 0,5x, 0,75x o 1x.
- **Completa**: scrivi solo le parole mancanti nella trascrizione. La frase si ripete finché non sono tutte giuste.

Nel dettato il punto a cui sei arrivato resta salvato nel browser.

## Note

- Funziona solo con video che hanno sottotitoli (anche automatici) in inglese.
- Il pacchetto `youtube-transcript` usa API non ufficiali di YouTube: se smette di funzionare, `npm update youtube-transcript`.
- Se il browser blocca l'autoplay, basta un click su play.
- Interfaccia: [Astryx](https://astryx.atmeta.com) con tema neutral. Documentazione dei componenti: `npx astryx component Button`.
- Il titolo si cambia in `src/App.jsx` (costante `APP_TITLE`) e in `index.html`.
- Lista delle parole frequenti: `src/data/english-frequency.txt`. Logica del dettato: `src/lib/dictation.js`. Logica dei buchi: `src/lib/words.js`. Logica del loop: `src/lib/loop.js`.
