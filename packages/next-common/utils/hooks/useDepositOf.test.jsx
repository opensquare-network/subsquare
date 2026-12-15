// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";
import useDepositOf from "./useDepositOf";

vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: vi.fn(),
  useConditionalContextApiError: vi.fn(),
}));

let root, container, depositOf;
function Deposit({ index, update }) {
  return JSON.stringify(useDepositOf(index, update));
}
async function render(index, update = 0) {
  await act(async () => root.render(<Deposit index={index} update={update} />));
  return JSON.parse(container.textContent);
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  depositOf = vi.fn();
  useConditionalContextApi.mockReturnValue({
    query: { democracy: { depositOf } },
  });
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  [["Alice", "Alice"], 0],
  [0, ["Alice", "Alice"]],
])("reads the deposit tuple in either runtime order", async (a, b) => {
  depositOf.mockResolvedValue({ toJSON: () => [a, b] });
  expect(await render(0)).toEqual({
    seconds: ["Alice", "Alice"],
    depositRequired: 0,
    loading: false,
    unavailable: false,
  });
  expect(depositOf).toHaveBeenCalledWith(0);
});

it("ignores a late response after switching proposal IDs", async () => {
  const old = Promise.withResolvers();
  depositOf
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce({ toJSON: () => [["Bob"], 12] });
  expect(await render(1)).toEqual({ loading: true });
  expect((await render(2)).seconds).toEqual(["Bob"]);
  await act(async () => old.resolve({ toJSON: () => [["Alice"], 10] }));
  expect(JSON.parse(container.textContent).seconds).toEqual(["Bob"]);
});

it("clears a previous deposit when a refresh fails or the record disappears", async () => {
  depositOf
    .mockResolvedValueOnce({ toJSON: () => [["Bob"], 12] })
    .mockResolvedValueOnce({ toJSON: () => null })
    .mockRejectedValueOnce(new Error("offline"));
  expect((await render(1)).seconds).toEqual(["Bob"]);
  expect(await render(1, 1)).toEqual({ unavailable: true, loading: false });
  expect(await render(1, 2)).toEqual({ unavailable: true, loading: false });
});

it("never reads live deposits when a historical block is unavailable", async () => {
  useConditionalContextApiError.mockReturnValue(
    new Error("no historical block"),
  );
  expect(await render(0)).toEqual({ unavailable: true, loading: false });
  expect(depositOf).not.toHaveBeenCalled();
});
