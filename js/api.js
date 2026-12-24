// Rezo Studio — Unified API Client (Proxy-first + 100% standalone CORS fallback for GitHub/APK)

const memCache = new Map();
let proxyAvailable = null;

export async function checkProxy() {
  if (proxyAvailable !== null) return proxyAvailable;
  // On Capacitor/file:// or non-localhost HTTPS hosts, skip /api/health probe instantly
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (!isLocal) { proxyAvailable = false; return false; }
  try {
    const r = await fetch('/api/health', { cache: 'no-store' });
    proxyAvailable = r.ok;
  } catch {
    proxyAvailable = false;
  }
  return proxyAvailable;
}

function getCache(key, ttl = 5 * 60 * 1000) {
  const e = memCache.get(key);
  if (!e) return null;
  if (Date.now() - e.t > ttl) { memCache.delete(key); return null; }
  return e.v;
}
function setCache(key, val) {
  if (memCache.size > 400) memCache.delete(memCache.keys().next().value);
  memCache.set(key, { t: Date.now(), v: val });
}

export function proxyImgUrl(url) {
  if (!url) return '';
  if (proxyAvailable && /^https?:\/\//i.test(url) && /(saavncdn|mzstatic|dzcdn)\.(com|net)/i.test(url)) {
    return `/api/img?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export function monogramArt(label = 'R') {
  const safe = String(label || 'R').slice(0, 2).toUpperCase().replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#18181b"/><text x="200" y="232" font-family="Inter,sans-serif" font-weight="800" font-size="136" fill="rgba(255,255,255,0.86)" text-anchor="middle">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Strict song deduplication key: strips movie/version/feat tags, punctuation & casing
export function songDedupeKey(song) {
  const title = String(song?.title || '')
    .toLowerCase()
    .replace(/\(from[^)]*\)|\[from[^\]]*\]/gi, '')
    .replace(/\((feat|ft|with|lofi|slowed|reverb|sped|remix|version|acoustic|instrumental|unplugged|live|radio|extended|dance|club|sad|reprised)[^)]*\)/gi, '')
    .replace(/-\s*(from|lofi|remix|unplugged|acoustic|live|single|version|slowed).*/gi, '')
    .replace(/[^a-z0-9\u0900-\u097f\u0a00-\u0a7f\u0b80-\u0bff\u0c00-\u0c7f\uac00-\ud7af\u3040-\u30ff]+/g, '');
  const artist = String(song?.artist || '')
    .split(',')[0]
    .split(' ft.')[0]
    .split(' feat.')[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
  return `${title}|${artist}`;
}

export function dedupeSongs(songs, seenSet = null) {
  const localSeen = new Set();
  const idSeen = new Set();
  const out = [];
  for (const s of (songs || [])) {
    if (!s || !s.id || !s.title) continue;
    const key = songDedupeKey(s);
    if (!key || localSeen.has(key) || idSeen.has(s.id)) continue;
    if (seenSet && (seenSet.has(key) || seenSet.has(s.id))) continue;
    localSeen.add(key);
    idSeen.add(s.id);
    if (seenSet) { seenSet.add(key); seenSet.add(s.id); }
    out.push(s);
  }
  return out;
}

async function fetchJson(url, opts = {}, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...opts, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function searchSongs(query, limit = 18) {
  const q = String(query || '').trim();
  if (!q) return [];
  const key = `songs:${q.toLowerCase()}:${limit}`;
  const hit = getCache(key);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/search?q=${encodeURIComponent(q)}&n=${limit}`);
      const list = dedupeSongs(data.songs || []);
      if (list.length) { setCache(key, list); return list; }
    } catch {}
  }

  // Standalone CORS fallback (works inside GitHub Pages / Android APK!)
  try {
    const data = await fetchJson(`https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(q)}&limit=${limit}`);
    const list = dedupeSongs(((data.data && data.data.results) || []).map((s) => {
      const imgs = s.image || [];
      const dls = s.downloadUrl || [];
      const streamUrl = dls.length ? dls[dls.length - 1].url : '';
      return {
        id: String(s.id),
        title: s.name || 'Untitled',
        artist: ((s.artists && s.artists.primary) || []).map((a) => a.name).join(', ') || 'Unknown',
        artists: ((s.artists && s.artists.primary) || []).map((a) => ({
          id: a.id || '',
          name: a.name || '',
          image: (a.image && a.image.length) ? a.image[a.image.length - 1].url : '',
        })),
        album: (s.album && s.album.name) || '',
        albumId: String((s.album && s.album.id) || ''),
        year: String(s.year || ''),
        language: String(s.language || '').toLowerCase(),
        duration: Number(s.duration || 0),
        art: imgs.length ? imgs[imgs.length - 1].url : '',
        streamUrl,
        isFull: Boolean(streamUrl),
      };
    }));
    setCache(key, list);
    return list;
  } catch {
    return [];
  }
}

