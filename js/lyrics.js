// Rezo Studio — Ultra-Smooth Apple Music Glowing Synced Lyrics + Instant English Translation
// Uses GPU transform/opacity only (zero per-line blur lag on Android WebView!).
import { proxyImgUrl, translateLinesToEnglish } from './api.js';

export function parseLRC(lrcText = '') {
  const lines = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\](.*)/;
  for (const raw of lrcText.split(/\r?\n/)) {
    const m = raw.match(regex);
    if (!m) continue;
    const min = Number(m[1]), sec = Number(m[2]);
    const frac = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
    const text = m[4].trim();
    lines.push({ time: min * 60 + sec + frac, text: text || '• • •', isBreak: !text, en: '' });
  }
  lines.sort((a, b) => a.time - b.time);
  return lines;
}

const LANG_SL_MAP = {
  punjabi: 'pa', hindi: 'hi', tamil: 'ta', telugu: 'te', malayalam: 'ml',
  bengali: 'bn', korean: 'ko', japanese: 'ja', spanish: 'es', french: 'fr', portuguese: 'pt',
};

export class GlowingLyricsEngine {
  constructor(scrollEl, statusEl, syncBtn, onSeek) {
    this.scrollEl = scrollEl;
    this.statusEl = statusEl;
    this.syncBtn = syncBtn;
    this.onSeek = onSeek;
    this.lines = [];
    this.mode = 'none';
    this.activeIdx = -1;
    this.userScrolled = false;
    this.scrollTimer = null;
    this.glowOn = true;
    this.trMode = 'off'; // 'off' | 'both' | 'en'
    this.trLoaded = false;
    this.trLoading = false;
    this.songLang = 'auto';
    this.songId = '';
    this.scrollEl.classList.add('glow-on');

    this.scrollEl.addEventListener('wheel', () => this.pauseAutoScroll(), { passive: true });
    this.scrollEl.addEventListener('touchmove', () => this.pauseAutoScroll(), { passive: true });
    this.syncBtn.addEventListener('click', () => {
      this.userScrolled = false;
      this.syncBtn.classList.add('hidden');
      this.scrollActiveIntoView(true);
    });
  }

  pauseAutoScroll() {
    if (this.mode !== 'synced') return;
    this.userScrolled = true;
    this.syncBtn.classList.remove('hidden');
    clearTimeout(this.scrollTimer);
    this.scrollTimer = setTimeout(() => {
      this.userScrolled = false;
      this.syncBtn.classList.add('hidden');
    }, 5500);
  }

  setGlow(on) {
    this.glowOn = Boolean(on);
    this.scrollEl.classList.toggle('glow-on', this.glowOn);
  }

  setLoading(songLang = 'auto', songId = '') {
    this.songId = songId;
    this.lines = [];
    this.mode = 'none';
    this.activeIdx = -1;
    this.trMode = 'off';
    this.trLoaded = false;
    this.trLoading = false;
    this.songLang = (songLang || 'auto').toLowerCase();
    this.statusEl.textContent = 'Loading lyrics…';
    this.scrollEl.classList.remove('lyrics-plain');
    this.scrollEl.innerHTML = '<div class="lyrics-empty">Loading synced lyrics…</div>';
  }

  setLyrics(data, songLang = '', songId = '') {
    if (songId && this.songId && songId !== this.songId) return;
    this.lines = [];
    this.activeIdx = -1;
    this.userScrolled = false;
    this.trMode = 'off';
    this.trLoaded = false;
    this.trLoading = false;
    if (songLang) this.songLang = songLang.toLowerCase();
    this.syncBtn.classList.add('hidden');

    if (data && data.synced) {
      this.lines = parseLRC(data.synced);
      if (this.lines.length) {
        this.mode = 'synced';
        this.statusEl.textContent = 'Synced Lyrics';
        this.scrollEl.classList.remove('lyrics-plain');
        this.renderLines();
        return;
      }
    }

    if (data && data.plain) {
      this.lines = data.plain.split(/\r?\n/).filter((l) => l.trim()).map((t) => ({ time: -1, text: t.trim(), isBreak: false, en: '' }));
      this.mode = 'plain';
      this.statusEl.textContent = 'Lyrics';
      this.scrollEl.classList.add('lyrics-plain');
      this.renderLines();
      return;
    }

    this.mode = 'none';
    this.statusEl.textContent = 'No Lyrics';
    this.scrollEl.classList.remove('lyrics-plain');
    this.scrollEl.innerHTML = '<div class="lyrics-empty">Lyrics unavailable for this track.</div>';
  }

