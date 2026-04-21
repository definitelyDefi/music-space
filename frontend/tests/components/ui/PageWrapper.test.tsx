import {render, screen} from "@testing-library/react";
import {describe, it, expect} from "vitest";
import PageWrapper from "~/components/ui/PageWrapper";

describe("PageWrapper", () => {
  it("renders children", () => {
    render(<PageWrapper><span>hello</span></PageWrapper>);
    expect(screen.getByText("hello")).toBeInTheDocument();
  });
});
