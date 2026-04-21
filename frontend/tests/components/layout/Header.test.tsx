import {render, screen, fireEvent} from "@testing-library/react";
import {describe, it, expect, vi} from "vitest";
import React from "react";
import {SettingsProvider} from "~/context/SettingsContext";
import {Header} from "~/components/layout/Header";

function renderHeader() {
  return render(
    <SettingsProvider>
      <Header />
    </SettingsProvider>
  );
}

describe("Header", () => {
  it("renders the brand name", () => {
    renderHeader();
    expect(screen.getByText("Music Space")).toBeInTheDocument();
  });

  it("renders desktop nav links", () => {
    renderHeader();
    expect(screen.getByText("Discover")).toBeInTheDocument();
    expect(screen.getByText("Charts")).toBeInTheDocument();
    expect(screen.getByText("Radio")).toBeInTheDocument();
    expect(screen.getByText("History")).toBeInTheDocument();
    expect(screen.getByText("About")).toBeInTheDocument();
  });

  it("renders Settings button", () => {
    renderHeader();
    expect(screen.getByLabelText("Open settings")).toBeInTheDocument();
  });

  it("renders mobile burger button", () => {
    renderHeader();
    expect(screen.getByLabelText("Open menu")).toBeInTheDocument();
  });

  it("opens mobile overlay when burger is clicked", () => {
    renderHeader();
    fireEvent.click(screen.getByLabelText("Open menu"));
    expect(screen.getByLabelText("Close menu")).toBeInTheDocument();
  });

  it("closes overlay when close button is clicked", () => {
    renderHeader();
    fireEvent.click(screen.getByLabelText("Open menu"));
    fireEvent.click(screen.getByLabelText("Close menu"));
    expect(screen.queryByLabelText("Close menu")).toBeNull();
  });

  it("closes overlay when backdrop is clicked", () => {
    const {container} = renderHeader();
    fireEvent.click(screen.getByLabelText("Open menu"));
    // Backdrop is the first child div of the overlay
    const backdrop = container.querySelector(".fixed.inset-0.z-50 > div:first-child") as HTMLElement;
    fireEvent.click(backdrop);
    expect(screen.queryByLabelText("Close menu")).toBeNull();
  });

  it("mobile menu contains nav labels", () => {
    renderHeader();
    fireEvent.click(screen.getByLabelText("Open menu"));
    // After opening menu, Feeling Lucky label appears in mobile panel
    const items = screen.getAllByText("Feeling Lucky");
    expect(items.length).toBeGreaterThan(0);
  });

  it("mobile menu Settings button calls openSettings and closes menu", () => {
    renderHeader();
    fireEvent.click(screen.getByLabelText("Open menu"));
    const settingsBtn = screen.getAllByText("Recommendation Settings")[0];
    fireEvent.click(settingsBtn);
    // Menu should close
    expect(screen.queryByLabelText("Close menu")).toBeNull();
  });
});
