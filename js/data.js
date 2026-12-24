// Rezo Studio — Curated Catalog (NO Country Switcher, Multi-Language Playlists, Exact Apple Search Tiles)

// Multi-language Updated Playlists queries (one distinct editorial playlist per language!)
export const PLAYLIST_FEEDS = [
  { lang: 'Hindi', q: 'Chartbusters 2026 Hindi', exclude: /punjabi|tamil|telugu|k-?pop/i },
  { lang: 'Punjabi', q: 'Punjabi Hit Songs', exclude: /hindi|tamil|telugu|k-?pop/i },
  { lang: 'English', q: 'Pop Music Today', exclude: /k-?pop|hindi|punjabi|tamil|telugu|bhojpuri/i },
  { lang: 'Tamil', q: 'Tamil Latest Hits', exclude: /hindi|punjabi|telugu|k-?pop/i },
  { lang: 'Telugu', q: 'Telugu Latest Hits', exclude: /hindi|punjabi|tamil|k-?pop/i },
  { lang: 'K-Pop', q: 'Best Of K-Pop', exclude: /hindi|punjabi|tamil|telugu/i },
  { lang: 'Latin', q: 'Latin Hits', fallbackSongQuery: 'bad bunny feid rauw alejandro', exclude: /hindi|punjabi|tamil|telugu|k-?pop/i },
  { lang: 'Indie', q: 'Indian Indie Hits', exclude: /punjabi|tamil|telugu|k-?pop/i },
];

export const MOVIE_ALBUM_QUERIES = [
  'KING Hindi',
  'Dhurandhar',
  'Saiyaara',
  'Pushpa 2',
  'Devara',
  'Animal Hindi',
  'Chhaava',
  'Stree 2',
  'Coolie Tamil',
  'Jailer Tamil',
];

// Diverse queries for "Top 20 Songs of 2026" & "Everyone's Listening To" so EVERY card has a UNIQUE album cover!
export const TOP_2026_QUERIES = [
  'Arijit Singh 2026',
  'Karan Aujla',
  'Sabrina Carpenter',
  'Diljit Dosanjh',
  'Anirudh Ravichander',
  'The Weeknd',
  'Vishal Mishra',
  'Bad Bunny',
  'Talwiinder',
  'Tate McRae',
  'Seedhe Maut',
  'Shreya Ghoshal',
];

export const EVERYONE_LISTENING_QUERIES = [
  'Fred again..',
  'Laufey',
  'Sushin Shyam',
  'Gracie Abrams',
  'Hanumankind',
  'Fujii Kaze',
  'Tyla',
  'Aditya Rikhari',
  'Kendrick Lamar',
  'Chappell Roan',
];

export const DAILY_CHARTS = [
  { id: 'chart-global', title: 'Global', sub: 'Top 100', q: 'global top pop hits', bg: 'linear-gradient(135deg,#ff3b5c,#ff8fa3)' },
  { id: 'chart-india', title: 'India', sub: 'Top 100', q: 'hindi bollywood chartbusters', bg: 'linear-gradient(135deg,#ff9f1c,#2ec4b6)' },
  { id: 'chart-punjabi', title: 'Punjabi', sub: 'Top 50', q: 'punjabi viral hits karan aujla', bg: 'linear-gradient(135deg,#8b5cf6,#ec4899)' },
  { id: 'chart-tamil', title: 'Tamil', sub: 'Top 50', q: 'tamil viral hits anirudh', bg: 'linear-gradient(135deg,#0ea5e9,#1d4ed8)' },
  { id: 'chart-telugu', title: 'Telugu', sub: 'Top 50', q: 'telugu viral hits thaman', bg: 'linear-gradient(135deg,#10b981,#0f766e)' },
  { id: 'chart-latin', title: 'Latin', sub: 'Top 50', q: 'latin urban bad bunny feid', bg: 'linear-gradient(135deg,#ef4444,#b45309)' },
];

// Moods with REAL original artist photos
export const MOODS = [
  { id: 'chill', name: 'Chill', leadArtist: 'Anuv Jain', q: 'anuv jain aditya rikhari chill', tint: '#0e7490' },
  { id: 'latenight', name: 'Late Night', leadArtist: 'The Weeknd', q: 'the weeknd talwiinder late night', tint: '#312e81' },
  { id: 'romantic', name: 'Romantic', leadArtist: 'Arijit Singh', q: 'arijit singh vishal mishra romantic', tint: '#be123c' },
  { id: 'workout', name: 'Workout', leadArtist: 'Karan Aujla', q: 'karan aujla hanumankind workout', tint: '#c2410c' },
  { id: 'heartbreak', name: 'Heartbreak', leadArtist: 'Vishal Mishra', q: 'vishal mishra b praak sad songs', tint: '#334155' },
  { id: 'party', name: 'Party', leadArtist: 'Diljit Dosanjh', q: 'diljit dosanjh bad bunny party', tint: '#a21caf' },
];

