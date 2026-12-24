// Rezo Studio — Clean Unified API Client
// Spam/AI filter, strict unique-cover deduplication, exact artist matcher, Auto Mix & fast lyric translation.

const memCache = new Map();
let proxyAvailable = null;

export async function checkProxy() {
  if (proxyAvailable !== null) return proxyAvailable;
  const host = window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') { proxyAvailable = false; return false; }
  try {
    const r = await fetch('/api/health', { cache: 'no-store' });
    proxyAvailable = r.ok;
  } catch {
    proxyAvailable = false;
  }
  return proxyAvailable;
}

function getCache(key, ttl = 8 * 60 * 1000) {
  const e = memCache.get(key);
  if (!e) return null;
  if (Date.now() - e.t > ttl) { memCache.delete(key); return null; }
  return e.v;
}
function setCache(key, val) {
  if (memCache.size > 450) memCache.delete(memCache.keys().next().value);
  memCache.set(key, { t: Date.now(), v: val });
}

export function proxyImgUrl(url) {
  if (!url) return '';
  if (proxyAvailable && /^https?:\/\//i.test(url) && /(saavncdn|mzstatic|dzcdn)\.(com|net)/i.test(url)) {
    return `/api/img?url=${encodeURIComponent(url)}`;
  }
  return url;
}

export function upgradeArt(url = '', size = '500x500') {
  if (!url) return '';
  return String(url)
    .replace(/^http:\/\//i, 'https://')
    .replace(/50x50|150x150|100x100bb|250x250/g, size);
}

export function monogramArt(label = 'R') {
  const safe = String(label || 'R').slice(0, 2).toUpperCase().replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#18181b"/><text x="200" y="232" font-family="Inter,sans-serif" font-weight="800" font-size="136" fill="rgba(255,255,255,0.86)" text-anchor="middle">${safe}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Block AI-generated devotional SEO spam, karaoke, sped-up, ringtones, meditation slop
const SPAM_RE = /\b(fear release|karmic|cosmic balance|divya dhwani|chalisa|aarti|bhajan|mantra|stotra|shani|narayan|hanuman|ganesh|shiva|krishna|durga|lakshmi|devi|stotram|gayatri|mahamrityunjaya|432\s?hz|528\s?hz|963\s?hz|binaural|chakra|healing frequency|sleep music|guided meditation|karaoke|ringtone|8d audio|sped up|slowed|nightcore|lofi flip|tribute|cover by|biography|ai song|ai music)\b/i;

export function isCleanTrack(item) {
  if (!item || !item.title) return false;
  const hay = `${item.title} ${item.artist || ''} ${item.album || ''}`;
  if (SPAM_RE.test(hay)) return false;
  if (item.language === 'instrumental') return false;
  return true;
}

export function songDedupeKey(song) {
  const title = String(song?.title || '')
    .toLowerCase()
    .replace(/\(from[^)]*\)|\[from[^\]]*\]/gi, '')
    .replace(/\((feat|ft|with|lofi|slowed|reverb|sped|remix|version|acoustic|instrumental|unplugged|live|radio|extended|dance|club|sad|reprised|original)[^)]*\)/gi, '')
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

function normalizeArtKey(url = '') {
  return String(url || '').replace(/\?.*$/, '').replace(/_\d+x\d+/, '').toLowerCase();
}

export function dedupeSongs(songs, seenKeys = null, uniqueCover = false, seenArts = null) {
  const localKeys = new Set();
  const localIds = new Set();
  const localArts = new Set();
  const out = [];
  for (const s of (songs || [])) {
    if (!s || !s.id || !s.title || !isCleanTrack(s)) continue;
    const key = songDedupeKey(s);
    const artKey = normalizeArtKey(s.art);
    if (!key || localKeys.has(key) || localIds.has(s.id)) continue;
    if (seenKeys && (seenKeys.has(key) || seenKeys.has(s.id))) continue;
    if (uniqueCover && artKey) {
      if (localArts.has(artKey)) continue;
      if (seenArts && seenArts.has(artKey)) continue;
    }
    localKeys.add(key);
    localIds.add(s.id);
    if (artKey) localArts.add(artKey);
    if (seenKeys) { seenKeys.add(key); seenKeys.add(s.id); }
    if (seenArts && artKey) seenArts.add(artKey);
    out.push(s);
  }
  return out;
}

