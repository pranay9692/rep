// Rezo — Clean Apple Music UI + Full 320k Audio + Real Photos + Auto Mix + Weekly Taste + Smooth Lyrics + Fixed Poster
import {
  EDITORIAL_PLAYLISTS,
  MOVIE_ALBUM_QUERIES,
  DJ_MIX_QUERIES,
  TOP_2026_QUERIES,
  EVERYONE_LISTENING_QUERIES,
  NEW_ACROSS_LANG_QUERIES,
  DAILY_CHARTS,
  MOODS,
  SEARCH_CATEGORIES,
  EQ_PRESETS,
  POSTER_THEMES,
} from './data.js';
import {
  checkProxy,
  dedupeSongs,
  dedupeByArt,
  searchSongs,
  resolveStream,
  fetchArtistByName,
  fetchArtistDetail,
  searchAlbums,
  searchItunesAlbumOnly,
  fetchItunesAlbumTracks,
  fetchAlbumDetail,
  fetchPlaylistDetail,
  fetchAutoMixTracks,
  fetchLyrics,
  extractPalette,
  monogramArt,
} from './api.js';
import { AnimatedPosterEngine } from './poster.js';
import { GlowingLyricsEngine } from './lyrics.js';

const $ = (id) => document.getElementById(id);
const audio = $('audioEl');

// Crisp human-crafted vector Play/Pause icons (NO Unicode emojis!)
const SVG_PLAY_SM = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M6.5 4.8c0-.9 1-1.5 1.8-1l11.2 7.2c.7.4.7 1.5 0 2L8.3 20.2c-.8.5-1.8-.1-1.8-1V4.8z"/></svg>';
const SVG_PAUSE_SM = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="6" y="4.5" width="4.4" height="15" rx="1.4"/><rect x="13.6" y="4.5" width="4.4" height="15" rx="1.4"/></svg>';
const SVG_PLAY_LG = '<svg viewBox="0 0 24 24" width="42" height="42" fill="currentColor"><path d="M7 5c0-.9 1-1.5 1.8-1l10.8 7c.7.4.7 1.5 0 2L8.8 20c-.8.5-1.8-.1-1.8-1V5z"/></svg>';
const SVG_PAUSE_LG = '<svg viewBox="0 0 24 24" width="42" height="42" fill="currentColor"><rect x="5.8" y="4" width="4.8" height="16" rx="1.6"/><rect x="13.4" y="4" width="4.8" height="16" rx="1.6"/></svg>';
const SVG_DOTS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="12" cy="5.5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="18.5" r="1.7"/></svg>';

function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || '') ?? fallback; } catch { return fallback; }
}

const storedAutoMix = localStorage.getItem('rz_automix');
const state = {
  themePref: localStorage.getItem('rz_theme') || 'white', // default: clean Apple Music White!
  autoMix: storedAutoMix === null ? true : storedAutoMix === 'true', // ON first time; stays OFF once closed!
  autoMixLoading: false,
  liked: loadJSON('rz_liked', []),
  playlists: loadJSON('rz_playlists', []),
  savedAlbums: loadJSON('rz_albums', []),
  followedArtists: loadJSON('rz_artists', []),
  recent: loadJSON('rz_recent', []),
  listenLog: loadJSON('rz_listen_log', []), // { ts, artist, language, id } for 7-day rolling observation
  firstUseTs: Number(localStorage.getItem('rz_first_ts') || Date.now()),
  queue: [],
  queueIdx: -1,
  currentTrack: null,
  currentPalette: { primary: [250, 45, 72], secondary: [139, 92, 246], deep: [18, 12, 28] },
  isPlaying: false,
  shuffle: false,
  repeat: false,
  eqPreset: localStorage.getItem('rz_eq_preset') || 'flat',
  eqBands: loadJSON('rz_eq_bands', [0, 0, 0, 0, 0]),
  activeTab: 'home',
  tabHistory: [],
  libFilter: 'all',
  libSort: 'recent',
  libQuery: '',
  npMode: 'art',
  posterTheme: localStorage.getItem('rz_poster_theme') || 'aura',
  sleepRemaining: 0,
  sleepTimer: null,
  dotToastTimer: null,
  dotToastActive: false,
  artistPhotoCache: {},
};
if (!localStorage.getItem('rz_first_ts')) localStorage.setItem('rz_first_ts', String(state.firstUseTs));

function saveState() {
  localStorage.setItem('rz_theme', state.themePref);
  localStorage.setItem('rz_automix', String(state.autoMix));
  localStorage.setItem('rz_liked', JSON.stringify(state.liked));
  localStorage.setItem('rz_playlists', JSON.stringify(state.playlists));
  localStorage.setItem('rz_albums', JSON.stringify(state.savedAlbums));
  localStorage.setItem('rz_artists', JSON.stringify(state.followedArtists));
  localStorage.setItem('rz_recent', JSON.stringify(state.recent.slice(0, 50)));
  localStorage.setItem('rz_listen_log', JSON.stringify(state.listenLog.slice(-400)));
  localStorage.setItem('rz_eq_preset', state.eqPreset);
  localStorage.setItem('rz_eq_bands', JSON.stringify(state.eqBands));
  localStorage.setItem('rz_poster_theme', state.posterTheme);
}

