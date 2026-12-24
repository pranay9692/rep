// Rezo — International + Hindi + Punjabi Curated Catalog (NO JioSaavn-branded covers!)

// Apple Music-style Editorial Playlists — bold custom covers using REAL artist photography (ZERO JioSaavn logos!)
export const EDITORIAL_PLAYLISTS = [
  { id: 'ed-nmd', title: 'New Music Daily', sub: 'Global & Hindi', label: 'NMD', leadArtist: 'Sabrina Carpenter', bg: 'linear-gradient(135deg,#0ea5e9,#1e293b)', q: ['Sabrina Carpenter', 'Arijit Singh 2026', 'Karan Aujla', 'Tate McRae'] },
  { id: 'ed-pop', title: 'Pop Now', sub: 'International Pop', label: 'POP NOW', leadArtist: 'Chappell Roan', bg: 'linear-gradient(135deg,#ec4899,#7c3aed)', q: ['Chappell Roan', 'Benson Boone', 'Dua Lipa', 'The Weeknd'] },
  { id: 'ed-desi', title: 'Desi Hits', sub: 'Hindi 2026', label: 'DESI HITS', leadArtist: 'Vishal Mishra', bg: 'linear-gradient(135deg,#f97316,#b91c1c)', q: ['Arijit Singh', 'Vishal Mishra', 'Shreya Ghoshal', 'Sachin-Jigar'] },
  { id: 'ed-punjabi', title: 'Punjabi Wave', sub: 'Punjabi', label: 'PUNJABI', leadArtist: 'Karan Aujla', bg: 'linear-gradient(135deg,#eab308,#713f12)', q: ['Karan Aujla', 'Diljit Dosanjh', 'Talwiinder', 'Arjan Dhillon'] },
  { id: 'ed-rnb', title: 'R&B Now', sub: 'International R&B', label: 'R&B NOW', leadArtist: 'SZA', bg: 'linear-gradient(135deg,#f97316,#be123c)', q: ['SZA', 'Teddy Swims', 'Frank Ocean', 'Brent Faiyaz'] },
  { id: 'ed-hiphop', title: 'Rap Life', sub: 'Global & DHH', label: 'RAP LIFE', leadArtist: 'Kendrick Lamar', bg: 'linear-gradient(135deg,#27272a,#09090b)', q: ['Kendrick Lamar', 'Tyler The Creator', 'Seedhe Maut', 'Travis Scott'] },
  { id: 'ed-afro', title: 'Afrobeats Hits', sub: 'Afrobeats', label: 'AFROBEATS', leadArtist: 'Burna Boy', bg: 'linear-gradient(135deg,#a855f7,#ec4899)', q: ['Burna Boy', 'Rema', 'Wizkid', 'Tyla', 'Asake', 'Ayra Starr'] },
  { id: 'ed-latin', title: 'Dale Play', sub: 'Latin & Spanish', label: 'LATIN NOW', leadArtist: 'Bad Bunny', bg: 'linear-gradient(135deg,#dc2626,#7f1d1d)', q: ['Bad Bunny', 'Feid', 'Rauw Alejandro', 'Karol G'] },
  { id: 'ed-kpop', title: 'K-Pop Now', sub: 'Korean', label: 'K-POP', leadArtist: 'Jennie', bg: 'linear-gradient(135deg,#c026d3,#3b82f6)', q: ['Jennie', 'Stray Kids', 'BTS', 'NewJeans'] },
  { id: 'ed-scores', title: 'Film Scores', sub: 'Hollywood OSTs', label: 'SCORES', leadArtist: 'Hans Zimmer', bg: 'linear-gradient(135deg,#334155,#0f172a)', q: ['Hans Zimmer Dune', 'Interstellar soundtrack', 'Ludwig Goransson Oppenheimer', 'Spider-Verse'] },
];

// Hollywood & International Blockbusters FIRST + top new Hindi (NO old South bloat!)
export const MOVIE_ALBUM_QUERIES = [
  { q: 'Dune Part Two soundtrack', source: 'itunes' },
  { q: 'The Odyssey soundtrack', source: 'itunes' },
  { q: 'Interstellar Hans Zimmer', source: 'itunes' },
  { q: 'Oppenheimer soundtrack', source: 'itunes' },
  { q: 'Across the Spider-Verse soundtrack', source: 'itunes' },
  { q: 'MF DOOM Operation Doomsday', source: 'itunes' },
  { q: 'F1 The Album', source: 'itunes' },
  { q: 'Wicked soundtrack', source: 'itunes' },
  { q: 'KING Hindi', source: 'saavn' },
  { q: 'Dhurandhar', source: 'saavn' },
  { q: 'Saiyaara', source: 'saavn' },
];