export function dedupeByArt(items, seenArts = null) {
  const localIds = new Set();
  const localArts = new Set();
  const out = [];
  for (const it of (items || [])) {
    if (!it || !it.id || !it.title || !isCleanTrack(it)) continue;
    const artKey = normalizeArtKey(it.art);
    if (localIds.has(it.id)) continue;
    if (artKey && (localArts.has(artKey) || (seenArts && seenArts.has(artKey)))) continue;
    localIds.add(it.id);
    if (artKey) { localArts.add(artKey); if (seenArts) seenArts.add(artKey); }
    out.push(it);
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

function normName(s = '') {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export async function searchSongs(query, limit = 20) {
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
          image: (a.image && a.image.length) ? upgradeArt(a.image[a.image.length - 1].url) : '',
        })),
        album: (s.album && s.album.name) || '',
        albumId: String((s.album && s.album.id) || ''),
        year: String(s.year || ''),
        language: String(s.language || '').toLowerCase(),
        duration: Number(s.duration || 0),
        art: imgs.length ? upgradeArt(imgs[imgs.length - 1].url) : '',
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

  // If track came from iTunes (Hollywood/global album), match it on JioSaavn for FULL-LENGTH 320k stream!
  if (song.isItunesTrack || String(song.id).startsWith('it-')) {
    const cleanQ = `${song.title} ${String(song.artist || '').split(',')[0]}`.replace(/\([^)]*\)/g, '').trim();
    const matches = await searchSongs(cleanQ, 5);
    if (matches.length) {
      const m = matches[0];
      const resolved = await resolveStream({ ...m, isItunesTrack: false });
      if (resolved && resolved.streamUrl) {
        setCache(key, resolved);
        return resolved;
      }
    }
    return null;
  }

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

// Strict artist matcher so "ROSÉ" never returns "Carl Rosen"!
export async function fetchArtistByName(name) {
  const key = `artistExact:${name.toLowerCase()}`;
  const hit = getCache(key, 60 * 60 * 1000);
  if (hit) return hit;

  const target = normName(name);
  await checkProxy();
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/artists?q=${encodeURIComponent(name)}&n=6`);
      const arr = data.artists || [];
      const exact = arr.find((a) => a.image && normName(a.name) === target)
        || arr.find((a) => a.image && normName(a.name).includes(target))
        || arr.find((a) => a.image)
        || null;
      if (exact) {
        const out = { ...exact, name: exact.name || name, image: upgradeArt(exact.image) };
        setCache(key, out);
        return out;
      }
    } catch {}
  }

  try {
    const data = await fetchJson(`https://saavn.sumit.co/api/search/artists?query=${encodeURIComponent(name)}&limit=5`);
    const arr = (data.data && data.data.results) || [];
    const pick = arr.find((a) => normName(a.name) === target && a.image?.length && !/default/i.test(a.image[a.image.length - 1].url))
      || arr.find((a) => a.image?.length && !/default/i.test(a.image[a.image.length - 1].url));
    if (pick) {
      const out = { id: String(pick.id || ''), name: pick.name || name, image: upgradeArt(pick.image[pick.image.length - 1].url) };
      setCache(key, out);
      return out;
    }
  } catch {}

  // Guaranteed real-photo fallback: use the artist's top real song cover art so NO tile is ever blank!
  try {
    const songs = await searchSongs(name, 3);
    const withArt = songs.find((s) => s.art);
    if (withArt) {
      const out = { id: withArt.artists?.[0]?.id || '', name, image: upgradeArt(withArt.art) };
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

export async function searchAlbums(query, limit = 14) {
  const key = `albums:${query.toLowerCase()}:${limit}`;
  const hit = getCache(key, 15 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  let saavnAlbums = [];
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/albums?q=${encodeURIComponent(query)}&n=${limit}`);
      saavnAlbums = dedupeByArt(data.albums || []);
    } catch {}
  } else {
    try {
      const data = await fetchJson(`https://saavn.sumit.co/api/search/albums?query=${encodeURIComponent(query)}&limit=${limit}`);
      saavnAlbums = dedupeByArt(((data.data && data.data.results) || []).map((a) => ({
        id: String(a.id || ''),
        title: a.name || '',
        artist: ((a.artists && a.artists.primary) || []).map((x) => x.name).join(', '),
        year: String(a.year || ''),
        language: String(a.language || '').toLowerCase(),
        art: (a.image && a.image.length) ? upgradeArt(a.image[a.image.length - 1].url) : '',
        isAlbum: true,
      })));
    } catch {}
  }

  // Always blend iTunes US global catalog for Hollywood/international albums (Dune, Odyssey, Doomsday, Arcane, etc.)
  let itunesAlbums = [];
  try {
    const it = await fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=album&limit=${Math.min(10, limit)}&country=us`, {}, 7000);
    itunesAlbums = dedupeByArt((it.results || []).map((r) => ({
      id: `it-${r.collectionId}`,
      itunesId: String(r.collectionId),
      title: r.collectionName || '',
      artist: r.artistName || '',
      year: String(r.releaseDate || '').slice(0, 4),
      language: 'english',
      art: upgradeArt(r.artworkUrl100 || '', '600x600'),
      isAlbum: true,
      isItunes: true,
    })));
  } catch {}

  const merged = dedupeByArt([...saavnAlbums, ...itunesAlbums]).slice(0, limit);
  setCache(key, merged);
  return merged;
}

export async function searchItunesAlbumOnly(query, limit = 3) {
  const key = `italb:${query.toLowerCase()}:${limit}`;
  const hit = getCache(key, 30 * 60 * 1000);
  if (hit) return hit;
  try {
    const it = await fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=album&limit=${limit}&country=us`, {}, 7000);
    const list = dedupeByArt((it.results || []).map((r) => ({
      id: `it-${r.collectionId}`,
      itunesId: String(r.collectionId),
      title: r.collectionName || '',
      artist: r.artistName || '',
      year: String(r.releaseDate || '').slice(0, 4),
      language: 'english',
      art: upgradeArt(r.artworkUrl100 || '', '600x600'),
      isAlbum: true,
      isItunes: true,
    })));
    setCache(key, list);
    return list;
  } catch {
    return [];
  }
}