function esc(s) { return String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])); }
function fmtTime(sec) { const s = Math.max(0, Math.floor(sec || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
function isLiked(id) { return state.liked.some((t) => t.id === id); }
function isFollowed(name) { return state.followedArtists.some((a) => a.name.toLowerCase() === String(name).toLowerCase()); }
function isAlbumSaved(id) { return state.savedAlbums.some((a) => a.id === id); }

// ==================== THEME: WHITE (DEFAULT) / BLACK / SYSTEM DEFAULT ====================
const mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
function applyTheme(pref = state.themePref) {
  state.themePref = pref;
  const resolved = pref === 'black' ? 'dark' : (pref === 'white' ? 'light' : (mqDark?.matches ? 'dark' : 'light'));
  document.documentElement.setAttribute('data-theme', resolved);
  $('themeColorMeta')?.setAttribute('content', resolved === 'dark' ? '#000000' : '#ffffff');
  document.querySelectorAll('[data-theme-choice]').forEach((b) => b.classList.toggle('selected', b.dataset.themeChoice === pref));
  saveState();
}
mqDark?.addEventListener?.('change', () => { if (state.themePref === 'system') applyTheme('system'); });

$('moreMenuBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  $('dotPopover').classList.add('hidden');
  $('moreMenuPop').classList.toggle('hidden');
});
document.querySelectorAll('[data-theme-choice]').forEach((b) => b.addEventListener('click', () => {
  applyTheme(b.dataset.themeChoice);
  $('moreMenuPop').classList.add('hidden');
  showDotToast({ white: 'White theme', black: 'Black theme', system: 'System default' }[b.dataset.themeChoice]);
}));
$('mmEqBtn').addEventListener('click', () => { $('moreMenuPop').classList.add('hidden'); $('studioModal').classList.remove('hidden'); });
$('mmBackupBtn').addEventListener('click', () => { $('moreMenuPop').classList.add('hidden'); $('backupModal').classList.remove('hidden'); });

document.addEventListener('click', (e) => {
  if (!$('topDotWrap').contains(e.target)) $('dotPopover').classList.add('hidden');
  if (!$('moreMenuWrap').contains(e.target)) $('moreMenuPop').classList.add('hidden');
});

// ==================== WEB AUDIO EQ & ANALYSER ====================
let audioCtx = null, analyser = null, freqData = null, eqFilters = [], graphReady = false;
const EQ_FREQS = [60, 230, 910, 3600, 12000];
function ensureAudioGraph() {
  if (graphReady) { if (audioCtx?.state === 'suspended') audioCtx.resume().catch(() => {}); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    audioCtx = new AC();
    const src = audioCtx.createMediaElementSource(audio);
    let prev = src;
    eqFilters = EQ_FREQS.map((freq, idx) => {
      const f = audioCtx.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : (idx === EQ_FREQS.length - 1 ? 'highshelf' : 'peaking');
      f.frequency.value = freq; f.Q.value = 1.1; f.gain.value = state.eqBands[idx] || 0;
      prev.connect(f); prev = f; return f;
    });
    analyser = audioCtx.createAnalyser(); analyser.fftSize = 128; analyser.smoothingTimeConstant = 0.8;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    prev.connect(analyser); analyser.connect(audioCtx.destination); graphReady = true;
  } catch {}
}
function applyEqBands(bands) {
  state.eqBands = bands.slice(0, 5);
  eqFilters.forEach((f, i) => { f.gain.value = state.eqBands[i] || 0; });
  document.querySelectorAll('.eq-col input[data-band]').forEach((inp) => { inp.value = String(state.eqBands[Number(inp.dataset.band)] || 0); });
  saveState();
}

// ==================== POSTER (FIXED REAL DOM <img> LAYER!) & SMOOTH LYRICS ====================
const posterEngine = new AnimatedPosterEngine($('posterCanvas'), $('posterArtImg'), () => {
  if (analyser && freqData && state.isPlaying) analyser.getByteFrequencyData(freqData);
  return {
    isPlaying: state.isPlaying,
    freqData,
    currentTime: audio.currentTime || 0,
    duration: audio.duration || state.currentTrack?.duration || 0,
  };
});
posterEngine.setTheme(state.posterTheme);

const lyricsEngine = new GlowingLyricsEngine($('lyricsScroll'), $('lyricsStatus'), $('lyricsSyncBtn'), (time) => {
  if (audio.src) { audio.currentTime = time; if (!state.isPlaying) togglePlay(); }
});

function applyPalette(pal) {
  state.currentPalette = pal;
  const [r, g, b] = pal.primary;
  $('nowPlayingModal').style.setProperty('--accent-rgb', `${r},${g},${b}`);
  posterEngine.setPalette(pal);
}

// ==================== THE DOT ABOVE ====================
function showDotToast(msg, duration = 2100) {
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
    $('dotArt').classList.remove('hidden'); $('dotArt').src = tr.art || monogramArt(tr.title);
    $('dotArt').classList.toggle('paused', !state.isPlaying);
    $('dotEq').classList.remove('hidden'); $('dotEq').classList.toggle('paused', !state.isPlaying);
    if (!state.dotToastActive) $('dotLabel').textContent = `${tr.title} — ${tr.artist.split(',')[0]}`;
    $('dpArt').classList.remove('hidden'); $('dpArt').src = tr.art || monogramArt(tr.title);
    $('dpTitle').textContent = tr.title; $('dpSub').textContent = tr.artist;
    $('dpBadge').textContent = state.isPlaying ? '320K' : 'PAUSED';
    $('dpPlay').innerHTML = state.isPlaying ? SVG_PAUSE_SM : SVG_PLAY_SM;
  } else {
    $('dotLiveOrb').classList.remove('hidden'); $('dotArt').classList.add('hidden'); $('dotEq').classList.add('hidden');
    if (!state.dotToastActive) $('dotLabel').textContent = 'Rezo • Full Audio';
    $('dpArt').classList.add('hidden'); $('dpTitle').textContent = 'Nothing Playing';
    $('dpSub').textContent = 'Full 320kbps • No login'; $('dpBadge').textContent = 'IDLE';
    $('dpPlay').innerHTML = SVG_PLAY_SM;
  }
  const timerEl = $('dotTimer');
  if (state.sleepRemaining > 0) {
    const m = Math.ceil(state.sleepRemaining / 60);
    timerEl.textContent = `${m}m`; timerEl.classList.remove('hidden');
    $('dpSleepLabel').textContent = `Sleep (${m}m)`;
  } else {
    timerEl.classList.add('hidden'); $('dpSleepLabel').textContent = 'Sleep Timer';
  }
}
$('topDot').addEventListener('click', (e) => {
  e.stopPropagation(); $('moreMenuPop').classList.add('hidden'); $('dotPopover').classList.toggle('hidden');
});

// ==================== AUTO MIX (ON by default first time; stays OFF once closed!) ====================
function syncAutoMixUI() {
  const sw = $('autoMixToggle');
  sw.classList.toggle('on', state.autoMix);
  sw.setAttribute('aria-checked', String(state.autoMix));
  $('autoMixDesc').textContent = state.autoMix
    ? (state.autoMixLoading ? 'Finding similar songs…' : 'ON — auto-plays similar songs after this track')
    : 'OFF — stops when your queue ends';
}

async function triggerAutoMixFor(seedTrack, replaceUpcoming = false) {
  if (!state.autoMix || !seedTrack) return;
  state.autoMixLoading = true;
  syncAutoMixUI();
  const existingIds = new Set(state.queue.map((t) => t.id));
  const similar = await fetchAutoMixTracks(seedTrack, existingIds);
  state.autoMixLoading = false;
  if (!state.autoMix) { syncAutoMixUI(); return; } // user turned it off while fetching!
  if (similar.length) {
    if (replaceUpcoming) {
      state.queue = [seedTrack, ...similar];
      state.queueIdx = 0;
    } else {
      state.queue = [...state.queue, ...similar];
    }
    showDotToast(`Auto Mix queued ${similar.length} similar songs`, 2000);
  }
  syncAutoMixUI();
  renderQueuePanel();
}

$('autoMixToggle').addEventListener('click', () => {
  state.autoMix = !state.autoMix;
  saveState();
  syncAutoMixUI();
  if (state.autoMix) {
    showDotToast('Auto Mix ON');
    if (state.currentTrack && state.queue.length - state.queueIdx <= 2) triggerAutoMixFor(state.currentTrack, false);
  } else {
    showDotToast('Auto Mix OFF');
  }
});

$('stopClearQueueBtn').addEventListener('click', () => {
  state.autoMix = false;
  saveState();
  if (state.currentTrack) {
    state.queue = [state.currentTrack];
    state.queueIdx = 0;
  } else {
    state.queue = [];
    state.queueIdx = -1;
  }
  syncAutoMixUI();
  renderQueuePanel();
  showDotToast('Auto Mix stopped & queue cleared');
});

// ==================== PLAYBACK ====================
let resolveSeq = 0;

async function playTrack(track, queue = null, isSingleSeed = false) {
  if (!track) return;
  const seq = ++resolveSeq;
  if (queue && queue.length) {
    state.queue = dedupeSongs(queue);
    state.queueIdx = Math.max(0, state.queue.findIndex((t) => t.id === track.id));
  } else {
    state.queue = [track];
    state.queueIdx = 0;
  }

  state.currentTrack = track;
  state.isPlaying = false;
  $('npAudioBadge').textContent = 'LOADING…';
  $('npLangBadge').textContent = (track.language || 'FULL').toUpperCase();
  $('lyricsTranslateBtn').classList.remove('active');
  $('lyricsTrTag').classList.add('hidden');
  showDotToast(`Loading ${track.title}…`, 3200);

  // Record listen for 7-day rolling taste observation
  state.recent = dedupeSongs([track, ...state.recent]).slice(0, 50);
  state.listenLog.push({
    ts: Date.now(),
    id: track.id,
    artist: String(track.artist || '').split(',')[0].trim(),
    language: track.language || '',
  });
  saveState();
  renderRecentHome();
  renderWeeklyDiscovery();
  renderSidebarLibrary();

  extractPalette(track.art).then((pal) => { if (seq === resolveSeq) applyPalette(pal); });
  posterEngine.setTrack(track, state.currentPalette);
  lyricsEngine.setLoading(track.language || 'auto', track.id);
  fetchLyrics(track).then((lrc) => { if (seq === resolveSeq) lyricsEngine.setLyrics(lrc, track.language || 'auto', track.id); });
  updatePlayerUI();

  // If playing a single song (or queue has only 1 song) AND Auto Mix is ON -> auto-queue similar variety!
  if (state.autoMix && (isSingleSeed || state.queue.length <= 1)) {
    triggerAutoMixFor(track, true);
  }

  const resolved = await resolveStream(track);
  if (seq !== resolveSeq) return;
  if (!resolved || !resolved.streamUrl) {
    $('npAudioBadge').textContent = 'UNAVAILABLE';
    showDotToast('Unavailable — skipping', 1600);
    if (state.queue.length > 1) setTimeout(() => nextTrack(), 800);
    return;
  }

  track.streamUrl = resolved.streamUrl;
  audio.src = resolved.streamUrl;
  ensureAudioGraph();
  try {
    await audio.play();
    state.isPlaying = true;
    $('npAudioBadge').textContent = resolved.quality || '320k AAC';
  } catch {
    try {
      audio.crossOrigin = null; audio.src = resolved.streamUrl;
      await audio.play(); state.isPlaying = true;
      $('npAudioBadge').textContent = resolved.quality || '320k AAC';
    } catch {
      state.isPlaying = false;
      $('npAudioBadge').textContent = 'TAP PLAY';
    }
  }
  updateMediaSession(track);
  updatePlayerUI();
}

function updateMediaSession(track) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title, artist: track.artist, album: track.album || 'Rezo',
      artwork: track.art ? [{ src: track.art, sizes: '500x500', type: 'image/jpeg' }] : [],
    });
    navigator.mediaSession.setActionHandler('play', () => { if (!state.isPlaying) togglePlay(); });
    navigator.mediaSession.setActionHandler('pause', () => { if (state.isPlaying) togglePlay(); });
    navigator.mediaSession.setActionHandler('previoustrack', prevTrack);
    navigator.mediaSession.setActionHandler('nexttrack', nextTrack);
    navigator.mediaSession.setActionHandler('seekto', (d) => { if (d.seekTime != null && audio.src) audio.currentTime = d.seekTime; });
  } catch {}
}