  async ensureEnglishTranslation() {
    if (this.trLoaded) return true;
    if (this.trLoading || !this.lines.length) return false;
    const mySong = this.songId;
    this.trLoading = true;
    this.statusEl.textContent = 'Translating to English…';
    const rawLines = this.lines.map((l) => (l.isBreak ? '' : l.text));
    const sl = LANG_SL_MAP[this.songLang] || 'auto';
    const res = await translateLinesToEnglish(rawLines, sl);
    if (mySong && mySong !== this.songId) return false;
    let changed = 0;
    if (res && Array.isArray(res.lines)) {
      this.lines.forEach((l, i) => {
        if (!l.isBreak) {
          l.en = String(res.lines[i] || '').trim();
          if (l.en && l.en.toLowerCase() !== l.text.toLowerCase()) changed++;
        }
      });
      this.trLoaded = changed > 0 || res.lines.some((x) => x);
    }
    this.trLoading = false;
    this.statusEl.textContent = this.trLoaded
      ? (changed > 0 ? 'English Translation' : 'Already in English')
      : 'Translation unavailable — tap to retry';
    return this.trLoaded;
  }

  async toggleTranslationMode() {
    if (!this.lines.length) return 'off';
    if (this.trMode === 'off') {
      this.trMode = 'both';
      const ok = await this.ensureEnglishTranslation();
      if (!ok) { this.trMode = 'off'; return 'off'; }
    } else if (this.trMode === 'both') {
      this.trMode = 'en';
      this.statusEl.textContent = 'English Only';
    } else {
      this.trMode = 'off';
      this.statusEl.textContent = this.mode === 'synced' ? 'Synced Lyrics' : 'Lyrics';
    }
    this.applyTranslationDOM();
    return this.trMode;
  }

