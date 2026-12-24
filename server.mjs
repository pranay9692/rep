// Rezo Studio — Zero-dependency local proxy & static server
// Full-length 320kbps playback, real artist portraits, live playlists, synced lyrics & English lyric translation.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const cache = new Map();

function getCached(key, ttlMs = 5 * 60 * 1000) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.t > ttlMs) { cache.delete(key); return null; }
  return entry.v;
}

function setCached(key, val) {
  if (cache.size > 600) cache.delete(cache.keys().next().value);
  cache.set(key, { t: Date.now(), v: val });
}

function decodeHtml(str = '') {
  return String(str)
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function upgradeArt(url = '', size = '500x500') {
  if (!url) return '';
  return String(url)
    .replace(/^http:\/\//i, 'https://')
    .replace(/50x50|150x150|100x100bb|250x250/g, size);
}

function isDefaultArtistImg(url = '') {
  if (!url) return true;
  return /default|placeholder|artist-default-music/i.test(url);
}

async function fetchJson(url, headers = {}, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, Accept: 'application/json', ...headers },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function sendJson(res, data, status = 200) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'public, max-age=120',
  });
  res.end(JSON.stringify(data));
}

function normalizeSaavnSong(s) {
  const mi = s.more_info || {};
  const artistMap = mi.artistMap || {};
  const primary = (artistMap.primary_artists && artistMap.primary_artists.length)
    ? artistMap.primary_artists
    : (artistMap.artists || []);
  const artists = primary
    .map((a) => ({
      id: a.id || '',
      name: decodeHtml(a.name || ''),
      image: isDefaultArtistImg(a.image) ? '' : upgradeArt(a.image, '500x500'),
    }))
    .filter((a) => a.name);

  let artistName = artists.map((a) => a.name).join(', ');
  if (!artistName) artistName = decodeHtml((s.subtitle || '').split(' - ')[0] || 'Unknown Artist');

  return {
    id: String(s.id || ''),
    title: decodeHtml(s.title || s.name || 'Untitled'),
    artist: artistName,
    artists,
    album: decodeHtml(mi.album || s.album || (s.subtitle || '').split(' - ')[1] || ''),
    albumId: String(mi.album_id || ''),
    year: String(s.year || ''),
    language: String(s.language || '').toLowerCase(),
    duration: Number(mi.duration || s.duration || 0),
    art: upgradeArt(s.image || '', '500x500'),
    playCount: Number(s.play_count || 0),
    explicit: String(s.explicit_content || '0') === '1',
    hasLyrics: String(mi.has_lyrics || 'false') === 'true',
    encUrl: mi.encrypted_media_url || '',
    isFull: true,
    source: 'jiosaavn',
  };
}

function normalizeSumitSong(s) {
  const imgs = s.image || [];
  const art = imgs.length ? upgradeArt(imgs[imgs.length - 1].url, '500x500') : '';
  const dls = s.downloadUrl || [];
  const streamUrl = dls.length ? dls[dls.length - 1].url : '';
  const primary = (s.artists && s.artists.primary) || [];
  const artists = primary.map((a) => {
    const aImgs = a.image || [];
    const img = aImgs.length ? upgradeArt(aImgs[aImgs.length - 1].url, '500x500') : '';
    return { id: a.id || '', name: decodeHtml(a.name || ''), image: isDefaultArtistImg(img) ? '' : img };
  });
  return {
    id: String(s.id || ''),
    title: decodeHtml(s.name || 'Untitled'),
    artist: artists.map((a) => a.name).join(', ') || 'Unknown Artist',
    artists,
    album: decodeHtml((s.album && s.album.name) || ''),
    albumId: String((s.album && s.album.id) || ''),
    year: String(s.year || ''),
    language: String(s.language || '').toLowerCase(),
    duration: Number(s.duration || 0),
    art,
    playCount: Number(s.playCount || 0),
    explicit: Boolean(s.explicitContent),
    hasLyrics: Boolean(s.hasLyrics),
    streamUrl,
    isFull: Boolean(streamUrl),
    source: 'saavn-sumit',
  };
}

