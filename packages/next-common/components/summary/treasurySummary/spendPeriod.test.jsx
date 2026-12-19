// @vitest-environment jsdom
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import SpendPeriod from "./spendPeriod";
import SpendPeriodCountDown from "./spendPeriodCountDown";
import InlineCountDown from "../polkadotTreasurySummary/treasuryStatus/spendPeriodCountdown";

let blockTime;
vi.mock("react-redux", () => ({ useSelector: () => blockTime }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("next-common/components/icons/fieldLoading", () => ({
  default: () => "loading",
}));
vi.mock("../countDown", () => ({ default: ({ percent }) => `${percent}%` }));
vi.mock("next-common/components/_CountDown", () => ({ default: () => null }));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ content }) => content,
}));
vi.mock("next-common/utils", () => ({
  toPercentage: (value, decimals) => Number((value * 100).toFixed(decimals)),
}));

function render(element, ms = 6000) {
  blockTime = ms;
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(element);
  return container;
}

it("formats remaining and total blocks in both treasury layouts", () => {
  const summary = {
    periodBlocks: 345600,
    elapsedBlocks: 151157,
    remainingBlocks: 194443,
  };
  const stacked = render(<SpendPeriod summary={summary} />);
  expect(
    [...stacked.querySelectorAll("span")].map((s) => s.textContent),
  ).toEqual(["13", "d", "12", "hrs"]);
  expect(stacked.querySelector("div").textContent).toBe("/ 24 d");
  const inline = render(<SpendPeriod summary={summary} inline />);
  expect([...inline.children].map((s) => s.textContent)).toEqual([
    "13d 12hrs",
    "/ 24d",
  ]);
  expect(render(<SpendPeriodCountDown summary={summary} />).textContent).toBe(
    "43%",
  );
  expect(render(<InlineCountDown summary={summary} />).textContent).toBe(
    "43.74%",
  );
});

it("updates durations for the same blocks and keeps zero progress at rollover", () => {
  const summary = { periodBlocks: 10, elapsedBlocks: 0, remainingBlocks: 10 };
  const time = <SpendPeriod summary={summary} inline />;
  expect(render(time, 0).textContent).toBe("loading");
  expect(render(time, 6000).textContent).toBe("1min/ 1min");
  expect(render(time, 12000).textContent).toBe("2mins/ 2mins");
  expect(
    render(<SpendPeriodCountDown summary={summary} />, 0).textContent,
  ).toBe("0%");
  expect(render(<InlineCountDown summary={summary} />).textContent).toBe("0%");
});

it("does not show a percentage before the period is known", () => {
  expect(render(<SpendPeriod summary={{}} />).textContent).toBe("loading");
  expect(render(<SpendPeriodCountDown summary={{}} />).textContent).toBe("");
  expect(render(<InlineCountDown summary={{}} />).textContent).toBe("");
});