function syncMediaPosition() {
  if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
  try {
    const dur = audio.duration || state.currentTrack?.duration || 0;
    if (dur > 0 && Number.isFinite(audio.currentTime)) {
      navigator.mediaSession.setPositionState({ duration: dur, playbackRate: audio.playbackRate || 1, position: Math.min(dur, audio.currentTime) });
    }
  } catch {}
}

function togglePlay() {
  if (!state.currentTrack) return;
  ensureAudioGraph();
  if (state.isPlaying) { audio.pause(); state.isPlaying = false; }
  else {
    if (!audio.src && state.currentTrack.streamUrl) audio.src = state.currentTrack.streamUrl;
    audio.play().then(() => { state.isPlaying = true; updatePlayerUI(); }).catch(() => {});
    state.isPlaying = true;
  }
  updatePlayerUI();
}

async function nextTrack() {
  if (!state.queue.length) return;
  if (state.shuffle && state.queue.length > 1) {
    let next = Math.floor(Math.random() * state.queue.length);
    if (next === state.queueIdx) next = (next + 1) % state.queue.length;
    state.queueIdx = next;
  } else if (state.queueIdx + 1 < state.queue.length) {
    state.queueIdx += 1;
  } else if (state.autoMix && state.currentTrack) {
    await triggerAutoMixFor(state.currentTrack, false);
    if (state.queueIdx + 1 < state.queue.length) state.queueIdx += 1;
    else return;
  } else {
    state.isPlaying = false; updatePlayerUI(); return;
  }
  playTrack(state.queue[state.queueIdx], state.queue, false);
}

function prevTrack() {
  if (!state.queue.length) return;
  if (audio.currentTime > 4) { audio.currentTime = 0; return; }
  state.queueIdx = Math.max(0, state.queueIdx - 1);
  playTrack(state.queue[state.queueIdx], state.queue, false);
}

audio.addEventListener('timeupdate', () => {
  const cur = audio.currentTime || 0;
  const dur = audio.duration || state.currentTrack?.duration || 0;
  const pct = dur > 0 ? Math.min(100, (cur / dur) * 100) : 0;
  $('miniProgressFill').style.width = `${pct}%`;
  $('npSeek').value = String(Math.round(pct * 10));
  $('npCurrentTime').textContent = fmtTime(cur);
  $('npRemaining').textContent = `-${fmtTime(Math.max(0, dur - cur))}`;
  lyricsEngine.update(cur);
  syncMediaPosition();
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
  else { state.liked.unshift(track); showDotToast('Saved to Liked'); }
  saveState(); updatePlayerUI(); renderSidebarLibrary();
  if (state.activeTab === 'library') renderLibrary();
}

function updatePlayerUI() {
  const tr = state.currentTrack;
  if (!tr) { $('miniPlayer').classList.add('hidden'); updateDotUI(); return; }
  $('miniPlayer').classList.remove('hidden');
  const art = tr.art || monogramArt(tr.title);
  $('miniArt').src = art; $('miniTitle').textContent = tr.title; $('miniArtist').textContent = tr.artist;
  $('miniPlayBtn').innerHTML = state.isPlaying ? SVG_PAUSE_SM : SVG_PLAY_SM;

  $('npArt').src = art; $('npBackdrop').style.backgroundImage = `url('${art}')`;
  $('lyrMiniArt').src = art; $('lyrMiniTitle').textContent = tr.title; $('lyrMiniArtist').textContent = tr.artist;
  $('npTitle').textContent = tr.title; $('npArtist').textContent = tr.artist;
  $('npPlayBtn').innerHTML = state.isPlaying ? SVG_PAUSE_LG : SVG_PLAY_LG;
  const liked = isLiked(tr.id);
  $('npLikeBtn').classList.toggle('liked', liked);
  $('npOpenAlbumBtn').classList.toggle('hidden', !tr.albumId && !tr.album);
  $('npShuffleBtn').classList.toggle('active', state.shuffle);
  $('npRepeatBtn').classList.toggle('active', state.repeat);
  syncAutoMixUI();
  updateDotUI();
  renderQueuePanel();
}

function renderQueuePanel() {
  const list = $('npQueueList'); list.innerHTML = '';
  const upcoming = state.queue.slice(state.queueIdx + 1, state.queueIdx + 22);
  if (!upcoming.length) {
    list.innerHTML = `<p style="color:rgba(255,255,255,0.55);font-size:12.5px;padding:10px 2px;">${state.autoMix ? 'Auto Mix will add similar songs next.' : 'Queue is clear. Auto Mix is off.'}</p>`;
    return;
  }
  upcoming.forEach((t) => {
    const row = createTrackRow(t, state.queue, true, true);
    list.appendChild(row);
  });
}

// ==================== SWIPE GESTURES (←/→ Song, ↑/↓ Volume) ====================
function attachGestures(zone, dragTarget) {
  if (!zone) return;
  let sx = 0, sy = 0, on = false, axis = null, sVol = 0.9, timer = null;
  zone.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    on = true; axis = null; sx = e.clientX; sy = e.clientY; sVol = audio.muted ? 0 : audio.volume;
    dragTarget?.classList.add('dragging');
    try { zone.setPointerCapture(e.pointerId); } catch {}
  });
  zone.addEventListener('pointermove', (e) => {
    if (!on) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!axis && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (axis === 'x') {
      if (dragTarget) dragTarget.style.transform = `translate3d(${dx * 0.45}px,0,0) rotate(${dx * 0.02}deg)`;
      const h = $('gestureSkipHud');
      if (Math.abs(dx) > 28) { h.textContent = dx < 0 ? 'Next Song' : 'Previous Song'; h.classList.remove('hidden'); }
      else h.classList.add('hidden');
    } else if (axis === 'y') {
      const nv = Math.max(0, Math.min(1, sVol - dy / 200));
      audio.muted = nv === 0; audio.volume = nv;
      $('gestureVolFill').style.height = `${Math.round(nv * 100)}%`;
      $('gestureVolText').textContent = `${Math.round(nv * 100)}%`;
      $('gestureVolHud').classList.remove('hidden');
      clearTimeout(timer); timer = setTimeout(() => $('gestureVolHud').classList.add('hidden'), 850);
    }
  });
  const end = (e) => {
    if (!on) return; on = false;
    $('gestureSkipHud').classList.add('hidden');
    if (dragTarget) { dragTarget.classList.remove('dragging'); dragTarget.style.transform = 'translate3d(0,0,0)'; }
    if (axis === 'x' && Math.abs(e.clientX - sx) > 55) { e.clientX < sx ? nextTrack() : prevTrack(); }
    axis = null;
  };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
}
attachGestures($('npSwipeZone'), $('npArtFrame'));
attachGestures($('posterSwipeZone'), null);

