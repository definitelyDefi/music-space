import {renderHook, act} from "@testing-library/react";
import {describe, it, expect, vi} from "vitest";
import React from "react";
import {AudioProvider, useAudioContext} from "~/context/AudioContext";

function wrapper({children}: {children: React.ReactNode}) {
  return <AudioProvider>{children}</AudioProvider>;
}

describe("AudioContext", () => {
  it("provides register, unregister, requestPlay functions", () => {
    const {result} = renderHook(() => useAudioContext(), {wrapper});
    expect(typeof result.current.register).toBe("function");
    expect(typeof result.current.unregister).toBe("function");
    expect(typeof result.current.requestPlay).toBe("function");
  });

  it("calls stop on the previously playing source when a new one requests play", () => {
    const {result} = renderHook(() => useAudioContext(), {wrapper});
    const stop1 = vi.fn();
    const stop2 = vi.fn();

    act(() => {
      result.current.register("src1", stop1);
      result.current.register("src2", stop2);
      result.current.requestPlay("src1");
    });

    act(() => {
      result.current.requestPlay("src2");
    });

    expect(stop1).toHaveBeenCalledOnce();
    expect(stop2).not.toHaveBeenCalled();
  });

  it("does not call stop if the same source requests play again", () => {
    const {result} = renderHook(() => useAudioContext(), {wrapper});
    const stop1 = vi.fn();

    act(() => {
      result.current.register("src1", stop1);
      result.current.requestPlay("src1");
      result.current.requestPlay("src1");
    });

    expect(stop1).not.toHaveBeenCalled();
  });

  it("clears playing ref on unregister so next requestPlay does not try to stop old src", () => {
    const {result} = renderHook(() => useAudioContext(), {wrapper});
    const stop1 = vi.fn();
    const stop2 = vi.fn();

    act(() => {
      result.current.register("src1", stop1);
      result.current.register("src2", stop2);
      result.current.requestPlay("src1");
      result.current.unregister("src1");
      result.current.requestPlay("src2");
    });

    expect(stop1).not.toHaveBeenCalled();
  });

  it("useAudioContext returns default no-op context outside provider", () => {
    const {result} = renderHook(() => useAudioContext());
    expect(() => result.current.register("x", () => {})).not.toThrow();
    expect(() => result.current.unregister("x")).not.toThrow();
    expect(() => result.current.requestPlay("x")).not.toThrow();
  });
});
