// Rezo Studio — Curated Modern Catalog (Recent Artists, Real Mood Artist Photos, Languages, Genres)

export const COUNTRIES = [
  { code: 'in', name: 'India', flag: '🇮🇳', defaultLang: 'hindi', query: 'trending hindi songs 2026', albumQuery: 'new bollywood movie album 2025 2026', playlistQuery: 'trending india 2026' },
  { code: 'us', name: 'United States', flag: '🇺🇸', defaultLang: 'english', query: 'new pop hits 2025 2026', albumQuery: 'new pop album 2025 2026', playlistQuery: 'top pop hits 2026' },
  { code: 'gb', name: 'United Kingdom', flag: '🇬🇧', defaultLang: 'english', query: 'uk pop chart hits 2025 2026', albumQuery: 'uk new albums 2025 2026', playlistQuery: 'uk hits 2026' },
  { code: 'kr', name: 'South Korea', flag: '🇰🇷', defaultLang: 'korean', query: 'new kpop hits 2025 2026', albumQuery: 'kpop album 2025 2026', playlistQuery: 'kpop trending 2026' },
  { code: 'jp', name: 'Japan', flag: '🇯🇵', defaultLang: 'japanese', query: 'jpop hits 2025 2026 vaundy fujii kaze', albumQuery: 'jpop album 2025', playlistQuery: 'jpop hits' },
  { code: 'es', name: 'Spain & Latin', flag: '🇪🇸', defaultLang: 'spanish', query: 'latin hits 2025 2026 bad bunny feid', albumQuery: 'latin album 2025', playlistQuery: 'latin hits 2026' },
  { code: 'br', name: 'Brazil', flag: '🇧🇷', defaultLang: 'portuguese', query: 'brazilian funk pop 2025', albumQuery: 'brazil hits 2025', playlistQuery: 'brazil funk' },
  { code: 'ng', name: 'Nigeria', flag: '🇳🇬', defaultLang: 'english', query: 'afrobeats hits 2025 2026 asake burna', albumQuery: 'afrobeats album 2025', playlistQuery: 'afrobeats 2026' },
  { code: 'fr', name: 'France', flag: '🇫🇷', defaultLang: 'french', query: 'french pop hits 2025', albumQuery: 'french album 2025', playlistQuery: 'french hits' },
  { code: 'ca', name: 'Canada', flag: '🇨🇦', defaultLang: 'english', query: 'tate mcrae the weeknd new songs 2025', albumQuery: 'the weeknd hurry up tomorrow', playlistQuery: 'canadian pop 2026' },
  { code: 'de', name: 'Germany', flag: '🇩🇪', defaultLang: 'english', query: 'electronic dance pop 2025 2026', albumQuery: 'dance pop 2025', playlistQuery: 'club hits 2026' },
  { code: 'au', name: 'Australia', flag: '🇦🇺', defaultLang: 'english', query: 'dom dolla tame impala indie 2025', albumQuery: 'indie pop 2025', playlistQuery: 'indie pop 2026' },
];

export const LANGUAGES = [
  { id: 'all', label: 'For You', q: 'trending songs 2026' },
  { id: 'hindi', label: 'Hindi', q: 'new hindi songs 2025 2026' },
  { id: 'punjabi', label: 'Punjabi', q: 'latest punjabi songs 2025 2026 karan aujla talwiinder' },
  { id: 'english', label: 'English', q: 'new pop hits 2025 2026 sabrina chappell' },
  { id: 'tamil', label: 'Tamil', q: 'new tamil hits 2025 2026 sai abhyankkar anirudh' },
  { id: 'telugu', label: 'Telugu', q: 'new telugu hits 2025 2026' },
  { id: 'korean', label: 'K-Pop', q: 'new kpop 2025 2026 rose jennie stray kids' },
  { id: 'japanese', label: 'J-Pop', q: 'jpop 2025 fujii kaze vaundy ado' },
  { id: 'spanish', label: 'Spanish', q: 'bad bunny feid rauw alejandro 2025' },
  { id: 'malayalam', label: 'Malayalam', q: 'new malayalam hits 2025 sushin shyam' },
  { id: 'bengali', label: 'Bengali', q: 'new bengali songs 2025' },
];

// Each Mood uses the REAL original photograph of its signature artist (NO AI images, NO plain solid-color cards!)
export const MOODS = [
  { id: 'chill', name: 'Chill', sub: 'Soft acoustic & warm grooves', q: 'anuv jain aditya rikhari chill songs', leadArtist: 'Aditya Rikhari' },
  { id: 'latenight', name: 'Late Night', sub: 'After-hours neon & midnight synth', q: 'the weeknd talwiinder late night drive', leadArtist: 'The Weeknd' },
  { id: 'romantic', name: 'Romantic', sub: 'Modern love songs & slow dances', q: 'vishal mishra faheem abdullah romantic 2025', leadArtist: 'Vishal Mishra' },
  { id: 'workout', name: 'Workout', sub: 'Heavy bass & gym adrenaline', q: 'hanumankind travis scott karan aujla workout', leadArtist: 'Hanumankind' },
  { id: 'heartbreak', name: 'Heartbreak', sub: 'Raw vocals & deep lyrics', q: 'gracie abrams b praak sad songs', leadArtist: 'Gracie Abrams' },
  { id: 'party', name: 'Party', sub: 'Loud anthems & dance floors', q: 'charli xcx diljit dosanjh party hits', leadArtist: 'Charli xcx' },
  { id: 'focus', name: 'Focus', sub: 'Clean beats & deep flow', q: 'fred again lofi instrumental study', leadArtist: 'Fred again..' },
  { id: 'feelgood', name: 'Feel Good', sub: 'Bright pop & instant energy', q: 'sabrina carpenter benson boone feel good', leadArtist: 'Sabrina Carpenter' },
];