// ==================== NOW PLAYING VIEW MODES ====================
function openNowPlaying(mode = null) {
  if (!state.currentTrack) return;
  $('nowPlayingModal').classList.remove('hidden');
  setNpMode(mode || state.npMode);
}
function closeNowPlaying() { $('nowPlayingModal').classList.add('hidden'); posterEngine.stop(); }
function setNpMode(mode) {
  state.npMode = mode;
  document.querySelectorAll('.np-mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.npMode === mode));
  $('npViewArt').classList.toggle('active', mode === 'art');
  $('npViewPoster').classList.toggle('active', mode === 'poster');
  $('npViewLyrics').classList.toggle('active', mode === 'lyrics');
  $('npBtmLyricsBtn').classList.toggle('active', mode === 'lyrics');
  $('npBtmPosterBtn').classList.toggle('active', mode === 'poster');
  if (mode === 'poster') posterEngine.start(); else posterEngine.stop();
  if (mode === 'lyrics') requestAnimationFrame(() => lyricsEngine.scrollActiveIntoView(true));
}
document.querySelectorAll('.np-mode-tab').forEach((b) => b.addEventListener('click', () => setNpMode(b.dataset.npMode)));
$('npBtmLyricsBtn').addEventListener('click', () => setNpMode(state.npMode === 'lyrics' ? 'art' : 'lyrics'));
$('npBtmPosterBtn').addEventListener('click', () => setNpMode(state.npMode === 'poster' ? 'art' : 'poster'));

POSTER_THEMES.forEach((th) => {
  const btn = document.createElement('button');
  btn.className = 'poster-theme-btn' + (th.id === state.posterTheme ? ' active' : '');
  btn.textContent = th.name;
  btn.addEventListener('click', () => {
    state.posterTheme = th.id; posterEngine.setTheme(th.id);
    $('posterThemeBar').querySelectorAll('.poster-theme-btn').forEach((x) => x.classList.toggle('active', x === btn));
    saveState();
  });
  $('posterThemeBar').appendChild(btn);
});
$('posterSaveBtn').addEventListener('click', () => { posterEngine.savePng(); showDotToast('Saved Poster PNG'); });

$('lyricsTranslateBtn').addEventListener('click', async () => {
  const btn = $('lyricsTranslateBtn'), tag = $('lyricsTrTag');
  btn.disabled = true;
  const mode = await lyricsEngine.toggleTranslationMode();
  btn.disabled = false;
  btn.classList.toggle('active', mode !== 'off');
  if (mode === 'both') { tag.textContent = 'EN'; tag.classList.remove('hidden'); }
  else if (mode === 'en') { tag.textContent = 'EN ONLY'; tag.classList.remove('hidden'); }
  else tag.classList.add('hidden');
});

// ==================== ROW ACTION SHEET (crisp ⋮ button) ====================
function openTrackActionsModal(track, queue = []) {
  $('plModalTitle').textContent = track.title;
  const body = $('plModalBody'); body.innerHTML = '';
  const actions = [
    { label: 'Play Now', fn: () => playTrack(track, queue, queue.length <= 1) },
    { label: 'Play Next', fn: () => {
      if (!state.queue.length) state.queue = [track];
      else state.queue.splice(state.queueIdx + 1, 0, track);
      renderQueuePanel(); showDotToast('Added to Play Next');
    }},
    { label: isLiked(track.id) ? 'Remove from Liked' : 'Save to Liked', fn: () => toggleLike(track) },
    { label: 'Add to Playlist', fn: () => { openAddToPlaylistModal(track); return true; } },
    ...(track.albumId ? [{ label: 'Go to Album', fn: () => openAlbumView({ id: track.albumId, title: track.album || track.title, artist: track.artist, art: track.art, year: track.year }) }] : []),
    { label: 'Go to Artist', fn: async () => openArtistView(await fetchArtistByName(track.artist.split(',')[0].trim())) },
  ];
  actions.forEach((a) => {
    const b = document.createElement('button');
    b.className = 'country-item'; b.style.cssText = 'width:100%;margin-bottom:8px;';
    b.textContent = a.label;
    b.onclick = () => { const stay = a.fn(); if (!stay) $('playlistModal').classList.add('hidden'); };
    body.appendChild(b);
  });
  $('playlistModal').classList.remove('hidden');
}

// ==================== UI BUILDERS ====================
function openItemFromFeed(item, queue = []) {
  if (!item) return;
  if (item.isPlaylist) return openRemotePlaylistView(item);
  if (item.isAlbum) return openAlbumView(item);
  if (item.albumId) return openAlbumView({ id: item.albumId, title: item.album || item.title, artist: item.artist, art: item.art, year: item.year });
  return playTrack(item, queue, true);
}

function createTrackRow(track, queue, directPlay = false, darkMode = false) {
  const row = document.createElement('div');
  row.className = 'track-row' + (state.currentTrack?.id === track.id ? ' playing' : '');
  if (darkMode) row.style.borderBottomColor = 'rgba(255,255,255,0.08)';
  row.innerHTML = `
    <img class="track-art" src="${track.art || monogramArt(track.title)}" alt="" ${darkMode ? 'decoding="async"' : 'loading="lazy"'} />
    <div class="track-meta">
      <div class="track-title" style="${darkMode ? 'color:#fff' : ''}">${esc(track.title)}</div>
      <div class="track-sub" style="${darkMode ? 'color:rgba(255,255,255,0.62)' : ''}">${esc(track.artist)}</div>
    </div>
    <button type="button" class="track-more" style="${darkMode ? 'color:rgba(255,255,255,0.65)' : ''}" title="More options" aria-label="More options">${SVG_DOTS}</button>`;
  row.querySelector('.track-art').addEventListener('error', (e) => { e.currentTarget.src = monogramArt(track.title); }, { once: true });
  row.addEventListener('click', () => (directPlay ? playTrack(track, queue, queue.length <= 1) : openItemFromFeed(track, queue)));
  row.querySelector('.track-more').addEventListener('click', (e) => { e.stopPropagation(); openTrackActionsModal(track, queue); });
  return row;
}

function createMediaCard(item, queue, onClick = null) {
  const card = document.createElement('div');
  card.className = 'media-card';
  card.innerHTML = `
    <div class="card-art-wrap"><img class="card-art" src="${item.art || monogramArt(item.title)}" alt="" loading="lazy" /></div>
    <div class="card-title">${esc(item.title)}</div>
    <div class="card-sub">${esc(item.artist || item.year || '')}</div>`;
  card.addEventListener('click', () => (onClick ? onClick(item) : openItemFromFeed(item, queue)));
  return card;
}

function fillCarousel(id, items, onClick = null) {
  const wrap = $(id); if (!wrap) return;
  wrap.innerHTML = '';
  items.forEach((it) => wrap.appendChild(createMediaCard(it, items, onClick)));
}

function renderCollageThumb(tracks, fallbackIcon = '♫') {
  const arts = (tracks || []).map((t) => t.art).filter(Boolean).slice(0, 4);
  if (arts.length >= 4) return `<div class="lib-collage">${arts.map((a) => `<img src="${a}" alt="" loading="lazy" />`).join('')}</div>`;
  if (arts.length >= 1) return `<img src="${arts[0]}" alt="" loading="lazy" />`;
  return `<span>${fallbackIcon}</span>`;
}

// ==================== NAVIGATION ====================
function switchTab(tabId, push = true) {
  if (push && state.activeTab && state.activeTab !== tabId && !tabId.startsWith('view-')) state.tabHistory.push(state.activeTab);
  state.activeTab = tabId;
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  ($( `tab-${tabId}`) || $(tabId))?.classList.add('active');
  document.querySelectorAll('.nav-btn, .sb-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (tabId === 'library') renderLibrary();
}
document.querySelectorAll('.nav-btn, .sb-item').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
document.querySelectorAll('[data-jump-tab]').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.jumpTab)));
document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => switchTab(state.tabHistory.pop() || 'home', false)));
$('moodsAllBtn')?.addEventListener('click', () => {
  state.tabHistory.push(state.activeTab);
  switchTab('view-moods', false);
  fillMoodGridInto('allMoodsGrid', MOODS);
});
$('recentAllBtn')?.addEventListener('click', () => openPlaylistView('Recently Played', state.recent));

// ==================== 7-DAY WEEKLY TASTE OBSERVATION ENGINE ====================
async function renderWeeklyDiscovery() {
  const sec = $('weeklySection');
  const daysSinceStart = Math.floor((Date.now() - state.firstUseTs) / 86400000) + 1;
  const weekIdx = Math.floor((daysSinceStart - 1) / 7);
  const windowStart = Date.now() - 7 * 86400000;
  const recent7 = state.listenLog.filter((l) => l.ts >= windowStart);

  if (daysSinceStart < 8 || recent7.length < 3) {
    // Still in observation week — only show subtle progress once user has played something
    if (recent7.length >= 1) {
      sec.classList.remove('hidden');
      $('weeklyHeading').innerHTML = `Learning Your Sound`;
      $('weeklyBadge').textContent = `Day ${Math.min(7, daysSinceStart)} of 7`;
      $('weeklyCarousel').innerHTML = `<div style="font-size:13px;color:var(--text-dim);padding:6px 2px;">Observing your week’s listening taste. On Day 8, fresh similar songs appear here and rotate every 7 days.</div>`;
    } else sec.classList.add('hidden');
    return;
  }

  // Day 8+: recommend NEW similar songs based on last 7 days' top artist/language, rotating each week!
  const counts = new Map();
  recent7.forEach((l) => { if (l.artist) counts.set(l.artist, (counts.get(l.artist) || 0) + 1); });
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const seedArtist = ranked[weekIdx % ranked.length]?.[0] || ranked[0]?.[0];
  if (!seedArtist) { sec.classList.add('hidden'); return; }

  const raw = await fetchAutoMixTracks({ id: 'wk', artist: seedArtist, language: recent7[0]?.language || '' }, new Set(recent7.map((l) => l.id)));
  const unique = dedupeSongs(raw, null, true).slice(0, 10);
  if (!unique.length) { sec.classList.add('hidden'); return; }

  sec.classList.remove('hidden');
  $('weeklyHeading').innerHTML = `Your Week ${weekIdx + 1} Sound <span class="chev-r">›</span>`;
  $('weeklyBadge').textContent = `From ${seedArtist}`;
  fillCarousel('weeklyCarousel', unique);
}

// ==================== LOAD ALL FEEDS (UNIQUE COVERS, MULTI-LANGUAGE PLAYLISTS, ZERO SPAM!) ====================
async function getArtistPhoto(name) {
  if (!name) return '';
  if (state.artistPhotoCache[name]) return state.artistPhotoCache[name];
  const a = await fetchArtistByName(name);
  if (a?.image) state.artistPhotoCache[name] = a.image;
  return a?.image || '';
}