async function handleSearch(params, res) {
  const q = (params.get('q') || '').trim();
  const n = Math.min(30, Math.max(1, Number(params.get('n') || 18)));
  const p = Math.max(1, Number(params.get('p') || 1));
  if (!q) return sendJson(res, { songs: [] });

  const key = `search:${q.toLowerCase()}:${n}:${p}`;
  const hit = getCached(key, 6 * 60 * 1000);
  if (hit) return sendJson(res, hit);

  try {
    const url = `https://www.jiosaavn.com/api.php?__call=search.getResults&q=${encodeURIComponent(q)}&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=${n}&p=${p}`;
    const data = await fetchJson(url);
    const songs = (data.results || []).filter((r) => r.type === 'song' && r.id).map(normalizeSaavnSong);
    if (songs.length) {
      const out = { songs, source: 'jiosaavn' };
      setCached(key, out);
      return sendJson(res, out);
    }
  } catch {}

  try {
    const url = `https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(q)}&limit=${n}&page=${p}`;
    const data = await fetchJson(url);
    const songs = ((data.data && data.data.results) || []).map(normalizeSumitSong);
    const out = { songs, source: 'saavn-sumit' };
    setCached(key, out);
    return sendJson(res, out);
  } catch (e) {
    return sendJson(res, { songs: [], error: e.message }, 502);
  }
}

async function handleSongResolve(params, res) {
  const id = (params.get('id') || '').trim();
  const encUrl = (params.get('enc') || '').trim();
  if (!id && !encUrl) return sendJson(res, { error: 'missing id' }, 400);

  const key = `song:${id}`;
  const hit = getCached(key, 30 * 60 * 1000);
  if (hit) return sendJson(res, hit);

  if (id) {
    try {
      const data = await fetchJson(`https://saavn.sumit.co/api/songs/${encodeURIComponent(id)}`);
      const row = data.data && data.data[0];
      if (row) {
        const norm = normalizeSumitSong(row);
        if (norm.streamUrl) {
          const out = {
            id: norm.id,
            streamUrl: norm.streamUrl,
            duration: norm.duration,
            art: norm.art,
            artists: norm.artists,
            quality: '320k AAC',
            isFull: true,
          };
          setCached(key, out);
          return sendJson(res, out);
        }
      }
    } catch {}
  }

  if (encUrl) {
    try {
      const authApi = `https://www.jiosaavn.com/api.php?__call=song.generateAuthToken&url=${encodeURIComponent(encUrl)}&bitrate=320&api_version=4&_format=json&ctx=web6dot0&_marker=0`;
      const auth = await fetchJson(authApi);
      if (auth && auth.auth_url) {
        const out = { id, streamUrl: auth.auth_url, quality: '320k AAC', isFull: true };
        setCached(key, out);
        return sendJson(res, out);
      }
    } catch {}
  }

  return sendJson(res, { error: 'Stream unavailable', isFull: false }, 404);
}

