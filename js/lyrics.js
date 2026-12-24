// Rezo Studio — Apple Music Glowing Synced Lyrics + Subtle English Translation
import { proxyImgUrl, translateLinesToEnglish } from './api.js';

export function parseLRC(lrcText = '') {
  const lines = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\](.*)/;
  for (const raw of lrcText.split(/\r?\n/)) {
    const m = raw.match(regex);
    if (!m) continue;
    const min = Number(m[1]);
    const sec = Number(m[2]);
    const frac = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
    const text = m[4].trim();
    lines.push({ time: min * 60 + sec + frac, text: text || '• • •', isBreak: !text, en: '' });
  }
  lines.sort((a, b) => a.time - b.time);
  return lines;
}

const LANG_SL_MAP = {
  punjabi: 'pa',
  hindi: 'hi',
  tamil: 'ta',
  telugu: 'te',
  malayalam: 'ml',
  bengali: 'bn',
  korean: 'ko',
  japanese: 'ja',
  spanish: 'es',
  french: 'fr',
  portuguese: 'pt',
};

export class GlowingLyricsEngine {
  constructor(scrollEl, statusEl, syncBtn, onSeek) {
    this.scrollEl = scrollEl;
    this.statusEl = statusEl;
    this.syncBtn = syncBtn;
    this.onSeek = onSeek;
    this.lines = [];
    this.mode = 'none'; // 'synced' | 'plain' | 'none'
    this.activeIdx = -1;
    this.userScrolled = false;
    this.scrollTimer = null;
    this.glowOn = true;
    this.trMode = 'off'; // 'off' | 'both' | 'en'
    this.trLoaded = false;
    this.trLoading = false;
    this.songLang = 'auto';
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
    }, 6000);
  }

  setGlow(on) {
    this.glowOn = Boolean(on);
    this.scrollEl.classList.toggle('glow-on', this.glowOn);
  }

  setLoading(songLang = 'auto') {
    this.lines = [];
    this.mode = 'none';
    this.activeIdx = -1;
    this.trMode = 'off';
    this.trLoaded = false;
    this.trLoading = false;
    this.songLang = songLang || 'auto';
    this.statusEl.textContent = 'Finding Lyrics…';
    this.scrollEl.classList.remove('lyrics-plain');
    this.scrollEl.innerHTML = '<div class="lyrics-empty">Loading synced lyrics…</div>';
  }

  setLyrics(data, songLang = '') {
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
        this.statusEl.textContent = 'Synced • Tap line to seek or translate';
        this.scrollEl.classList.remove('lyrics-plain');
        this.renderLines();
        return;
      }
    }

    if (data && data.plain) {
      this.lines = data.plain.split(/\r?\n/).filter((l) => l.trim()).map((t) => ({ time: -1, text: t.trim(), isBreak: false, en: '' }));
      this.mode = 'plain';
      this.statusEl.textContent = 'Lyrics • Unsynced';
      this.scrollEl.classList.add('lyrics-plain');
      this.renderLines();
      return;
    }

    this.mode = 'none';
    this.statusEl.textContent = 'Lyrics Unavailable';
    this.scrollEl.classList.remove('lyrics-plain');
    this.scrollEl.innerHTML = '<div class="lyrics-empty">No synced lyrics found for this song yet.<br/><span style="font-size:13px;opacity:0.65;display:inline-block;margin-top:8px;">Switch to ◈ Poster for live music-reactive artwork.</span></div>';
  }

  async ensureEnglishTranslation() {
    if (this.trLoaded || this.trLoading || !this.lines.length) return this.trLoaded;
    this.trLoading = true;
    const prevStatus = this.statusEl.textContent;
    this.statusEl.textContent = 'Translating lyrics to English…';
    const rawLines = this.lines.map((l) => (l.isBreak ? '' : l.text));
    const sl = LANG_SL_MAP[this.songLang] || 'auto';
    const res = await translateLinesToEnglish(rawLines, sl);
    if (res && Array.isArray(res.lines)) {
      this.lines.forEach((l, i) => {
        if (!l.isBreak) l.en = String(res.lines[i] || '').trim();
      });
      this.trLoaded = true;
    }
    this.trLoading = false;
    this.statusEl.textContent = this.trLoaded
      ? (this.trMode === 'en' ? 'English Translation' : 'Original + English')
      : prevStatus;
    return this.trLoaded;
  }

  // Cycle: off -> both (Original + subtle English subtitle) -> en (English only) -> off
  async toggleTranslationMode() {
    if (!this.lines.length) return 'off';
    if (this.trMode === 'off') {
      this.trMode = 'both';
      await this.ensureEnglishTranslation();
    } else if (this.trMode === 'both') {
      this.trMode = 'en';
      this.statusEl.textContent = 'English Translation';
    } else {
      this.trMode = 'off';
      this.statusEl.textContent = this.mode === 'synced' ? 'Synced • Tap line to seek' : 'Lyrics • Unsynced';
    }
    this.applyTranslationDOM();
    return this.trMode;
  }

  // Subtle single-line English translation when user clicks the tiny EN button on a line
  async translateSingleLine(idx) {
    const line = this.lines[idx];
    if (!line || line.isBreak) return;
    if (!line.en) {
      const sl = LANG_SL_MAP[this.songLang] || 'auto';
      const r = await translateLinesToEnglish([line.text], sl);
      line.en = (r && r.lines && r.lines[0]) || '';
    }
    const el = this.scrollEl.children[idx];
    if (!el || !line.en) return;
    let sub = el.querySelector('.lyric-tr');
    if (sub && sub.dataset.pinned === '1') {
      sub.remove();
      return;
    }
    if (!sub) {
      sub = document.createElement('span');
      sub.className = 'lyric-tr';
      el.appendChild(sub);
    }
    sub.dataset.pinned = '1';
    sub.textContent = line.en;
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
        if (origSpan) { origSpan.textContent = line.text; origSpan.classList.remove('hidden'); }
        if (trSpan) trSpan.remove();
      } else if (this.trMode === 'both') {
        if (origSpan) { origSpan.textContent = line.text; origSpan.classList.remove('hidden'); }
        if (diff) {
          if (!trSpan) { trSpan = document.createElement('span'); trSpan.className = 'lyric-tr'; el.appendChild(trSpan); }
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
    if (this.activeIdx >= 0) this.scrollActiveIntoView(false);
  }

  renderLines() {
    this.scrollEl.innerHTML = '';
    const isNonEnglish = this.songLang && this.songLang !== 'english' && this.songLang !== 'auto';
    this.lines.forEach((line, i) => {
      const el = document.createElement('div');
      el.className = 'lyric-line';
      el.dataset.idx = String(i);
      if (line.isBreak) {
        el.innerHTML = '<span class="lyric-dots"><i></i><i></i><i></i></span>';
      } else {
        const main = document.createElement('span');
        main.className = 'lyric-orig';
        main.textContent = line.text;
        el.appendChild(main);

        // Subtle inline EN action chip (appears softly on active/hover line)
        const enBtn = document.createElement('button');
        enBtn.type = 'button';
        enBtn.className = 'lyric-en-btn' + (isNonEnglish ? ' hint' : '');
        enBtn.textContent = 'EN';
        enBtn.title = 'Translate this line to English';
        enBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.translateSingleLine(i);
        });
        el.appendChild(enBtn);
      }
      if (line.time >= 0) {
        el.addEventListener('click', () => {
          this.onSeek(line.time);
          this.userScrolled = false;
          this.syncBtn.classList.add('hidden');
        });
      }
      this.scrollEl.appendChild(el);
    });
  }

  update(currentTime) {
    if (this.mode !== 'synced' || !this.lines.length) return;
    let idx = 0;
    for (let i = 0; i < this.lines.length; i++) {
      if (currentTime + 0.12 >= this.lines[i].time) idx = i;
      else break;
    }
    if (idx === this.activeIdx) return;
    this.activeIdx = idx;

    const nodes = this.scrollEl.children;
    for (let i = 0; i < nodes.length; i++) {
      const el = nodes[i];
      el.classList.remove('active', 'past', 'near', 'far');
      const diff = i - idx;
      if (diff === 0) el.classList.add('active');
      else if (diff < 0) el.classList.add('past');
      else if (diff <= 2) el.classList.add('near');
      else el.classList.add('far');
    }
    if (!this.userScrolled) this.scrollActiveIntoView(false);
  }

  scrollActiveIntoView(instant = false) {
    const active = this.scrollEl.children[this.activeIdx];
    if (!active) return;
    const top = active.offsetTop - this.scrollEl.clientHeight * 0.42 + active.clientHeight / 2;
    this.scrollEl.scrollTo({ top: Math.max(0, top), behavior: instant ? 'auto' : 'smooth' });
  }

  getActiveQuote() {
    if (!this.lines.length) return '';
    const start = Math.max(0, this.activeIdx >= 0 ? this.activeIdx : 0);
    return this.lines
      .slice(start, start + 3)
      .filter((l) => !l.isBreak)
      .map((l) => (this.trMode === 'en' && l.en ? l.en : (this.trMode === 'both' && l.en ? `${l.text}\n(${l.en})` : l.text)))
      .join('\n');
  }
}

