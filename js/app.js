// Rezo Studio — Main Controller
// Pure Black/White/System Theme • 3-Dot Menu • Real Mood Artist Photos • Zero Duplicates
// Album/Playlist-first Navigation • Listener-Taste Picks • Swipe Gestures • Glowing Lyrics + EN Translation
import { COUNTRIES, LANGUAGES, MOODS, CATEGORIES, ARTIST_GROUPS, EQ_PRESETS, POSTER_THEMES } from './data.js';
import {
  checkProxy,
  dedupeSongs,
  searchSongs,
  resolveStream,
  fetchArtistByName,
  fetchArtistDetail,
  searchAlbums,
  fetchAlbumDetail,
  searchPlaylists,
  fetchPlaylistDetail,
  fetchLyrics,
  extractPalette,
  monogramArt,
} from './api.js';
import { AnimatedPosterEngine } from './poster.js';
import { GlowingLyricsEngine, renderLyricCard } from './lyrics.js';

const $ = (id) => document.getElementById(id);
const audio = $('audioEl');

function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || '') ?? fallback; } catch { return fallback; }
}

const state = {
  themePref: localStorage.getItem('rz_theme') || 'black', // 'black' | 'white' | 'system'
  country: localStorage.getItem('rz_country') || 'in',
  homeLang: 'all',
  liked: loadJSON('rz_liked', []),
  playlists: loadJSON('rz_playlists', []),
  savedAlbums: loadJSON('rz_albums', []),
  followedArtists: loadJSON('rz_artists', []),
  recent: loadJSON('rz_recent', []),
  recentSearches: loadJSON('rz_searches', []),
  queue: [],
  queueIdx: -1,
  currentTrack: null,
  currentPalette: { primary: [250, 45, 72], secondary: [139, 92, 246], deep: [18, 12, 28] },
  isPlaying: false,
  shuffle: false,
  repeat: false,
  speed: 1,
  eqPreset: localStorage.getItem('rz_eq_preset') || 'flat',
  eqBands: loadJSON('rz_eq_bands', [0, 0, 0, 0, 0]),
  activeTab: 'home',
  tabHistory: [],
  chartMode: 'songs',
  libFilter: 'all',
  libSort: 'recent',
  libQuery: '',
  catFilter: 'all',
  npMode: 'art',
  posterTheme: localStorage.getItem('rz_poster_theme') || 'aura',
  topSongs: [],
  topAlbums: [],
  sleepRemaining: 0,
  sleepTimer: null,
  dotToastTimer: null,
  dotToastActive: false,
  artistPhotoCache: {},
};

function saveState() {
  localStorage.setItem('rz_theme', state.themePref);
  localStorage.setItem('rz_country', state.country);
  localStorage.setItem('rz_liked', JSON.stringify(state.liked));
  localStorage.setItem('rz_playlists', JSON.stringify(state.playlists));
  localStorage.setItem('rz_albums', JSON.stringify(state.savedAlbums));
  localStorage.setItem('rz_artists', JSON.stringify(state.followedArtists));
  localStorage.setItem('rz_recent', JSON.stringify(state.recent.slice(0, 50)));
  localStorage.setItem('rz_searches', JSON.stringify(state.recentSearches.slice(0, 8)));
  localStorage.setItem('rz_eq_preset', state.eqPreset);
  localStorage.setItem('rz_eq_bands', JSON.stringify(state.eqBands));
  localStorage.setItem('rz_poster_theme', state.posterTheme);
}

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function getCountry() { return COUNTRIES.find((c) => c.code === state.country) || COUNTRIES[0]; }
function isLiked(id) { return state.liked.some((t) => t.id === id); }
function isFollowed(name) { return state.followedArtists.some((a) => a.name.toLowerCase() === String(name).toLowerCase()); }
function isAlbumSaved(id) { return state.savedAlbums.some((a) => a.id === id); }

// ==================== THEME ENGINE: BLACK / WHITE / SYSTEM DEFAULT ====================
const mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function applyTheme(pref = state.themePref) {
  state.themePref = pref;
  const resolved = pref === 'white' ? 'light' : (pref === 'black' ? 'dark' : (mqDark?.matches ? 'dark' : 'light'));
  document.documentElement.setAttribute('data-theme', resolved);
  const meta = $('themeColorMeta');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#000000' : '#ffffff');
  document.querySelectorAll('[data-theme-choice]').forEach((b) => {
    b.classList.toggle('selected', b.dataset.themeChoice === pref);
  });
  saveState();
}

if (mqDark && mqDark.addEventListener) {
  mqDark.addEventListener('change', () => { if (state.themePref === 'system') applyTheme('system'); });
}

// Top-right 3-dots menu
$('moreMenuBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  $('dotPopover').classList.add('hidden');
  const open = $('moreMenuPop').classList.toggle('hidden') === false;
  $('moreMenuBtn').setAttribute('aria-expanded', String(open));
});
document.querySelectorAll('[data-theme-choice]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyTheme(btn.dataset.themeChoice);
    $('moreMenuPop').classList.add('hidden');
    const lbl = { black: 'Black theme', white: 'White theme', system: 'System default theme' }[btn.dataset.themeChoice];
    showDotToast(lbl);
  });
});
$('mmEqBtn').addEventListener('click', () => {
  $('moreMenuPop').classList.add('hidden');
  $('studioModal').classList.remove('hidden');
});
$('mmBackupBtn').addEventListener('click', () => {
  $('moreMenuPop').classList.add('hidden');
  $('backupModal').classList.remove('hidden');
});

document.addEventListener('click', (e) => {
  if (!$('topDotWrap').contains(e.target)) {
    $('dotPopover').classList.add('hidden');
    $('topDot').setAttribute('aria-expanded', 'false');
  }
  if (!$('moreMenuWrap').contains(e.target)) {
    $('moreMenuPop').classList.add('hidden');
    $('moreMenuBtn').setAttribute('aria-expanded', 'false');
  }
});

// ==================== WEB AUDIO 5-BAND EQ & ANALYSER ====================
let audioCtx = null, analyser = null, freqData = null, eqFilters = [], graphReady = false;
const EQ_FREQS = [60, 230, 910, 3600, 12000];

