// Keeps the screen on while a level plays, and goes full screen on the first touch.
//
// Screen: the Screen Wake Lock API where the browser has it (Chrome / Edge / WeChat on Android, Safari 16.4+),
// re-acquired whenever the page comes back to the front, because the browser drops the lock when the page is hidden.
// Where it is missing or refused - and always on iPhone, whose in-app browsers are the least predictable - a tiny
// silent black video is played inline as well: a playing video with a sound track keeps a phone awake.
// Full screen: asked for inside the first touch (browsers only allow it there). iPhone has no full screen for web
// pages, so every failure is swallowed and the page carries on as it is.
// Both are let go a minute after the last level stops, so a phone left on the last screen can sleep again.

const MP4 = 'data:video/mp4;base64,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GCAHARggBwEYIAcBGCAHARggBwAAAAZBmqAS8sABGCAHARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZrAEvLAARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZrgEvLAARggBwEYIAcBGCAHARggBwEYIAcBGCAHAAAAEGWIggFf///D0UAAULfJ114BGCAHARggBwEYIAcBGCAHARggBwAAAAZBmjgJeWABGCAHARggBwEYIAcBGCAHARggBwAAAAZBmlQCXlgBGCAHARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZpgEvLAARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZqAEvLAARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZqgEvLAARggBwEYIAcBGCAHARggBwEYIAcBGCAHAAAABkGawBLywAEYIAcBGCAHARggBwEYIAcBGCAHAAAABkGa4BLywAEYIAcBGCAHARggBwEYIAcBGCAHARggBwAAABBliIQFf///D0UAAULfJ114ARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZo4CXlgARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZpUAl5YARggBwEYIAcBGCAHARggBwEYIAcBGCAHAAAABkGaYBLywAEYIAcBGCAHARggBwEYIAcBGCAHAAAABkGagBLywAEYIAcBGCAHARggBwEYIAcBGCAHARggBwAAAAZBmqAS8sABGCAHARggBwEYIAcBGCAHARggBwAAAAZBmsAS8sABGCAHARggBwEYIAcBGCAHARggBwAAAAZBmuAS8sABGCAHARggBwEYIAcBGCAHARggBwEYIAcAAAAQZYiCAV///8PRQABQt8nXXgEYIAcBGCAHARggBwEYIAcBGCAHAAAABkGaOAl5YAEYIAcBGCAHARggBwEYIAcBGCAHAAAABkGaVAJeWAEYIAcBGCAHARggBwEYIAcBGCAHARggBwAAAAZBmmAS8sABGCAHARggBwEYIAcBGCAHARggBwAAAAZBmoAS8sABGCAHARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZqgEvLAARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZrAEfLAARggBwEYIAcBGCAHARggBwEYIAcAAAAGQZrgEPLAARggBwEYIAcBGCAHARggBwEYIAcBGCAH';

export function initAwake(G) {
  const ua = navigator.userAgent || '', ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let lock = null, asking = false, video = null, want = false, busyAt = 0, fsTries = 0, fsAt = -1e9, fsDone = false;
  const st = { lock: false, video: false, fs: false };

  const playVideo = () => {
    try {
      if (!video) {
        video = document.createElement('video');
        for (const a of ['playsinline', 'webkit-playsinline', 'x5-playsinline', 'loop', 'disableremoteplayback']) video.setAttribute(a, '');
        video.setAttribute('x5-video-player-type', 'h5-page'); video.setAttribute('title', ' ');
        video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
        video.addEventListener('timeupdate', () => { if (video.currentTime > 6) video.currentTime = 0.2 + Math.random(); });
        video.src = MP4; document.body.appendChild(video);
      }
      const p = video.play(); st.video = true;
      if (p && p.catch) p.catch(() => { st.video = false; });
    } catch { st.video = false; }
  };
  const acquire = () => {
    if (!want || document.hidden) return;
    if (ios || !navigator.wakeLock) playVideo();
    if (navigator.wakeLock && !lock && !asking) {
      asking = true;
      navigator.wakeLock.request('screen').then(l => {
        asking = false; lock = l; st.lock = true;
        l.addEventListener('release', () => { if (lock === l) { lock = null; st.lock = false; } });
        if (!want) release();
      }, () => { asking = false; st.lock = false; if (want) playVideo(); });
    }
  };
  const release = () => {
    try { if (lock) lock.release(); } catch { /* already gone */ }
    lock = null; st.lock = false;
    try { if (video) video.pause(); } catch { /* nothing playing */ }
    st.video = false;
  };
  const fullscreen = () => {
    const now = performance.now();
    if (fsDone || fsTries >= 3 || now - fsAt < 1200 || document.fullscreenElement || document.webkitFullscreenElement) return;
    fsAt = now;
    const el = document.documentElement, fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!fn) return;
    fsTries++;
    try { const p = fn.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed here: stay as we are */ }
  };

  // every touch: keep awake; a finger (not a mouse) also asks for full screen until it has worked once
  const touch = e => {
    want = true; busyAt = performance.now(); acquire();
    if (e.type === 'touchend' || e.pointerType === 'touch' || e.pointerType === 'pen') fullscreen();
  };
  for (const ev of ['pointerup', 'touchend', 'click']) addEventListener(ev, touch, { capture: true, passive: true });
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => {
    st.fs = !!(document.fullscreenElement || document.webkitFullscreenElement); if (st.fs) fsDone = true;
    dispatchEvent(new Event('resize')); acquire();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) acquire(); });
  setInterval(() => {
    const now = performance.now();
    if (G.state === 'running') busyAt = now;
    if (want && now - busyAt > 60000) { want = false; release(); }
  }, 4000);
  return st;
}