export function renderLyricCard(canvas, song, quote, palette) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const [r1, g1, b1] = palette?.primary || [250, 45, 72];
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.35, H * 0.48, 20, W * 0.35, H * 0.48, 360);
  glow.addColorStop(0, `rgba(${r1},${g1},${b1},0.32)`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('● REZO LYRICS', 54, 68);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
  ctx.shadowColor = `rgba(${r1},${g1},${b1},0.75)`;
  ctx.shadowBlur = 22;
  const maxW = W - 108;
  const wrapped = [];
  for (const para of (quote || song?.title || '').split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxW && line) { wrapped.push(line); line = word; }
      else line = test;
    }
    if (line) wrapped.push(line);
  }
  let y = Math.max(180, H / 2 - (wrapped.length * 52) / 2);
  for (const l of wrapped.slice(0, 6)) { ctx.fillText(l, 54, y); y += 54; }
  ctx.shadowBlur = 0;

  const drawFooter = (im = null) => {
    if (im) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(54, H - 122, 68, 68, 12);
      ctx.clip();
      ctx.drawImage(im, 54, H - 122, 68, 68);
      ctx.restore();
    }
    const tx = im ? 138 : 54;
    ctx.fillStyle = '#fff';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText((song?.title || '').slice(0, 32), tx, H - 92);
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '500 18px "Inter", sans-serif';
    ctx.fillText((song?.artist || '').slice(0, 40), tx, H - 64);
  };
  if (song?.art) {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => drawFooter(im);
    im.onerror = () => drawFooter(null);
    im.src = proxyImgUrl(song.art);
  } else drawFooter(null);
}
