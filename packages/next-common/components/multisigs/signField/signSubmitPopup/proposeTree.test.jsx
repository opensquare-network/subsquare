// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProposeTree from "./proposeTree";

let root, result, current;
vi.mock("next-common/utils/hooks/useCallFromHex", () => ({
  default: (hex) => ({ call: current?.[hex] ?? null, isLoading: false }),
}));
vi.mock("next-common/components/proposal/callTree", () => ({
  default: () => null,
}));
function show(hex) {
  act(() =>
    root.render(
      <ProposeTree
        callHex={hex}
        setValue={(value) => {
          result = value;
        }}
      />,
    ),
  );
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  result = undefined;
  current = {};
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("marks an invalid decoded call as invalid and never hands it to submission", () => {
  show("0xbad");
  expect(result).toEqual({ isValid: false, data: null });
  current["0xbad"] = { toHex: () => "0xbad" };
  show("0xbad");
  expect(result).toEqual({ isValid: true, data: current["0xbad"] });
});

it("clears the previous call when the stored call hex changes or disappears", () => {
  current.a = { toHex: () => "a" };
  show("a");
  expect(result.isValid).toBe(true);
  show("b");
  expect(result).toEqual({ isValid: false, data: null });
  show("");
  expect(result).toEqual({ isValid: false, data: null });
});
