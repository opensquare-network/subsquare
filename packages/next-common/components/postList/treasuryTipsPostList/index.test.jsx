import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { useContextApi } from "next-common/context/api";
import { useChainSettings } from "next-common/context/chain";
import { NewTipButtonExtra } from "./index";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/context/chain", () => ({ useChainSettings: vi.fn() }));
vi.mock("next-common/components/pagination/index.js", () => ({
  default: () => null,
}));
vi.mock("../../listTitleBar", () => ({ default: () => null }));
vi.mock("next-common/components/emptyList", () => ({ default: () => null }));
vi.mock("../styled", () => ({ ListWrapper: "div" }));
vi.mock("./postItem", () => ({ default: () => null }));
vi.mock("next-common/components/treasury/tip/newTipButton", () => ({
  default: () => "New Tip",
}));

it.each([
  [true, false, false, "New Tip"],
  [false, false, false, ""],
  [true, true, false, ""],
  [true, false, true, ""],
])(
  "checks Tips availability (%s), archived status (%s) and hidden actions (%s)",
  (available, archived, hideActionButtons, expected) => {
    useChainSettings.mockReturnValue({
      hideActionButtons,
      modules: { treasury: { tips: { archived } } },
    });
    useContextApi.mockReturnValue(
      available ? { query: { tips: { tips: vi.fn() } } } : null,
    );
    expect(renderToStaticMarkup(<NewTipButtonExtra />)).toBe(expected);
  },
);
