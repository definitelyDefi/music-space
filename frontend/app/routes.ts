import {type RouteConfig, index, route} from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("recommendations", "routes/recommendations.tsx"),
  // backward-compat aliases so old links still work
  route("track", "routes/track.tsx"),
  route("artist", "routes/artist.tsx"),

  route("super", "routes/super.tsx"),
  route("feeling-lucky", "routes/feelinglucky.tsx"),
  route("history", "routes/history.tsx"),
  route("about", "routes/about.tsx"),
  route("radio", "routes/radio.tsx"),
  route("charts", "routes/charts.tsx"),
  route("callback", "routes/callback.tsx"),
  route("library", "routes/library.tsx"),
  route("playlist/:id", "routes/playlist.tsx"),
  route("stats", "routes/stats.tsx"),
] satisfies RouteConfig;