function ensureAudioGraph() {
  if (graphReady) {
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    const src = audioCtx.createMediaElementSource(audio);
    let prev = src;
    eqFilters = EQ_FREQS.map((freq, idx) => {
      const f = audioCtx.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : (idx === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking');
      f.frequency.value = freq; f.Q.value = 1.1; f.gain.value = state.eqBands[idx] || 0;
      prev.connect(f); prev = f; return f;
    });
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128; analyser.smoothingTimeConstant = 0.8;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    prev.connect(analyser); analyser.connect(audioCtx.destination);
    graphReady = true;
  } catch {}
}

function applyEqBands(bands) {
  state.eqBands = bands.slice(0, 5);
  eqFilters.forEach((f, i) => { f.gain.value = state.eqBands[i] || 0; });
  document.querySelectorAll('.eq-col input[data-band]').forEach((inp) => {
    inp.value = String(state.eqBands[Number(inp.dataset.band)] || 0);
  });
  saveState();
}

// ==================== POSTER & LYRICS ENGINES ====================
const posterEngine = new AnimatedPosterEngine($('posterCanvas'), () => {
  if (analyser && freqData && state.isPlaying) analyser.getByteFrequencyData(freqData);
  return {
    isPlaying: state.isPlaying,
    freqData,
    currentTime: audio.currentTime || 0,
    duration: audio.duration || state.currentTrack?.duration || 0,
  };
});
posterEngine.setTheme(state.posterTheme);

const lyricsEngine = new GlowingLyricsEngine(
  $('lyricsScroll'),
  $('lyricsStatus'),
  $('lyricsSyncBtn'),
  (time) => {
    if (audio.src) {
      audio.currentTime = time;
      if (!state.isPlaying) togglePlay();
    }
  }
);

function applyPalette(pal) {
  state.currentPalette = pal;
  const [r, g, b] = pal.primary;
  // Keep global UI pure black/white — only tint Now Playing glow/poster accents
  $('nowPlayingModal').style.setProperty('--accent', `rgb(${r},${g},${b})`);
  $('nowPlayingModal').style.setProperty('--accent-rgb', `${r},${g},${b}`);
  posterEngine.setPalette(pal);
}

// ==================== THE DOT ABOVE ====================
function showDotToast(msg, duration = 2200) {
  state.dotToastActive = true;
  $('dotLabel').textContent = msg;
  clearTimeout(state.dotToastTimer);
  state.dotToastTimer = setTimeout(() => { state.dotToastActive = false; updateDotUI(); }, duration);
}

function updateDotUI() {
  const tr = state.currentTrack;
  $('topDot').classList.toggle('playing', state.isPlaying);

  if (tr) {
    $('dotLiveOrb').classList.add('hidden');
    $('dotArt').classList.remove('hidden');
    $('dotArt').src = tr.art || monogramArt(tr.title);
    $('dotArt').classList.toggle('paused', !state.isPlaying);
    $('dotEq').classList.remove('hidden');
    $('dotEq').classList.toggle('paused', !state.isPlaying);
    if (!state.dotToastActive) $('dotLabel').textContent = `${tr.title} — ${tr.artist.split(',')[0]}`;

    $('dpArt').classList.remove('hidden');
    $('dpArt').src = tr.art || monogramArt(tr.title);
    $('dpTitle').textContent = tr.title;
    $('dpSub').textContent = tr.artist;
    $('dpBadge').textContent = state.isPlaying ? '320K LIVE' : 'PAUSED';
    $('dpPlay').textContent = state.isPlaying ? '⏸' : '▶';
  } else {
    $('dotLiveOrb').classList.remove('hidden');
    $('dotArt').classList.add('hidden');
    $('dotEq').classList.add('hidden');
    if (!state.dotToastActive) $('dotLabel').textContent = 'Rezo • 320k Full Audio';
    $('dpArt').classList.add('hidden');
    $('dpTitle').textContent = 'Nothing Playing';
    $('dpSub').textContent = 'No login • full-length audio';
    $('dpBadge').textContent = 'IDLE';
    $('dpPlay').textContent = '▶';
  }

  const timerEl = $('dotTimer');
  if (state.sleepRemaining > 0) {
    const mins = Math.ceil(state.sleepRemaining / 60);
    timerEl.textContent = `${mins}m`;
    timerEl.classList.remove('hidden');
    $('dpSleepLabel').textContent = `Sleep (${mins}m)`;
  } else {
    timerEl.classList.add('hidden');
    $('dpSleepLabel').textContent = 'Sleep Timer';
  }
}

$('topDot').addEventListener('click', (e) => {
  e.stopPropagation();
  $('moreMenuPop').classList.add('hidden');
  const open = $('dotPopover').classList.toggle('hidden') === false;
  $('topDot').setAttribute('aria-expanded', String(open));
});

// ==================== PLAYBACK ENGINE ====================
let resolveSeq = 0;

async function playTrack(track, queue = null, sourceLabel = 'FULL AUDIO • 320K AAC') {
  if (!track) return;
  const seq = ++resolveSeq;
  if (queue && queue.length) {
    state.queue = dedupeSongs(queue);
    state.queueIdx = Math.max(0, state.queue.findIndex((t) => t.id === track.id));
  } else if (!state.queue.some((t) => t.id === track.id)) {
    state.queue = [track, ...state.queue];
    state.queueIdx = 0;
  }

  state.currentTrack = track;
  state.isPlaying = false;
  $('npSource').textContent = sourceLabel;
  $('npAudioBadge').textContent = 'LOADING…';
  $('npLangBadge').textContent = (track.language || 'FULL').toUpperCase();
  $('lyricsTranslateBtn').classList.remove('active');
  $('lyricsTranslateBtn').textContent = 'A→EN';
  showDotToast(`Loading ${track.title}…`, 3500);

  state.recent = dedupeSongs([track, ...state.recent]).slice(0, 50);
  saveState();
  renderRecentHome();
  renderForYou();
  renderSidebarLibrary();

  extractPalette(track.art).then((pal) => { if (seq === resolveSeq) applyPalette(pal); });
  posterEngine.setTrack(track, state.currentPalette);
  lyricsEngine.setLoading(track.language || 'auto');
  fetchLyrics(track).then((lrc) => { if (seq === resolveSeq) lyricsEngine.setLyrics(lrc, track.language || 'auto'); });
  updatePlayerUI();

  const resolved = await resolveStream(track);
  if (seq !== resolveSeq) return;
  if (!resolved || !resolved.streamUrl) {
    $('npAudioBadge').textContent = 'UNAVAILABLE';
    showDotToast('Unavailable — skipping…', 1800);
    if (state.queue.length > 1) setTimeout(() => nextTrack(), 900);
    return;
  }

  track.streamUrl = resolved.streamUrl;
  audio.src = resolved.streamUrl;
  audio.playbackRate = state.speed;
  ensureAudioGraph();

  try {
    await audio.play();
    state.isPlaying = true;
    $('npAudioBadge').textContent = resolved.quality || '320k AAC FULL';
    showDotToast('Playing full track', 1400);
  } catch {
    try {
      audio.crossOrigin = null;
      audio.src = resolved.streamUrl;
      await audio.play();
      state.isPlaying = true;
      $('npAudioBadge').textContent = resolved.quality || '320k AAC FULL';
    } catch {
      state.isPlaying = false;
      $('npAudioBadge').textContent = 'TAP PLAY';
      showDotToast('Tap Play to start audio', 2200);
    }
  }
  updateMediaSession(track);
  updatePlayerUI();
  highlightActiveTrackRows();
}

function updateMediaSession(track) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || 'Rezo',
      artwork: track.art ? [{ src: track.art, sizes: '500x500', type: 'image/jpeg' }] : [],
    });
    navigator.mediaSession.setActionHandler('play', () => { if (!state.isPlaying) togglePlay(); });
    navigator.mediaSession.setActionHandler('pause', () => { if (state.isPlaying) togglePlay(); });
    navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
    navigator.mediaSession.setActionHandler('nexttrack', nextTrack);
  } catch {}
}

function togglePlay() {
  if (!state.currentTrack) return;
  ensureAudioGraph();
  if (state.isPlaying) {
    audio.pause(); state.isPlaying = false;
  } else {
    if (!audio.src && state.currentTrack.streamUrl) audio.src = state.currentTrack.streamUrl;
    audio.play().then(() => { state.isPlaying = true; updatePlayerUI(); }).catch(() => {});
    state.isPlaying = true;
  }
  updatePlayerUI();
}

function nextTrack() {
  if (!state.queue.length) return;
  if (state.shuffle && state.queue.length > 1) {
    let next = Math.floor(Math.random() * state.queue.length);
    if (next === state.queueIdx) next = (next + 1) % state.queue.length;
    state.queueIdx = next;
  } else {
    state.queueIdx = (state.queueIdx + 1) % state.queue.length;
  }
  playTrack(state.queue[state.queueIdx], state.queue);
}

function prevTrack() {
  if (!state.queue.length) return;
  if (audio.currentTime > 4) { audio.currentTime = 0; return; }
  state.queueIdx = (state.queueIdx - 1 + state.queue.length) % state.queue.length;
  playTrack(state.queue[state.queueIdx], state.queue);
}

audio.addEventListener('timeupdate', () => {
  const cur = audio.currentTime || 0;
  const dur = audio.duration || state.currentTrack?.duration || 0;
  const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
  $('miniProgressFill').style.width = `${pct}%`;
  $('npSeek').value = String(Math.round(pct * 10));
  $('npCurrentTime').textContent = fmtTime(cur);
  $('npDuration').textContent = fmtTime(dur);
  $('miniTimeLabel').textContent = `${fmtTime(cur)} / ${fmtTime(dur)}`;
  lyricsEngine.update(cur);
});
audio.addEventListener('ended', () => {
  if (state.repeat) { audio.currentTime = 0; audio.play().catch(() => {}); }
  else nextTrack();
});
$('npSeek').addEventListener('input', (e) => {
  const dur = audio.duration || state.currentTrack?.duration || 0;
  if (dur > 0) audio.currentTime = (Number(e.target.value) / 1000) * dur;
});

function toggleLike(track, e) {
  if (e) e.stopPropagation();
  if (!track) return;
  const idx = state.liked.findIndex((t) => t.id === track.id);
  if (idx >= 0) { state.liked.splice(idx, 1); showDotToast('Removed from Liked'); }
  else { state.liked.unshift(track); showDotToast('Saved to Liked Songs'); }
  saveState();
  updatePlayerUI();
  renderForYou();
  renderSidebarLibrary();
  if (state.activeTab === 'library') renderLibrary();
  document.querySelectorAll(`.track-like[data-id="${CSS.escape(track.id)}"]`).forEach((b) => {
    const l = isLiked(track.id);
    b.textContent = l ? '♥' : '♡';
    b.classList.toggle('liked', l);
  });
}

function updatePlayerUI() {
  const tr = state.currentTrack;
  const mini = $('miniPlayer');
  if (!tr) { mini.classList.add('hidden'); updateDotUI(); return; }
  mini.classList.remove('hidden');
  const art = tr.art || monogramArt(tr.title);
  $('miniArt').src = art;
  $('miniTitle').textContent = tr.title;
  $('miniArtist').textContent = tr.artist;
  $('miniPlayBtn').textContent = state.isPlaying ? '⏸' : '▶';
  const liked = isLiked(tr.id);
  $('miniLikeBtn').textContent = liked ? '♥' : '♡';
  $('miniLikeBtn').classList.toggle('liked', liked);

  $('npArt').src = art;
  $('npBackdrop').style.backgroundImage = `url('${art}')`;
  $('npTitle').textContent = tr.title;
  $('npArtist').textContent = tr.artist;
  $('npPlayBtn').textContent = state.isPlaying ? '⏸' : '▶';
  $('npLikeBtn').textContent = liked ? '♥' : '♡';
  $('npLikeBtn').classList.toggle('liked', liked);
  $('npOpenAlbumBtn').classList.toggle('hidden', !tr.albumId && !tr.album);
  $('npShuffleBtn').classList.toggle('active', state.shuffle);
  $('npRepeatBtn').classList.toggle('active', state.repeat);
  $('npSpeedBtn').textContent = `${state.speed.toFixed(state.speed % 1 === 0 ? 1 : 2)}×`;
  $('npVolume').value = String(audio.volume);

  updateDotUI();
  renderQueuePanel();
}

function highlightActiveTrackRows() {
  const id = state.currentTrack?.id;
  document.querySelectorAll('.track-row').forEach((r) => r.classList.toggle('playing', Boolean(id && r.dataset.trackId === id)));
}

