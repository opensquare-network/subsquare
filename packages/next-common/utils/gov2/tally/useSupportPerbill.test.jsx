// @vitest-environment jsdom
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import useReferendaIssuance from "../../../hooks/referenda/useReferendaIssuance";
import useSupportPerbill from "./useSupportPerbill";

vi.mock("../../../hooks/referenda/useReferendaIssuance", () => ({
  default: vi.fn(),
}));

function Support({ tally }) {
  return useSupportPerbill(tally);
}

afterEach(() => vi.unstubAllGlobals());

it("renders support without a detail page during SSR", () => {
  useReferendaIssuance.mockReturnValue("400000000000000000000");
  expect(
    renderToStaticMarkup(
      <Support tally={{ support: "100000000000000000000" }} />,
    ),
  ).toBe("250000000");
  expect(renderToStaticMarkup(<Support />)).toBe("0");
});

it("commits current support on the first render after a tally or issuance change", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  const tally = { support: 3 };
  try {
    for (const [issuance, data, expected] of [
      [0, tally, "0"],
      [12, tally, "250000000"],
      [12, { support: 6 }, "500000000"],
      [undefined, tally, "0"],
    ]) {
      useReferendaIssuance.mockClear().mockReturnValue(issuance);
      await act(() => root.render(<Support tally={data} />));
      expect(container.textContent).toBe(expected);
      expect(useReferendaIssuance).toHaveBeenCalledTimes(1);
    }
  } finally {
    await act(() => root.unmount());
  }
});
