import {render, screen} from "@testing-library/react";
import {describe, it, expect} from "vitest";
import Loader from "~/components/ui/Loader";

describe("Loader", () => {
  it("renders without message", () => {
    render(<Loader />);
    expect(document.querySelector(".animate-spin")).not.toBeNull();
  });

  it("renders with a custom message", () => {
    render(<Loader message="Loading tracks…" />);
    expect(screen.getByText("Loading tracks…")).toBeInTheDocument();
  });
});