async function fetchOnePerQuery(queries, seenKeys, seenArts) {
  const results = await Promise.all(queries.map((q) => searchSongs(q, 5)));
  const picks = [];
  for (const batch of results) {
    const clean = dedupeSongs(batch, seenKeys, true, seenArts);
    if (clean[0]) picks.push(clean[0]);
  }
  return picks;
}

async function loadEditorialPlaylists(containerId) {
  const wrap = $(containerId);
  if (!wrap) return;
  wrap.innerHTML = '';
  const items = EDITORIAL_PLAYLISTS.map((pl) => {
    const el = document.createElement('div');
    el.className = 'editorial-card';
    el.innerHTML = `
      <div class="editorial-cover" style="background:${pl.bg}">
        <img class="ed-photo hidden" alt="${esc(pl.leadArtist)}" loading="lazy" />
        <div class="ed-scrim"></div>
        <div class="ed-top"><span>${esc(pl.label)}</span><span class="ed-brand">Rezo</span></div>
        <div class="ed-title">${esc(pl.title)}</div>
      </div>
      <div class="card-title">${esc(pl.title)}</div>
      <div class="card-sub">${esc(pl.sub)}</div>`;
    el.addEventListener('click', () => openEditorialPlaylist(pl));
    wrap.appendChild(el);
    return { el, pl };
  });
  await Promise.all(items.map(async ({ el, pl }) => {
    const url = await getArtistPhoto(pl.leadArtist);
    if (url) {
      const im = el.querySelector('.ed-photo');
      im.src = url;
      im.classList.remove('hidden');
    }
  }));
}

async function openEditorialPlaylist(pl) {
  state.tabHistory.push(state.activeTab); switchTab('view-playlist', false);
  $('plDeleteBtn').classList.add('hidden'); $('plSaveAlbumBtn').classList.add('hidden');
  const photo = await getArtistPhoto(pl.leadArtist);
  $('plHeader').innerHTML = `
    <div class="pl-cover" style="background:${pl.bg};position:relative">
      ${photo ? `<img src="${photo}" alt="" style="mix-blend-mode:luminosity;opacity:0.85" />` : ''}
      <span style="position:absolute;inset:auto 8px 8px 8px;font-family:var(--font-display);font-weight:800;font-size:15px;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,0.6)">${esc(pl.label)}</span>
    </div>
    <div><h1 class="page-title" style="font-size:24px">${esc(pl.title)}</h1><p style="font-size:13.5px;color:var(--text-dim);margin-top:4px">${esc(pl.sub)} • Updated Playlist</p></div>`;
  $('plSongsList').innerHTML = '<p style="color:var(--text-dim);padding:12px;">Loading tracks…</p>';
  const batches = await Promise.all(pl.q.map((q) => searchSongs(q, 5)));
  const mixed = [];
  const maxL = Math.max(...batches.map((b) => b.length), 0);
  for (let i = 0; i < maxL; i++) for (const b of batches) if (b[i]) mixed.push(b[i]);
  const songs = dedupeSongs(mixed).slice(0, 20);
  const list = $('plSongsList'); list.innerHTML = '';
  songs.forEach((s) => list.appendChild(createTrackRow(s, songs, true)));
  $('plPlayBtn').onclick = () => songs.length && playTrack(songs[0], songs, false);
  $('plShuffleBtn').onclick = () => { if (songs.length) { state.shuffle = true; playTrack(songs[Math.floor(Math.random() * songs.length)], songs, false); } };
}

async function loadMovieAlbums(seenArts) {
  const batches = await Promise.all(MOVIE_ALBUM_QUERIES.map((m) => (
    m.source === 'itunes' ? searchItunesAlbumOnly(m.q, 2) : searchAlbums(m.q, 2)
  )));
  const picks = [];
  for (const b of batches) {
    const clean = dedupeByArt(b, seenArts);
    if (clean[0]) picks.push(clean[0]);
  }
  return picks;
}

async function loadFeeds() {
  const seenKeys = new Set();
  const seenArts = new Set();

  // Render Apple-style editorial playlists immediately (zero JioSaavn logos!)
  loadEditorialPlaylists('homePlaylistsCarousel');
  loadEditorialPlaylists('newPlaylistsCarousel');

  const [topPicks, everyone, uniqueMovies, langBatch, djMixes] = await Promise.all([
    fetchOnePerQuery(TOP_2026_QUERIES, seenKeys, seenArts),
    fetchOnePerQuery(EVERYONE_LISTENING_QUERIES, seenKeys, seenArts),
    loadMovieAlbums(seenArts),
    fetchOnePerQuery(NEW_ACROSS_LANG_QUERIES, seenKeys, seenArts),
    fetchOnePerQuery(DJ_MIX_QUERIES, seenKeys, seenArts),
  ]);

  // HOME PAGE (clean White Apple Music layout!)
  fillCarousel('homeTopCarousel', topPicks.slice(0, 10));
  fillCarousel('homeLangCarousel', langBatch);
  renderRecentHome();
  renderWeeklyDiscovery();

  // NEW PAGE — 1. Hero Spotlight (Hollywood + Hindi blockbuster albums!)
  const heroWrap = $('newHeroCarousel'); heroWrap.innerHTML = '';
  const heroItems = [...uniqueMovies.slice(0, 4), ...topPicks.slice(0, 2)].slice(0, 5);
  const kickers = ['FEATURED SOUNDTRACK', 'NEW ALBUM', 'HOLLYWOOD OST', 'NEW THIS WEEK'];
  heroItems.forEach((item, i) => {
    const el = document.createElement('div');
    el.className = 'apple-hero';
    el.innerHTML = `
      <span class="ah-kicker">${kickers[i % kickers.length]}</span>
      <div class="ah-title">${esc(item.title)}</div>
      <div class="ah-sub">${esc(item.artist || '')}</div>
      <div class="ah-poster">
        <img class="ah-bg" src="${item.art}" alt="" loading="lazy" />
        <img class="ah-inset-cover" src="${item.art}" alt="" loading="lazy" />
      </div>`;
    el.addEventListener('click', () => openItemFromFeed(item, topPicks));
    heroWrap.appendChild(el);
  });

  // 2. The Top Songs of 2026 (4-row hairline columns, UNIQUE covers!)
  const cols = $('newChartColumns'); cols.innerHTML = '';
  const chartList = [...topPicks, ...everyone].slice(0, 12);
  for (let i = 0; i < chartList.length; i += 4) {
    const col = document.createElement('div'); col.className = 'chart-col';
    chartList.slice(i, i + 4).forEach((s) => col.appendChild(createTrackRow(s, chartList, false, false)));
    cols.appendChild(col);
  }

  // 3. Daily Top 100 colorful chart cards
  const dcWrap = $('dailyChartsCarousel'); dcWrap.innerHTML = '';
  DAILY_CHARTS.forEach((ch) => {
    const c = document.createElement('div'); c.className = 'daily-chart-card';
    c.innerHTML = `
      <div class="daily-chart-art" style="background:${ch.bg}">
        <div class="dc-top"><span>${esc(ch.sub)}</span><span>Rezo</span></div>
        <div class="dc-big">${esc(ch.title)}</div>
      </div>
      <div class="card-title">${esc(ch.sub)}: ${esc(ch.title)}</div>
      <div class="card-sub">Updated daily</div>`;
    c.addEventListener('click', () => openCategory({ name: `${ch.sub}: ${ch.title}`, q: ch.q, tint: '#fa2d48' }));
    dcWrap.appendChild(c);
  });

  // 4. New Movie Albums (Hollywood + Hindi!), 5. Recent Releases, 6. Everyone's Listening To, 7. DJ Mixes
  fillCarousel('movieAlbumsCarousel', uniqueMovies, (alb) => openAlbumView(alb));
  fillCarousel('newReleasesCarousel', langBatch);
  fillCarousel('everyoneCarousel', everyone);
  fillCarousel('djMixesCarousel', djMixes);
}

function renderRecentHome() {
  const sec = $('recentHomeSection');
  if (!state.recent.length) { sec.classList.add('hidden'); return; }
  sec.classList.remove('hidden');
  // Clicking any Recently Played card plays it immediately (with Auto Mix!)
  fillCarousel('recentHomeCarousel', state.recent.slice(0, 12), (tr) => playTrack(tr, [tr], true));
}

async function fillMoodGridInto(containerId, list) {
  const grid = $(containerId);
  if (!grid) return;
  grid.innerHTML = '';
  const items = list.map((m) => {
    const btn = document.createElement('button');
    btn.className = 'mood-card';
    btn.style.background = m.tint;
    btn.innerHTML = `<img class="mood-photo hidden" alt="${esc(m.leadArtist)}" loading="lazy" /><div class="mood-scrim"></div><span class="mood-name">${esc(m.name)}</span>`;
    btn.addEventListener('click', () => openCategory({ name: m.name, q: m.q, leadArtist: m.leadArtist, tint: m.tint }));
    grid.appendChild(btn);
    return { btn, m };
  });
  await Promise.all(items.map(async ({ btn, m }) => {
    const url = await getArtistPhoto(m.leadArtist);
    if (url) { const im = btn.querySelector('.mood-photo'); im.src = url; im.classList.remove('hidden'); }
  }));
}