export async function resolveStream(song) {
  if (!song) return null;
  if (song.streamUrl && song.streamUrl.startsWith('http')) {
    return { streamUrl: song.streamUrl, quality: '320k AAC', isFull: true };
  }
  const key = `stream:${song.id}`;
  const hit = getCache(key, 25 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const q = new URLSearchParams({ id: song.id });
      if (song.encUrl) q.set('enc', song.encUrl);
      const data = await fetchJson(`/api/song?${q.toString()}`);
      if (data && data.streamUrl) { setCache(key, data); return data; }
    } catch {}
  }

  try {
    const data = await fetchJson(`https://saavn.sumit.co/api/songs/${encodeURIComponent(song.id)}`);
    const row = data.data && data.data[0];
    const dls = (row && row.downloadUrl) || [];
    if (dls.length) {
      const out = { streamUrl: dls[dls.length - 1].url, quality: '320k AAC', isFull: true };
      setCache(key, out);
      return out;
    }
  } catch {}
  return null;
}

export async function fetchArtistByName(name) {
  const key = `artistName:${name.toLowerCase()}`;
  const hit = getCache(key, 60 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/artists?q=${encodeURIComponent(name)}&n=3`);
      const best = (data.artists || []).find((a) => a.image) || (data.artists || [])[0];
      if (best) { best.name = best.name || name; setCache(key, best); return best; }
    } catch {}
  }

  try {
    const data = await fetchJson(`https://saavn.sumit.co/api/search/artists?query=${encodeURIComponent(name)}&limit=2`);
    const row = data.data && data.data.results && data.data.results[0];
    if (row) {
      const imgs = row.image || [];
      const img = imgs.length ? imgs[imgs.length - 1].url : '';
      const out = { id: String(row.id || ''), name: row.name || name, image: /default/i.test(img) ? '' : img };
      setCache(key, out);
      return out;
    }
  } catch {}

  return { id: '', name, image: '' };
}

export async function fetchArtistDetail(id, name) {
  const key = `artistDetail:${id}:${name.toLowerCase()}`;
  const hit = getCache(key, 20 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/artist?id=${encodeURIComponent(id || '')}&name=${encodeURIComponent(name || '')}`);
      if (data && (data.songs?.length || data.artist)) {
        data.songs = dedupeSongs(data.songs || []);
        setCache(key, data);
        return data;
      }
    } catch {}
  }

  const songs = await searchSongs(name, 18);
  const out = { artist: { id: id || '', name, image: '' }, songs, albums: [] };
  setCache(key, out);
  return out;
}

export async function searchAlbums(query, limit = 12) {
  const key = `albums:${query.toLowerCase()}:${limit}`;
  const hit = getCache(key, 15 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/albums?q=${encodeURIComponent(query)}&n=${limit}`);
      const albums = (data.albums || []).filter((a) => a.id && a.title);
      if (albums.length) { setCache(key, albums); return albums; }
    } catch {}
  }

  try {
    const data = await fetchJson(`https://saavn.sumit.co/api/search/albums?query=${encodeURIComponent(query)}&limit=${limit}`);
    const albums = ((data.data && data.data.results) || []).map((a) => ({
      id: String(a.id || ''),
      title: a.name || '',
      artist: ((a.artists && a.artists.primary) || []).map((x) => x.name).join(', '),
      year: String(a.year || ''),
      language: String(a.language || '').toLowerCase(),
      art: (a.image && a.image.length) ? a.image[a.image.length - 1].url : '',
      isAlbum: true,
    }));
    setCache(key, albums);
    return albums;
  } catch {
    return [];
  }
}

