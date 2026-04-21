import {render, screen, fireEvent, act} from "@testing-library/react";
import {describe, it, expect, vi, beforeEach} from "vitest";
import React from "react";
import {AudioProvider} from "~/context/AudioContext";
import Charts from "~/routes/charts";

let lastSource: any = null;

beforeEach(() => {
  lastSource = null;
  (global as any).EventSource = class {
    url: string;
    onmessage: ((e: {data: string}) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;
    _closed = false;
    constructor(url: string) {
      this.url = url;
      lastSource = this;
    }
    close() { this._closed = true; }
  };
});

function renderCharts() {
  return render(
    <AudioProvider>
      <Charts />
    </AudioProvider>
  );
}

describe("Charts", () => {
  it("renders tab buttons", () => {
    renderCharts();
    expect(screen.getByText("Global Top")).toBeInTheDocument();
    expect(screen.getByText("By Genre")).toBeInTheDocument();
    expect(screen.getByText("By Country")).toBeInTheDocument();
  });

  it("shows skeleton loaders while loading", () => {
    renderCharts();
    const skeletons = document.querySelectorAll(".animate-pulse");
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it("switches to genre tab and shows genre chips", () => {
    renderCharts();
    fireEvent.click(screen.getByText("By Genre"));
    expect(screen.getByText("rock")).toBeInTheDocument();
    expect(screen.getByText("pop")).toBeInTheDocument();
  });

  it("switches to country tab and shows country chips", () => {
    renderCharts();
    fireEvent.click(screen.getByText("By Country"));
    expect(screen.getByText(/USA/)).toBeInTheDocument();
  });

  it("renders track when SSE message arrives", async () => {
    renderCharts();
    await act(async () => {
      lastSource?.onmessage?.({data: JSON.stringify({track: {title: "Blinding Lights", artist: "The Weeknd", rank: 1}})});
    });
    expect(screen.getByText("Blinding Lights")).toBeInTheDocument();
  });

  it("stops loading on [DONE]", async () => {
    renderCharts();
    await act(async () => {
      lastSource?.onmessage?.({data: "[DONE]"});
    });
    expect(document.querySelectorAll(".animate-pulse")).toHaveLength(0);
  });

  it("shows error message on SSE error", async () => {
    renderCharts();
    await act(async () => {
      lastSource?.onerror?.(new Event("error"));
    });
    expect(screen.getByText(/could not load charts/i)).toBeInTheDocument();
  });

  it("retry button triggers a new fetch", async () => {
    renderCharts();
    await act(async () => {
      lastSource?.onerror?.(new Event("error"));
    });
    const retryBtn = screen.getByText("Retry");
    const prevSource = lastSource;
    await act(async () => {
      fireEvent.click(retryBtn);
    });
    expect(lastSource).not.toBe(prevSource);
  });

  it("switching genre chip resets tracks and starts new fetch", async () => {
    renderCharts();
    fireEvent.click(screen.getByText("By Genre"));
    const prevSource = lastSource;
    await act(async () => {
      fireEvent.click(screen.getByText("jazz"));
    });
    expect(lastSource).not.toBe(prevSource);
    expect(lastSource!.url).toContain("jazz");
  });
});