async function renderMoodGrid() {
  await fillMoodGridInto('homeMoodGrid', MOODS.slice(0, 6));
}

async function renderSearchCategories() {
  const grid = $('categoryBoxGrid'); grid.innerHTML = '';
  const items = SEARCH_CATEGORIES.map((cat) => {
    const btn = document.createElement('button');
    btn.className = 'cat-box';
    btn.style.background = cat.tint;
    btn.innerHTML = `<img class="cat-box-photo hidden" alt="${esc(cat.leadArtist)}" loading="lazy" /><div class="cat-box-scrim"></div><span class="cat-box-title">${esc(cat.name)}</span>`;
    btn.addEventListener('click', () => openCategory(cat));
    grid.appendChild(btn);
    return { btn, cat };
  });
  await Promise.all(items.map(async ({ btn, cat }) => {
    const url = await getArtistPhoto(cat.leadArtist);
    if (url) { const im = btn.querySelector('.cat-box-photo'); im.src = url; im.classList.remove('hidden'); }
  }));
}

// ==================== SUBVIEWS ====================
async function openArtistView(artist) {
  state.tabHistory.push(state.activeTab); switchTab('view-artist', false);
  const img0 = artist.image || monogramArt(artist.name);
  $('artistHero').innerHTML = `<img class="artist-hero-bg" src="${img0}" alt="" /><img class="artist-hero-photo" src="${img0}" alt="" /><div class="artist-hero-info"><h1>${esc(artist.name)}</h1><p>Loading…</p></div>`;
  $('artistSongsList').innerHTML = ''; $('artistAlbumsCarousel').innerHTML = '';
  const d = await fetchArtistDetail(artist.id, artist.name);
  const info = d.artist || artist;
  const img = info.image || artist.image || img0;
  $('artistHero').innerHTML = `<img class="artist-hero-bg" src="${img}" alt="" /><img class="artist-hero-photo" src="${img}" alt="" /><div class="artist-hero-info"><h1>${esc(info.name)}</h1><p>${info.followers ? `${Number(info.followers).toLocaleString()} listeners` : 'Artist'}</p></div>`;
  const fb = $('artistFollowBtn');
  fb.textContent = isFollowed(info.name) ? 'Following' : 'Follow';
  fb.onclick = () => {
    const idx = state.followedArtists.findIndex((a) => a.name.toLowerCase() === info.name.toLowerCase());
    if (idx >= 0) state.followedArtists.splice(idx, 1); else state.followedArtists.unshift({ id: info.id, name: info.name, image: img });
    saveState(); fb.textContent = isFollowed(info.name) ? 'Following' : 'Follow'; renderSidebarLibrary();
  };
  const songs = dedupeSongs(d.songs || []);
  const sl = $('artistSongsList'); songs.forEach((s) => sl.appendChild(createTrackRow(s, songs, true)));
  $('artistPlayBtn').onclick = () => songs.length && playTrack(songs[0], songs, false);
  $('artistShuffleBtn').onclick = () => { if (songs.length) { state.shuffle = true; playTrack(songs[Math.floor(Math.random() * songs.length)], songs, false); } };
  $('artistAlbumsSec').classList.toggle('hidden', !(d.albums || []).length);
  fillCarousel('artistAlbumsCarousel', d.albums || [], (alb) => openAlbumView(alb));
}

async function openAlbumView(album) {
  state.tabHistory.push(state.activeTab); switchTab('view-playlist', false);
  $('plDeleteBtn').classList.add('hidden'); $('plSaveAlbumBtn').classList.remove('hidden');
  $('plHeader').innerHTML = `<div class="pl-cover"><img src="${album.art || monogramArt(album.title)}" alt="" /></div><div><h1 class="page-title" style="font-size:24px">${esc(album.title)}</h1><p style="font-size:13.5px;color:var(--text-dim);margin-top:4px">${esc(album.artist || '')}${album.year ? ' • ' + esc(album.year) : ''}</p></div>`;
  $('plSongsList').innerHTML = '<p style="color:var(--text-dim);padding:12px;">Loading tracks…</p>';
  const d = (album.isItunes || String(album.id).startsWith('it-'))
    ? await fetchItunesAlbumTracks(album.itunesId || String(album.id).replace(/^it-/, ''), album.art)
    : await fetchAlbumDetail(album.id);
  const songs = dedupeSongs(d?.songs || await searchSongs(`${album.title} ${album.artist || ''}`, 12));
  const sb = $('plSaveAlbumBtn'); sb.textContent = isAlbumSaved(album.id) ? 'Saved' : 'Save Album';
  sb.onclick = () => {
    const idx = state.savedAlbums.findIndex((a) => a.id === album.id);
    if (idx >= 0) state.savedAlbums.splice(idx, 1); else state.savedAlbums.unshift({ ...album, tracks: songs });
    saveState(); sb.textContent = isAlbumSaved(album.id) ? 'Saved' : 'Save Album';
  };
  const list = $('plSongsList'); list.innerHTML = '';
  songs.forEach((s) => list.appendChild(createTrackRow(s, songs, true)));
  $('plPlayBtn').onclick = () => songs.length && playTrack(songs[0], songs, false);
  $('plShuffleBtn').onclick = () => { if (songs.length) { state.shuffle = true; playTrack(songs[Math.floor(Math.random() * songs.length)], songs, false); } };
}

async function openRemotePlaylistView(pl) {
  state.tabHistory.push(state.activeTab); switchTab('view-playlist', false);
  $('plDeleteBtn').classList.add('hidden'); $('plSaveAlbumBtn').classList.add('hidden');
  $('plHeader').innerHTML = `<div class="pl-cover"><img src="${pl.art || monogramArt(pl.title)}" alt="" /></div><div><h1 class="page-title" style="font-size:24px">${esc(pl.title)}</h1><p style="font-size:13.5px;color:var(--text-dim);margin-top:4px">${esc(pl.artist || 'Updated Playlist')}</p></div>`;
  $('plSongsList').innerHTML = '<p style="color:var(--text-dim);padding:12px;">Loading playlist…</p>';
  const d = await fetchPlaylistDetail(pl.id);
  const songs = dedupeSongs(d?.songs || []);
  const list = $('plSongsList'); list.innerHTML = '';
  songs.forEach((s) => list.appendChild(createTrackRow(s, songs, true)));
  $('plPlayBtn').onclick = () => songs.length && playTrack(songs[0], songs, false);
  $('plShuffleBtn').onclick = () => { if (songs.length) { state.shuffle = true; playTrack(songs[Math.floor(Math.random() * songs.length)], songs, false); } };
}

async function openCategory(cat) {
  state.tabHistory.push(state.activeTab); switchTab('view-category', false);
  const photo = cat.leadArtist ? await getArtistPhoto(cat.leadArtist) : '';
  $('catHeroCard').style.background = cat.tint || '#18181b';
  $('catHeroCard').innerHTML = `${photo ? `<img src="${photo}" alt="" />` : ''}<h1>${esc(cat.name)}</h1>`;
  const list = $('catSongsList'); list.innerHTML = '<p style="color:var(--text-dim);padding:12px;">Loading…</p>';

  let songs = [];
  if (cat.isMovieCat) {
    const albs = await searchAlbums(cat.q, 10);
    songs = dedupeSongs(await searchSongs(cat.q, 18));
    list.innerHTML = '';
    if (albs.length) {
      const strip = document.createElement('div');
      strip.className = 'snap-carousel card-carousel';
      strip.style.marginBottom = '18px';
      albs.forEach((a) => strip.appendChild(createMediaCard(a, [], (alb) => openAlbumView(alb))));
      list.appendChild(strip);
    }
    songs.forEach((s) => list.appendChild(createTrackRow(s, songs, true)));
  } else if (cat.artists && cat.artists.length) {
    // Authentic genre (e.g. Afrobeats): strictly fetch tracks by real genre artists only!
    const batches = await Promise.all(cat.artists.map((a) => searchSongs(a, 5)));
    const mixed = [];
    const maxL = Math.max(...batches.map((b) => b.length), 0);
    for (let i = 0; i < maxL; i++) for (const b of batches) if (b[i]) mixed.push(b[i]);
    songs = dedupeSongs(mixed).slice(0, 24);
    list.innerHTML = '';
    songs.forEach((s) => list.appendChild(createTrackRow(s, songs, true)));
  } else {
    songs = dedupeSongs(await searchSongs(cat.q, 24));
    list.innerHTML = '';
    songs.forEach((s) => list.appendChild(createTrackRow(s, songs, true)));
  }
  if (!songs.length && !list.children.length) list.innerHTML = '<div class="empty-state"><h3>No tracks found</h3></div>';
  $('catPlayBtn').onclick = () => songs.length && playTrack(songs[0], songs, false);
  $('catShuffleBtn').onclick = () => { if (songs.length) { state.shuffle = true; playTrack(songs[Math.floor(Math.random() * songs.length)], songs, false); } };
}