export async function fetchAlbumDetail(id) {
  if (!id) return null;
  const key = `albumDetail:${id}`;
  const hit = getCache(key, 30 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/album?id=${encodeURIComponent(id)}`);
      if (data && data.songs) { data.songs = dedupeSongs(data.songs); setCache(key, data); return data; }
    } catch {}
  }

  try {
    const data = await fetchJson(`https://saavn.sumit.co/api/albums?id=${encodeURIComponent(id)}`);
    const a = data.data;
    if (a) {
      const songs = dedupeSongs((a.songs || []).map((s) => ({
        id: String(s.id),
        title: s.name || 'Untitled',
        artist: ((s.artists && s.artists.primary) || []).map((x) => x.name).join(', '),
        album: a.name || '',
        albumId: String(a.id || id),
        year: String(s.year || a.year || ''),
        language: String(s.language || a.language || '').toLowerCase(),
        duration: Number(s.duration || 0),
        art: (s.image && s.image.length) ? s.image[s.image.length - 1].url : '',
        streamUrl: (s.downloadUrl && s.downloadUrl.length) ? s.downloadUrl[s.downloadUrl.length - 1].url : '',
        isFull: true,
      })));
      const out = {
        album: {
          id: String(a.id || id),
          title: a.name || 'Album',
          artist: ((a.artists && a.artists.primary) || []).map((x) => x.name).join(', '),
          year: String(a.year || ''),
          art: (a.image && a.image.length) ? a.image[a.image.length - 1].url : '',
        },
        songs,
      };
      setCache(key, out);
      return out;
    }
  } catch {}
  return null;
}

export async function searchPlaylists(query, limit = 10) {
  const key = `playlists:${query.toLowerCase()}:${limit}`;
  const hit = getCache(key, 15 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/playlists?q=${encodeURIComponent(query)}&n=${limit}`);
      const list = (data.playlists || []).filter((p) => p.id && p.title);
      if (list.length) { setCache(key, list); return list; }
    } catch {}
  }

  try {
    const data = await fetchJson(`https://saavn.sumit.co/api/search/playlists?query=${encodeURIComponent(query)}&limit=${limit}`);
    const list = ((data.data && data.data.results) || []).map((p) => ({
      id: String(p.id || ''),
      title: p.name || 'Playlist',
      artist: `${p.songCount || ''} Songs`,
      songCount: Number(p.songCount || 0),
      language: String(p.language || '').toLowerCase(),
      art: (p.image && p.image.length) ? p.image[p.image.length - 1].url : '',
      isPlaylist: true,
    }));
    setCache(key, list);
    return list;
  } catch {
    return [];
  }
}

export async function fetchPlaylistDetail(id) {
  if (!id) return null;
  const key = `plDetail:${id}`;
  const hit = getCache(key, 20 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/playlist?id=${encodeURIComponent(id)}`);
      if (data && data.songs) { data.songs = dedupeSongs(data.songs); setCache(key, data); return data; }
    } catch {}
  }

  try {
    const data = await fetchJson(`https://saavn.sumit.co/api/playlists?id=${encodeURIComponent(id)}`);
    const p = data.data;
    if (p) {
      const songs = dedupeSongs((p.songs || []).map((s) => ({
        id: String(s.id),
        title: s.name || 'Untitled',
        artist: ((s.artists && s.artists.primary) || []).map((x) => x.name).join(', '),
        album: (s.album && s.album.name) || '',
        albumId: String((s.album && s.album.id) || ''),
        year: String(s.year || ''),
        language: String(s.language || '').toLowerCase(),
        duration: Number(s.duration || 0),
        art: (s.image && s.image.length) ? s.image[s.image.length - 1].url : '',
        streamUrl: (s.downloadUrl && s.downloadUrl.length) ? s.downloadUrl[s.downloadUrl.length - 1].url : '',
        isFull: true,
      })));
      const out = {
        playlist: { id: String(p.id), title: p.name || 'Playlist', art: (p.image && p.image.length) ? p.image[p.image.length - 1].url : '' },
        songs,
      };
      setCache(key, out);
      return out;
    }
  } catch {}
  return null;
}

export async function fetchLyrics(song) {
  if (!song) return { synced: '', plain: '' };
  const key = `lyrics:${song.id}`;
  const hit = getCache(key, 60 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const q = new URLSearchParams({
        title: song.title || '',
        artist: song.artist || '',
        dur: String(song.duration || 0),
        album: song.album || '',
      });
      const data = await fetchJson(`/api/lyrics?${q.toString()}`, {}, 9000);
      setCache(key, data);
      return data;
    } catch {}
  }

  try {
    const clean = (song.title || '').replace(/\s*\([^)]*\)/g, '').trim();
    const artist = (song.artist || '').split(',')[0].trim();
    const list = await fetchJson(`https://lrclib.net/api/search?q=${encodeURIComponent(`${clean} ${artist}`)}`, {}, 8000);
    const best = Array.isArray(list) ? (list.find((x) => x.syncedLyrics) || list.find((x) => x.plainLyrics)) : null;
    const out = { synced: best?.syncedLyrics || '', plain: best?.plainLyrics || '' };
    setCache(key, out);
    return out;
  } catch {
    return { synced: '', plain: '' };
  }
}