// Categories with REAL signature artist photos instead of flat CSS gradients
export const CATEGORIES = [
  { id: 'pop', name: 'Pop', group: 'genre', q: 'sabrina carpenter chappell roan tate mcrae pop', leadArtist: 'Chappell Roan' },
  { id: 'hindi', name: 'Hindi New Wave', group: 'genre', q: 'hindi movie songs 2025 2026', leadArtist: 'Arijit Singh' },
  { id: 'punjabi', name: 'Punjabi', group: 'genre', q: 'karan aujla talwiinder diljit dosanjh', leadArtist: 'Karan Aujla' },
  { id: 'dhh', name: 'Desi Hip-Hop', group: 'genre', q: 'seedhe maut krsna hanumankind', leadArtist: 'Seedhe Maut' },
  { id: 'hiphop', name: 'Hip-Hop / Rap', group: 'genre', q: 'kendrick lamar tyler the creator doechii', leadArtist: 'Kendrick Lamar' },
  { id: 'rnb', name: 'R&B / Soul', group: 'genre', q: 'sza teddy swims brent faiyaz rnb', leadArtist: 'SZA' },
  { id: 'kpop', name: 'K-Pop', group: 'genre', q: 'rose jennie aespa newjeans', leadArtist: 'ROSÉ' },
  { id: 'jpop', name: 'J-Pop & Anime', group: 'genre', q: 'fujii kaze vaundy ado yoasobi', leadArtist: 'Fujii Kaze' },
  { id: 'tamil', name: 'Tamil Hits', group: 'genre', q: 'sai abhyankkar anirudh ravichander tamil', leadArtist: 'Anirudh Ravichander' },
  { id: 'telugu', name: 'Telugu Hits', group: 'genre', q: 'thaman s devi sri prasad telugu 2025', leadArtist: 'Thaman S' },
  { id: 'latin', name: 'Latin & Urbano', group: 'genre', q: 'bad bunny feid rauw alejandro', leadArtist: 'Bad Bunny' },
  { id: 'afrobeats', name: 'Afrobeats', group: 'genre', q: 'asake rema tyla burna boy', leadArtist: 'Tyla' },
  { id: 'edm', name: 'Electronic & Club', group: 'genre', q: 'fred again dom dolla peggy gou', leadArtist: 'Peggy Gou' },
  { id: 'indie', name: 'Indie & Alt', group: 'genre', q: 'aditya rikhari sombr role model indie', leadArtist: 'Anuv Jain' },
  { id: 'movies', name: 'New Movie Albums', group: 'genre', q: 'new bollywood movie soundtrack 2025 2026', leadArtist: 'Shashwat Sachdev' },
  { id: 'rock', name: 'Rock & Alt Pop', group: 'genre', q: 'lola young fontaines dc arctic monkeys', leadArtist: 'Lola Young' },
  // Niche & Underground
  { id: 'lofi', name: 'Lo-Fi & Soft', group: 'niche', q: 'hindi english lofi chill 2025', leadArtist: 'Talwiinder' },
  { id: 'phonk', name: 'Phonk & Drift', group: 'niche', q: 'brazilian phonk 2025', leadArtist: 'Tommy Richman' },
  { id: 'citypop', name: 'Dream & Synth Pop', group: 'niche', q: 'synth pop midnight 2025', leadArtist: 'The Marías' },
  { id: 'jazz', name: 'Soul & Jazz', group: 'niche', q: 'laufey modern jazz soul', leadArtist: 'Laufey' },
  // Moods
  ...MOODS.map((m) => ({ id: `mood-${m.id}`, name: m.name, group: 'mood', q: m.q, leadArtist: m.leadArtist })),
];

// Curated RECENT / BREAKOUT Hit Artists (NO dated 2016 picks!)
export const ARTIST_GROUPS = [
  {
    id: 'pop',
    title: 'New & Trending Pop Artists',
    subtitle: 'Today’s breakout voices & current chart leaders',
    artists: [
      'Sabrina Carpenter',
      'Chappell Roan',
      'Tate McRae',
      'Gracie Abrams',
      'Benson Boone',
      'Teddy Swims',
      'Charli xcx',
      'Lola Young',
    ],
  },
  {
    id: 'hindi',
    title: 'New Wave Hindi Artists',
    subtitle: 'Fresh soundtracks, viral singles & indie stars',
    artists: [
      'Vishal Mishra',
      'Aditya Rikhari',
      'Anuv Jain',
      'Faheem Abdullah',
      'Shashwat Sachdev',
      'Jasleen Royal',
      'Sachin-Jigar',
      'Arijit Singh',
    ],
  },
  {
    id: 'punjabi',
    title: 'Punjabi & Desi Wave',
    subtitle: 'Global hits from Punjab & beyond',
    artists: [
      'Karan Aujla',
      'Talwiinder',
      'Diljit Dosanjh',
      'Arjan Dhillon',
      'Shubh',
      'AP Dhillon',
    ],
  },
  {
    id: 'global',
    title: 'K-Pop, J-Pop & Latin Now',
    subtitle: 'Leading international releases',
    artists: [
      'ROSÉ',
      'Jennie',
      'Bad Bunny',
      'Feid',
      'Fujii Kaze',
      'Vaundy',
      'Tyla',
    ],
  },
  {
    id: 'hiphop',
    title: 'Hip-Hop & South Indian Stars',
    subtitle: 'Newest waves across rap, Tamil & Malayalam',
    artists: [
      'Doechii',
      'Kendrick Lamar',
      'Tyler, The Creator',
      'Seedhe Maut',
      'Hanumankind',
      'Sai Abhyankkar',
      'Anirudh Ravichander',
    ],
  },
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
