# Rezo — Music (APK-Ready)

Clean, fast, zero-login music app combining **Spotify Home**, **Apple Music New**, **YouTube Music Library**, **The Dot Above**, **Handcrafted Motion Posters**, **Glowing Synced Lyrics with English Translation**, and **Poster Swipe Gestures**.

## Highlights
- **Pure Black / White / System Default** theme via the **three-dots (`⋮`) menu** at top right (zero fake background orbs).
- **Moods & Categories with real original artist photography** — no AI images, no plain solid-color cards.
- **Zero duplicate songs** across Trending, Charts, and Fresh Releases (deduplicated by normalized title + artist and track ID).
- **Album / Playlist-first navigation** — clicking a song card or chart row opens its Album or Playlist page; tap the `▶` button to play immediately.
- **Fresh 2024–2026 artists** (Sabrina Carpenter, Chappell Roan, Tate McRae, Gracie Abrams, Benson Boone, Teddy Swims, Vishal Mishra, Aditya Rikhari, Anuv Jain, Faheem Abdullah, Karan Aujla, Talwiinder, Diljit Dosanjh, ROSÉ, Jennie, Bad Bunny, Fujii Kaze, Doechii, Seedhe Maut, Hanumankind, Sai Abhyankkar & more), **New Movie Albums**, and **Updated Playlists**.
- **Listener-taste recommendations** (`Because You Played…`) computed locally from your own likes & history.
- **Full-length 320kbps AAC playback** (no 30-second previews).
- **Glowing Synced Lyrics + subtle English translation** (`A→EN` toggles `Original` → `Orig+EN` → `EN Only`; tap the subtle `EN` chip on any line for a single-line translation).
- **Swipe Gestures on Poster / Artwork**: swipe `← / →` to skip songs, swipe `↑ / ↓` for live volume control.
- **Works both locally AND standalone** inside GitHub Pages / Android APK.

## Run Locally
```bash
node server.mjs
```
Open **http://localhost:4173**.

## Build Installable Android APK via GitHub Actions
1. Unzip `rezo-studio-apk-ready.zip` and push the folder (including `.github/workflows/build-apk.yml`) to a new GitHub repository (`main` branch).
2. Open the **Actions** tab on GitHub — the **Build Android APK** workflow runs automatically.
3. When it finishes (green checkmark), download the **`rezo-android-apk`** artifact (`app-debug.apk`) and install it on your phone!
4. Alternatively, deploy the folder to Vercel/Netlify/GitHub Pages and package with **https://www.pwabuilder.com**.