async function handleArtists(params, res) {
  const q = (params.get('q') || '').trim();
  const n = Math.min(12, Math.max(1, Number(params.get('n') || 4)));
  if (!q) return sendJson(res, { artists: [] });

  const key = `artists:${q.toLowerCase()}:${n}`;
  const hit = getCached(key, 60 * 60 * 1000);
  if (hit) return sendJson(res, hit);

  let results = [];
  try {
    const url = `https://www.jiosaavn.com/api.php?__call=search.getArtistResults&q=${encodeURIComponent(q)}&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=${n}&p=1`;
    const data = await fetchJson(url);
    results = (data.results || []).map((a) => ({
      id: String(a.id || ''),
      name: decodeHtml(a.name || ''),
      image: isDefaultArtistImg(a.image) ? '' : upgradeArt(a.image, '500x500'),
      role: decodeHtml(a.role || 'Artist'),
      source: 'jiosaavn',
    }));
  } catch {}

  if (!results.length || isDefaultArtistImg(results[0]?.image)) {
    try {
      const dz = await fetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(q)}&limit=${n}`);
      const dzList = (dz.data || []).map((a) => ({
        id: results[0]?.id || String(a.id),
        name: a.name,
        image: upgradeArt(a.picture_xl || a.picture_big || a.picture_medium || '', '500x500'),
        fans: a.nb_fan || 0,
        role: 'Artist',
        source: 'deezer',
      }));
      if (results.length && dzList.length && isDefaultArtistImg(results[0].image)) {
        results[0].image = dzList[0].image;
        results[0].fans = dzList[0].fans;
      } else if (!results.length) {
        results = dzList;
      }
    } catch {}
  }

  const out = { artists: results };
  setCached(key, out);
  return sendJson(res, out);
}

async function handleArtistDetail(params, res) {
  const id = (params.get('id') || '').trim();
  const name = (params.get('name') || '').trim();
  const key = `artistDetail:${id}:${name.toLowerCase()}`;
  const hit = getCached(key, 20 * 60 * 1000);
  if (hit) return sendJson(res, hit);

  let artist = null;
  let songs = [];
  let albums = [];

  if (id) {
    try {
      const data = await fetchJson(`https://www.jiosaavn.com/api.php?__call=artist.getArtistPageDetails&artistId=${encodeURIComponent(id)}&type=songs&n_song=24&n_album=12&_format=json&_marker=0&api_version=4&ctx=web6dot0`);
      artist = {
        id: String(data.artistId || id),
        name: decodeHtml(data.name || name),
        image: isDefaultArtistImg(data.image) ? '' : upgradeArt(data.image, '500x500'),
        followers: Number(data.follower_count || 0),
        verified: Boolean(data.isVerified),
      };
      songs = (data.topSongs || []).map(normalizeSaavnSong);
      albums = (data.topAlbums || []).map((a) => ({
        id: String(a.id || ''),
        title: decodeHtml(a.title || ''),
        artist: decodeHtml((a.subtitle || artist.name || '').split(' - ')[0]),
        art: upgradeArt(a.image || '', '500x500'),
        year: String(a.year || ''),
        language: String(a.language || '').toLowerCase(),
        isAlbum: true,
      }));
    } catch {}
  }

  if (!songs.length && name) {
    try {
      const data = await fetchJson(`https://www.jiosaavn.com/api.php?__call=search.getResults&q=${encodeURIComponent(name)}&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=20&p=1`);
      songs = (data.results || []).filter((r) => r.type === 'song').map(normalizeSaavnSong);
    } catch {}
  }

  if (!artist || isDefaultArtistImg(artist.image)) {
    try {
      const dz = await fetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(name || artist?.name || '')}&limit=1`);
      const d = dz.data && dz.data[0];
      if (d) {
        if (!artist) artist = { id: id || String(d.id), name: d.name, image: '', followers: d.nb_fan || 0, verified: true };
        artist.image = upgradeArt(d.picture_xl || d.picture_big || '', '500x500');
        if (!artist.followers) artist.followers = d.nb_fan || 0;
      }
    } catch {}
  }

  const out = { artist, songs, albums };
  setCached(key, out);
  return sendJson(res, out);
}

async function handleAlbums(params, res) {
  const q = (params.get('q') || '').trim();
  const n = Math.min(20, Math.max(1, Number(params.get('n') || 12)));
  if (!q) return sendJson(res, { albums: [] });

  const key = `albums:${q.toLowerCase()}:${n}`;
  const hit = getCached(key, 15 * 60 * 1000);
  if (hit) return sendJson(res, hit);

  try {
    const url = `https://www.jiosaavn.com/api.php?__call=search.getAlbumResults&q=${encodeURIComponent(q)}&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=${n}&p=1`;
    const data = await fetchJson(url);
    const albums = (data.results || []).map((a) => ({
      id: String(a.id || ''),
      title: decodeHtml(a.title || ''),
      artist: decodeHtml((a.more_info && a.more_info.music) || a.subtitle || ''),
      year: String(a.year || ''),
      language: String(a.language || '').toLowerCase(),
      art: upgradeArt(a.image || '', '500x500'),
      songCount: Number((a.more_info && a.more_info.song_count) || 0),
      isAlbum: true,
    }));
    const out = { albums };
    setCached(key, out);
    return sendJson(res, out);
  } catch (e) {
    return sendJson(res, { albums: [], error: e.message }, 502);
  }
}

