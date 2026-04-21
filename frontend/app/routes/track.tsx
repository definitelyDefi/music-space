import type {Route} from "./+types/home";
import {Recommendations} from "~/routes/recommendations";

export function meta({location}: Route.MetaArgs) {
  const q = new URLSearchParams(location.search).get("q") || "";
  const title = q ? `${q} — Track Recommendations | Music Space` : "Track Recommendations | Music Space";
  return [
    {title},
    {name: "description", content: q ? `Discover music similar to ${q} on Music Space.` : "Track recommendations on Music Space."},
  ];
}

export default function TrackRoute() {
  return <Recommendations />;
}
