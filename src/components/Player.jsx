import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

let apiPromise;
function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT);
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

// Spegne i sottotitoli di YouTube, anche se l'utente li ha attivi di default.
function hideCaptions(p) {
  try {
    p.unloadModule('captions');
    p.unloadModule('cc');
  } catch {
    /* il modulo potrebbe non essere ancora caricato */
  }
}

const Player = forwardRef(function Player({ videoId, onTime, onReady }, ref) {
  const host = useRef(null);
  const player = useRef(null);
  const onTimeRef = useRef(onTime);
  onTimeRef.current = onTime;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  useImperativeHandle(ref, () => ({
    seek(t) {
      player.current?.seekTo?.(t, true);
      player.current?.playVideo?.();
    },
    pause() {
      player.current?.pauseVideo?.();
    },
    setRate(rate) {
      player.current?.setPlaybackRate?.(rate);
    },
  }));

  useEffect(() => {
    let cancelled = false;
    let timer;
    loadApi().then((YT) => {
      if (cancelled || !host.current) return;
      const el = document.createElement('div');
      host.current.replaceChildren(el);
      player.current = new YT.Player(el, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, rel: 0, playsinline: 1, cc_load_policy: 0, iv_load_policy: 3 },
        events: {
          onReady: (e) => {
            hideCaptions(e.target);
            if (onReadyRef.current) onReadyRef.current();
            else e.target.playVideo();
          },
          onApiChange: (e) => hideCaptions(e.target), // il modulo dei sottotitoli si carica in ritardo
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.PLAYING) hideCaptions(e.target);
          },
        },
      });
      timer = setInterval(() => {
        const p = player.current;
        if (p?.getCurrentTime) onTimeRef.current(p.getCurrentTime());
      }, 150);
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      player.current?.destroy?.();
      player.current = null;
    };
  }, [videoId]);

  return <div className="player" ref={host} />;
});

export default Player;