  applyTranslationDOM() {
    const nodes = this.scrollEl.children;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      const line = this.lines[i];
      if (!line || line.isBreak) continue;
      const origSpan = el.querySelector('.lyric-orig');
      let trSpan = el.querySelector('.lyric-tr');
      const diff = line.en && line.en.toLowerCase().trim() !== line.text.toLowerCase().trim();

      if (this.trMode === 'off') {
        if (origSpan) origSpan.classList.remove('hidden');
        if (trSpan) trSpan.remove();
      } else if (this.trMode === 'both') {
        if (origSpan) origSpan.classList.remove('hidden');
        if (diff) {
          if (!trSpan) { trSpan = document.createElement('span'); trSpan.className = 'lyric-tr'; el.appendChild(trSpan); }
          trSpan.classList.remove('as-main');
          trSpan.textContent = line.en;
        }
      } else if (this.trMode === 'en') {
        if (origSpan) origSpan.classList.toggle('hidden', Boolean(diff));
        if (diff) {
          if (!trSpan) { trSpan = document.createElement('span'); trSpan.className = 'lyric-tr as-main'; el.appendChild(trSpan); }
          trSpan.classList.add('as-main');
          trSpan.textContent = line.en;
        }
      }
    }
    if (this.activeIdx >= 0) this.scrollActiveIntoView(true);
  }

  renderLines() {
    const frag = document.createDocumentFragment();
    this.lines.forEach((line) => {
      const el = document.createElement('div');
      el.className = 'lyric-line';
      if (line.isBreak) {
        el.innerHTML = '<span class="lyric-dots"><i></i><i></i><i></i></span>';
      } else {
        const main = document.createElement('span');
        main.className = 'lyric-orig';
        main.textContent = line.text;
        el.appendChild(main);
      }
      if (line.time >= 0) {
        el.addEventListener('click', () => {
          this.onSeek(line.time);
          this.userScrolled = false;
          this.syncBtn.classList.add('hidden');
        });
      }
      frag.appendChild(el);
    });
    this.scrollEl.innerHTML = '';
    this.scrollEl.appendChild(frag);
  }

  update(currentTime) {
    if (this.mode !== 'synced' || !this.lines.length) return;
    let idx = 0;
    for (let i = 0; i < this.lines.length; i++) {
      if (currentTime + 0.14 >= this.lines[i].time) idx = i;
      else break;
    }
    if (idx === this.activeIdx) return;
    const prev = this.activeIdx;
    this.activeIdx = idx;

    const nodes = this.scrollEl.children;
    // Fast targeted update (no thrashing all 80 lines on every tick!)
    if (prev >= 0 && nodes[prev]) nodes[prev].classList.remove('active');
    const from = Math.max(0, Math.min(prev < 0 ? idx : prev, idx) - 3);
    const to = Math.min(nodes.length - 1, Math.max(prev < 0 ? idx : prev, idx) + 3);
    for (let i = from; i <= to; i++) {
      const el = nodes[i];
      const diff = i - idx;
      el.className = 'lyric-line' + (diff === 0 ? ' active' : (diff < 0 ? ' past' : (diff <= 2 ? ' near' : '')));
    }
    if (nodes[idx]) nodes[idx].classList.add('active');
    if (!this.userScrolled) this.scrollActiveIntoView(false);
  }

  scrollActiveIntoView(instant = false) {
    const active = this.scrollEl.children[this.activeIdx];
    if (!active) return;
    const top = Math.max(0, active.offsetTop - this.scrollEl.clientHeight * 0.34);
    this.scrollEl.scrollTo({ top, behavior: instant ? 'auto' : 'smooth' });
  }

  getActiveQuote() {
    if (!this.lines.length) return '';
    const start = Math.max(0, this.activeIdx >= 0 ? this.activeIdx : 0);
    return this.lines.slice(start, start + 3).filter((l) => !l.isBreak).map((l) => (this.trMode === 'en' && l.en ? l.en : l.text)).join('\n');
  }
}

export function renderLyricCard(canvas, song, quote, palette) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const [r1, g1, b1] = palette?.primary || [250, 45, 72];
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W * 0.35, H * 0.48, 20, W * 0.35, H * 0.48, 360);
  glow.addColorStop(0, `rgba(${r1},${g1},${b1},0.34)`); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('● REZO LYRICS', 54, 68);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
  ctx.shadowColor = `rgba(${r1},${g1},${b1},0.75)`; ctx.shadowBlur = 22;
  const maxW = W - 108, wrapped = [];
  for (const para of (quote || song?.title || '').split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) { wrapped.push(line); line = word; } else line = test;
    }
    if (line) wrapped.push(line);
  }
  let y = Math.max(180, H / 2 - (wrapped.length * 52) / 2);
  for (const l of wrapped.slice(0, 6)) { ctx.fillText(l, 54, y); y += 54; }
  ctx.shadowBlur = 0;
  const drawFooter = (im = null) => {
    if (im) { ctx.save(); ctx.beginPath(); ctx.roundRect(54, H - 122, 68, 68, 12); ctx.clip(); ctx.drawImage(im, 54, H - 122, 68, 68); ctx.restore(); }
    const tx = im ? 138 : 54;
    ctx.fillStyle = '#fff'; ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((song?.title || '').slice(0, 32), tx, H - 92);
    ctx.fillStyle = 'rgba(255,255,255,0.68)'; ctx.font = '500 18px "Inter", sans-serif';
    ctx.fillText((song?.artist || '').slice(0, 40), tx, H - 64);
  };
  if (song?.art) {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => drawFooter(im); im.onerror = () => drawFooter(null);
    im.src = proxyImgUrl(song.art) + (song.art.includes('?') ? '&' : '?') + 'lc=1';
  } else drawFooter(null);
}