function renderQueuePanel() {
  const list = $('npQueueList');
  list.innerHTML = '';
  const upcoming = state.queue.slice(state.queueIdx + 1, state.queueIdx + 18);
  if (!upcoming.length) {
    list.innerHTML = '<p style="color:rgba(255,255,255,0.6);font-size:13px;padding:12px;">Queue is empty.</p>';
    return;
  }
  upcoming.forEach((t) => list.appendChild(createTrackRow(t, state.queue, null, true)));
}

// ==================== SWIPE GESTURES ON POSTER/ARTWORK (←/→ Skip, ↑/↓ Volume) ====================
function attachPosterGestures(zoneEl, transformTarget = null) {
  if (!zoneEl) return;
  let startX = 0, startY = 0, active = false, axis = null, startVol = 0.9;
  const volHud = $('gestureVolHud');
  const volFill = $('gestureVolFill');
  const volText = $('gestureVolText');
  const volIcon = $('gestureVolIcon');
  const skipHud = $('gestureSkipHud');
  let hudTimer = null;

  const showVolHud = (v) => {
    const pct = Math.round(v * 100);
    volFill.style.height = `${pct}%`;
    volText.textContent = `${pct}%`;
    volIcon.textContent = pct === 0 ? '🔇' : pct < 45 ? '🔉' : '🔊';
    volHud.classList.remove('hidden');
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => volHud.classList.add('hidden'), 900);
  };

  zoneEl.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    active = true; axis = null;
    startX = e.clientX; startY = e.clientY;
    startVol = audio.muted ? 0 : audio.volume;
    if (transformTarget) transformTarget.classList.add('dragging');
    try { zoneEl.setPointerCapture(e.pointerId); } catch {}
  });

  zoneEl.addEventListener('pointermove', (e) => {
    if (!active) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!axis && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
      axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (axis === 'x') {
      if (transformTarget) {
        transformTarget.style.transform = `translate3d(${dx * 0.48}px, 0, 0) rotate(${dx * 0.025}deg)`;
      }
      if (Math.abs(dx) > 28) {
        skipHud.textContent = dx < 0 ? 'Next Song →' : '← Previous Song';
        skipHud.classList.remove('hidden');
      } else {
        skipHud.classList.add('hidden');
      }
    } else if (axis === 'y') {
      const nextVol = Math.max(0, Math.min(1, startVol - dy / 210));
      audio.muted = nextVol === 0;
      audio.volume = nextVol;
      $('npVolume').value = String(nextVol);
      showVolHud(nextVol);
    }
  });

  const endGesture = (e) => {
    if (!active) return;
    const dx = e.clientX - startX;
    active = false;
    skipHud.classList.add('hidden');
    if (transformTarget) {
      transformTarget.classList.remove('dragging');
      transformTarget.style.transform = 'translate3d(0,0,0)';
    }
    if (axis === 'x' && Math.abs(dx) > 58) {
      if (dx < 0) nextTrack();
      else prevTrack();
    }
    axis = null;
  };
  zoneEl.addEventListener('pointerup', endGesture);
  zoneEl.addEventListener('pointercancel', endGesture);
}

attachPosterGestures($('npSwipeZone'), $('npArtFrame'));
attachPosterGestures($('posterSwipeZone'), null);

// ==================== NOW PLAYING VIEW MODES ====================
function openNowPlaying(mode = null) {
  if (!state.currentTrack) return;
  $('nowPlayingModal').classList.remove('hidden');
  setNpMode(mode || state.npMode);
}
function closeNowPlaying() {
  $('nowPlayingModal').classList.add('hidden');
  posterEngine.stop();
}
function setNpMode(mode) {
  state.npMode = mode;
  document.querySelectorAll('.np-mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.npMode === mode));
  $('npViewArt').classList.toggle('active', mode === 'art');
  $('npViewPoster').classList.toggle('active', mode === 'poster');
  $('npViewLyrics').classList.toggle('active', mode === 'lyrics');
  if (mode === 'poster') posterEngine.start();
  else posterEngine.stop();
  if (mode === 'lyrics') setTimeout(() => lyricsEngine.scrollActiveIntoView(true), 80);
}

document.querySelectorAll('.np-mode-tab').forEach((b) => b.addEventListener('click', () => setNpMode(b.dataset.npMode)));

// Poster theme pills
POSTER_THEMES.forEach((th) => {
  const btn = document.createElement('button');
  btn.className = 'poster-theme-btn' + (th.id === state.posterTheme ? ' active' : '');
  btn.textContent = th.name;
  btn.addEventListener('click', () => {
    state.posterTheme = th.id;
    posterEngine.setTheme(th.id);
    $('posterThemeBar').querySelectorAll('.poster-theme-btn').forEach((x) => x.classList.toggle('active', x === btn));
    saveState();
  });
  $('posterThemeBar').appendChild(btn);
});
$('posterSaveBtn').addEventListener('click', () => { posterEngine.savePng(); showDotToast('Saved Poster PNG'); });

// Lyrics tools: Translate -> EN + Glow + Share Card
$('lyricsTranslateBtn').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  const mode = await lyricsEngine.toggleTranslationMode();
  btn.disabled = false;
  btn.classList.toggle('active', mode !== 'off');
  btn.textContent = mode === 'both' ? 'Orig+EN' : (mode === 'en' ? 'EN Only' : 'A→EN');
});
$('lyricsGlowToggle').addEventListener('click', (e) => {
  const next = !lyricsEngine.glowOn;
  lyricsEngine.setGlow(next);
  e.currentTarget.classList.toggle('active', next);
});
$('lyricsShareBtn').addEventListener('click', () => {
  if (!state.currentTrack) return;
  const quote = lyricsEngine.getActiveQuote() || state.currentTrack.title;
  renderLyricCard($('lyricCardCanvas'), state.currentTrack, quote, state.currentPalette);
  $('lyricCardModal').classList.remove('hidden');
});
$('downloadLyricCardBtn').addEventListener('click', () => {
  const a = document.createElement('a');
  a.download = `${(state.currentTrack?.title || 'lyric').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-card.png`;
  a.href = $('lyricCardCanvas').toDataURL('image/png');
  a.click();
});

// ==================== SMART NAVIGATION HELPERS ====================
// Clicking a song that belongs to an album/playlist opens the Album/Playlist page instead of auto-playing!
function openItemFromFeed(item, queue = []) {
  if (!item) return;
  if (item.isPlaylist) return openRemotePlaylistView(item);
  if (item.isAlbum) return openAlbumView(item);
  if (item.albumId) {
    return openAlbumView({ id: item.albumId, title: item.album || item.title, artist: item.artist, art: item.art, year: item.year });
  }
  return playTrack(item, queue);
}

function createTrackRow(track, queue, rank = null, directPlay = false) {
  const row = document.createElement('div');
  row.className = 'track-row' + (state.currentTrack?.id === track.id ? ' playing' : '');
  row.dataset.trackId = track.id;
  const liked = isLiked(track.id);
  const langTag = track.language ? `<span class="track-lang-tag">${esc(track.language)}</span>` : '';
  row.innerHTML = `
    ${rank !== null ? `<span class="track-rank">${rank}</span>` : ''}
    <img class="track-art" src="${track.art || monogramArt(track.title)}" alt="" loading="lazy" />
    <div class="track-meta">
      <div class="track-title">${esc(track.title)}</div>
      <div class="track-sub">${langTag}<span>${esc(track.artist)}${track.album && !directPlay ? ' • ' + esc(track.album) : ''}</span></div>
    </div>
    <span class="track-dur">${track.duration ? fmtTime(track.duration) : ''}</span>
    <button class="track-act track-like ${liked ? 'liked' : ''}" data-id="${esc(track.id)}" title="Like">${liked ? '♥' : '♡'}</button>
    <button class="track-act track-add" title="Add to Playlist">＋</button>
  `;
  row.addEventListener('click', () => (directPlay ? playTrack(track, queue) : openItemFromFeed(track, queue)));
  row.querySelector('.track-like').addEventListener('click', (e) => toggleLike(track, e));
  row.querySelector('.track-add').addEventListener('click', (e) => { e.stopPropagation(); openAddToPlaylistModal(track); });
  return row;
}

function createMediaCard(item, queue, badge = '', onClick = null) {
  const card = document.createElement('div');
  card.className = 'media-card';
  card.innerHTML = `
    <div class="card-art-wrap">
      ${badge ? `<span class="card-badge">${esc(badge)}</span>` : ''}
      <img class="card-art" src="${item.art || monogramArt(item.title)}" alt="" loading="lazy" />
      <button type="button" class="card-play-fab" title="Play now">▶</button>
    </div>
    <div class="card-title">${esc(item.title)}</div>
    <div class="card-sub">${esc(item.artist || item.year || '')}</div>
  `;
  // Main card click -> opens Album or Playlist page (per user request!)
  card.addEventListener('click', () => (onClick ? onClick(item) : openItemFromFeed(item, queue)));
  // Play button FAB -> instant play
  card.querySelector('.card-play-fab').addEventListener('click', async (e) => {
    e.stopPropagation();
    if (item.isPlaylist) {
      const d = await fetchPlaylistDetail(item.id);
      if (d?.songs?.length) playTrack(d.songs[0], d.songs, item.title.toUpperCase());
    } else if (item.isAlbum) {
      const d = await fetchAlbumDetail(item.id);
      if (d?.songs?.length) playTrack(d.songs[0], d.songs, item.title.toUpperCase());
    } else {
      playTrack(item, queue);
    }
  });
  return card;
}