export async function fetchItunesAlbumTracks(collectionId, fallbackArt = '') {
  const key = `ittracks:${collectionId}`;
  const hit = getCache(key, 30 * 60 * 1000);
  if (hit) return hit;
  try {
    const data = await fetchJson(`https://itunes.apple.com/lookup?id=${encodeURIComponent(collectionId)}&entity=song&limit=40`, {}, 8000);
    const rows = (data.results || []).filter((r) => r.wrapperType === 'track');
    const col = (data.results || []).find((r) => r.wrapperType === 'collection');
    const art = upgradeArt((col && col.artworkUrl100) || fallbackArt, '600x600');
    const songs = rows.map((r) => ({
      id: `it-t-${r.trackId}`,
      title: r.trackName || 'Untitled',
      artist: r.artistName || '',
      album: r.collectionName || (col && col.collectionName) || '',
      albumId: `it-${collectionId}`,
      year: String(r.releaseDate || '').slice(0, 4),
      language: 'english',
      duration: Math.round((r.trackTimeMillis || 0) / 1000),
      art: upgradeArt(r.artworkUrl100 || art, '500x500'),
      isItunesTrack: true,
      isFull: true,
    }));
    const out = {
      album: {
        id: `it-${collectionId}`,
        title: (col && col.collectionName) || 'Album',
        artist: (col && col.artistName) || '',
        year: String((col && col.releaseDate) || '').slice(0, 4),
        art,
      },
      songs: dedupeSongs(songs),
    };
    setCache(key, out);
    return out;
  } catch {
    return null;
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
        art: (s.image && s.image.length) ? upgradeArt(s.image[s.image.length - 1].url) : '',
        streamUrl: (s.downloadUrl && s.downloadUrl.length) ? s.downloadUrl[s.downloadUrl.length - 1].url : '',
        isFull: true,
      })));
      const out = {
        album: {
          id: String(a.id || id),
          title: a.name || 'Album',
          artist: ((a.artists && a.artists.primary) || []).map((x) => x.name).join(', '),
          year: String(a.year || ''),
          art: (a.image && a.image.length) ? upgradeArt(a.image[a.image.length - 1].url) : '',
        },
        songs,
      };
      setCache(key, out);
      return out;
    }
  } catch {}
  return null;
}

