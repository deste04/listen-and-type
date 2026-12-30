import { useEffect, useState } from 'react';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { ClickableCard } from '@astryxdesign/core/ClickableCard';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Text } from '@astryxdesign/core/Text';
import { VStack } from '@astryxdesign/core/VStack';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { Slider } from '@astryxdesign/core/Slider';
import { TextInput } from '@astryxdesign/core/TextInput';
import Cloze from './components/Cloze.jsx';
import Dictation from './components/Dictation.jsx';
import { fetchSubtitles, fetchVideos, parseVideoId } from './lib/youtube.js';
import { LEVELS } from './lib/words.js';
import { load } from './lib/storage.js';

const APP_TITLE = 'Listen and Type';
const MAX_CHARS = { dictation: 50, cloze: 90 }; // nel dettato servono frasi più corte

export default function App() {
  const [url, setUrl] = useState('');
  const [mode, setMode] = useState('dictation');
  const [showSlots, setShowSlots] = useState(true);
  const [level, setLevel] = useState('mid');
  const [density, setDensity] = useState(70);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [videos, setVideos] = useState([]);
  const [game, setGame] = useState(null); // { videoId, lines }

  useEffect(() => {
    fetchVideos().then(setVideos, () => {});
  }, []);

  async function start(link) {
    setError('');
    if (!parseVideoId(link)) {
      setError('Incolla un link YouTube valido, ad esempio https://www.youtube.com/watch?v=...');
      return;
    }
    setLoading(true);
    try {
      setGame(await fetchSubtitles(link, { maxChars: MAX_CHARS[mode] }));
      window.scrollTo(0, 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const exit = () => setGame(null);

  if (game) {
    return (
      <div className="app play">
        <HStack justify="between" align="center" gap={4} className="top">
          <Heading level={1}>{APP_TITLE}</Heading>
          <Button label="Cambia video" variant="ghost" onClick={exit} />
        </HStack>
        {mode === 'dictation' ? (
          <Dictation videoId={game.videoId} lines={game.lines} showSlots={showSlots} onExit={exit} />
        ) : (
          <Cloze videoId={game.videoId} lines={game.lines} level={level} density={density} />
        )}
      </div>
    );
  }

  const progress = load().videos;
  const groups = [...new Set(videos.map((v) => v.group))];

  return (
    <div className="app home">
      <VStack gap={5} className="intro">
        <VStack gap={2}>
          <Heading level={1} type="display-2">
            {APP_TITLE}
          </Heading>
          <Text type="large" color="secondary" as="p">
            Ascolta un video in inglese una frase alla volta e scrivi quello che senti.
          </Text>
        </VStack>

        <Card padding={5}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              start(url);
            }}
          >
            <VStack gap={4}>
              <SegmentedControl label="Esercizio" value={mode} onChange={setMode} layout="fill">
                <SegmentedControlItem value="dictation" label="Dettato" />
                <SegmentedControlItem value="cloze" label="Completa" />
              </SegmentedControl>
              <Text color="secondary" as="p">
                {mode === 'dictation'
                  ? 'Il video si ferma dopo ogni frase e tu la scrivi direttamente negli spazi.'
                  : 'Scrivi solo le parole mancanti, la frase si ripete finché non sono tutte giuste.'}
              </Text>
              {mode === 'dictation' ? (
                <CheckboxInput
                  label="Mostra la lunghezza delle parole"
                  value={showSlots}
                  onChange={setShowSlots}
                />
              ) : (
                <>
                  <SegmentedControl label="Difficoltà" value={level} onChange={setLevel} layout="fill">
                    {Object.entries(LEVELS).map(([k, v]) => (
                      <SegmentedControlItem key={k} value={k} label={v.label} />
                    ))}
                  </SegmentedControl>
                  <Slider
                    label="Parole nascoste"
                    value={density}
                    onChange={setDensity}
                    min={10}
                    max={100}
                    step={10}
                    valueDisplay="text"
                    formatValue={(v) => `${v}%`}
                  />
                </>
              )}
              <TextInput
                label="Oppure incolla un link"
                value={url}
                onChange={setUrl}
                placeholder="https://www.youtube.com/watch?v=..."
                width="100%"
              />
              <Button
                type="submit"
                variant="primary"
                size="lg"
                width="100%"
                label={loading ? 'Carico i sottotitoli…' : 'Inizia'}
                isLoading={loading}
              />
              {error && <Banner status="error" title={error} />}
            </VStack>
          </form>
        </Card>
      </VStack>

      <VStack gap={8} className="library">
        {groups.map((group) => (
          <VStack key={group} gap={3} as="section">
            <Heading level={2}>{group || 'Scegli un video'}</Heading>
            <div className="video-grid">
              {videos
                .filter((v) => v.group === group)
                .map((v) => {
                  const p = progress[v.id];
                  return (
                    <ClickableCard
                      key={v.id}
                      label={v.title}
                      padding={0}
                      isDisabled={loading}
                      onClick={() => start(v.id)}
                    >
                      <img
                        className="thumb"
                        src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`}
                        alt=""
                        loading="lazy"
                      />
                      <VStack gap={1} padding={3}>
                        <Text weight="semibold" maxLines={2}>
                          {v.title}
                        </Text>
                        <Text type="supporting" color="secondary">
                          {v.author}
                          {p?.idx > 0 &&
                            (p.idx >= p.total ? ', completato' : `, frase ${p.idx + 1} di ${p.total}`)}
                        </Text>
                        {p?.idx > 0 && (
                          <ProgressBar
                            label="Avanzamento"
                            isLabelHidden
                            variant="success"
                            value={p.idx}
                            max={p.total}
                          />
                        )}
                      </VStack>
                    </ClickableCard>
                  );
                })}
            </div>
          </VStack>
        ))}
      </VStack>
    </div>
  );
}
