import {render, screen, fireEvent} from "@testing-library/react";
import {describe, it, expect, vi} from "vitest";
import SpotifyConnectModal from "~/components/ui/SpotifyConnectModal";

describe("SpotifyConnectModal", () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    onConnect: vi.fn(),
  };

  it("renders when open", () => {
    render(<SpotifyConnectModal {...defaultProps} />);
    expect(screen.getByText("Connect Spotify")).toBeInTheDocument();
  });

  it("shows feature list", () => {
    render(<SpotifyConnectModal {...defaultProps} />);
    expect(screen.getByText(/Save tracks to your Liked Songs/)).toBeInTheDocument();
    expect(screen.getByText(/Add tracks to your playlists/)).toBeInTheDocument();
    expect(screen.getByText(/View your top artists/)).toBeInTheDocument();
  });

  it("shows privacy note", () => {
    const {container} = render(<SpotifyConnectModal {...defaultProps} />);
    expect(container.textContent).toMatch(/store your Spotify data/i);
  });

  it("calls onConnect when Connect button clicked", () => {
    const onConnect = vi.fn();
    render(<SpotifyConnectModal {...defaultProps} onConnect={onConnect} />);
    fireEvent.click(screen.getByText("Connect with Spotify"));
    expect(onConnect).toHaveBeenCalledOnce();
  });

  it("calls onClose when Not now clicked", () => {
    const onClose = vi.fn();
    render(<SpotifyConnectModal {...defaultProps} onClose={onClose} />);
    fireEvent.click(screen.getByText("Not now"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does not render when closed", () => {
    render(<SpotifyConnectModal {...defaultProps} isOpen={false} />);
    expect(screen.queryByText("Connect Spotify")).not.toBeInTheDocument();
  });
});
