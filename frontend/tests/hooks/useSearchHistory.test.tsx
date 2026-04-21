import {renderHook, act} from "@testing-library/react";
import {describe, it, expect} from "vitest";
import useSearchHistory from "~/hooks/useSearchHistory";

describe("useSearchHistory", () => {
  it("starts with empty history", () => {
    const {result} = renderHook(() => useSearchHistory());
    expect(result.current.history).toEqual([]);
  });

  it("addSearch adds a term", () => {
    const {result} = renderHook(() => useSearchHistory());
    act(() => result.current.addSearch("radiohead"));
    expect(result.current.history[0].term).toBe("radiohead");
  });

  it("addSearch ignores blank/whitespace terms", () => {
    const {result} = renderHook(() => useSearchHistory());
    act(() => result.current.addSearch("   "));
    expect(result.current.history).toHaveLength(0);
  });

  it("addSearch trims whitespace", () => {
    const {result} = renderHook(() => useSearchHistory());
    act(() => result.current.addSearch("  pink floyd  "));
    expect(result.current.history[0].term).toBe("pink floyd");
  });

  it("addSearch deduplicates — same term moves to front", () => {
    const {result} = renderHook(() => useSearchHistory());
    act(() => {
      result.current.addSearch("radiohead");
      result.current.addSearch("nirvana");
      result.current.addSearch("radiohead");
    });
    expect(result.current.history[0].term).toBe("radiohead");
    expect(result.current.history).toHaveLength(2);
  });

  it("clearHistory empties the list", () => {
    const {result} = renderHook(() => useSearchHistory());
    act(() => {
      result.current.addSearch("radiohead");
      result.current.clearHistory();
    });
    expect(result.current.history).toHaveLength(0);
  });

  it("clearHistory removes localStorage key", () => {
    const {result} = renderHook(() => useSearchHistory());
    act(() => {
      result.current.addSearch("test");
      result.current.clearHistory();
    });
    expect(localStorage.getItem("search_history")).toBeNull();
  });

  it("persists to localStorage on add", () => {
    const {result} = renderHook(() => useSearchHistory());
    act(() => result.current.addSearch("daft punk"));
    const stored = JSON.parse(localStorage.getItem("search_history")!);
    expect(stored[0].term).toBe("daft punk");
  });

  it("loads from localStorage on mount", () => {
    localStorage.setItem(
      "search_history",
      JSON.stringify([{term: "loaded", timestamp: 1000}])
    );
    const {result} = renderHook(() => useSearchHistory());
    act(() => {});
    expect(result.current.history[0].term).toBe("loaded");
  });

  it("handles corrupted localStorage gracefully", () => {
    localStorage.setItem("search_history", "not-valid-json}}}");
    expect(() => {
      const {result} = renderHook(() => useSearchHistory());
      act(() => {});
    }).not.toThrow();
  });

  it("limits history to 20 items", () => {
    const {result} = renderHook(() => useSearchHistory());
    act(() => {
      for (let i = 0; i < 25; i++) {
        result.current.addSearch(`artist-${i}`);
      }
    });
    expect(result.current.history).toHaveLength(20);
  });
});
