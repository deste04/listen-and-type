# Listen and Type

Impara l'inglese scrivendo quello che senti nei video YouTube, una frase alla volta e con la correzione mentre digiti.

## Avvio

Serve Node 20.19 o superiore.

```bash
git clone git@github.com:deste04/listen-and-type.git
cd listen-and-type
npm install
npm run dev
```

Apri http://localhost:5173.

Per la versione di produzione: `npm run build`, poi `npm start`, e apri http://localhost:3001.

## Come si usa

Scegli un video dalla lista o incolla un link YouTube, poi scegli l'esercizio.

### Dettato

Il video si ferma dopo ogni frase e tu la scrivi direttamente negli spazi.

- La parola diventa verde quando è giusta, e il cursore passa da solo alla successiva.
- Diventa rossa appena una lettera non torna.
- Maiuscole, punteggiatura e apostrofi non contano come errori.
- Se salti una parola, scrivi pure quella dopo: va al posto giusto da sola.
- Puoi rallentare il video a 0,5x o 0,75x, chiedere una lettera o farti mostrare la frase.
- Il punto a cui sei arrivato resta salvato nel browser.

| Tasto | Cosa fa |
| --- | --- |
| `Invio` | riascolta la frase, o va avanti quando è completa |
| `Esc` | riascolta sempre |
| `Spazio` | lascia la parola com'è e passa alla successiva |

### Completa

Vedi la trascrizione e scrivi solo le parole mancanti. La frase si ripete finché non sono tutte giuste. Prima di
iniziare scegli la difficoltà e quante parole nascondere.

## Aggiungere video alla lista

Metti un link per riga in `videos.txt`. Le righe che iniziano con `#` sono i titoli dei gruppi, per esempio
`# A1 Principiante`. I livelli della lista attuale sono una stima, basata su velocità e lessico.
Servono video con sottotitoli in inglese, vanno bene anche quelli automatici.

## Se qualcosa non va

- **Il video non parte da solo**: il browser blocca l'autoplay, premi play una volta.
- **I sottotitoli non si caricano più per nessun video**: `youtube-transcript` usa API non ufficiali di YouTube, prova
  `npm update youtube-transcript`.

## Com'è fatto

Il frontend è in React con Vite e componenti [Astryx](https://astryx.atmeta.com). Un piccolo server Express scarica i
sottotitoli, perché il browser non può prenderli direttamente da YouTube.

| File | Contenuto |
| --- | --- |
| `server/index.js` | sottotitoli e lista dei video |
| `src/components/Dictation.jsx` | esercizio Dettato |
| `src/components/Cloze.jsx` | esercizio Completa |
| `src/lib/dictation.js` | confronto tra parole scritte e parole giuste |
| `src/lib/words.js` | scelta delle parole da nascondere |
| `src/lib/loop.js` | ripetizione della frase in Completa |
| `src/data/english-frequency.txt` | parole inglesi più frequenti |