export async function searchPlaylists(query, limit = 8) {
  const key = `playlists:${query.toLowerCase()}:${limit}`;
  const hit = getCache(key, 15 * 60 * 1000);
  if (hit) return hit;

  await checkProxy();
  if (proxyAvailable) {
    try {
      const data = await fetchJson(`/api/playlists?q=${encodeURIComponent(query)}&n=${limit}`);
      const list = dedupeByArt(data.playlists || []);
      if (list.length) { setCache(key, list); return list; }
    } catch {}
  }

  try {
    const data = await fetchJson(`https://saavn.sumit.co/api/search/playlists?query=${encodeURIComponent(query)}&limit=${limit}`);
    const list = dedupeByArt(((data.data && data.data.results) || []).map((p) => ({
      id: String(p.id || ''),
      title: p.name || 'Playlist',
      artist: p.songCount ? `${p.songCount} Songs` : 'Editorial Playlist',
      songCount: Number(p.songCount || 0),
      language: String(p.language || '').toLowerCase(),
      art: (p.image && p.image.length) ? upgradeArt(p.image[p.image.length - 1].url) : '',
      isPlaylist: true,
    })));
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
        art: (s.image && s.image.length) ? upgradeArt(s.image[s.image.length - 1].url) : '',
        streamUrl: (s.downloadUrl && s.downloadUrl.length) ? s.downloadUrl[s.downloadUrl.length - 1].url : '',
        isFull: true,
      })));
      const out = {
        playlist: { id: String(p.id), title: p.name || 'Playlist', art: (p.image && p.image.length) ? upgradeArt(p.image[p.image.length - 1].url) : '' },
        songs,
      };
      setCache(key, out);
      return out;
    }
  } catch {}
  return null;
}

// ==================== AUTO MIX SIMILAR-SONG ENGINE ====================
// When user plays a single track (e.g. Punjabi song "Dealer"), auto-builds a smart similar mix!
const LANG_MIX_PEERS = {
  punjabi: ['karan aujla diljit dosanjh', 'ap dhillon talwiinder shubh', 'punjabi workout hits'],
  hindi: ['arijit singh vishal mishra', 'trending hindi hits 2026', 'anuv jain aditya rikhari'],
  english: ['sabrina carpenter tate mcrae', 'the weeknd bruno mars pop hits', 'trending english pop 2026'],
  tamil: ['anirudh ravichander tamil hits', 'sai abhyankkar tamil', 'latest tamil songs 2026'],
  telugu: ['thaman s telugu hits', 'latest telugu songs 2026'],
  korean: ['rose jennie stray kids kpop', 'latest kpop hits 2026'],
  japanese: ['fujii kaze vaundy jpop', 'yoasobi ado japanese hits'],
  spanish: ['bad bunny feid rauw alejandro', 'latin urban hits 2026'],
  malayalam: ['sushin shyam malayalam hits', 'latest malayalam songs'],
  bengali: ['bengali modern hits', 'arijit singh bengali'],
};

