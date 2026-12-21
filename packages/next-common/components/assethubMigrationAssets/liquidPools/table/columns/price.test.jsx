// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { expect, it, vi } from "vitest";
import { colPrice, PriceDirectionProvider } from "./price";

vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));

it("preserves the price magnitude when switching direction across token precisions", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  const token1 = { decimals: 10, symbol: "A" };
  const token2 = { decimals: 6, symbol: "B" };
  function render(reserves) {
    act(() =>
      root.render(
        <PriceDirectionProvider>
          {colPrice.name}
          <section>{colPrice.render({ token1, token2, reserves })}</section>
        </PriceDirectionProvider>,
      ),
    );
  }
  const price = () => container.querySelector("section").textContent;
  try {
    render([10n ** 10n, 10n ** 11n]);
    expect(price()).toBe("1 A ≈ 100000 B");
    act(() => container.querySelector("button").click());
    expect(price()).toBe("1 B ≈ 0.00001 A");
    render([10n, 0n]);
    expect(price()).toBe("-");
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