// Translate lyric lines to English (Proxy POST + standalone CORS fallback for APK!)
export async function translateLinesToEnglish(lines, sl = 'auto') {
  if (!lines || !lines.length) return { lines: [], detected: 'en' };
  const cacheKey = `tr:${sl}:${lines.slice(0, 3).join('|')}:${lines.length}`;
  const hit = getCache(cacheKey, 60 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const res = await fetchJson('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lines, sl }),
      }, 15000);
      if (res && Array.isArray(res.lines) && res.lines.length) {
        setCache(cacheKey, res);
        return res;
      }
    } catch {}
  }

  // Direct CORS-enabled fallback (clients5.google.com works right in the APK/browser!)
  const outLines = [];
  let detected = sl;
  for (let i = 0; i < lines.length; i += 14) {
    const chunk = lines.slice(i, i + 14);
    try {
      const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${encodeURIComponent(sl)}&tl=en&q=${encodeURIComponent(chunk.join('\n'))}`;
      const data = await fetchJson(url, {}, 9000);
      let txt = '';
      if (Array.isArray(data) && Array.isArray(data[0])) {
        txt = String(data[0][0] || '');
        detected = String(data[0][1] || detected);
      } else if (Array.isArray(data)) {
        txt = data.join('\n');
      }
      const split = txt.split(/\r?\n/).map((x) => x.trim());
      chunk.forEach((orig, j) => outLines.push(split[j] || orig));
    } catch {
      chunk.forEach((orig) => outLines.push(orig));
    }
  }
  const out = { lines: outLines, detected };
  setCache(cacheKey, out);
  return out;
}

// Extract vibrant dominant palette from real album artwork (used ONLY inside Now Playing / Glowing Lyrics / Poster)
const paletteCache = new Map();
export async function extractPalette(imageUrl) {
  const fallback = { primary: [250, 45, 72], secondary: [139, 92, 246], deep: [18, 12, 28] };
  if (!imageUrl) return fallback;
  if (paletteCache.has(imageUrl)) return paletteCache.get(imageUrl);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = 40; c.height = 40;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, 40, 40);
        const data = ctx.getImageData(0, 0, 40, 40).data;
        const buckets = new Map();
        for (let i = 0; i < data.length; i += 16) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const lum = r * 0.299 + g * 0.587 + b * 0.114;
          const sat = max === 0 ? 0 : (max - min) / max;
          if (lum < 26 || lum > 238) continue;
          const weight = 1 + sat * 4.5;
          const k = `${r >> 5},${g >> 5},${b >> 5}`;
          const prev = buckets.get(k) || { r: 0, g: 0, b: 0, w: 0 };
          prev.r += r * weight; prev.g += g * weight; prev.b += b * weight; prev.w += weight;
          buckets.set(k, prev);
        }
        const sorted = [...buckets.values()].sort((a, b) => b.w - a.w);
        const boost = ([r, g, b]) => {
          const avg = (r + g + b) / 3;
          return [
            Math.max(0, Math.min(255, Math.round(avg + (r - avg) * 1.4))),
            Math.max(0, Math.min(255, Math.round(avg + (g - avg) * 1.4))),
            Math.max(0, Math.min(255, Math.round(avg + (b - avg) * 1.4))),
          ];
        };
        const p1 = sorted[0] ? boost([sorted[0].r / sorted[0].w, sorted[0].g / sorted[0].w, sorted[0].b / sorted[0].w]) : fallback.primary;
        const pick2 = sorted.find((s, i) => i > 0 && (Math.abs(s.r / s.w - p1[0]) + Math.abs(s.g / s.w - p1[1]) + Math.abs(s.b / s.w - p1[2])) > 90) || sorted[1];
        const p2 = pick2 ? boost([pick2.r / pick2.w, pick2.g / pick2.w, pick2.b / pick2.w]) : fallback.secondary;
        const out = { primary: p1, secondary: p2, deep: [Math.round(p1[0] * 0.14), Math.round(p1[1] * 0.14), Math.round(p1[2] * 0.16)] };
        paletteCache.set(imageUrl, out);
        resolve(out);
      } catch {
        resolve(fallback);
      }
    };
    img.onerror = () => resolve(fallback);
    img.src = proxyImgUrl(imageUrl);
  });
}