function createArtistCard(artist, tag = 'Artist') {
  const card = document.createElement('div');
  card.className = 'artist-card';
  const img = artist.image || monogramArt(artist.name);
  card.innerHTML = `
    <div class="artist-img-wrap"><img class="artist-img" src="${img}" alt="${esc(artist.name)}" loading="lazy" /></div>
    <div class="artist-name">${esc(artist.name)}</div>
    <div class="artist-tag">${esc(tag)}</div>`;
  card.addEventListener('click', () => openArtistView(artist));
  return card;
}

function fillCarousel(id, items, badge = '', onClick = null) {
  const wrap = $(id);
  if (!wrap) return;
  wrap.innerHTML = '';
  items.forEach((it) => wrap.appendChild(createMediaCard(it, items, badge, onClick)));
}

function renderCollageThumb(tracks, fallbackIcon = '♫') {
  const arts = (tracks || []).map((t) => t.art).filter(Boolean).slice(0, 4);
  if (arts.length >= 4) return `<div class="lib-collage">${arts.map((a) => `<img src="${a}" alt="" loading="lazy" />`).join('')}</div>`;
  if (arts.length >= 1) return `<img src="${arts[0]}" alt="" loading="lazy" />`;
  return `<span>${fallbackIcon}</span>`;
}

// ==================== NAVIGATION ====================
function switchTab(tabId, pushHistory = true) {
  if (pushHistory && state.activeTab && state.activeTab !== tabId && !tabId.startsWith('view-')) {
    state.tabHistory.push(state.activeTab);
  }
  state.activeTab = tabId;
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  const el = $(`tab-${tabId}`) || $(tabId);
  if (el) el.classList.add('active');
  document.querySelectorAll('.nav-btn, .sb-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (tabId === 'library') renderLibrary();
}

document.querySelectorAll('.nav-btn, .sb-item').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
document.querySelectorAll('[data-jump-tab]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.jumpTab)));
document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => switchTab(state.tabHistory.pop() || 'home', false)));

// ==================== LISTENER-TASTE "PICKED FOR YOU" ====================
async function renderForYou() {
  const sec = $('forYouSection');
  const seedPool = [...state.liked, ...state.recent];
  if (!seedPool.length) { sec.classList.add('hidden'); return; }

  // Find user's most listened artist & language dynamically
  const artistCounts = new Map();
  seedPool.slice(0, 25).forEach((s) => {
    const a = String(s.artist || '').split(',')[0].trim();
    if (a && a !== 'Unknown Artist') artistCounts.set(a, (artistCounts.get(a) || 0) + 1);
  });
  const topArtist = [...artistCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!topArtist) { sec.classList.add('hidden'); return; }

  $('forYouHeading').textContent = `Because You Played ${topArtist}`;
  $('forYouSub').textContent = 'Personalized locally from your listening taste';
  const raw = await searchSongs(topArtist, 14);
  const alreadyHeard = new Set(seedPool.slice(0, 12).map((t) => t.id));
  const picks = dedupeSongs(raw).filter((s) => !alreadyHeard.has(s.id)).slice(0, 10);
  if (!picks.length) { sec.classList.add('hidden'); return; }
  sec.classList.remove('hidden');
  fillCarousel('forYouCarousel', picks, 'FOR YOU');
}

// ==================== HOME & MOODS (REAL ARTIST PHOTOS) ====================
function renderHomeLangPills() {
  const wrap = $('homeLangPills');
  wrap.innerHTML = '';
  LANGUAGES.slice(0, 9).forEach((lang) => {
    const b = document.createElement('button');
    b.className = 'chip' + (state.homeLang === lang.id ? ' active' : '');
    b.textContent = lang.label;
    b.addEventListener('click', async () => {
      state.homeLang = lang.id;
      renderHomeLangPills();
      $('homeTopHeading').textContent = lang.id === 'all' ? `Trending in ${getCountry().name}` : `New in ${lang.label}`;
      const songs = dedupeSongs(await searchSongs(lang.id === 'all' ? getCountry().query : lang.q, 20));
      fillCarousel('homeTopCarousel', songs, lang.id === 'all' ? '' : lang.label.toUpperCase());
      $('homePlayAllTop').onclick = () => songs.length && playTrack(songs[0], songs, `${lang.label.toUpperCase()} MIX`);
    });
    wrap.appendChild(b);
  });
}

function renderQuickPicks() {
  const qp = $('quickPicksGrid');
  qp.innerHTML = '';
  const picks = [
    { name: 'Liked Songs', icon: '♥', fn: () => { state.libFilter = 'liked'; switchTab('library'); } },
    { name: 'New Pop', icon: '✦', fn: () => openCategory(CATEGORIES.find((c) => c.id === 'pop')) },
    { name: 'Hindi New Wave', icon: '♪', fn: () => openCategory(CATEGORIES.find((c) => c.id === 'hindi')) },
    { name: 'Punjabi Wave', icon: '⚡', fn: () => openCategory(CATEGORIES.find((c) => c.id === 'punjabi')) },
    { name: 'Movie Albums', icon: '◎', fn: () => openCategory(CATEGORIES.find((c) => c.id === 'movies')) },
    { name: 'K-Pop & J-Pop', icon: '◈', fn: () => openCategory(CATEGORIES.find((c) => c.id === 'kpop')) },
  ];
  picks.forEach((p) => {
    const b = document.createElement('button');
    b.className = 'qp-card';
    b.innerHTML = `<span class="qp-thumb">${p.icon}</span><span class="qp-title">${esc(p.name)}</span><span class="qp-play">▶</span>`;
    b.addEventListener('click', p.fn);
    qp.appendChild(b);
  });
}

async function getArtistPhoto(name) {
  if (!name) return '';
  if (state.artistPhotoCache[name]) return state.artistPhotoCache[name];
  const a = await fetchArtistByName(name);
  const url = a?.image || '';
  if (url) state.artistPhotoCache[name] = url;
  return url;
}

// Apple Music-style Mood cards showing REAL artist photographs
async function renderMoodGrid() {
  const grid = $('homeMoodGrid');
  grid.innerHTML = '';
  const cards = MOODS.map((m) => {
    const btn = document.createElement('button');
    btn.className = 'mood-card';
    btn.innerHTML = `
      <img class="mood-photo hidden" alt="${esc(m.leadArtist)}" loading="lazy" />
      <div class="mood-scrim"></div>
      <div class="mood-text">
        <div class="mood-name">${esc(m.name)}</div>
        <div class="mood-artist-tag">${esc(m.leadArtist)}</div>
      </div>`;
    btn.addEventListener('click', () => openCategory({ id: `mood-${m.id}`, name: m.name, q: m.q, leadArtist: m.leadArtist }));
    grid.appendChild(btn);
    return { btn, m };
  });

  // Load real artist photos in parallel
  await Promise.all(cards.map(async ({ btn, m }) => {
    const imgUrl = await getArtistPhoto(m.leadArtist);
    if (imgUrl) {
      const im = btn.querySelector('.mood-photo');
      im.src = imgUrl;
      im.classList.remove('hidden');
    }
  }));
}

function renderRecentHome() {
  const sec = $('recentHomeSection');
  if (!state.recent.length) { sec.classList.add('hidden'); return; }
  sec.classList.remove('hidden');
  fillCarousel('recentHomeCarousel', state.recent.slice(0, 12));
}

// ==================== LOAD ALL FEEDS (STRICT DEDUPLICATION!) ====================
async function loadFeeds() {
  const c = getCountry();
  $('regionFlag').textContent = c.flag;
  $('regionLabel').textContent = c.name;
  document.querySelectorAll('.region-flag-mirror').forEach((e) => { e.textContent = c.flag; });
  document.querySelectorAll('.region-label-mirror').forEach((e) => { e.textContent = c.name; });
  $('homeTopHeading').textContent = `Trending in ${c.name}`;

  const [rawTop, rawNewRel, rawAlbums, rawMovies, rawPlaylists] = await Promise.all([
    searchSongs(c.query, 24),
    searchSongs(`latest release ${c.defaultLang} 2026`, 24),
    searchAlbums(c.albumQuery, 14),
    searchAlbums(c.code === 'in' ? 'bollywood movie 2025 2026' : 'movie soundtrack 2025 2026', 14),
    searchPlaylists(c.playlistQuery, 10),
  ]);

  // Global cross-section seen Set -> ZERO repeated songs anywhere across Trending / Charts / Fresh Releases!
  const seen = new Set();
  const topSongs = dedupeSongs(rawTop, seen).slice(0, 16);
  const freshSongs = dedupeSongs(rawNewRel, seen).slice(0, 14);
  state.topSongs = topSongs;
  state.topAlbums = rawAlbums;

  $('homePlayAllTop').onclick = () => topSongs.length && playTrack(topSongs[0], topSongs, `TRENDING • ${c.name.toUpperCase()}`);

  // Home: Trending (click card opens Album page, ▶ plays directly!)
  fillCarousel('homeTopCarousel', topSongs, 'ALBUM');
  fillCarousel('homePlaylistsCarousel', rawPlaylists, 'PLAYLIST', (pl) => openRemotePlaylistView(pl));
  renderRecentHome();
  renderForYou();

  // Apple Music "New" Hero Spotlight (deduplicated)
  const heroWrap = $('newHeroCarousel');
  heroWrap.innerHTML = '';
  const kickers = ['FEATURED ALBUM', `NEW IN ${c.name.toUpperCase()}`, 'LATEST DROP', 'FULL 320K AUDIO'];
  topSongs.slice(0, 5).forEach((s, i) => {
    const el = document.createElement('div');
    el.className = 'apple-hero';
    el.innerHTML = `
      <span class="ah-kicker">${kickers[i % kickers.length]}</span>
      <div class="ah-title">${esc(s.title)}</div>
      <div class="ah-sub">${esc(s.artist)}</div>
      <div class="ah-poster">
        <img class="ah-bg" src="${s.art}" alt="" loading="lazy" />
        <div class="ah-overlay"></div>
        <img class="ah-cover" src="${s.art}" alt="" loading="lazy" />
        <div class="ah-info">
          <div class="ah-info-label">${esc((s.language || 'MUSIC').toUpperCase())} ${s.year ? '• ' + esc(s.year) : ''}</div>
          <div class="ah-info-title">${esc(s.album || s.title)}</div>
          <div class="ah-info-meta">${s.duration ? fmtTime(s.duration) + ' • Tap to open album' : 'Open album'}</div>
          <span class="ah-play-btn">Open Album</span>
        </div>
      </div>`;
    el.addEventListener('click', () => openItemFromFeed(s, topSongs));
    heroWrap.appendChild(el);
  });

  renderNewCharts();
  fillCarousel('movieAlbumsCarousel', rawMovies, 'MOVIE', (alb) => openAlbumView(alb));
  fillCarousel('newPlaylistsCarousel', rawPlaylists, 'UPDATED', (pl) => openRemotePlaylistView(pl));
  fillCarousel('newReleasesCarousel', freshSongs, 'NEW');
}