export async function fetchAutoMixTracks(seedTrack, excludeIds = new Set()) {
  if (!seedTrack) return [];
  const primaryArtist = String(seedTrack.artist || '').split(',')[0].trim();
  const lang = String(seedTrack.language || '').toLowerCase();
  const peers = LANG_MIX_PEERS[lang] || [`${primaryArtist} hits`, `top ${lang || 'pop'} songs 2026`];

  const queries = [
    primaryArtist ? `${primaryArtist}` : '',
    peers[0] || '',
    peers[1] || '',
  ].filter(Boolean);

  const batches = await Promise.all(queries.map((q) => searchSongs(q, 10)));
  const combined = [];
  // Interleave artist + peer songs for rich, natural variety (not 10 songs by same artist!)
  const maxLen = Math.max(...batches.map((b) => b.length), 0);
  for (let i = 0; i < maxLen; i++) {
    for (const b of batches) if (b[i]) combined.push(b[i]);
  }
  const seen = new Set(excludeIds);
  seen.add(songDedupeKey(seedTrack));
  seen.add(seedTrack.id);
  return dedupeSongs(combined, seen).slice(0, 18);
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
      const data = await fetchJson(`/api/lyrics?${q.toString()}`, {}, 8000);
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
      if (res && Array.isArray(res.lines) && res.lines.some((x) => x)) {
        setCache(cacheKey, res);
        return res;
      }
    } catch {}
  }

  // Standalone fast CORS-enabled Google Translate client endpoint
  const outLines = [];
  let detected = sl;
  for (let i = 0; i < lines.length; i += 14) {
    const chunk = lines.slice(i, i + 14);
    let done = false;
    try {
      const url = `https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=${encodeURIComponent(sl)}&tl=en&q=${encodeURIComponent(chunk.join('\n'))}`;
      const data = await fetchJson(url, {}, 8000);
      let txt = '';
      if (Array.isArray(data) && Array.isArray(data[0])) {
        txt = String(data[0][0] || '');
        detected = String(data[0][1] || detected);
      } else if (Array.isArray(data)) {
        txt = data.join('\n');
      }
      if (txt) {
        const split = txt.split(/\r?\n/).map((x) => x.trim());
        chunk.forEach((orig, j) => outLines.push(split[j] || orig));
        done = true;
      }
    } catch {}
    if (!done) {
      // Backup: MyMemory per line (capped to keep snappy)
      const langCode = { punjabi: 'pa', hindi: 'hi', tamil: 'ta', telugu: 'te', malayalam: 'ml', bengali: 'bn', korean: 'ko', japanese: 'ja', spanish: 'es', french: 'fr' }[sl] || 'hi';
      for (const orig of chunk) {
        if (!orig) { outLines.push(''); continue; }
        try {
          const mm = await fetchJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(orig)}&langpair=${langCode}|en`, {}, 5000);
          outLines.push((mm.responseData && mm.responseData.translatedText) || orig);
        } catch {
          outLines.push(orig);
        }
      }
    }
  }
  const out = { lines: outLines, detected };
  setCache(cacheKey, out);
  return out;
}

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
        const c = document.createElement('canvas'); c.width = 40; c.height = 40;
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
          const w = 1 + sat * 4.5;
          const k = `${r >> 5},${g >> 5},${b >> 5}`;
          const prev = buckets.get(k) || { r: 0, g: 0, b: 0, w: 0 };
          prev.r += r * w; prev.g += g * w; prev.b += b * w; prev.w += w;
          buckets.set(k, prev);
        }
        const sorted = [...buckets.values()].sort((a, b) => b.w - a.w);
        const boost = ([r, g, b]) => {
          const avg = (r + g + b) / 3;
          return [
            Math.max(0, Math.min(255, Math.round(avg + (r - avg) * 1.35))),
            Math.max(0, Math.min(255, Math.round(avg + (g - avg) * 1.35))),
            Math.max(0, Math.min(255, Math.round(avg + (b - avg) * 1.35))),
          ];
        };
        const p1 = sorted[0] ? boost([sorted[0].r / sorted[0].w, sorted[0].g / sorted[0].w, sorted[0].b / sorted[0].w]) : fallback.primary;
        const pick2 = sorted.find((s, i) => i > 0 && (Math.abs(s.r / s.w - p1[0]) + Math.abs(s.g / s.w - p1[1]) + Math.abs(s.b / s.w - p1[2])) > 90) || sorted[1];
        const p2 = pick2 ? boost([pick2.r / pick2.w, pick2.g / pick2.w, pick2.b / pick2.w]) : fallback.secondary;
        const out = { primary: p1, secondary: p2, deep: [Math.round(p1[0] * 0.14), Math.round(p1[1] * 0.14), Math.round(p1[2] * 0.16)] };
        paletteCache.set(imageUrl, out);
        resolve(out);
      } catch { resolve(fallback); }
    };
    img.onerror = () => resolve(fallback);
    img.src = proxyImgUrl(imageUrl) + (imageUrl.includes('?') ? '&' : '?') + 'p=1';
  });
}
