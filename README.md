<div align="center">

<img src="frontend/public/favicon.ico" width="64" height="64" alt="Music Space logo" />

# Music Space

**Discover music you'll actually love.**  
Real-time recommendations powered by Spotify, Deezer & Last.fm — all in one place.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-music--space.nl-1DB954?style=for-the-badge&logo=spotify&logoColor=white)](https://music-space.nl)
[![React Router](https://img.shields.io/badge/React%20Router%20v7-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)](https://reactrouter.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS%20v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Spotify API](https://img.shields.io/badge/Spotify%20API-1DB954?style=for-the-badge&logo=spotify&logoColor=white)](https://developer.spotify.com)

</div>

---

## Screenshots

| Home | Recommendations |
|------|----------------|
| ![Home page](.github/assets/home.png) | ![Recommendations](.github/assets/recommendations.png) |

| Track | Settings |
|-------|---------|
| ![Track](.github/assets/track.png) | ![Settings](.github/assets/settings.png) |

---

## Features

### Discovery
- **Track & Artist Search** — type any song or artist and get streaming recommendations via SSE (results appear as they're found)
- **Super Mix** — blend two artists or tracks together to find music that sits at their intersection
- **Feeling Lucky** — pick a mood, genre, and language, hit roll, get a curated track
- **Charts** — top global tracks, genre charts, and country charts powered by Last.fm

### Personalization

- **Taste fingerprint** — on Spotify connect, your top 20 artists are used to build a profile that biases recommendations toward your genres
- **👍 / 👎 feedback** — like or dislike any track; liked tracks float up immediately and teach the engine your taste over time
- **Collaborative filtering** — a co-occurrence matrix tracks which artists you like together; the more you like two artists in the same session, the more they reinforce each other in future results
- **Anonymous → Spotify merge** — feedback given before signing in is preserved and attributed to your Spotify account when you connect
- **Works without an account** — personalization runs on a local UUID; sign in whenever you want and history carries over

### Spotify Integration
- **OAuth 2.0 PKCE** — secure login, no client secret in the browser, tokens auto-refresh
- **Liked Songs** — save and unsave tracks directly from recommendations
- **Playlists** — add tracks to existing playlists or create new ones inline
- **My Library** — browse all liked songs and playlists; discover similar public playlists based on your taste
- **My Stats** — top artists, top tracks, top genres, with 4-week / 6-month / all-time time ranges
- **Personalized Discovery** — pick from your top artists or top tracks as recommendation seeds; "Jump back in" from recently played

### More
- **Internet Radio** — explore live radio stations on an interactive map, filter by genre
- **Audio Previews** — 30-second Spotify previews with a global single-player (only one plays at a time)
- **Search History** — locally stored, persistent across sessions
- **Share** — share any track via a generated share card
- **Mobile-first** — fully responsive, bottom sheets on mobile, slide-out navigation

---

## Tech Stack

### Frontend (`/frontend`)
| | |
|---|---|
| Framework | [React Router v7](https://reactrouter.com) (SPA mode) |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Animation | Framer Motion |
| Build | Vite |
| Testing | Vitest + Testing Library |

### Backend (`/api`)

| | |
|---|---|
| Framework | [FastAPI](https://fastapi.tiangolo.com) |
| Language | Python 3.11+ |
| Transport | Server-Sent Events (SSE) for streaming results |
| Database | SQLite via aiosqlite (user profiles, signals, co-occurrence) |
| Caching | Redis (optional — graceful fallback if unavailable) |
| Image gen | Pillow (OG image) |
| Testing | pytest + respx |

### External APIs

- **[Spotify Web API](https://developer.spotify.com/documentation/web-api)** — search, recommendations, user library, playlists, top artists/tracks, recently played
- **[Deezer API](https://developers.deezer.com)** — track metadata, cover art, 30s previews
- **[Last.fm API](https://www.last.fm/api)** — similar artists/tracks, charts, genre data
- **[Discogs API](https://www.discogs.com/developers)** — release year, genre/style tags, label, cover art

---

## Getting Started

### Prerequisites
- Node.js 20+
- Python 3.11+
- Redis (for API caching)
- A [Spotify Developer app](https://developer.spotify.com/dashboard)

### 1. Clone

```bash
git clone https://github.com/yourusername/music-space.git
cd music-space
```

### 2. Install dependencies

```bash
make install
```

Or manually:

```bash
cd frontend && npm install
cd api && pip install -r requirements.txt
```

### 3. Configure environment

**`frontend/.env`**
```env
VITE_BACKEND_URL=/api
VITE_SITE_URL=http://localhost:5173
VITE_SPOTIFY_CLIENT_ID=your_spotify_client_id
```

**`api/.env`**
```env
SPOTIFY_CLIENT_ID=your_spotify_client_id
SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
LASTFM_API_KEY=your_lastfm_api_key
DISCOGS_USER_AGENT=YourAppName/1.0
REDIS_URL=redis://localhost:6379
MUSICSPACE_DB=api/musicspace.db   # optional, defaults to api/musicspace.db
```

### 4. Add Spotify redirect URI

In your [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), add:
```
http://localhost:5173/callback
```

### 5. Run

```bash
make dev
```

This starts both the FastAPI backend (`:8000`) and the Vite dev server (`:5173`) in parallel.

---

## Available Commands

```bash
make dev            # Run frontend + backend together
make api            # Run backend only
make frontend       # Run frontend only
make test           # Run all tests
make test-api       # Run Python tests
make test-frontend  # Run Vitest tests
make install        # Install all dependencies
```

---

## Project Structure

```
music-space/
├── api/
│   ├── db.py               # SQLite layer: user profiles, signals, co-occurrence, boost
│   ├── main.py
│   ├── endpoints/          # FastAPI route handlers
│   │   ├── recommendations.py   # SSE streaming recommendations (+ boost sort)
│   │   ├── user.py              # /user/profile, /user/signal, /user/boost, /user/merge
│   │   ├── charts.py
│   │   ├── feeling_lucky.py
│   │   └── token.py
│   ├── utils/              # Spotify, Deezer, Last.fm, Discogs clients + helpers
│   └── tests/
│
├── frontend/
│   ├── app/
│   │   ├── routes/         # One file per page (React Router v7)
│   │   ├── components/
│   │   │   ├── layout/     # Header, Footer
│   │   │   ├── track/      # TrackCard (with 👍/👎), ArtistCard, ArtistHeader
│   │   │   └── ui/         # Modals, AudioPreview, SearchInput, ...
│   │   ├── context/        # SpotifyAuth, Signal (feedback batching), Settings, Audio
│   │   ├── hooks/          # useRecommendations, useUserIdentity, useProfileSetup,
│   │   │                   # useSpotifyActions, useSSEStream, ...
│   │   └── types.ts
│   └── tests/
│
└── Makefile
```

---

## Environment Variables Reference

| Variable | Location | Description |
|----------|----------|-------------|
| `VITE_SPOTIFY_CLIENT_ID` | frontend/.env | Spotify app client ID |
| `VITE_SITE_URL` | frontend/.env | Public URL (for redirect URI + OG tags) |
| `VITE_BACKEND_URL` | frontend/.env | API base path (`/api` in prod, `http://localhost:8000` in dev) |
| `SPOTIFY_CLIENT_ID` | api/.env | Spotify client ID (for backend token exchange) |
| `SPOTIFY_CLIENT_SECRET` | api/.env | Spotify client secret |
| `LASTFM_API_KEY` | api/.env | Last.fm API key |
| `DISCOGS_USER_AGENT` | api/.env | Discogs API user-agent string |
| `REDIS_URL` | api/.env | Redis connection string (optional) |
| `MUSICSPACE_DB` | api/.env | SQLite DB path (optional, defaults to `api/musicspace.db`) |

---

## Contributing

Pull requests are welcome. For major changes, open an issue first to discuss what you'd like to change.

```bash
# Run tests before submitting
make test
```

---

## License

[MIT](LICENSE)

---

<div align="center">
  <sub>Built with ♪ by <a href="https://deficodes.nl">deficodes</a></sub>
</div>