function renderNewCharts() {
  const c = getCountry();
  $('newChartsHeading').textContent = `Top ${state.chartMode === 'songs' ? 'Songs' : 'Albums'}: ${c.name}`;
  const cols = $('newChartColumns');
  cols.innerHTML = '';

  if (state.chartMode === 'songs') {
    const list = dedupeSongs(state.topSongs).slice(0, 12);
    for (let i = 0; i < list.length; i += 4) {
      const col = document.createElement('div');
      col.className = 'chart-col';
      list.slice(i, i + 4).forEach((s, j) => col.appendChild(createTrackRow(s, list, i + j + 1, false)));
      cols.appendChild(col);
    }
  } else {
    const list = state.topAlbums.slice(0, 12);
    for (let i = 0; i < list.length; i += 4) {
      const col = document.createElement('div');
      col.className = 'chart-col';
      list.slice(i, i + 4).forEach((alb, j) => {
        const row = document.createElement('div');
        row.className = 'track-row';
        row.innerHTML = `
          <span class="track-rank">${i + j + 1}</span>
          <img class="track-art" src="${alb.art || monogramArt(alb.title)}" alt="" loading="lazy" />
          <div class="track-meta">
            <div class="track-title">${esc(alb.title)}</div>
            <div class="track-sub"><span>${esc(alb.artist)}</span> ${alb.year ? `• ${esc(alb.year)}` : ''}</div>
          </div>
          <span class="track-dur">Album</span>`;
        row.addEventListener('click', () => openAlbumView(alb));
        col.appendChild(row);
      });
      cols.appendChild(col);
    }
  }
}

function renderNewLangStrip() {
  const wrap = $('newLangStrip');
  wrap.innerHTML = '';
  LANGUAGES.filter((l) => l.id !== 'all').forEach((lang) => {
    const b = document.createElement('button');
    b.className = 'lang-strip-pill';
    b.textContent = lang.label;
    b.addEventListener('click', () => openCategory({ id: `lang-${lang.id}`, name: lang.label, q: lang.q, leadArtist: '' }));
    wrap.appendChild(b);
  });
}

async function loadArtistShowcases() {
  const newWrap = $('newArtistGroups');
  newWrap.innerHTML = '';

  const fillHomeRow = async (elId, names, label) => {
    const container = $(elId);
    container.innerHTML = names.map(() => `<div class="artist-card"><div class="artist-img-wrap skeleton"></div></div>`).join('');
    const artists = await Promise.all(names.map((n) => fetchArtistByName(n)));
    container.innerHTML = '';
    artists.forEach((a) => {
      if (a.image) state.artistPhotoCache[a.name] = a.image;
      container.appendChild(createArtistCard(a, label));
    });
    return artists;
  };

  const [popData, hindiData] = await Promise.all([
    fillHomeRow('homePopArtists', ARTIST_GROUPS[0].artists, 'Pop'),
    fillHomeRow('homeHindiArtists', ARTIST_GROUPS[1].artists, 'Hindi'),
  ]);

  for (const grp of ARTIST_GROUPS) {
    const sec = document.createElement('section');
    sec.className = 'section';
    sec.innerHTML = `
      <div class="section-head"><div><h2>${esc(grp.title)}</h2><p class="section-sub">${esc(grp.subtitle)}</p></div></div>
      <div class="snap-carousel artist-carousel"></div>`;
    const row = sec.querySelector('.artist-carousel');
    newWrap.appendChild(sec);
    const list = grp.id === 'pop' ? popData
      : grp.id === 'hindi' ? hindiData
      : await Promise.all(grp.artists.map((n) => fetchArtistByName(n)));
    list.forEach((a) => row.appendChild(createArtistCard(a, grp.id.toUpperCase())));
  }
}

// ==================== SUBVIEWS ====================
async function openArtistView(artist) {
  state.tabHistory.push(state.activeTab);
  switchTab('view-artist', false);
  const hero = $('artistHero');
  const fallbackImg = artist.image || monogramArt(artist.name);
  hero.innerHTML = `
    <img class="artist-hero-bg" src="${fallbackImg}" alt="" />
    <img class="artist-hero-photo" src="${fallbackImg}" alt="${esc(artist.name)}" />
    <div class="artist-hero-info"><h1>${esc(artist.name)}</h1><p>Loading catalog…</p></div>`;
  $('artistSongsList').innerHTML = '<p style="color:var(--text-dim);padding:12px;">Loading top songs…</p>';
  $('artistAlbumsCarousel').innerHTML = '';

  const detail = await fetchArtistDetail(artist.id, artist.name);
  const info = detail.artist || artist;
  const img = info.image || artist.image || fallbackImg;
  const followText = () => (isFollowed(info.name) ? '✓ Following' : '＋ Follow');

  hero.innerHTML = `
    <img class="artist-hero-bg" src="${img}" alt="" />
    <img class="artist-hero-photo" src="${img}" alt="${esc(info.name)}" />
    <div class="artist-hero-info"><h1>${esc(info.name)}</h1><p>${info.followers ? `${Number(info.followers).toLocaleString()} listeners • ` : ''}Full-length songs</p></div>`;

  const followBtn = $('artistFollowBtn');
  followBtn.textContent = followText();
  followBtn.onclick = () => {
    const idx = state.followedArtists.findIndex((a) => a.name.toLowerCase() === info.name.toLowerCase());
    if (idx >= 0) { state.followedArtists.splice(idx, 1); showDotToast(`Unfollowed ${info.name}`); }
    else { state.followedArtists.unshift({ id: info.id, name: info.name, image: img }); showDotToast(`Following ${info.name}`); }
    saveState(); followBtn.textContent = followText(); renderSidebarLibrary();
  };

  const songs = dedupeSongs(detail.songs || []);
  const sl = $('artistSongsList');
  sl.innerHTML = '';
  songs.forEach((s, i) => sl.appendChild(createTrackRow(s, songs, i + 1, true)));
  $('artistPlayBtn').onclick = () => songs.length && playTrack(songs[0], songs, info.name.toUpperCase());
  $('artistShuffleBtn').onclick = () => {
    if (!songs.length) return;
    state.shuffle = true;
    playTrack(songs[Math.floor(Math.random() * songs.length)], songs, info.name.toUpperCase());
  };

  const albums = detail.albums || [];
  $('artistAlbumsSec').classList.toggle('hidden', !albums.length);
  fillCarousel('artistAlbumsCarousel', albums, 'ALBUM', (alb) => openAlbumView(alb));
}

async function openAlbumView(album) {
  state.tabHistory.push(state.activeTab);
  switchTab('view-playlist', false);
  $('plDeleteBtn').classList.add('hidden');
  $('plSaveAlbumBtn').classList.remove('hidden');
  $('plHeader').innerHTML = `
    <div class="pl-cover"><img src="${album.art || monogramArt(album.title)}" alt="" /></div>
    <div>
      <p class="eyebrow">ALBUM ${album.year ? '• ' + esc(album.year) : ''}</p>
      <h1 class="page-title">${esc(album.title)}</h1>
      <p class="section-sub">${esc(album.artist || '')}</p>
    </div>`;
  $('plSongsList').innerHTML = '<p style="color:var(--text-dim);padding:12px;">Loading tracks…</p>';

  const detail = await fetchAlbumDetail(album.id);
  const songs = dedupeSongs(detail?.songs || await searchSongs(`${album.title} ${album.artist || ''}`, 14));
  const saveBtn = $('plSaveAlbumBtn');
  const syncLabel = () => { saveBtn.textContent = isAlbumSaved(album.id) ? '✓ Saved' : '＋ Save Album'; };
  syncLabel();
  saveBtn.onclick = () => {
    const idx = state.savedAlbums.findIndex((a) => a.id === album.id);
    if (idx >= 0) { state.savedAlbums.splice(idx, 1); showDotToast('Removed album'); }
    else { state.savedAlbums.unshift({ ...album, tracks: songs }); showDotToast('Saved album'); }
    saveState(); syncLabel(); renderSidebarLibrary();
  };

  const list = $('plSongsList');
  list.innerHTML = '';
  songs.forEach((s, i) => list.appendChild(createTrackRow(s, songs, i + 1, true)));
  $('plPlayBtn').onclick = () => songs.length && playTrack(songs[0], songs, album.title.toUpperCase());
  $('plShuffleBtn').onclick = () => {
    if (!songs.length) return;
    state.shuffle = true;
    playTrack(songs[Math.floor(Math.random() * songs.length)], songs, album.title.toUpperCase());
  };
}