// DJ Mixes & Continuous Club Sets
export const DJ_MIX_QUERIES = [
  'Fred again..',
  'Peggy Gou',
  'Fisher DJ',
  'Calvin Harris',
  'Anyma',
  'David Guetta',
  'Nucleya',
  'Dom Dolla',
  'Martin Garrix',
  'Tiesto',
];

// International + Hindi + Punjabi focused Top 2026 (strictly NEW famous Tamil only: Sai Abhyankkar & Anirudh!)
export const TOP_2026_QUERIES = [
  'The Weeknd',
  'Sabrina Carpenter',
  'Arijit Singh 2026',
  'Karan Aujla',
  'Bad Bunny',
  'Diljit Dosanjh',
  'Tate McRae',
  'Vishal Mishra',
  'Kendrick Lamar',
  'Talwiinder',
  'Burna Boy',
  'Shreya Ghoshal',
];

export const EVERYONE_LISTENING_QUERIES = [
  'Fred again..',
  'Tyla',
  'Fujii Kaze',
  'Gracie Abrams',
  'Rema',
  'Sai Abhyankkar',
  'Anirudh Ravichander',
  'Laufey',
  'Seedhe Maut',
  'Chappell Roan',
];

// Foreign + Global + New Hindi/Punjabi ("New Across Languages")
export const NEW_ACROSS_LANG_QUERIES = [
  'Rauw Alejandro',
  'Jennie K-Pop',
  'Fujii Kaze',
  'Burna Boy',
  'Stromae French',
  'Arjan Dhillon',
  'Anuv Jain',
  'Feid Latin',
  'YOASOBI',
  'Sai Abhyankkar',
];

export const DAILY_CHARTS = [
  { id: 'chart-global', title: 'Global', sub: 'Top 100', q: 'global top pop hits', bg: 'linear-gradient(135deg,#ff3b5c,#ff8fa3)' },
  { id: 'chart-india', title: 'India', sub: 'Top 100', q: 'hindi bollywood chartbusters', bg: 'linear-gradient(135deg,#ff9f1c,#2ec4b6)' },
  { id: 'chart-punjabi', title: 'Punjabi', sub: 'Top 50', q: 'punjabi viral hits karan aujla', bg: 'linear-gradient(135deg,#8b5cf6,#ec4899)' },
  { id: 'chart-afro', title: 'Afrobeats', sub: 'Top 50', q: 'burna boy rema wizkid tyla asake', bg: 'linear-gradient(135deg,#10b981,#0f766e)' },
  { id: 'chart-latin', title: 'Latin', sub: 'Top 50', q: 'bad bunny feid rauw alejandro', bg: 'linear-gradient(135deg,#ef4444,#b45309)' },
  { id: 'chart-kpop', title: 'K-Pop', sub: 'Top 50', q: 'jennie bts stray kids newjeans', bg: 'linear-gradient(135deg,#3b82f6,#9333ea)' },
];

// Full 14 Moods list (6 shown on Home preview, ALL 14 when tapping "Moods ›"!)
export const MOODS = [
  { id: 'chill', name: 'Chill', leadArtist: 'Anuv Jain', q: 'anuv jain aditya rikhari chill', tint: '#0e7490' },
  { id: 'latenight', name: 'Late Night', leadArtist: 'The Weeknd', q: 'the weeknd talwiinder late night', tint: '#312e81' },
  { id: 'romantic', name: 'Romantic', leadArtist: 'Arijit Singh', q: 'arijit singh vishal mishra romantic', tint: '#be123c' },
  { id: 'workout', name: 'Workout', leadArtist: 'Karan Aujla', q: 'karan aujla hanumankind workout', tint: '#c2410c' },
  { id: 'heartbreak', name: 'Heartbreak', leadArtist: 'Vishal Mishra', q: 'vishal mishra b praak sad songs', tint: '#334155' },
  { id: 'party', name: 'Party', leadArtist: 'Diljit Dosanjh', q: 'diljit dosanjh bad bunny party', tint: '#a21caf' },
  { id: 'focus', name: 'Focus', leadArtist: 'Hans Zimmer', q: 'hans zimmer instrumental focus', tint: '#0f766e' },
  { id: 'feelgood', name: 'Feel Good', leadArtist: 'Sabrina Carpenter', q: 'sabrina carpenter bruno mars feel good', tint: '#db2777' },
  { id: 'roadtrip', name: 'Road Trip', leadArtist: 'Coldplay', q: 'coldplay tame impala road trip', tint: '#2563eb' },
  { id: 'rainy', name: 'Rainy Day', leadArtist: 'Laufey', q: 'laufey frank ocean rainy jazz', tint: '#475569' },
  { id: 'confidence', name: 'Confidence', leadArtist: 'Kendrick Lamar', q: 'kendrick lamar travis scott confidence', tint: '#991b1b' },
  { id: 'energy', name: 'High Energy', leadArtist: 'Fred again..', q: 'fred again fisher calvin harris club', tint: '#ea580c' },
  { id: 'throwback', name: 'Throwbacks', leadArtist: 'Bruno Mars', q: '2000s 2010s pop bollywood classics', tint: '#7c3aed' },
  { id: 'sleep', name: 'Soft & Calm', leadArtist: 'SZA', q: 'sza daniel caesar soft acoustic', tint: '#1e3a8a' },
];

