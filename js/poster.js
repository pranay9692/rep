// Rezo Studio — Handcrafted Real-Time Animated Motion Poster Engine (NO AI images!)
// Uses the real original album cover + live Web Audio API frequencies + 4 art-directed poster themes.
import { proxyImgUrl } from './api.js';

function rgbStr([r, g, b], a = 1) {
  return `rgba(${r},${g},${b},${a})`;
}

function fmt(s = 0) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec < 10 ? '0' : ''}${sec}`;
}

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
  constructor(canvas, getAudioState) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.getAudioState = getAudioState;
    this.theme = 'aura';
    this.track = null;
    this.palette = { primary: [250, 45, 72], secondary: [139, 92, 246], deep: [18, 12, 28] };
    this.img = null;
    this.imgReady = false;
    this.raf = null;
    this.active = false;
    this.time = 0;
    this.smoothBass = 0;
    this.smoothMid = 0;
    this.particles = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + Math.random() * 4.5,
      vx: (Math.random() - 0.5) * 0.015,
      vy: -0.008 - Math.random() * 0.022,
      a: 0.16 + Math.random() * 0.45,
      phase: i * 0.7,
    }));
  }

  setTheme(theme) {
    this.theme = theme;
  }

  setTrack(track, palette) {
    this.track = track;
    if (palette) this.palette = palette;
    this.imgReady = false;
    if (!track || !track.art) { this.img = null; return; }
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => { this.img = im; this.imgReady = true; };
    im.onerror = () => { this.imgReady = false; };
    im.src = proxyImgUrl(track.art);
  }

  setPalette(palette) {
    if (palette) this.palette = palette;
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

  savePng() {
    try {
      const a = document.createElement('a');
      const slug = (this.track?.title || 'rezo-poster').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      a.download = `${slug}-${this.theme}.png`;
      a.href = this.canvas.toDataURL('image/png');
      a.click();
    } catch {}
  }

  sampleAudio() {
    const { isPlaying, freqData } = this.getAudioState();
    let bass = 0, mid = 0;
    let hasLive = false;
    if (isPlaying && freqData && freqData.length) {
      for (let i = 0; i < 8; i++) bass += freqData[i];
      for (let i = 8; i < 36; i++) mid += freqData[i];
      bass = (bass / (8 * 255));
      mid = (mid / (28 * 255));
      hasLive = bass > 0.01 || mid > 0.01;
    }
    if (!hasLive && isPlaying) {
      // Smooth musical fallback pulse if stream is muted/CORS-isolated
      bass = 0.28 + 0.2 * Math.sin(this.time * 4.2) + 0.08 * Math.sin(this.time * 8.4);
      mid = 0.24 + 0.16 * Math.cos(this.time * 3.1);
    } else if (!isPlaying) {
      bass = 0.04;
      mid = 0.03;
    }
    this.smoothBass += (bass - this.smoothBass) * 0.22;
    this.smoothMid += (mid - this.smoothMid) * 0.18;
    return { bass: this.smoothBass, mid: this.smoothMid, freqData: hasLive ? freqData : null, isPlaying };
  }

  draw(dt) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const t = this.time;
    const { primary, secondary, deep } = this.palette;
    const audio = this.sampleAudio();

    ctx.clearRect(0, 0, W, H);

    // Rich animated mesh base
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, rgbStr(deep, 1));
    bgGrad.addColorStop(0.5, `rgb(9,9,15)`);
    bgGrad.addColorStop(1, rgbStr(primary, 0.28));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Animated blurred artwork backdrop
    if (this.imgReady && this.img) {
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.filter = 'blur(42px) saturate(160%)';
      const zoom = 1.2 + audio.bass * 0.08;
      const sx = W * zoom;
      const sy = H * zoom;
      ctx.drawImage(this.img, (W - sx) / 2 + Math.sin(t * 0.4) * 20, (H - sy) / 2 + Math.cos(t * 0.35) * 18, sx, sy);
      ctx.restore();
    }

    // Soft floating color orbs
    const drawOrb = (x, y, rad, col, alpha) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, rgbStr(col, alpha));
      g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    };
    drawOrb(W * (0.28 + 0.16 * Math.sin(t * 0.5)), H * (0.25 + 0.08 * Math.cos(t * 0.4)), 360 + audio.bass * 120, primary, 0.52);
    drawOrb(W * (0.74 + 0.14 * Math.cos(t * 0.45)), H * (0.68 + 0.1 * Math.sin(t * 0.35)), 380 + audio.mid * 90, secondary, 0.45);

    // Route theme
    if (this.theme === 'vinyl') this.drawVinyl(ctx, W, H, t, audio, primary, secondary);
    else if (this.theme === 'kinetic') this.drawKinetic(ctx, W, H, t, audio, primary, secondary);
    else if (this.theme === 'prism') this.drawPrism(ctx, W, H, t, audio, primary, secondary);
    else this.drawAura(ctx, W, H, t, audio, primary, secondary);

    // Drifting ambient dust / embers
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt * (1 + audio.bass * 2.2);
      if (p.y < -0.04) { p.y = 1.04; p.x = Math.random(); }
      if (p.x < -0.04) p.x = 1.04;
      if (p.x > 1.04) p.x = -0.04;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255,255,255,${p.a * (0.55 + 0.45 * Math.sin(t * 2 + p.phase))})`;
      ctx.arc(p.x * W, p.y * H, p.r * (1 + audio.bass * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    // Editorial poster frame & metadata
    this.drawEditorialOverlay(ctx, W, H, audio);
  }

  drawAura(ctx, W, H, t, audio, primary, secondary) {
    const cx = W / 2, cy = H * 0.41;

    // Harmonic pulsing rings behind real artwork
    for (let i = 0; i < 4; i++) {
      const r = 188 + i * 38 + Math.sin(t * 1.8 + i * 1.1) * 10 + audio.bass * (34 + i * 10);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = rgbStr(i % 2 === 0 ? primary : secondary, 0.38 - i * 0.07);
      ctx.lineWidth = 2.5 - i * 0.35;
      ctx.stroke();
    }

    // Radial live spectrum ring
    const bars = 48;
    const baseR = 205 + audio.bass * 18;
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < bars; i++) {
      const ang = (i / bars) * Math.PI * 2 + t * 0.2;
      const val = audio.freqData
        ? (audio.freqData[i % audio.freqData.length] / 255)
        : (0.18 + 0.32 * Math.abs(Math.sin(t * 3 + i * 0.45)) * (0.5 + audio.bass));
      const len = 8 + val * 44;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.75)' : rgbStr(primary, 0.85);
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * baseR, Math.sin(ang) * baseR);
      ctx.lineTo(Math.cos(ang) * (baseR + len), Math.sin(ang) * (baseR + len));
      ctx.stroke();
    }
    ctx.restore();

    // Real original album artwork floating gently
    const size = 344 + audio.bass * 16;
    const x = cx - size / 2;
    const y = cy - size / 2 + Math.sin(t * 1.2) * 6;
    ctx.save();
    ctx.shadowColor = rgbStr(primary, 0.58);
    ctx.shadowBlur = 46 + audio.bass * 28;
    drawRoundedRect(ctx, x, y, size, size, 32);
    ctx.clip();
    if (this.imgReady && this.img) ctx.drawImage(this.img, x, y, size, size);
    else { ctx.fillStyle = rgbStr(primary, 0.6); ctx.fillRect(x, y, size, size); }
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, x, y, size, size, 32);
    ctx.stroke();
  }

  drawVinyl(ctx, W, H, t, audio, primary, secondary) {
    const cx = W / 2, cy = H * 0.41;

    // Warm vinyl disc spinning smoothly
    const discR = 232 + audio.bass * 10;
    ctx.save();
    ctx.translate(cx, cy);
    if (audio.isPlaying) ctx.rotate(t * 0.65);

    ctx.shadowColor = 'rgba(0,0,0,0.65)';
    ctx.shadowBlur = 48;
    ctx.beginPath();
    ctx.arc(0, 0, discR, 0, Math.PI * 2);
    const vGrad = ctx.createRadialGradient(0, 0, 70, 0, 0, discR);
    vGrad.addColorStop(0, '#141418');
    vGrad.addColorStop(0.55, '#07070a');
    vGrad.addColorStop(1, '#1a1a22');
    ctx.fillStyle = vGrad;
    ctx.fill();

    // Grooves
    for (let r = 108; r < discR - 8; r += 9) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 18 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Specular vinyl light sheen
    ctx.beginPath();
    ctx.arc(0, 0, discR, -0.5, 0.35);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, discR, Math.PI - 0.5, Math.PI + 0.35);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = rgbStr(primary, 0.12);
    ctx.fill();

    // Center label with real album cover
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.clip();
    if (this.imgReady && this.img) ctx.drawImage(this.img, -108, -108, 216, 216);
    else { ctx.fillStyle = rgbStr(primary, 0.85); ctx.fillRect(-108, -108, 216, 216); }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(0, 0, 108, 0, Math.PI * 2);
    ctx.strokeStyle = rgbStr(secondary, 0.65);
    ctx.lineWidth = 3;
    ctx.stroke();

    // Spindle hole
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#07070b';
    ctx.fill();
    ctx.restore();

    // Tonearm indicator
    ctx.save();
    ctx.translate(W - 86, 118);
    ctx.rotate(audio.isPlaying ? 0.32 + Math.sin(t * 2) * 0.01 : 0.06);
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-42, 180);
    ctx.lineTo(-96, 224);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawKinetic(ctx, W, H, t, audio, primary) {
    const title = (this.track?.title || 'REZO STUDIO').toUpperCase();
    // Moving bold typographic wallpaper behind the art
    ctx.save();
    ctx.font = '800 92px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';
    for (let row = 0; row < 9; row++) {
      const y = 70 + row * 94;
      const dir = row % 2 === 0 ? 1 : -1;
      const speed = 34 + (row % 3) * 14;
      const offset = ((t * speed * dir) % 580);
      ctx.fillStyle = row % 2 === 0 ? `rgba(255,255,255,${0.055 + audio.bass * 0.06})` : rgbStr(primary, 0.14 + audio.bass * 0.1);
      const txt = `${title}   •   ${title}   •   ${title}`;
      ctx.fillText(txt, offset - 520, y);
    }
    ctx.restore();

    // Tilted Swiss-editorial art frame
    ctx.save();
    ctx.translate(W / 2, H * 0.41);
    ctx.rotate(Math.sin(t * 0.8) * 0.035);
    const s = 352 + audio.bass * 20;
    ctx.shadowColor = 'rgba(0,0,0,0.62)';
    ctx.shadowBlur = 48;
    drawRoundedRect(ctx, -s / 2, -s / 2, s, s, 26);
    ctx.clip();
    if (this.imgReady && this.img) ctx.drawImage(this.img, -s / 2, -s / 2, s, s);
    else { ctx.fillStyle = rgbStr(primary, 0.75); ctx.fillRect(-s / 2, -s / 2, s, s); }
    ctx.restore();

    // Live audio bar ribbon across bottom of cover
    const barCount = 32;
    const bw = 350 / barCount;
    ctx.save();
    ctx.translate(W / 2 - 175, H * 0.65);
    for (let i = 0; i < barCount; i++) {
      const v = audio.freqData ? audio.freqData[i % audio.freqData.length] / 255 : (0.15 + 0.5 * Math.abs(Math.sin(t * 4 + i * 0.5)));
      const h = 4 + v * 34;
      ctx.fillStyle = i % 2 === 0 ? '#fff' : rgbStr(primary, 0.95);
      drawRoundedRect(ctx, i * bw + 1, -h / 2, bw - 3, h, 3);
      ctx.fill();
    }
    ctx.restore();
  }

  drawPrism(ctx, W, H, t, audio, primary, secondary) {
    const cx = W / 2, cy = H * 0.41;
    // Rotating geometric prism frames
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (0.16 + i * 0.05) * (i % 2 === 0 ? 1 : -1));
      const sz = 290 + i * 32 + audio.bass * (16 + i * 6);
      ctx.strokeStyle = rgbStr(i % 2 === 0 ? primary : secondary, 0.34 - i * 0.04);
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, -sz / 2, -sz / 2, sz, sz, 48);
      ctx.stroke();
      ctx.restore();
    }

    // Center artwork inside luminous octagon/circle
    const s = 326 + audio.bass * 18;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, s / 2, 0, Math.PI * 2);
    ctx.shadowColor = rgbStr(secondary, 0.6);
    ctx.shadowBlur = 46;
    ctx.clip();
    if (this.imgReady && this.img) ctx.drawImage(this.img, cx - s / 2, cy - s / 2, s, s);
    else { ctx.fillStyle = rgbStr(secondary, 0.7); ctx.fillRect(cx - s / 2, cy - s / 2, s, s); }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, s / 2 + 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  drawEditorialOverlay(ctx, W, H, audio) {
    const { currentTime = 0, duration = 0 } = this.getAudioState();
    const tr = this.track || { title: 'Select a Song', artist: 'Rezo Studio', year: '', language: '' };

    // Bottom dark gradient scrim for razor-sharp typography
    const scrim = ctx.createLinearGradient(0, H * 0.62, 0, H);
    scrim.addColorStop(0, 'rgba(6,6,10,0)');
    scrim.addColorStop(0.55, 'rgba(6,6,10,0.68)');
    scrim.addColorStop(1, 'rgba(6,6,10,0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, H * 0.62, W, H * 0.38);

    // Top metadata pill
    ctx.save();
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.textAlign = 'left';
    ctx.fillText('● REZO MOTION POSTER', 38, 52);
    ctx.textAlign = 'right';
    ctx.fillText(`${(tr.language || 'FULL').toUpperCase()}  •  320K AAC`, W - 38, 52);
    ctx.restore();

    // Title & Artist
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "Plus Jakarta Sans", sans-serif';
    const cleanTitle = tr.title.length > 26 ? tr.title.slice(0, 25) + '…' : tr.title;
    ctx.fillText(cleanTitle, 38, H - 154);

    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 24px "Inter", sans-serif';
    const cleanArtist = tr.artist.length > 36 ? tr.artist.slice(0, 35) + '…' : tr.artist;
    ctx.fillText(cleanArtist, 38, H - 114);

    // Progress bar + live timecode
    const barW = W - 76;
    const pct = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    drawRoundedRect(ctx, 38, H - 86, barW, 5, 3);
    ctx.fill();
    ctx.fillStyle = audio.isPlaying ? '#fff' : 'rgba(255,255,255,0.5)';
    drawRoundedRect(ctx, 38, H - 86, Math.max(8, barW * pct), 5, 3);
    ctx.fill();

    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.fillText(fmt(currentTime), 38, H - 62);
    ctx.textAlign = 'right';
    ctx.fillText(fmt(duration || tr.duration || 0), W - 38, H - 62);
    ctx.restore();
  }
}