function openPlaylistView(name, tracks, plId = null) {
  state.tabHistory.push(state.activeTab); switchTab('view-playlist', false);
  $('plSaveAlbumBtn').classList.add('hidden'); $('plDeleteBtn').classList.toggle('hidden', !plId);
  $('plHeader').innerHTML = `<div class="pl-cover">${renderCollageThumb(tracks, '♫')}</div><div><h1 class="page-title" style="font-size:24px">${esc(name)}</h1><p style="font-size:13.5px;color:var(--text-dim);margin-top:4px">${tracks.length} songs</p></div>`;
  const list = $('plSongsList');
  list.innerHTML = tracks.length ? '' : '<div class="empty-state"><h3>Empty playlist</h3><p>Use ⋮ on any song to add it here.</p></div>';
  tracks.forEach((s) => list.appendChild(createTrackRow(s, tracks, true)));
  $('plPlayBtn').onclick = () => tracks.length && playTrack(tracks[0], tracks, false);
  $('plShuffleBtn').onclick = () => { if (tracks.length) { state.shuffle = true; playTrack(tracks[Math.floor(Math.random() * tracks.length)], tracks, false); } };
  $('plDeleteBtn').onclick = () => { state.playlists = state.playlists.filter((p) => p.id !== plId); saveState(); renderSidebarLibrary(); switchTab('library', false); };
}

// ==================== LIBRARY ====================
function renderLibrary() {
  const wrap = $('libraryContent'); wrap.innerHTML = '';
  const q = state.libQuery.trim().toLowerCase();
  if (state.libFilter === 'recent') {
    state.recent.filter((t) => !q || t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)).forEach((t) => wrap.appendChild(createTrackRow(t, state.recent, true)));
    if (!wrap.children.length) wrap.innerHTML = '<div class="empty-state"><h3>No history yet</h3></div>';
    return;
  }
  const rows = [];
  if (state.libFilter === 'all' || state.libFilter === 'liked') rows.push({ title: 'Liked Songs', sub: `${state.liked.length} songs`, thumb: renderCollageThumb(state.liked, '♥'), fn: () => openPlaylistView('Liked Songs', state.liked) });
  if (state.libFilter === 'all' || state.libFilter === 'playlists') state.playlists.forEach((pl) => rows.push({ title: pl.name, sub: `${pl.tracks.length} songs`, thumb: renderCollageThumb(pl.tracks, '♫'), fn: () => openPlaylistView(pl.name, pl.tracks, pl.id) }));
  if (state.libFilter === 'all' || state.libFilter === 'albums') state.savedAlbums.forEach((a) => rows.push({ title: a.title, artist: a.artist || '', sub: `Album • ${a.artist || ''}`, thumb: `<img src="${a.art || monogramArt(a.title)}" alt="" />`, fn: () => openAlbumView(a) }));
  if (state.libFilter === 'all' || state.libFilter === 'artists') state.followedArtists.forEach((a) => rows.push({ circle: true, title: a.name, artist: a.name, sub: 'Artist', thumb: `<img src="${a.image || monogramArt(a.name)}" alt="" />`, fn: () => openArtistView(a) }));

  let list = rows.filter((r) => !q || r.title.toLowerCase().includes(q));
  if (state.libSort === 'az') list.sort((a, b) => a.title.localeCompare(b.title));
  if (state.libSort === 'artist') list.sort((a, b) => (a.artist || a.title).localeCompare(b.artist || b.title));
  if (!list.length) { wrap.innerHTML = '<div class="empty-state"><h3>Library is empty</h3><p>No login required — everything saves on this device.</p></div>'; return; }
  list.forEach((r) => {
    const el = document.createElement('div'); el.className = 'lib-row';
    el.innerHTML = `<div class="lib-thumb ${r.circle ? 'circle' : ''}">${r.thumb}</div><div class="lib-meta"><div class="lib-title">${esc(r.title)}</div><div class="lib-sub">${esc(r.sub)}</div></div>`;
    el.addEventListener('click', r.fn); wrap.appendChild(el);
  });
}

function renderSidebarLibrary() {
  const sb = $('sbLibraryList'); if (!sb) return; sb.innerHTML = '';
  [
    { name: 'Liked Songs', sub: `${state.liked.length} songs`, icon: '♥', fn: () => openPlaylistView('Liked Songs', state.liked) },
    ...state.playlists.map((p) => ({ name: p.name, sub: `${p.tracks.length} songs`, icon: '♫', fn: () => openPlaylistView(p.name, p.tracks, p.id) })),
  ].forEach((it) => {
    const b = document.createElement('button'); b.className = 'sb-lib-item';
    b.innerHTML = `<span class="sb-lib-thumb">${it.icon}</span><div style="min-width:0;flex:1"><div class="sb-lib-name">${esc(it.name)}</div><div class="sb-lib-sub">${esc(it.sub)}</div></div>`;
    b.addEventListener('click', it.fn); sb.appendChild(b);
  });
}

// ==================== SEARCH (EXACT APPLE MUSIC — ZERO RECENT CHIPS!) ====================
let searchTimer = null;
$('searchInput').addEventListener('input', () => {
  const q = $('searchInput').value.trim();
  $('clearSearchBtn').classList.toggle('hidden', !q);
  clearTimeout(searchTimer);
  if (!q) { $('searchResultsView').classList.add('hidden'); $('browseCategoriesView').classList.remove('hidden'); return; }
  searchTimer = setTimeout(() => runSearch(q), 340);
});
$('clearSearchBtn').addEventListener('click', () => { $('searchInput').value = ''; $('searchInput').dispatchEvent(new Event('input')); });

async function runSearch(q) {
  $('browseCategoriesView').classList.add('hidden');
  const wrap = $('searchResultsView'); wrap.classList.remove('hidden');
  wrap.innerHTML = '<p style="color:var(--text-dim);padding:12px;">Searching…</p>';
  const [artist, albums, songs] = await Promise.all([fetchArtistByName(q), searchAlbums(q, 8), searchSongs(q, 18)]);
  wrap.innerHTML = '';
  if (artist && artist.image) {
    const s = document.createElement('section'); s.className = 'section';
    s.innerHTML = '<h2 class="sec-h" style="margin-bottom:10px">Top Artist</h2><div class="snap-carousel"></div>';
    const card = document.createElement('div'); card.className = 'artist-card';
    card.innerHTML = `<div class="artist-img-wrap"><img class="artist-img" src="${artist.image}" alt="" /></div><div class="artist-name">${esc(artist.name)}</div>`;
    card.addEventListener('click', () => openArtistView(artist));
    s.querySelector('.snap-carousel').appendChild(card); wrap.appendChild(s);
  }
  const uniqueSongs = dedupeSongs(songs);
  if (uniqueSongs.length) {
    const s = document.createElement('section'); s.className = 'section';
    s.innerHTML = '<h2 class="sec-h" style="margin-bottom:6px">Songs</h2><div class="track-list"></div>';
    const tl = s.querySelector('.track-list');
    // Playing a single song from Search triggers Auto Mix!
    uniqueSongs.forEach((tr) => tl.appendChild(createTrackRow(tr, [tr], true)));
    wrap.appendChild(s);
  }
  if (albums.length) {
    const s = document.createElement('section'); s.className = 'section';
    s.innerHTML = '<h2 class="sec-h" style="margin-bottom:10px">Albums</h2><div class="snap-carousel"></div>';
    const cr = s.querySelector('.snap-carousel');
    albums.forEach((a) => cr.appendChild(createMediaCard(a, [], (alb) => openAlbumView(alb))));
    wrap.appendChild(s);
  }
}