async function openRemotePlaylistView(pl) {
  state.tabHistory.push(state.activeTab);
  switchTab('view-playlist', false);
  $('plDeleteBtn').classList.add('hidden');
  $('plSaveAlbumBtn').classList.add('hidden');
  $('plHeader').innerHTML = `
    <div class="pl-cover"><img src="${pl.art || monogramArt(pl.title)}" alt="" /></div>
    <div>
      <p class="eyebrow">UPDATED PLAYLIST</p>
      <h1 class="page-title">${esc(pl.title)}</h1>
      <p class="section-sub">${esc(pl.artist || 'Editorial mix')}</p>
    </div>`;
  $('plSongsList').innerHTML = '<p style="color:var(--text-dim);padding:12px;">Loading playlist…</p>';

  const detail = await fetchPlaylistDetail(pl.id);
  const songs = dedupeSongs(detail?.songs || []);
  const list = $('plSongsList');
  list.innerHTML = songs.length ? '' : '<div class="empty-state"><h3>No tracks returned</h3></div>';
  songs.forEach((s, i) => list.appendChild(createTrackRow(s, songs, i + 1, true)));
  $('plPlayBtn').onclick = () => songs.length && playTrack(songs[0], songs, pl.title.toUpperCase());
  $('plShuffleBtn').onclick = () => {
    if (!songs.length) return;
    state.shuffle = true;
    playTrack(songs[Math.floor(Math.random() * songs.length)], songs, pl.title.toUpperCase());
  };
}

async function openCategory(cat) {
  if (!cat) return;
  state.tabHistory.push(state.activeTab);
  switchTab('view-category', false);
  const hero = $('catHeroCard');
  const photo = cat.leadArtist ? await getArtistPhoto(cat.leadArtist) : '';
  hero.innerHTML = `${photo ? `<img src="${photo}" alt="" />` : ''}<h1>${esc(cat.name)}</h1><p>${cat.leadArtist ? `Featuring ${esc(cat.leadArtist)} & more • ` : ''}Full-length curated tracks</p>`;
  const list = $('catSongsList');
  list.innerHTML = '<p style="color:var(--text-dim);padding:12px;">Loading tracks…</p>';
  const songs = dedupeSongs(await searchSongs(cat.q, 24));
  list.innerHTML = '';
  songs.forEach((s, i) => list.appendChild(createTrackRow(s, songs, i + 1, true)));
  $('catPlayBtn').onclick = () => songs.length && playTrack(songs[0], songs, cat.name.toUpperCase());
  $('catShuffleBtn').onclick = () => {
    if (!songs.length) return;
    state.shuffle = true;
    playTrack(songs[Math.floor(Math.random() * songs.length)], songs, cat.name.toUpperCase());
  };
}

function openPlaylistView(name, tracks, plId = null) {
  state.tabHistory.push(state.activeTab);
  switchTab('view-playlist', false);
  $('plSaveAlbumBtn').classList.add('hidden');
  $('plDeleteBtn').classList.toggle('hidden', !plId);
  $('plHeader').innerHTML = `
    <div class="pl-cover">${renderCollageThumb(tracks, '♫')}</div>
    <div><p class="eyebrow">PLAYLIST • ON-DEVICE</p><h1 class="page-title">${esc(name)}</h1><p class="section-sub">${tracks.length} tracks</p></div>`;
  const list = $('plSongsList');
  list.innerHTML = tracks.length ? '' : '<div class="empty-state"><h3>Empty playlist</h3><p>Tap ＋ on any song to add it here.</p></div>';
  tracks.forEach((s, i) => list.appendChild(createTrackRow(s, tracks, i + 1, true)));
  $('plPlayBtn').onclick = () => tracks.length && playTrack(tracks[0], tracks, name.toUpperCase());
  $('plShuffleBtn').onclick = () => {
    if (!tracks.length) return;
    state.shuffle = true;
    playTrack(tracks[Math.floor(Math.random() * tracks.length)], tracks, name.toUpperCase());
  };
  $('plDeleteBtn').onclick = () => {
    state.playlists = state.playlists.filter((p) => p.id !== plId);
    saveState(); renderSidebarLibrary(); switchTab('library', false); showDotToast('Playlist deleted');
  };
}

// ==================== LIBRARY ====================
function renderLibrary() {
  const wrap = $('libraryContent');
  wrap.innerHTML = '';
  const q = state.libQuery.trim().toLowerCase();
  const rows = [];

  if (state.libFilter === 'all' || state.libFilter === 'liked') {
    rows.push({ pin: true, title: 'Liked Songs', sub: `Auto playlist • ${state.liked.length} tracks`, thumb: renderCollageThumb(state.liked, '♥'), fn: () => openPlaylistView('Liked Songs', state.liked) });
  }
  if (state.libFilter === 'all' || state.libFilter === 'playlists') {
    state.playlists.forEach((pl) => rows.push({ title: pl.name, sub: `Playlist • ${pl.tracks.length} tracks`, thumb: renderCollageThumb(pl.tracks, '♫'), fn: () => openPlaylistView(pl.name, pl.tracks, pl.id) }));
  }
  if (state.libFilter === 'all' || state.libFilter === 'albums') {
    state.savedAlbums.forEach((a) => rows.push({ title: a.title, artist: a.artist || '', sub: `Album • ${a.artist || ''}`, thumb: `<img src="${a.art || monogramArt(a.title)}" alt="" loading="lazy" />`, fn: () => openAlbumView(a) }));
  }
  if (state.libFilter === 'all' || state.libFilter === 'artists') {
    state.followedArtists.forEach((a) => rows.push({ circle: true, title: a.name, artist: a.name, sub: 'Artist', thumb: `<img src="${a.image || monogramArt(a.name)}" alt="" loading="lazy" />`, fn: () => openArtistView(a) }));
  }
  if (state.libFilter === 'recent') {
    state.recent.filter((t) => !q || t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)).forEach((t) => wrap.appendChild(createTrackRow(t, state.recent, null, true)));
    if (!wrap.children.length) wrap.innerHTML = '<div class="empty-state"><h3>No history yet</h3><p>Songs you play appear here privately.</p></div>';
    return;
  }
  if (state.libFilter === 'all') {
    rows.push({ title: 'Recently Played', sub: `History • ${state.recent.length} tracks`, thumb: renderCollageThumb(state.recent, '↺'), fn: () => openPlaylistView('Recently Played', state.recent) });
  }

  let filtered = rows.filter((r) => !q || r.title.toLowerCase().includes(q) || r.sub.toLowerCase().includes(q));
  if (state.libSort === 'az') filtered.sort((a, b) => a.title.localeCompare(b.title));
  if (state.libSort === 'artist') filtered.sort((a, b) => (a.artist || a.title).localeCompare(b.artist || b.title));

  if (!filtered.length) {
    wrap.innerHTML = '<div class="empty-state"><h3>Nothing here yet</h3><p>Everything lives privately on this device — zero login needed.</p></div>';
    return;
  }
  filtered.forEach((r) => {
    const el = document.createElement('div');
    el.className = 'lib-row';
    el.innerHTML = `<div class="lib-thumb ${r.circle ? 'circle' : ''}">${r.thumb}</div><div class="lib-meta"><div class="lib-title">${r.pin ? '<span class="lib-pin">PINNED</span>' : ''}${esc(r.title)}</div><div class="lib-sub">${esc(r.sub)}</div></div>`;
    el.addEventListener('click', r.fn);
    wrap.appendChild(el);
  });
}

function renderSidebarLibrary() {
  const sb = $('sbLibraryList');
  if (!sb) return;
  sb.innerHTML = '';
  [
    { name: 'Liked Songs', sub: `${state.liked.length} tracks`, icon: '♥', fn: () => openPlaylistView('Liked Songs', state.liked) },
    ...state.playlists.map((p) => ({ name: p.name, sub: `${p.tracks.length} tracks`, icon: '♫', fn: () => openPlaylistView(p.name, p.tracks, p.id) })),
    ...state.followedArtists.slice(0, 5).map((a) => ({ name: a.name, sub: 'Artist', img: a.image, fn: () => openArtistView(a) })),
  ].forEach((it) => {
    const b = document.createElement('button');
    b.className = 'sb-lib-item';
    b.innerHTML = `${it.img ? `<img class="sb-lib-thumb" style="border-radius:50%" src="${it.img}" alt="" />` : `<span class="sb-lib-thumb">${it.icon}</span>`}<div style="min-width:0;flex:1"><div class="sb-lib-name">${esc(it.name)}</div><div class="sb-lib-sub">${esc(it.sub)}</div></div>`;
    b.addEventListener('click', it.fn);
    sb.appendChild(b);
  });
}

