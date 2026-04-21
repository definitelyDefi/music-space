import {renderHook, act} from "@testing-library/react";
import {render, screen} from "@testing-library/react";
import {describe, it, expect} from "vitest";
import React from "react";
import {SettingsProvider, useSettings} from "~/context/SettingsContext";

function wrapper({children}: {children: React.ReactNode}) {
  return <SettingsProvider>{children}</SettingsProvider>;
}

function renderSettings() {
  return renderHook(() => useSettings(), {wrapper});
}

describe("SettingsContext", () => {
  it("has correct defaults", () => {
    const {result} = renderSettings();
    expect(result.current.shuffle).toBe(false);
    expect(result.current.includeOriginal).toBe(true);
    expect(result.current.depth).toBe(1);
    expect(result.current.newReleasesOnly).toBe(false);
    expect(result.current.decade).toBe(null);
    expect(result.current.undergroundOnly).toBe(false);
    expect(result.current.isOpen).toBe(false);
  });

  it("setShuffle updates shuffle", () => {
    const {result} = renderSettings();
    act(() => result.current.setShuffle(true));
    expect(result.current.shuffle).toBe(true);
  });

  it("setDepth updates depth", () => {
    const {result} = renderSettings();
    act(() => result.current.setDepth(3));
    expect(result.current.depth).toBe(3);
  });

  it("setDecade updates decade", () => {
    const {result} = renderSettings();
    act(() => result.current.setDecade("1990"));
    expect(result.current.decade).toBe("1990");
  });

  it("setNewReleasesOnly updates newReleasesOnly", () => {
    const {result} = renderSettings();
    act(() => result.current.setNewReleasesOnly(true));
    expect(result.current.newReleasesOnly).toBe(true);
  });

  it("setUndergroundOnly updates undergroundOnly", () => {
    const {result} = renderSettings();
    act(() => result.current.setUndergroundOnly(true));
    expect(result.current.undergroundOnly).toBe(true);
  });

  it("setIncludeOriginal updates includeOriginal", () => {
    const {result} = renderSettings();
    act(() => result.current.setIncludeOriginal(false));
    expect(result.current.includeOriginal).toBe(false);
  });

  it("openSettings / closeSettings toggle isOpen", () => {
    const {result} = renderSettings();
    act(() => result.current.openSettings());
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.closeSettings());
    expect(result.current.isOpen).toBe(false);
  });

  it("persists settings to localStorage", () => {
    const {result} = renderSettings();
    act(() => result.current.setShuffle(true));
    const stored = JSON.parse(localStorage.getItem("musicspace_settings")!);
    expect(stored.shuffle).toBe(true);
  });

  it("loads settings from localStorage on mount", () => {
    localStorage.setItem("musicspace_settings", JSON.stringify({
      shuffle: true, depth: 2, includeOriginal: false,
      newReleasesOnly: true, decade: "1980", undergroundOnly: true,
    }));
    const {result} = renderSettings();
    act(() => {}); // flush useEffect
    expect(result.current.shuffle).toBe(true);
    expect(result.current.depth).toBe(2);
  });

  it("throws when used outside provider", () => {
    expect(() => {
      renderHook(() => useSettings());
    }).toThrow("useSettings must be used inside SettingsProvider");
  });
});