async function handleAlbumDetail(params, res) {
  const id = (params.get('id') || '').trim();
  if (!id) return sendJson(res, { error: 'missing id' }, 400);

  const key = `albumDetail:${id}`;
  const hit = getCached(key, 30 * 60 * 1000);
  if (hit) return sendJson(res, hit);

  try {
    const data = await fetchJson(`https://www.jiosaavn.com/api.php?__call=content.getAlbumDetails&albumid=${encodeURIComponent(id)}&_format=json&_marker=0&api_version=4&ctx=web6dot0`);
    const out = {
      album: {
        id: String(data.id || id),
        title: decodeHtml(data.title || 'Album'),
        artist: decodeHtml((data.subtitle || '').split(' - ')[0] || ''),
        year: String(data.year || ''),
        language: String(data.language || '').toLowerCase(),
        art: upgradeArt(data.image || '', '500x500'),
      },
      songs: (data.list || []).map(normalizeSaavnSong),
    };
    setCached(key, out);
    return sendJson(res, out);
  } catch (e) {
    return sendJson(res, { error: e.message }, 502);
  }
}

async function handlePlaylists(params, res) {
  const q = (params.get('q') || '').trim();
  const n = Math.min(20, Math.max(1, Number(params.get('n') || 10)));
  if (!q) return sendJson(res, { playlists: [] });

  const key = `playlists:${q.toLowerCase()}:${n}`;
  const hit = getCached(key, 15 * 60 * 1000);
  if (hit) return sendJson(res, hit);

  try {
    const url = `https://www.jiosaavn.com/api.php?__call=search.getPlaylistResults&q=${encodeURIComponent(q)}&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=${n}&p=1`;
    const data = await fetchJson(url);
    const playlists = (data.results || []).map((pl) => ({
      id: String(pl.id || ''),
      title: decodeHtml(pl.title || ''),
      artist: decodeHtml(pl.subtitle || `${(pl.more_info && pl.more_info.song_count) || ''} Songs`),
      songCount: Number((pl.more_info && pl.more_info.song_count) || 0),
      language: String((pl.more_info && pl.more_info.language) || '').toLowerCase(),
      art: upgradeArt(pl.image || '', '500x500'),
      isPlaylist: true,
    }));
    const out = { playlists };
    setCached(key, out);
    return sendJson(res, out);
  } catch (e) {
    return sendJson(res, { playlists: [], error: e.message }, 502);
  }
}

async function handlePlaylistDetail(params, res) {
  const id = (params.get('id') || '').trim();
  if (!id) return sendJson(res, { error: 'missing id' }, 400);

  const key = `plDetail:${id}`;
  const hit = getCached(key, 20 * 60 * 1000);
  if (hit) return sendJson(res, hit);

  try {
    const data = await fetchJson(`https://www.jiosaavn.com/api.php?__call=playlist.getDetails&listid=${encodeURIComponent(id)}&_format=json&_marker=0&api_version=4&ctx=web6dot0`);
    const out = {
      playlist: {
        id: String(data.id || id),
        title: decodeHtml(data.title || 'Playlist'),
        artist: decodeHtml(data.subtitle || ''),
        art: upgradeArt(data.image || '', '500x500'),
        songCount: Number(data.list_count || (data.list && data.list.length) || 0),
      },
      songs: (data.list || []).map(normalizeSaavnSong),
    };
    setCached(key, out);
    return sendJson(res, out);
  } catch (e) {
    return sendJson(res, { error: e.message }, 502);
  }
}