// ==================== SEARCH WITH REAL ARTIST PHOTO CATEGORY TILES ====================
function renderCategoryGrid() {
  const grid = $('categoryBoxGrid');
  grid.innerHTML = '';
  const list = state.catFilter === 'all' ? CATEGORIES : CATEGORIES.filter((c) => c.group === state.catFilter);
  const created = list.map((cat) => {
    const b = document.createElement('button');
    b.className = 'cat-box';
    b.innerHTML = `<img class="cat-box-photo hidden" alt="${esc(cat.leadArtist || cat.name)}" loading="lazy" /><div class="cat-box-scrim"></div><div class="cat-box-content"><span class="cat-box-tag">${esc(cat.group)}</span><span class="cat-box-title">${esc(cat.name)}</span></div>`;
    b.addEventListener('click', () => openCategory(cat));
    grid.appendChild(b);
    return { b, cat };
  });
  created.forEach(async ({ b, cat }) => {
    if (!cat.leadArtist) return;
    const url = await getArtistPhoto(cat.leadArtist);
    if (url) {
      const im = b.querySelector('.cat-box-photo');
      im.src = url;
      im.classList.remove('hidden');
    }
  });
}

function renderRecentSearches() {
  const wrap = $('recentSearchesWrap');
  if (!state.recentSearches.length) { wrap.classList.add('hidden'); return; }
  wrap.classList.remove('hidden');
  wrap.innerHTML = '';
  state.recentSearches.forEach((q) => {
    const b = document.createElement('button');
    b.className = 'chip'; b.textContent = q;
    b.addEventListener('click', () => { $('searchInput').value = q; $('searchInput').dispatchEvent(new Event('input')); });
    wrap.appendChild(b);
  });
}

let searchTimer = null;
$('searchInput').addEventListener('input', () => {
  const q = $('searchInput').value.trim();
  $('clearSearchBtn').classList.toggle('hidden', !q);
  clearTimeout(searchTimer);
  if (!q) {
    $('searchResultsView').classList.add('hidden');
    $('browseCategoriesView').classList.remove('hidden');
    return;
  }
  searchTimer = setTimeout(() => runSearch(q), 280);
});
$('clearSearchBtn').addEventListener('click', () => { $('searchInput').value = ''; $('searchInput').dispatchEvent(new Event('input')); });

async function runSearch(q) {
  $('browseCategoriesView').classList.add('hidden');
  const wrap = $('searchResultsView');
  wrap.classList.remove('hidden');
  wrap.innerHTML = '<p style="color:var(--text-dim);padding:12px;">Searching…</p>';
  state.recentSearches = [q, ...state.recentSearches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 8);
  saveState(); renderRecentSearches();

  const [artist, albums, playlists, songs] = await Promise.all([
    fetchArtistByName(q),
    searchAlbums(q, 10),
    searchPlaylists(q, 8),
    searchSongs(q, 20),
  ]);

  wrap.innerHTML = '';
  if (artist && artist.name && artist.image) {
    const sec = document.createElement('section'); sec.className = 'section';
    sec.innerHTML = '<h2>Artist</h2><div class="snap-carousel artist-carousel"></div>';
    sec.querySelector('.artist-carousel').appendChild(createArtistCard(artist, 'Top Match'));
    wrap.appendChild(sec);
  }
  const uniqueSongs = dedupeSongs(songs);
  if (uniqueSongs.length) {
    const sec = document.createElement('section'); sec.className = 'section';
    sec.innerHTML = '<h2>Songs</h2><div class="track-list"></div>';
    const tl = sec.querySelector('.track-list');
    uniqueSongs.forEach((s) => tl.appendChild(createTrackRow(s, uniqueSongs, null, false)));
    wrap.appendChild(sec);
  }
  if (albums.length) {
    const sec = document.createElement('section'); sec.className = 'section';
    sec.innerHTML = '<h2>Albums</h2><div class="snap-carousel card-carousel"></div>';
    const cr = sec.querySelector('.card-carousel');
    albums.forEach((a) => cr.appendChild(createMediaCard(a, [], 'ALBUM', (alb) => openAlbumView(alb))));
    wrap.appendChild(sec);
  }
  if (playlists.length) {
    const sec = document.createElement('section'); sec.className = 'section';
    sec.innerHTML = '<h2>Playlists</h2><div class="snap-carousel card-carousel"></div>';
    const cr = sec.querySelector('.card-carousel');
    playlists.forEach((p) => cr.appendChild(createMediaCard(p, [], 'PLAYLIST', (pl) => openRemotePlaylistView(pl))));
    wrap.appendChild(sec);
  }
  if (!uniqueSongs.length && !albums.length) {
    wrap.innerHTML = '<div class="empty-state"><h3>No matches found</h3><p>Try another song, album, artist, or language.</p></div>';
  }
}

// ==================== MODALS ====================
function openCountryModal() {
  const list = $('countryList'); list.innerHTML = '';
  COUNTRIES.forEach((c) => {
    const b = document.createElement('button');
    b.className = 'country-item' + (c.code === state.country ? ' active' : '');
    b.textContent = `${c.flag} ${c.name}`;
    b.addEventListener('click', () => {
      state.country = c.code; saveState(); $('countryModal').classList.add('hidden');
      showDotToast(`Region: ${c.name}`); loadFeeds();
    });
    list.appendChild(b);
  });
  $('countryModal').classList.remove('hidden');
}

function openCreatePlaylistModal() {
  $('plModalTitle').textContent = 'Create Playlist';
  $('plModalBody').innerHTML = `<input id="plNameInput" class="pl-input" placeholder="My 2026 Mix…" /><button id="plCreateConfirm" class="action-btn primary" style="width:100%">Create Playlist</button>`;
  $('playlistModal').classList.remove('hidden');
  setTimeout(() => $('plNameInput')?.focus(), 50);
  $('plCreateConfirm').onclick = () => {
    const name = $('plNameInput').value.trim();
    if (!name) return;
    state.playlists.unshift({ id: 'pl-' + Date.now(), name, tracks: [] });
    saveState(); renderLibrary(); renderSidebarLibrary();
    $('playlistModal').classList.add('hidden'); showDotToast(`Created "${name}"`);
  };
}

function openAddToPlaylistModal(track) {
  if (!track) return;
  $('plModalTitle').textContent = 'Add to Playlist';
  const body = $('plModalBody'); body.innerHTML = '';
  if (!state.playlists.length) body.innerHTML = '<p class="modal-desc">Create your first playlist to save this song.</p>';
  else {
    state.playlists.forEach((pl) => {
      const b = document.createElement('button');
      b.className = 'country-item'; b.style.cssText = 'width:100%;margin-bottom:8px;';
      b.textContent = `♫ ${pl.name} (${pl.tracks.length})`;
      b.onclick = () => {
        if (!pl.tracks.some((t) => t.id === track.id)) pl.tracks.unshift(track);
        saveState(); renderSidebarLibrary(); if (state.activeTab === 'library') renderLibrary();
        $('playlistModal').classList.add('hidden'); showDotToast(`Added to ${pl.name}`);
      };
      body.appendChild(b);
    });
  }
  const createBtn = document.createElement('button');
  createBtn.className = 'action-btn primary'; createBtn.style.cssText = 'width:100%;margin-top:6px;';
  createBtn.textContent = '＋ New Playlist'; createBtn.onclick = openCreatePlaylistModal;
  body.appendChild(createBtn);
  $('playlistModal').classList.remove('hidden');
}

function setupStudioModal() {
  const wrap = $('eqPresetChips'); wrap.innerHTML = '';
  Object.entries(EQ_PRESETS).forEach(([key, preset]) => {
    const b = document.createElement('button');
    b.className = 'chip' + (state.eqPreset === key ? ' active' : '');
    b.textContent = preset.label;
    b.addEventListener('click', () => {
      state.eqPreset = key;
      wrap.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b));
      applyEqBands(preset.bands); showDotToast(`EQ: ${preset.label}`);
    });
    wrap.appendChild(b);
  });

  document.querySelectorAll('.eq-col input[data-band]').forEach((inp) => {
    inp.value = String(state.eqBands[Number(inp.dataset.band)] || 0);
    inp.addEventListener('input', () => {
      const next = state.eqBands.slice(); next[Number(inp.dataset.band)] = Number(inp.value);
      state.eqPreset = 'custom';
      wrap.querySelectorAll('.chip').forEach((x) => x.classList.remove('active'));
      applyEqBands(next);
    });
  });

  document.querySelectorAll('#speedChips .chip').forEach((b) => {
    b.addEventListener('click', () => {
      state.speed = Number(b.dataset.speed); audio.playbackRate = state.speed;
      document.querySelectorAll('#speedChips .chip').forEach((x) => x.classList.toggle('active', x === b));
      updatePlayerUI(); showDotToast(`Speed: ${state.speed}×`);
    });
  });

  document.querySelectorAll('#sleepChips .chip').forEach((b) => {
    b.addEventListener('click', () => {
      const mins = Number(b.dataset.sleep);
      document.querySelectorAll('#sleepChips .chip').forEach((x) => x.classList.toggle('active', x === b));
      clearInterval(state.sleepTimer); state.sleepRemaining = mins * 60;
      if (mins > 0) {
        showDotToast(`Sleep timer: ${mins}m`);
        state.sleepTimer = setInterval(() => {
          state.sleepRemaining -= 1;
          if (state.sleepRemaining <= 0) {
            clearInterval(state.sleepTimer); state.sleepRemaining = 0;
            if (state.isPlaying) togglePlay(); showDotToast('Sleep timer paused music');
          }
          updateDotUI();
        }, 1000);
      } else showDotToast('Sleep timer off');
      updateDotUI();
    });
  });
}

