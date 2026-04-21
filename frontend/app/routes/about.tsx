import type {Route} from "./+types/home";
import PageWrapper from "~/components/ui/PageWrapper";

export function meta({}: Route.MetaArgs) {
  return [
    {title: "About | Music Space"},
    {name: "description", content: "Music Space is an experimental music discovery app combining Spotify, Deezer, and Last.fm into one real-time recommendation experience."},
    {property: "og:title", content: "About | Music Space"},
    {property: "og:description", content: "Learn about Music Space — a real-time music recommendation app built with Spotify, Deezer, and Last.fm."},
  ];
}

const DATA_SOURCES = [
  {name: "Spotify", color: "text-green-400", border: "border-green-500/20", bg: "bg-green-500/[0.05]", description: "Artist top tracks, related artists, metadata, and album art."},
  {name: "Last.fm", color: "text-red-400", border: "border-red-500/20", bg: "bg-red-500/[0.05]", description: "Similar artists, similar tracks, and scrobble-based tags."},
  {name: "Deezer", color: "text-blue-400", border: "border-blue-500/20", bg: "bg-blue-500/[0.05]", description: "Artist top tracks, related artists, and 30-second previews."},
  {name: "Discogs", color: "text-yellow-400", border: "border-yellow-500/20", bg: "bg-yellow-500/[0.05]", description: "Release year, genre, style tags, label, and cover art."},
];

const HOW_IT_WORKS = [
  {step: "01", title: "You search", body: "Enter a track (e.g. Radiohead – Creep) or an artist name."},
  {step: "02", title: "We fan out", body: "Spotify, Last.fm, and Deezer are queried in parallel for similar artists and tracks."},
  {step: "03", title: "We enrich", body: "Each track is enriched via Discogs for year, genre, and cover. Spotify and Deezer fill in previews and platform links."},
  {step: "04", title: "You discover", body: "Results stream to your screen one by one as they finish enriching — no waiting for the full batch."},
];

export default function About() {
  return (
    <PageWrapper>
      <div className="mb-10">
        <h1 className="text-2xl sm:text-3xl font-bold text-white mb-3">
          About <span className="text-green-400">Music Space</span>
        </h1>
        <p className="text-gray-400 leading-relaxed max-w-2xl">
          A real-time music discovery engine that cross-references Spotify, Last.fm, Deezer, and Discogs
          to surface recommendations that none of them surface alone.
        </p>
      </div>

      <section className="mb-10">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-widest mb-5">How it works</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {HOW_IT_WORKS.map(({step, title, body}) => (
            <div key={step} className="flex gap-4 p-4 rounded-xl border border-white/[0.06] bg-white/[0.02]">
              <span className="text-[11px] font-mono text-green-500/60 mt-0.5 flex-shrink-0 w-6">{step}</span>
              <div>
                <p className="text-sm font-medium text-white mb-1">{title}</p>
                <p className="text-xs text-gray-500 leading-relaxed">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-widest mb-5">Data sources</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {DATA_SOURCES.map(({name, color, border, bg, description}) => (
            <div key={name} className={`p-4 rounded-xl border ${border} ${bg}`}>
              <p className={`text-sm font-semibold ${color} mb-1`}>{name}</p>
              <p className="text-xs text-gray-500 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-widest mb-5">Tech stack</h2>
        <div className="flex flex-wrap gap-2">
          {["FastAPI", "Python", "React", "React Router v7", "Tailwind CSS", "Server-Sent Events", "httpx", "Vite"].map((t) => (
            <span key={t} className="text-xs px-2.5 py-1 rounded-full border border-white/[0.08] text-gray-400 bg-white/[0.03]">
              {t}
            </span>
          ))}
        </div>
        <p className="text-xs text-gray-600 mt-3">
          The backend streams enriched tracks via SSE so the first results appear within seconds, not after the full batch is ready.
        </p>
      </section>

      <section className="p-5 rounded-xl border border-white/[0.07] bg-white/[0.02]">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-widest mb-4">Developer</h2>
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center flex-shrink-0">
            <span className="text-green-400 text-sm font-bold">DB</span>
          </div>
          <div>
            <p className="text-sm font-medium text-white mb-1">Denys Bilyi</p>
            <p className="text-xs text-gray-500 leading-relaxed mb-3">
              Full-stack developer based in the Netherlands. Built Music Space to scratch my own itch —
              I wanted music discovery that shows its work instead of hiding behind a black-box algorithm.
            </p>
            <div className="flex flex-wrap gap-2">
              <a href="https://github.com/denisbeliy" target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border border-white/[0.08] text-gray-300 hover:text-white hover:border-white/20 bg-white/[0.03] hover:bg-white/[0.06] transition-all">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
                </svg>
                GitHub
              </a>
              <a href="https://buymeacoffee.com/denisbeliy" target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border border-yellow-500/20 text-yellow-400 hover:text-yellow-300 hover:border-yellow-500/40 bg-yellow-500/[0.05] hover:bg-yellow-500/[0.10] transition-all">
                ☕ Buy me a coffee
              </a>
            </div>
          </div>
        </div>
      </section>
    </PageWrapper>
  );
}
