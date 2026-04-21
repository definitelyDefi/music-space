import {render, screen, fireEvent} from "@testing-library/react";
import {describe, it, expect, vi} from "vitest";
import SpotifyPickerModal, {type PickerItem} from "~/components/ui/SpotifyPickerModal";

const ITEMS: PickerItem[] = [
  {id: "1", name: "Radiohead", image: undefined, subtitle: "art rock, alternative", q: "Radiohead", qType: "artist"},
  {id: "2", name: "Portishead", image: undefined, subtitle: "trip hop", q: "Portishead", qType: "artist"},
];

describe("SpotifyPickerModal", () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    title: "Pick an artist",
    items: ITEMS,
    loading: false,
    onSelect: vi.fn(),
  };

  it("renders title", () => {
    render(<SpotifyPickerModal {...defaultProps} />);
    expect(screen.getByText("Pick an artist")).toBeInTheDocument();
  });

  it("renders all items", () => {
    render(<SpotifyPickerModal {...defaultProps} />);
    expect(screen.getByText("Radiohead")).toBeInTheDocument();
    expect(screen.getByText("Portishead")).toBeInTheDocument();
  });

  it("shows subtitles", () => {
    render(<SpotifyPickerModal {...defaultProps} />);
    expect(screen.getByText("art rock, alternative")).toBeInTheDocument();
  });

  it("calls onSelect and onClose when item clicked", () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(<SpotifyPickerModal {...defaultProps} onSelect={onSelect} onClose={onClose} />);
    fireEvent.click(screen.getByText("Radiohead"));
    expect(onSelect).toHaveBeenCalledWith(ITEMS[0]);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("shows loading spinner when loading", () => {
    const {container} = render(<SpotifyPickerModal {...defaultProps} loading={true} items={[]} />);
    expect(container.querySelector(".animate-spin")).not.toBeNull();
  });

  it("shows empty state when no items", () => {
    render(<SpotifyPickerModal {...defaultProps} items={[]} />);
    expect(screen.getByText("Nothing found")).toBeInTheDocument();
  });

  it("calls onClose when close button clicked", () => {
    const onClose = vi.fn();
    render(<SpotifyPickerModal {...defaultProps} onClose={onClose} />);
    fireEvent.click(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does not render when closed", () => {
    render(<SpotifyPickerModal {...defaultProps} isOpen={false} />);
    expect(screen.queryByText("Pick an artist")).not.toBeInTheDocument();
  });

  it("renders list layout", () => {
    render(<SpotifyPickerModal {...defaultProps} layout="list" />);
    expect(screen.getByText("Radiohead")).toBeInTheDocument();
  });
});
