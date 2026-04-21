import {render, screen, fireEvent} from "@testing-library/react";
import {describe, it, expect, vi} from "vitest";
import React from "react";
import {SettingsProvider} from "~/context/SettingsContext";
import {AudioProvider} from "~/context/AudioContext";
import {HomePage} from "~/routes/home";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => ({pathname: "/", search: "", hash: "", state: null}),
    Link: ({children, to, className}: any) => <a href={to} className={className}>{children}</a>,
  };
});

function renderPage() {
  return render(
    <AudioProvider>
      <SettingsProvider>
        <HomePage />
      </SettingsProvider>
    </AudioProvider>
  );
}

describe("HomePage", () => {
  it("renders the brand heading", () => {
    renderPage();
    expect(screen.getByText("Music Space")).toBeInTheDocument();
  });

  it("renders all three tab buttons", () => {
    renderPage();
    expect(screen.getByText("By Track")).toBeInTheDocument();
    expect(screen.getByText("By Artist")).toBeInTheDocument();
    expect(screen.getByText("Super Mix")).toBeInTheDocument();
  });

  it("Discover button is disabled when input is empty", () => {
    renderPage();
    const btn = screen.getByText("Discover");
    expect(btn).toBeDisabled();
  });

  it("switching to By Artist tab shows artist hint", () => {
    renderPage();
    fireEvent.click(screen.getByText("By Artist"));
    expect(screen.getByText(/Radiohead/i)).toBeInTheDocument();
  });

  it("switching to Super Mix tab shows Mix button", () => {
    renderPage();
    fireEvent.click(screen.getByText("Super Mix"));
    expect(screen.getByText("Mix")).toBeInTheDocument();
  });

  it("Mix button is disabled when seeds are empty", () => {
    renderPage();
    fireEvent.click(screen.getByText("Super Mix"));
    expect(screen.getByText("Mix")).toBeDisabled();
  });

  it("renders powered-by subtitle", () => {
    renderPage();
    expect(screen.getByText(/Spotify/)).toBeInTheDocument();
  });
});
