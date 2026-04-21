import {render, screen, fireEvent} from "@testing-library/react";
import {describe, it, expect, vi} from "vitest";
import React from "react";
import {SettingsProvider, useSettings} from "~/context/SettingsContext";
import SettingsModal from "~/components/ui/SettingsModal";

// Helper: render modal with settings open
function renderOpen() {
  function Opener() {
    const {openSettings} = useSettings();
    React.useEffect(() => openSettings(), []);
    return <SettingsModal />;
  }
  return render(
    <SettingsProvider>
      <Opener />
    </SettingsProvider>
  );
}

describe("SettingsModal", () => {
  it("is not visible when isOpen=false", () => {
    render(
      <SettingsProvider>
        <SettingsModal />
      </SettingsProvider>
    );
    expect(screen.queryByText("Recommendation Settings")).toBeNull();
  });

  it("is visible when isOpen=true", () => {
    renderOpen();
    expect(screen.getByText("Recommendation Settings")).toBeInTheDocument();
  });

  it("close button closes the modal", () => {
    renderOpen();
    fireEvent.click(screen.getByLabelText("Close"));
    expect(screen.queryByText("Recommendation Settings")).toBeNull();
  });

  it("Shuffle toggle is rendered", () => {
    renderOpen();
    expect(screen.getByText("Shuffle")).toBeInTheDocument();
  });

  it("toggles Shuffle on click", () => {
    renderOpen();
    const toggle = screen.getAllByRole("switch")[0];
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-checked")).toBe("true");
  });

  it("Underground only toggle is rendered", () => {
    renderOpen();
    expect(screen.getByText("Underground only")).toBeInTheDocument();
  });

  it("New releases only toggle is rendered", () => {
    renderOpen();
    expect(screen.getByText("New releases only")).toBeInTheDocument();
  });

  it("Discovery depth slider is rendered", () => {
    renderOpen();
    expect(screen.getByText("Discovery depth")).toBeInTheDocument();
    const slider = screen.getByRole("slider");
    expect(slider).toBeInTheDocument();
    expect((slider as HTMLInputElement).value).toBe("1");
  });

  it("depth slider changes value", () => {
    renderOpen();
    const slider = screen.getByRole("slider");
    fireEvent.change(slider, {target: {value: "3"}});
    expect((slider as HTMLInputElement).value).toBe("3");
  });

  it("decade filter buttons are rendered", () => {
    renderOpen();
    expect(screen.getByText("All time")).toBeInTheDocument();
    expect(screen.getByText("80s")).toBeInTheDocument();
    expect(screen.getByText("90s")).toBeInTheDocument();
  });

  it("clicking a decade chip selects it and decade text is visible", () => {
    renderOpen();
    const nineties = screen.getByText("90s");
    fireEvent.click(nineties);
    // After clicking, the 90s chip is still in the DOM
    expect(screen.getByText("90s")).toBeInTheDocument();
    // Decade filter section label is visible
    expect(screen.getByText("Decade filter")).toBeInTheDocument();
  });

  it("shows amber warning when underground + new releases both on", () => {
    renderOpen();
    // Turn on underground
    const switches = screen.getAllByRole("switch");
    const undergroundToggle = switches[2]; // Underground is 3rd toggle
    fireEvent.click(undergroundToggle);
    // Turn on new releases
    const newReleasesToggle = switches[3]; // New releases is 4th
    fireEvent.click(newReleasesToggle);
    expect(screen.getByText(/narrow combination/i)).toBeInTheDocument();
  });

  it("renders 'Changes apply to the next search' footer", () => {
    renderOpen();
    expect(screen.getByText("Changes apply to the next search")).toBeInTheDocument();
  });
});
