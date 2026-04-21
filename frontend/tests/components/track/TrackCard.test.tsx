import {render, screen, fireEvent} from "@testing-library/react";
import {describe, it, expect} from "vitest";
import React from "react";
import {AudioProvider} from "~/context/AudioContext";
import TrackCard from "~/components/track/TrackCard";

const minTrack = {title: "Creep", artist: "Radiohead"};
const fullTrack = {
  title: "Creep",
  artist: "Radiohead",
  cover_url: "https://example.com/cover.jpg",
  spotify_url: "https://open.spotify.com/track/abc",
  deezer_url: "https://www.deezer.com/track/123",
  lastfm_url: "https://www.last.fm/music/Radiohead/_/Creep",
  preview_url: "https://example.com/preview.mp3",
  genre: ["rock"],
  style: ["grunge"],
  year: "1992",
  label: ["Parlophone"],
};

function renderCard(track = minTrack) {
  return render(
    <AudioProvider>
      <TrackCard track={track} />
    </AudioProvider>
  );
}

describe("TrackCard", () => {
  it("renders title and artist", () => {
    renderCard();
    expect(screen.getByText("Creep")).toBeInTheDocument();
    expect(screen.getByText("Radiohead")).toBeInTheDocument();
  });

  it("renders Spotify link when provided", () => {
    renderCard(fullTrack);
    expect(screen.getByText("Spotify")).toBeInTheDocument();
  });

  it("renders Deezer link when provided", () => {
    renderCard(fullTrack);
    expect(screen.getByText("Deezer")).toBeInTheDocument();
  });

  it("renders Last.fm link when provided", () => {
    renderCard(fullTrack);
    expect(screen.getByText("Last.fm")).toBeInTheDocument();
  });

  it("renders Apple Music link", () => {
    renderCard(fullTrack);
    expect(screen.getByText("Apple Music")).toBeInTheDocument();
  });

  it("does not render platform links when URLs are absent", () => {
    renderCard(minTrack);
    expect(screen.queryByText("Spotify")).toBeNull();
    expect(screen.queryByText("Deezer")).toBeNull();
  });

  it("renders genre tag as badge", () => {
    renderCard(fullTrack);
    expect(screen.getByText("rock")).toBeInTheDocument();
  });

  it("renders year", () => {
    renderCard(fullTrack);
    expect(screen.getByText(/1992/)).toBeInTheDocument();
  });

  it("renders share button with title", () => {
    renderCard(fullTrack);
    expect(screen.getByTitle("Share")).toBeInTheDocument();
  });

  it("clicking share button opens ShareCard", () => {
    renderCard(fullTrack);
    fireEvent.click(screen.getByTitle("Share"));
    // ShareCard should open showing share-related content
    expect(document.querySelector("[role='dialog'], .fixed.inset-0")).not.toBeNull();
  });

  it("renders More like this link", () => {
    renderCard(fullTrack);
    expect(screen.getAllByText("More like this").length).toBeGreaterThan(0);
  });

  it("cover_url renders an img tag", () => {
    const {container} = renderCard(fullTrack);
    expect(container.querySelector("img")).not.toBeNull();
  });
});
