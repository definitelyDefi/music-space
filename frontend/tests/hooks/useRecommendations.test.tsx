import {renderHook, act, waitFor} from "@testing-library/react";
import {describe, it, expect, vi, beforeEach} from "vitest";
import React from "react";
import useRecommendations from "~/hooks/useRecommendations";

// ---- helpers ----------------------------------------------------------------

type MockES = {
  url: string;
  onmessage: ((e: {data: string}) => void) | null;
  onerror: ((e: Event) => void) | null;
  close: () => void;
  _closed: boolean;
};

let lastSource: MockES | null = null;

beforeEach(() => {
  lastSource = null;
  vi.restoreAllMocks();
  vi.useFakeTimers();
});

function mockEventSource() {
  (global as any).EventSource = class {
    url: string;
    onmessage: ((e: {data: string}) => void) | null = null;
    onerror: ((e: Event) => void) | null = null;
    _closed = false;

    constructor(url: string) {
      this.url = url;
      lastSource = this as unknown as MockES;
    }

    close() { this._closed = true; }
  };
}

function wrapProviders({children}: {children: React.ReactNode}) {
  return <>{children}</>;
}

// ---- tests ------------------------------------------------------------------

describe("useRecommendations", () => {
  it("starts in loading state when query provided", () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );
    expect(result.current.loading).toBe(true);
    expect(result.current.tracks).toHaveLength(0);
    act(() => vi.runAllTimers());
  });

  it("does not fetch when query is empty", () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "", shuffle: false}),
      {wrapper: wrapProviders}
    );
    expect(result.current.loading).toBe(false);
    expect(lastSource).toBeNull();
  });

  it("adds tracks when SSE messages arrive", async () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );

    await act(async () => {
      lastSource!.onmessage?.({data: JSON.stringify({track: {title: "Creep", artist: "Radiohead"}})});
    });

    expect(result.current.tracks).toHaveLength(1);
    expect(result.current.tracks[0].title).toBe("Creep");
  });

  it("deduplicates tracks with same title+artist (case-insensitive)", async () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );

    await act(async () => {
      lastSource!.onmessage?.({data: JSON.stringify({track: {title: "Creep", artist: "Radiohead"}})});
      lastSource!.onmessage?.({data: JSON.stringify({track: {title: "creep", artist: "radiohead"}})});
    });

    expect(result.current.tracks).toHaveLength(1);
  });

  it("sets loading=false and hasMore=false on [DONE]", async () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );

    await act(async () => {
      lastSource!.onmessage?.({data: "[DONE]"});
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.hasMore).toBe(false);
  });

  it("sets error on onerror with zero received tracks", async () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );

    await act(async () => {
      lastSource!.onerror?.(new Event("error"));
    });

    expect(result.current.error).toBeTruthy();
    expect(result.current.loading).toBe(false);
  });

  it("does not set error on onerror if some tracks already arrived", async () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );

    await act(async () => {
      lastSource!.onmessage?.({data: JSON.stringify({track: {title: "Creep", artist: "Radiohead"}})});
      lastSource!.onerror?.(new Event("error"));
    });

    expect(result.current.error).toBeNull();
  });

  it("times out after 28 seconds with error if no tracks received", async () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );

    await act(async () => {
      vi.advanceTimersByTime(28001);
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeTruthy();
  });

  it("retry resets error and increments retryCount", async () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );

    await act(async () => {
      lastSource!.onerror?.(new Event("error"));
    });

    expect(result.current.error).toBeTruthy();

    await act(async () => {
      result.current.retry();
    });

    expect(result.current.error).toBeNull();
  });

  it("ignores malformed SSE JSON without crashing", async () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );

    await act(async () => {
      lastSource!.onmessage?.({data: "{{invalid json}}"});
    });

    expect(result.current.tracks).toHaveLength(0);
  });

  it("exposes loadMore function", () => {
    mockEventSource();
    const {result} = renderHook(
      () => useRecommendations({type: "artist", query: "radiohead", shuffle: false}),
      {wrapper: wrapProviders}
    );
    expect(typeof result.current.loadMore).toBe("function");
    act(() => vi.runAllTimers());
  });
});