// Library Backup
$('libBackupBtn').addEventListener('click', () => $('backupModal').classList.remove('hidden'));
$('exportLibBtn').addEventListener('click', () => {
  const payload = { version: 3, liked: state.liked, playlists: state.playlists, savedAlbums: state.savedAlbums, followedArtists: state.followedArtists, recent: state.recent };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  a.download = 'rezo-library-backup.json'; a.click();
});
$('importLibInput').addEventListener('change', (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(String(r.result));
      if (Array.isArray(d.liked)) state.liked = d.liked;
      if (Array.isArray(d.playlists)) state.playlists = d.playlists;
      if (Array.isArray(d.savedAlbums)) state.savedAlbums = d.savedAlbums;
      if (Array.isArray(d.followedArtists)) state.followedArtists = d.followedArtists;
      if (Array.isArray(d.recent)) state.recent = d.recent;
      saveState(); renderLibrary(); renderSidebarLibrary();
      $('backupModal').classList.add('hidden'); showDotToast('Library restored');
    } catch { showDotToast('Invalid backup JSON'); }
  };
  r.readAsText(file);
});

// ==================== EVENT WIRING ====================
$('regionBtn').addEventListener('click', openCountryModal);
document.querySelectorAll('.region-btn-mirror').forEach((b) => b.addEventListener('click', openCountryModal));
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden')));

document.querySelectorAll('.seg-btn').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn').forEach((x) => x.classList.remove('active'));
    b.classList.add('active'); state.chartMode = b.dataset.chartMode; renderNewCharts();
  });
});

document.querySelectorAll('#libFilterChips .chip').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#libFilterChips .chip').forEach((x) => x.classList.remove('active'));
    b.classList.add('active'); state.libFilter = b.dataset.lib; renderLibrary();
  });
});
$('libSortSelect').addEventListener('change', (e) => { state.libSort = e.target.value; renderLibrary(); });
$('libSearchInput').addEventListener('input', (e) => { state.libQuery = e.target.value; renderLibrary(); });

document.querySelectorAll('#categoryFilterBar .chip').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#categoryFilterBar .chip').forEach((x) => x.classList.remove('active'));
    b.classList.add('active'); state.catFilter = b.dataset.catFilter; renderCategoryGrid();
  });
});

$('newPlaylistBtn').addEventListener('click', openCreatePlaylistModal);
$('sbNewPlaylistBtn').addEventListener('click', openCreatePlaylistModal);
['sbStudioBtn', 'miniEqBtn', 'npEqOpenBtn', 'dpEqBtn'].forEach((id) => {
  $(id)?.addEventListener('click', (e) => { e.stopPropagation(); $('dotPopover').classList.add('hidden'); $('studioModal').classList.remove('hidden'); });
});
$('dpSleepBtn').addEventListener('click', () => { $('dotPopover').classList.add('hidden'); $('studioModal').classList.remove('hidden'); });

$('dpPlay').addEventListener('click', togglePlay);
$('dpNext').addEventListener('click', nextTrack);
$('dpPrev').addEventListener('click', prevTrack);
$('dpPosterBtn').addEventListener('click', () => { $('dotPopover').classList.add('hidden'); openNowPlaying('poster'); });
$('dpLyricsBtn').addEventListener('click', () => { $('dotPopover').classList.add('hidden'); openNowPlaying('lyrics'); });

$('miniPlayer').addEventListener('click', () => openNowPlaying('art'));
$('miniPlayBtn').addEventListener('click', (e) => { e.stopPropagation(); togglePlay(); });
$('miniNextBtn').addEventListener('click', (e) => { e.stopPropagation(); nextTrack(); });
$('miniPrevBtn').addEventListener('click', (e) => { e.stopPropagation(); prevTrack(); });
$('miniLikeBtn').addEventListener('click', (e) => toggleLike(state.currentTrack, e));
$('miniPosterBtn').addEventListener('click', (e) => { e.stopPropagation(); openNowPlaying('poster'); });
$('miniLyricsBtn').addEventListener('click', (e) => { e.stopPropagation(); openNowPlaying('lyrics'); });

$('npCloseBtn').addEventListener('click', closeNowPlaying);
$('npPlayBtn').addEventListener('click', togglePlay);
$('npNextBtn').addEventListener('click', nextTrack);
$('npPrevBtn').addEventListener('click', prevTrack);
$('npLikeBtn').addEventListener('click', () => toggleLike(state.currentTrack));
$('npAddPlBtn').addEventListener('click', () => openAddToPlaylistModal(state.currentTrack));
$('npOpenAlbumBtn').addEventListener('click', () => {
  if (!state.currentTrack) return;
  closeNowPlaying();
  openItemFromFeed(state.currentTrack);
});
$('npShuffleBtn').addEventListener('click', () => { state.shuffle = !state.shuffle; updatePlayerUI(); showDotToast(state.shuffle ? 'Shuffle On' : 'Shuffle Off'); });
$('npRepeatBtn').addEventListener('click', () => { state.repeat = !state.repeat; updatePlayerUI(); showDotToast(state.repeat ? 'Repeat One' : 'Repeat Off'); });
$('npQueueBtn').addEventListener('click', () => $('npQueuePanel').classList.toggle('hidden'));
$('npQueueClose').addEventListener('click', () => $('npQueuePanel').classList.add('hidden'));
$('npVolume').addEventListener('input', (e) => { audio.volume = Number(e.target.value); audio.muted = false; });
$('npMuteBtn').addEventListener('click', () => { audio.muted = !audio.muted; $('npMuteBtn').textContent = audio.muted ? '🔇' : '🔊'; });
$('npSpeedBtn').addEventListener('click', () => {
  const speeds = [0.75, 1, 1.15, 1.25, 1.5];
  state.speed = speeds[(speeds.indexOf(state.speed) + 1) % speeds.length];
  audio.playbackRate = state.speed; updatePlayerUI(); showDotToast(`Speed: ${state.speed}×`);
});
$('npArtist').addEventListener('click', async () => {
  if (!state.currentTrack) return;
  const first = state.currentTrack.artist.split(',')[0].trim();
  const found = (state.currentTrack.artists && state.currentTrack.artists[0]) || await fetchArtistByName(first);
  closeNowPlaying(); openArtistView(found);
});

// Phone Preview Toggle
let exitPhoneBtn = null;
$('mmPhoneBtn').addEventListener('click', () => {
  $('moreMenuPop').classList.add('hidden');
  const on = $('appShell').classList.toggle('phone-mode');
  if (on && !exitPhoneBtn) {
    exitPhoneBtn = document.createElement('button');
    exitPhoneBtn.className = 'phone-exit-fab';
    exitPhoneBtn.textContent = '⊞ Desktop';
    exitPhoneBtn.onclick = () => { $('appShell').classList.remove('phone-mode'); exitPhoneBtn.remove(); exitPhoneBtn = null; };
    document.body.appendChild(exitPhoneBtn);
  } else if (!on && exitPhoneBtn) { exitPhoneBtn.remove(); exitPhoneBtn = null; }
});

// Keyboard Shortcuts
document.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.code === 'Space' && state.currentTrack) { e.preventDefault(); togglePlay(); }
  else if (e.key === 'ArrowRight' && audio.src) audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10);
  else if (e.key === 'ArrowLeft' && audio.src) audio.currentTime = Math.max(0, audio.currentTime - 10);
  else if (e.key === 'ArrowUp' && state.currentTrack) { e.preventDefault(); audio.volume = Math.min(1, audio.volume + 0.08); $('npVolume').value = String(audio.volume); showDotToast(`Volume ${Math.round(audio.volume * 100)}%`); }
  else if (e.key === 'ArrowDown' && state.currentTrack) { e.preventDefault(); audio.volume = Math.max(0, audio.volume - 0.08); $('npVolume').value = String(audio.volume); showDotToast(`Volume ${Math.round(audio.volume * 100)}%`); }
  else if (e.key.toLowerCase() === 'n') nextTrack();
  else if (e.key.toLowerCase() === 'p') prevTrack();
  else if (e.key.toLowerCase() === 'l' && state.currentTrack) openNowPlaying('lyrics');
  else if (e.key.toLowerCase() === 'a' && state.currentTrack) openNowPlaying('poster');
  else if (e.key.toLowerCase() === 'm') { audio.muted = !audio.muted; showDotToast(audio.muted ? 'Muted' : 'Unmuted'); }
  else if (e.key === '/') { e.preventDefault(); switchTab('search'); setTimeout(() => $('searchInput').focus(), 40); }
  else if (e.key === 'Escape') {
    closeNowPlaying();
    document.querySelectorAll('.sheet-modal').forEach((m) => m.classList.add('hidden'));
    $('dotPopover').classList.add('hidden');
    $('moreMenuPop').classList.add('hidden');
  }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

// ==================== BOOT ====================
const hr = new Date().getHours();
$('greetingText').textContent = hr < 12 ? 'Good Morning' : hr < 18 ? 'Good Afternoon' : 'Good Evening';
audio.volume = 0.9;
applyTheme(state.themePref);
setupStudioModal();
renderHomeLangPills();
renderQuickPicks();
renderNewLangStrip();
renderRecentSearches();
renderLibrary();
renderSidebarLibrary();
updateDotUI();

(async () => {
  await checkProxy();
  await Promise.all([loadFeeds(), loadArtistShowcases(), renderMoodGrid(), renderCategoryGrid()]);
})();