async function handleLyrics(params, res) {
  const title = (params.get('title') || '').trim();
  const artist = (params.get('artist') || '').trim();
  const dur = Number(params.get('dur') || 0);
  const album = (params.get('album') || '').trim();
  if (!title) return sendJson(res, { synced: '', plain: '' });

  const cleanTitle = title
    .replace(/\s*\(From\s+["']?[^)"']+["']?\)/gi, '')
    .replace(/\s*\((feat\.?|ft\.?|with|remaster|radio edit|version|official|audio|video)[^)]*\)/gi, '')
    .replace(/\s*-\s*(from|remaster|single|radio edit|version).*/gi, '')
    .trim();
  const primaryArtist = artist.split(',')[0].split(' ft.')[0].split(' feat.')[0].trim();

  const key = `lyrics:${cleanTitle.toLowerCase()}:${primaryArtist.toLowerCase()}`;
  const hit = getCached(key, 60 * 60 * 1000);
  if (hit) return sendJson(res, hit);

  try {
    const q = new URLSearchParams({ track_name: cleanTitle, artist_name: primaryArtist });
    if (album) q.set('album_name', album);
    if (dur > 0) q.set('duration', String(Math.round(dur)));
    const data = await fetchJson(`https://lrclib.net/api/get?${q.toString()}`, {}, 7000);
    if (data && (data.syncedLyrics || data.plainLyrics)) {
      const out = { synced: data.syncedLyrics || '', plain: data.plainLyrics || '', source: 'lrclib' };
      setCached(key, out);
      return sendJson(res, out);
    }
  } catch {}

  try {
    const list = await fetchJson(`https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanTitle} ${primaryArtist}`)}`, {}, 7000);
    if (Array.isArray(list) && list.length) {
      const best = list.find((item) => item.syncedLyrics && (!dur || Math.abs((item.duration || dur) - dur) < 12))
        || list.find((item) => item.syncedLyrics)
        || list.find((item) => item.plainLyrics);
      if (best) {
        const out = { synced: best.syncedLyrics || '', plain: best.plainLyrics || '', source: 'lrclib-search' };
        setCached(key, out);
        return sendJson(res, out);
      }
    }
  } catch {}

  try {
    const list = await fetchJson(`https://lrclib.net/api/search?track_name=${encodeURIComponent(cleanTitle)}`, {}, 7000);
    if (Array.isArray(list) && list.length) {
      const best = list.find((item) => item.syncedLyrics) || list.find((item) => item.plainLyrics);
      if (best) {
        const out = { synced: best.syncedLyrics || '', plain: best.plainLyrics || '', source: 'lrclib-title' };
        setCached(key, out);
        return sendJson(res, out);
      }
    }
  } catch {}

  const empty = { synced: '', plain: '', source: 'none' };
  setCached(key, empty);
  return sendJson(res, empty);
}

// POST /api/translate — Translate array of lyric lines into English (free, no key!)
async function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 200_000) req.destroy(); });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

async function translateBatch(lines, sl = 'auto') {
  const joined = lines.join('\n');
  const key = `tr:${sl}:${joined.slice(0, 120)}:${joined.length}`;
  const hit = getCached(key, 6 * 60 * 60 * 1000);
  if (hit) return hit;

  // 1) Primary: clients5.google.com/translate_a/t
  try {
    const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${encodeURIComponent(sl)}&tl=en&q=${encodeURIComponent(joined)}`;
    const data = await fetchJson(url, {}, 9000);
    let translatedText = '';
    let detected = sl;
    if (Array.isArray(data) && Array.isArray(data[0])) {
      translatedText = String(data[0][0] || '');
      detected = String(data[0][1] || sl);
    } else if (Array.isArray(data) && typeof data[0] === 'string') {
      translatedText = data.join('\n');
    }
    if (translatedText) {
      const split = translatedText.split(/\r?\n/).map((x) => x.trim());
      if (split.length === lines.length) {
        const out = { lines: split, detected };
        setCached(key, out);
        return out;
      }
      // Fallback if newline collapsed: return single-chunk per line safely
      if (lines.length === 1) {
        const out = { lines: [translatedText.trim()], detected };
        setCached(key, out);
        return out;
      }
    }
  } catch {}

  // 2) Backup: MyMemory per-line for small batches
  const langCode = { punjabi: 'pa', hindi: 'hi', tamil: 'ta', telugu: 'te', malayalam: 'ml', bengali: 'bn', korean: 'ko', japanese: 'ja', spanish: 'es', french: 'fr' }[sl] || (sl === 'auto' ? 'hi' : sl);
  const outLines = [];
  for (const ln of lines.slice(0, 24)) {
    if (!ln || ln === '• • •') { outLines.push(''); continue; }
    try {
      const mm = await fetchJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(ln)}&langpair=${encodeURIComponent(langCode)}|en`, {}, 6000);
      outLines.push(decodeHtml((mm.responseData && mm.responseData.translatedText) || ln));
    } catch {
      outLines.push(ln);
    }
  }
  const out = { lines: outLines, detected: langCode };
  setCached(key, out);
  return out;
}