// Exact Apple Music Search Browse Tiles — now WITH Movies, Web Series, Gaming, Anime, DJ Mixes & authentic Afrobeats!
export const SEARCH_CATEGORIES = [
  { id: 'pop', name: 'Pop', leadArtist: 'Sabrina Carpenter', tint: '#ec4899', q: 'sabrina carpenter chappell roan tate mcrae bruno mars' },
  { id: 'bollywood', name: 'Bollywood', leadArtist: 'Arijit Singh', tint: '#9333ea', q: 'arijit singh vishal mishra bollywood hits' },
  { id: 'punjabi', name: 'Punjabi', leadArtist: 'Karan Aujla', tint: '#7c3aed', q: 'karan aujla diljit dosanjh talwiinder' },
  { id: 'movies', name: 'Movies & Scores', leadArtist: 'Hans Zimmer', tint: '#1d4ed8', q: 'hans zimmer dune interstellar oppenheimer soundtrack', isMovieCat: true },
  { id: 'webseries', name: 'Web Series & OSTs', leadArtist: 'The Weeknd', tint: '#b91c1c', q: 'arcane stranger things peaky blinders mirzapur soundtrack', isMovieCat: true },
  { id: 'gaming', name: 'Gaming', leadArtist: 'Travis Scott', tint: '#059669', q: 'cyberpunk 2077 doom valorant arcane league of legends soundtrack', isMovieCat: true },
  { id: 'afrobeats', name: 'Afrobeats', leadArtist: 'Burna Boy', tint: '#16a34a', artists: ['Burna Boy', 'Rema', 'Wizkid', 'Tyla', 'Asake', 'Ayra Starr', 'Tems', 'Davido'] },
  { id: 'hiphop', name: 'Hip-Hop', leadArtist: 'Kendrick Lamar', tint: '#ea580c', q: 'kendrick lamar tyler the creator travis scott drake' },
  { id: 'rnb', name: 'R&B', leadArtist: 'SZA', tint: '#4f46e5', q: 'sza frank ocean teddy swims brent faiyaz' },
  { id: 'latin', name: 'Latin', leadArtist: 'Bad Bunny', tint: '#dc2626', q: 'bad bunny feid rauw alejandro karol g' },
  { id: 'djmix', name: 'DJ Mixes', leadArtist: 'Fred again..', tint: '#0284c7', q: 'fred again peggy gou fisher calvin harris anyma' },
  { id: 'indian-indie', name: 'Indian Independent', leadArtist: 'Seedhe Maut', tint: '#0d9488', q: 'seedhe maut anuv jain aditya rikhari krsna' },
  { id: 'kpop', name: 'K-Pop', leadArtist: 'Jennie', tint: '#c026d3', q: 'jennie bts stray kids newjeans' },
  { id: 'jpop', name: 'J-Pop & Anime', leadArtist: 'Fujii Kaze', tint: '#db2777', q: 'fujii kaze yoasobi vaundy ado anime' },
  { id: 'tamil', name: 'New Tamil', leadArtist: 'Anirudh Ravichander', tint: '#6d28d9', q: 'sai abhyankkar anirudh ravichander 2025 2026' },
  { id: 'charts', name: 'Charts', leadArtist: 'Bruno Mars', tint: '#65a30d', q: 'top hits 2026 global' },
  { id: 'spatial', name: 'Spatial Audio', leadArtist: 'Daft Punk', tint: '#e11d48', q: 'the weeknd daft punk tame impala' },
  { id: 'jazz', name: 'Jazz', leadArtist: 'Laufey', tint: '#b45309', q: 'laufey modern jazz soul' },
  { id: 'metal', name: 'Metal & Punk', leadArtist: 'Linkin Park', tint: '#27272a', q: 'linkin park green day bring me the horizon' },
  { id: 'sing', name: 'Sing', leadArtist: 'Shreya Ghoshal', tint: '#f43f5e', q: 'best vocal hits arijit shreya sabrina' },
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
