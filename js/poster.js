// Rezo Studio — Handcrafted Real-Time Animated Motion Poster Engine
// Uses a real DOM <img> layer for the original album artwork (ZERO CORS blank-square bug on Android APK or Chrome!)
// overlaid seamlessly on a smooth real-time HTML5 Canvas audio-reactive visualizer.
import { proxyImgUrl } from './api.js';

function rgbStr([r, g, b], a = 1) { return `rgba(${r},${g},${b},${a})`; }
function fmt(s = 0) { const m = Math.floor(s / 60); const sec = Math.floor(s % 60); return `${m}:${sec < 10 ? '0' : ''}${sec}`; }
function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class AnimatedPosterEngine {
  constructor(canvas, domArtEl, getAudioState) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.domArtEl = domArtEl;
    this.getAudioState = getAudioState;
    this.theme = 'aura';
    this.track = null;
    this.palette = { primary: [250, 45, 72], secondary: [139, 92, 246], deep: [18, 12, 28] };
    this.raf = null;
    this.active = false;
    this.time = 0;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.particles = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(), y: Math.random(), r: 1.5 + Math.random() * 4,
      vx: (Math.random() - 0.5) * 0.014, vy: -0.008 - Math.random() * 0.02,
      a: 0.16 + Math.random() * 0.4, phase: i * 0.7,
    }));
  }

  setTheme(theme) {
    this.theme = theme;
    this.syncDomArtStyle(0, false);
  }

  setTrack(track, palette) {
    this.track = track;
    if (palette) this.palette = palette;
    if (this.domArtEl) {
      this.domArtEl.src = track?.art || '';
      this.domArtEl.classList.toggle('hidden', !track?.art);
    }
    this.syncDomArtStyle(0, false);
  }

  setPalette(palette) {
    if (palette) this.palette = palette;
  }

  syncDomArtStyle(bass, isPlaying) {
    const el = this.domArtEl;
    if (!el) return;
    el.dataset.theme = this.theme;
    const scale = 1 + bass * 0.045;
    if (this.theme === 'vinyl') {
      el.style.borderRadius = '50%';
      el.style.width = '31%';
      el.style.top = '41%';
      el.style.transform = `translate(-50%, -50%) rotate(${isPlaying ? this.time * 36 : 0}deg) scale(${scale})`;
    } else if (this.theme === 'prism') {
      el.style.borderRadius = '50%';
      el.style.width = '47%';
      el.style.top = '41%';
      el.style.transform = `translate(-50%, -50%) scale(${scale})`;
    } else if (this.theme === 'kinetic') {
      el.style.borderRadius = '18px';
      el.style.width = '49%';
      el.style.top = '41%';
      el.style.transform = `translate(-50%, -50%) rotate(${Math.sin(this.time * 0.8) * 2}deg) scale(${scale})`;
    } else {
      el.style.borderRadius = '20px';
      el.style.width = '48%';
      el.style.top = `calc(41% + ${Math.sin(this.time * 1.2) * 3}px)`;
      el.style.transform = `translate(-50%, -50%) scale(${scale})`;
    }
  }

  start() {
    if (this.active) return;
    this.active = true;
    let last = performance.now();
    const tick = (now) => {
      if (!this.active) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.time += dt;
      this.draw(dt);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    this.active = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }

  async savePng() {
    try {
      // Composite live artwork onto a temporary canvas for export
      const out = document.createElement('canvas');
      out.width = this.canvas.width; out.height = this.canvas.height;
      const octx = out.getContext('2d');
      octx.drawImage(this.canvas, 0, 0);
      if (this.track?.art) {
        await new Promise((res) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.onload = () => {
            const W = out.width, H = out.height;
            const s = this.theme === 'vinyl' ? 216 : 344;
            octx.save();
            if (this.theme === 'vinyl' || this.theme === 'prism') {
              octx.beginPath(); octx.arc(W / 2, H * 0.41, s / 2, 0, Math.PI * 2); octx.clip();
            } else {
              drawRoundedRect(octx, W / 2 - s / 2, H * 0.41 - s / 2, s, s, 28); octx.clip();
            }
            octx.drawImage(im, W / 2 - s / 2, H * 0.41 - s / 2, s, s);
            octx.restore();
            res();
          };
          im.onerror = res;
          im.src = proxyImgUrl(this.track.art) + (this.track.art.includes('?') ? '&' : '?') + 'dl=1';
        });
      }
      const a = document.createElement('a');
      a.download = `${(this.track?.title || 'rezo-poster').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${this.theme}.png`;
      a.href = out.toDataURL('image/png');
      a.click();
    } catch {}
  }

  sampleAudio() {
    const { isPlaying, freqData } = this.getAudioState();
    let bass = 0, mid = 0, hasLive = false;
    if (isPlaying && freqData && freqData.length) {
      for (let i = 0; i < 8; i++) bass += freqData[i];
      for (let i = 8; i < 36; i++) mid += freqData[i];
      bass /= 8 * 255; mid /= 28 * 255;
      hasLive = bass > 0.01 || mid > 0.01;
    }
    if (!hasLive && isPlaying) {
      bass = 0.28 + 0.18 * Math.sin(this.time * 4.2);
      mid = 0.22 + 0.15 * Math.cos(this.time * 3.1);
    } else if (!isPlaying) { bass = 0.04; mid = 0.03; }
    this.smoothBass += (bass - this.smoothBass) * 0.2;
    this.smoothMid += (mid - this.smoothMid) * 0.18;
    return { bass: this.smoothBass, mid: this.smoothMid, freqData: hasLive ? freqData : null, isPlaying };
  }

  draw(dt) {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    const t = this.time;
    const { primary, secondary, deep } = this.palette;
    const audio = this.sampleAudio();

    // Update the crisp real DOM <img> artwork transform in lockstep
    this.syncDomArtStyle(audio.bass, audio.isPlaying);

    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, rgbStr(deep, 1));
    bg.addColorStop(0.55, '#09090d');
    bg.addColorStop(1, rgbStr(primary, 0.34));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const drawOrb = (x, y, rad, col, alpha) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, rgbStr(col, alpha));
      g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    };
    drawOrb(W * (0.28 + 0.15 * Math.sin(t * 0.45)), H * (0.26 + 0.08 * Math.cos(t * 0.38)), 340 + audio.bass * 110, primary, 0.55);
    drawOrb(W * (0.74 + 0.12 * Math.cos(t * 0.42)), H * (0.66 + 0.1 * Math.sin(t * 0.34)), 360 + audio.mid * 85, secondary, 0.45);

    if (this.theme === 'vinyl') this.drawVinylBg(ctx, W, H, t, audio, primary, secondary);
    else if (this.theme === 'kinetic') this.drawKineticBg(ctx, W, H, t, audio, primary);
    else if (this.theme === 'prism') this.drawPrismBg(ctx, W, H, t, audio, primary, secondary);
    else this.drawAuraBg(ctx, W, H, t, audio, primary, secondary);

    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt * (1 + audio.bass * 2);
      if (p.y < -0.04) { p.y = 1.04; p.x = Math.random(); }
      if (p.x < -0.04) p.x = 1.04; if (p.x > 1.04) p.x = -0.04;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255,255,255,${p.a * (0.55 + 0.45 * Math.sin(t * 2 + p.phase))})`;
      ctx.arc(p.x * W, p.y * H, p.r * (1 + audio.bass * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    this.drawEditorialOverlay(ctx, W, H, audio);
  }

  drawAuraBg(ctx, W, H, t, audio, primary, secondary) {
    const cx = W / 2, cy = H * 0.41;
    for (let i = 0; i < 4; i++) {
      const r = 196 + i * 38 + Math.sin(t * 1.8 + i) * 8 + audio.bass * (30 + i * 10);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = rgbStr(i % 2 === 0 ? primary : secondary, 0.36 - i * 0.06);
      ctx.lineWidth = 2.4 - i * 0.3; ctx.stroke();
    }
    const bars = 48, baseR = 210 + audio.bass * 16;
    ctx.save(); ctx.translate(cx, cy);
    for (let i = 0; i < bars; i++) {
      const ang = (i / bars) * Math.PI * 2 + t * 0.2;
      const val = audio.freqData ? audio.freqData[i % audio.freqData.length] / 255 : (0.18 + 0.3 * Math.abs(Math.sin(t * 3 + i * 0.45)));
      const len = 8 + val * 42;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.75)' : rgbStr(primary, 0.85);
      ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * baseR, Math.sin(ang) * baseR);
      ctx.lineTo(Math.cos(ang) * (baseR + len), Math.sin(ang) * (baseR + len));
      ctx.stroke();
    }
    ctx.restore();
  }

  drawVinylBg(ctx, W, H, t, audio, primary, secondary) {
    const cx = W / 2, cy = H * 0.41, discR = 234 + audio.bass * 8;
    ctx.save(); ctx.translate(cx, cy);
    if (audio.isPlaying) ctx.rotate(t * 0.65);
    ctx.beginPath(); ctx.arc(0, 0, discR, 0, Math.PI * 2);
    const vGrad = ctx.createRadialGradient(0, 0, 70, 0, 0, discR);
    vGrad.addColorStop(0, '#141418'); vGrad.addColorStop(0.55, '#07070a'); vGrad.addColorStop(1, '#1c1c24');
    ctx.fillStyle = vGrad; ctx.fill();
    for (let r = 114; r < discR - 8; r += 9) {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 18 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 114, 0, Math.PI * 2);
    ctx.strokeStyle = rgbStr(secondary, 0.65); ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();

    ctx.save(); ctx.translate(W - 86, 118);
    ctx.rotate(audio.isPlaying ? 0.32 + Math.sin(t * 2) * 0.01 : 0.06);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-42, 180); ctx.lineTo(-96, 224); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawKineticBg(ctx, W, H, t, audio, primary) {
    const title = (this.track?.title || 'REZO').toUpperCase();
    ctx.save();
    ctx.font = '800 90px "Plus Jakarta Sans", sans-serif'; ctx.textBaseline = 'middle';
    for (let row = 0; row < 9; row++) {
      const y = 70 + row * 94;
      const dir = row % 2 === 0 ? 1 : -1;
      const offset = (t * (32 + (row % 3) * 14) * dir) % 580;
      ctx.fillStyle = row % 2 === 0 ? `rgba(255,255,255,${0.055 + audio.bass * 0.06})` : rgbStr(primary, 0.14 + audio.bass * 0.1);
      ctx.fillText(`${title}  •  ${title}  •  ${title}`, offset - 520, y);
    }
    ctx.restore();
  }

  drawPrismBg(ctx, W, H, t, audio, primary, secondary) {
    const cx = W / 2, cy = H * 0.41;
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.translate(cx, cy);
      ctx.rotate(t * (0.16 + i * 0.05) * (i % 2 === 0 ? 1 : -1));
      const sz = 298 + i * 30 + audio.bass * (14 + i * 5);
      ctx.strokeStyle = rgbStr(i % 2 === 0 ? primary : secondary, 0.34 - i * 0.04);
      ctx.lineWidth = 2.4; drawRoundedRect(ctx, -sz / 2, -sz / 2, sz, sz, 48); ctx.stroke();
      ctx.restore();
    }
  }

  drawEditorialOverlay(ctx, W, H, audio) {
    const { currentTime = 0, duration = 0 } = this.getAudioState();
    const tr = this.track || { title: 'Select a Song', artist: 'Rezo', language: '' };
    const scrim = ctx.createLinearGradient(0, H * 0.62, 0, H);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(0.55, 'rgba(0,0,0,0.68)');
    scrim.addColorStop(1, 'rgba(0,0,0,0.92)');
    ctx.fillStyle = scrim; ctx.fillRect(0, H * 0.62, W, H * 0.38);

    ctx.save();
    ctx.font = '700 15px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.textAlign = 'left';
    ctx.fillText('● REZO POSTER', 38, 50);
    ctx.textAlign = 'right';
    ctx.fillText(`${(tr.language || 'FULL').toUpperCase()} • 320K AAC`, W - 38, 50);

    ctx.textAlign = 'left'; ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(tr.title.length > 25 ? tr.title.slice(0, 24) + '…' : tr.title, 38, H - 154);
    ctx.fillStyle = 'rgba(255,255,255,0.76)';
    ctx.font = '600 22px "Inter", sans-serif';
    ctx.fillText(tr.artist.length > 36 ? tr.artist.slice(0, 35) + '…' : tr.artist, 38, H - 116);

    const barW = W - 76, pct = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; drawRoundedRect(ctx, 38, H - 90, barW, 4, 2); ctx.fill();
    ctx.fillStyle = audio.isPlaying ? '#fff' : 'rgba(255,255,255,0.5)';
    drawRoundedRect(ctx, 38, H - 90, Math.max(8, barW * pct), 4, 2); ctx.fill();
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.fillText(fmt(currentTime), 38, H - 68);
    ctx.textAlign = 'right';
    ctx.fillText('-' + fmt(Math.max(0, (duration || tr.duration || 0) - currentTime)), W - 38, H - 68);
    ctx.restore();
  }
}