async function handleTranslate(req, res) {
  try {
    const raw = await readBody(req);
    const body = JSON.parse(raw || '{}');
    const lines = Array.isArray(body.lines) ? body.lines.map((l) => String(l || '')) : [];
    const sl = String(body.sl || 'auto');
    if (!lines.length) return sendJson(res, { lines: [], detected: 'en' });

    const out = [];
    let detected = sl;
    // Translate in clean chunks of 18 lines to preserve exact line mapping
    for (let i = 0; i < lines.length; i += 18) {
      const chunk = lines.slice(i, i + 18);
      const r = await translateBatch(chunk, sl);
      if (r.detected) detected = r.detected;
      for (let j = 0; j < chunk.length; j++) {
        out.push(r.lines[j] ?? chunk[j]);
      }
    }
    return sendJson(res, { lines: out, detected });
  } catch (e) {
    return sendJson(res, { error: String(e.message || e), lines: [] }, 500);
  }
}

async function handleImageProxy(params, res) {
  const raw = params.get('url') || '';
  let parsed;
  try { parsed = new URL(raw); } catch { res.writeHead(400); return res.end('Invalid URL'); }
  const allowed = ['saavncdn.com', 'mzstatic.com', 'dzcdn.net'];
  if (!allowed.some((d) => parsed.hostname.endsWith(d))) { res.writeHead(403); return res.end('Disallowed host'); }
  try {
    const up = await fetch(parsed.toString(), { headers: { 'User-Agent': UA } });
    if (!up.ok) { res.writeHead(up.status); return res.end(); }
    const buf = Buffer.from(await up.arrayBuffer());
    res.writeHead(200, {
      'Content-Type': up.headers.get('content-type') || 'image/jpeg',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=86400',
    });
    res.end(buf);
  } catch {
    res.writeHead(502);
    res.end();
  }
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  const p = reqUrl.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  try {
    if (p === '/api/health') return sendJson(res, { ok: true, mode: 'proxy', time: Date.now() });
    if (p === '/api/search') return await handleSearch(reqUrl.searchParams, res);
    if (p === '/api/song') return await handleSongResolve(reqUrl.searchParams, res);
    if (p === '/api/artists') return await handleArtists(reqUrl.searchParams, res);
    if (p === '/api/artist') return await handleArtistDetail(reqUrl.searchParams, res);
    if (p === '/api/albums') return await handleAlbums(reqUrl.searchParams, res);
    if (p === '/api/album') return await handleAlbumDetail(reqUrl.searchParams, res);
    if (p === '/api/playlists') return await handlePlaylists(reqUrl.searchParams, res);
    if (p === '/api/playlist') return await handlePlaylistDetail(reqUrl.searchParams, res);
    if (p === '/api/lyrics') return await handleLyrics(reqUrl.searchParams, res);
    if (p === '/api/translate' && req.method === 'POST') return await handleTranslate(req, res);
    if (p === '/api/img') return await handleImageProxy(reqUrl.searchParams, res);
  } catch (err) {
    return sendJson(res, { error: String(err.message || err) }, 500);
  }

  let filePath = path.join(__dirname, p === '/' ? 'index.html' : decodeURIComponent(p));
  if (!filePath.startsWith(__dirname)) { res.writeHead(403); return res.end('Forbidden'); }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(__dirname, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Rezo Studio server running at http://localhost:${PORT}`);
});