// Exact Apple Music Search Browse Grid — vibrant color-tinted real artist portraits!
export const SEARCH_CATEGORIES = [
  { id: 'bollywood', name: 'Bollywood', leadArtist: 'Arijit Singh', tint: '#9333ea', q: 'bollywood hits arijit singh shreya ghoshal' },
  { id: 'punjabi', name: 'Punjabi', leadArtist: 'Karan Aujla', tint: '#7c3aed', q: 'punjabi hits karan aujla diljit dosanjh' },
  { id: 'tamil', name: 'Tamil', leadArtist: 'Anirudh Ravichander', tint: '#6d28d9', q: 'tamil hits anirudh ravichander' },
  { id: 'telugu', name: 'Telugu', leadArtist: 'Thaman S', tint: '#8b5cf6', q: 'telugu hits thaman s devi sri prasad' },
  { id: 'pop', name: 'Pop', leadArtist: 'Sabrina Carpenter', tint: '#ec4899', q: 'pop hits sabrina carpenter tate mcrae' },
  { id: 'charts', name: 'Charts', leadArtist: 'Bruno Mars', tint: '#65a30d', q: 'top chartbusters 2026' },
  { id: 'sing', name: 'Sing', leadArtist: 'Shreya Ghoshal', tint: '#f43f5e', q: 'synced lyrics popular songs' },
  { id: 'spatial', name: 'Spatial Audio', leadArtist: 'The Weeknd', tint: '#e11d48', q: 'the weeknd daft punk atmospheric' },
  { id: 'indian-indie', name: 'Indian Independent', leadArtist: 'Seedhe Maut', tint: '#0d9488', q: 'indian indie anuv jain seedhe maut' },
  { id: 'hiphop', name: 'Hip-Hop', leadArtist: 'Kendrick Lamar', tint: '#ea580c', q: 'kendrick lamar tyler the creator travis scott' },
  { id: 'rnb', name: 'R&B', leadArtist: 'SZA', tint: '#4f46e5', q: 'sza frank ocean teddy swims rnb' },
  { id: 'latin', name: 'Latin', leadArtist: 'Bad Bunny', tint: '#dc2626', q: 'bad bunny feid rauw alejandro karol g' },
  { id: 'afrobeats', name: 'Afrobeats', leadArtist: 'Tyla', tint: '#059669', q: 'tyla burna boy rema asake afrobeats' },
  { id: 'jazz', name: 'Jazz', leadArtist: 'Laufey', tint: '#b45309', q: 'laufey modern jazz soul' },
  { id: 'metal', name: 'Metal & Punk', leadArtist: 'Linkin Park', tint: '#27272a', q: 'linkin park green day rock metal punk' },
  { id: 'kpop', name: 'K-Pop', leadArtist: 'Jennie', tint: '#c026d3', q: 'jennie bts stray kids kpop hits' },
  { id: 'jpop', name: 'J-Pop', leadArtist: 'Fujii Kaze', tint: '#db2777', q: 'fujii kaze vaundy yoasobi jpop' },
  { id: 'electronic', name: 'Electronic', leadArtist: 'Fred again..', tint: '#0284c7', q: 'fred again dom dolla peggy gou' },
];

export const EQ_PRESETS = {
  flat: { label: 'Flat', bands: [0, 0, 0, 0, 0] },
  bass: { label: 'Bass Boost', bands: [6, 4.5, 0, -0.5, 1] },
  vocal: { label: 'Vocal', bands: [-1, 1, 3.5, 4, 2] },
  night: { label: 'Late Night', bands: [3, 2, -1, 1, -1.5] },
  club: { label: 'Club', bands: [5.5, 3, -1, 2.5, 4.5] },
  acoustic: { label: 'Acoustic', bands: [2, 1, 1.5, 2.5, 3] },
};

export const POSTER_THEMES = [
  { id: 'aura', name: 'Aura Drift' },
  { id: 'kinetic', name: 'Kinetic Type' },
  { id: 'vinyl', name: 'Vinyl Spin' },
  { id: 'prism', name: 'Pulse Prism' },
];