// ==================== PLAYLIST, EQ, BACKUP MODALS ====================
function openCreatePlaylistModal() {
  $('plModalTitle').textContent = 'New Playlist';
  $('plModalBody').innerHTML = `<input id="plNameInput" class="pl-input" placeholder="Playlist name…" /><button id="plCreateConfirm" class="action-btn primary" style="width:100%">Create</button>`;
  $('playlistModal').classList.remove('hidden');
  setTimeout(() => $('plNameInput')?.focus(), 50);
  $('plCreateConfirm').onclick = () => {
    const name = $('plNameInput').value.trim(); if (!name) return;
    state.playlists.unshift({ id: 'pl-' + Date.now(), name, tracks: [] });
    saveState(); renderLibrary(); renderSidebarLibrary(); $('playlistModal').classList.add('hidden');
  };
}
function openAddToPlaylistModal(track) {
  $('plModalTitle').textContent = 'Add to Playlist';
  const body = $('plModalBody'); body.innerHTML = '';
  state.playlists.forEach((pl) => {
    const b = document.createElement('button'); b.className = 'country-item'; b.style.cssText = 'width:100%;margin-bottom:8px;';
    b.textContent = `${pl.name} (${pl.tracks.length})`;
    b.onclick = () => { if (!pl.tracks.some((t) => t.id === track.id)) pl.tracks.unshift(track); saveState(); $('playlistModal').classList.add('hidden'); showDotToast(`Added to ${pl.name}`); };
    body.appendChild(b);
  });
  const nb = document.createElement('button'); nb.className = 'action-btn primary'; nb.style.cssText = 'width:100%;margin-top:6px;';
  nb.textContent = 'New Playlist'; nb.onclick = openCreatePlaylistModal; body.appendChild(nb);
  $('playlistModal').classList.remove('hidden');
}
function setupStudioModal() {
  const wrap = $('eqPresetChips'); wrap.innerHTML = '';
  Object.entries(EQ_PRESETS).forEach(([k, p]) => {
    const b = document.createElement('button'); b.className = 'chip' + (state.eqPreset === k ? ' active' : '');
    b.textContent = p.label;
    b.addEventListener('click', () => { state.eqPreset = k; wrap.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b)); applyEqBands(p.bands); });
    wrap.appendChild(b);
  });
  document.querySelectorAll('.eq-col input[data-band]').forEach((inp) => {
    inp.value = String(state.eqBands[Number(inp.dataset.band)] || 0);
    inp.addEventListener('input', () => { const next = state.eqBands.slice(); next[Number(inp.dataset.band)] = Number(inp.value); applyEqBands(next); });
  });
  document.querySelectorAll('#sleepChips .chip').forEach((b) => b.addEventListener('click', () => {
    const mins = Number(b.dataset.sleep);
    document.querySelectorAll('#sleepChips .chip').forEach((x) => x.classList.toggle('active', x === b));
    clearInterval(state.sleepTimer); state.sleepRemaining = mins * 60;
    if (mins > 0) {
      state.sleepTimer = setInterval(() => {
        state.sleepRemaining -= 1;
        if (state.sleepRemaining <= 0) { clearInterval(state.sleepTimer); state.sleepRemaining = 0; if (state.isPlaying) togglePlay(); }
        updateDotUI();
      }, 1000);
    }
    updateDotUI();
  }));
}

$('exportLibBtn').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ liked: state.liked, playlists: state.playlists, savedAlbums: state.savedAlbums, followedArtists: state.followedArtists, recent: state.recent }, null, 2)], { type: 'application/json' }));
  a.download = 'rezo-library.json'; a.click();
});
$('importLibInput').addEventListener('change', (e) => {
  const f = e.target.files?.[0]; if (!f) return;
  const r = new FileReader(); r.onload = () => {
    try {
      const d = JSON.parse(String(r.result));
      if (Array.isArray(d.liked)) state.liked = d.liked;
      if (Array.isArray(d.playlists)) state.playlists = d.playlists;
      if (Array.isArray(d.savedAlbums)) state.savedAlbums = d.savedAlbums;
      if (Array.isArray(d.followedArtists)) state.followedArtists = d.followedArtists;
      if (Array.isArray(d.recent)) state.recent = d.recent;
      saveState(); renderLibrary(); renderSidebarLibrary(); $('backupModal').classList.add('hidden');
    } catch {}
  };
  r.readAsText(f);
});

// ==================== WIRING ====================
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => $(b.dataset.close).classList.add('hidden')));
document.querySelectorAll('#libFilterChips .chip').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#libFilterChips .chip').forEach((x) => x.classList.remove('active'));
  b.classList.add('active'); state.libFilter = b.dataset.lib; renderLibrary();
}));
$('libSortSelect').addEventListener('change', (e) => { state.libSort = e.target.value; renderLibrary(); });
$('libSearchInput').addEventListener('input', (e) => { state.libQuery = e.target.value; renderLibrary(); });
$('newPlaylistBtn').addEventListener('click', openCreatePlaylistModal);
$('sbNewPlaylistBtn').addEventListener('click', openCreatePlaylistModal);
['npEqOpenBtn', 'dpEqBtn', 'dpSleepBtn'].forEach((id) => $(id)?.addEventListener('click', () => { $('dotPopover').classList.add('hidden'); $('studioModal').classList.remove('hidden'); }));
$('dpPlay').addEventListener('click', togglePlay);
$('dpNext').addEventListener('click', nextTrack);
$('dpPrev').addEventListener('click', prevTrack);
$('dpPosterBtn').addEventListener('click', () => { $('dotPopover').classList.add('hidden'); openNowPlaying('poster'); });
$('dpLyricsBtn').addEventListener('click', () => { $('dotPopover').classList.add('hidden'); openNowPlaying('lyrics'); });

$('miniPlayer').addEventListener('click', () => openNowPlaying('art'));
$('miniPlayBtn').addEventListener('click', (e) => { e.stopPropagation(); togglePlay(); });
$('miniNextBtn').addEventListener('click', (e) => { e.stopPropagation(); nextTrack(); });
$('npCloseBtn').addEventListener('click', closeNowPlaying);
$('npPlayBtn').addEventListener('click', togglePlay);
$('npNextBtn').addEventListener('click', nextTrack);
$('npPrevBtn').addEventListener('click', prevTrack);
$('npLikeBtn').addEventListener('click', () => toggleLike(state.currentTrack));
$('npAddPlBtn').addEventListener('click', () => openAddToPlaylistModal(state.currentTrack));
$('npOpenAlbumBtn').addEventListener('click', () => { if (state.currentTrack) { closeNowPlaying(); openItemFromFeed(state.currentTrack); } });
$('npShuffleBtn').addEventListener('click', () => { state.shuffle = !state.shuffle; updatePlayerUI(); showDotToast(state.shuffle ? 'Shuffle On' : 'Shuffle Off'); });
$('npRepeatBtn').addEventListener('click', () => { state.repeat = !state.repeat; updatePlayerUI(); showDotToast(state.repeat ? 'Repeat On' : 'Repeat Off'); });
$('npQueueBtn').addEventListener('click', () => $('npQueuePanel').classList.toggle('hidden'));
$('npMoreTopBtn').addEventListener('click', () => $('npQueuePanel').classList.toggle('hidden'));
$('npQueueClose').addEventListener('click', () => $('npQueuePanel').classList.add('hidden'));
$('npArtist').addEventListener('click', async () => { if (state.currentTrack) { closeNowPlaying(); openArtistView(await fetchArtistByName(state.currentTrack.artist.split(',')[0].trim())); } });

let exitPhoneBtn = null;
$('mmPhoneBtn').addEventListener('click', () => {
  $('moreMenuPop').classList.add('hidden');
  const on = $('appShell').classList.toggle('phone-mode');
  if (on && !exitPhoneBtn) {
    exitPhoneBtn = document.createElement('button'); exitPhoneBtn.className = 'phone-exit-fab'; exitPhoneBtn.textContent = 'Desktop';
    exitPhoneBtn.onclick = () => { $('appShell').classList.remove('phone-mode'); exitPhoneBtn.remove(); exitPhoneBtn = null; };
    document.body.appendChild(exitPhoneBtn);
  } else if (!on && exitPhoneBtn) { exitPhoneBtn.remove(); exitPhoneBtn = null; }
});

document.addEventListener('keydown', (e) => {
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.code === 'Space' && state.currentTrack) { e.preventDefault(); togglePlay(); }
  else if (e.key === 'ArrowRight' && audio.src) audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10);
  else if (e.key === 'ArrowLeft' && audio.src) audio.currentTime = Math.max(0, audio.currentTime - 10);
  else if (e.key.toLowerCase() === 'n') nextTrack();
  else if (e.key.toLowerCase() === 'p') prevTrack();
  else if (e.key.toLowerCase() === 'l' && state.currentTrack) openNowPlaying('lyrics');
  else if (e.key === '/') { e.preventDefault(); switchTab('search'); setTimeout(() => $('searchInput').focus(), 40); }
  else if (e.key === 'Escape') { closeNowPlaying(); document.querySelectorAll('.sheet-modal').forEach((m) => m.classList.add('hidden')); }
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

// ==================== BOOT ====================
audio.volume = 0.9;
applyTheme(state.themePref);
setupStudioModal();
syncAutoMixUI();
renderLibrary();
renderSidebarLibrary();
updateDotUI();

(async () => {
  await checkProxy();
  await Promise.all([loadFeeds(), renderMoodGrid(), renderSearchCategories()]);
})();
