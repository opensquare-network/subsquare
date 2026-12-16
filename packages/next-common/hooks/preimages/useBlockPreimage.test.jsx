// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";
import queryPreimageAtBlock from "./query";
import useBlockPreimage from "./useBlockPreimage";

vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: vi.fn(),
  useConditionalContextApiError: vi.fn(),
}));
vi.mock("./query", () => ({ default: vi.fn() }));
let root, result;
function Probe({ hash, len }) {
  result = useBlockPreimage(hash, len);
  return null;
}
async function render(api, hash = "0xab", len) {
  useConditionalContextApi.mockReturnValue(api);
  await act(async () => root.render(<Probe hash={hash} len={len} />));
  return result;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
it("keeps a repeated hash scoped to its selected historical runtime", async () => {
  const old = Promise.withResolvers();
  const decode = vi.fn();
  const api = { registry: { createType: decode } };
  queryPreimageAtBlock
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce("raw");
  expect((await render(api)).isLoading).toBe(true);
  const current = { registry: { createType: () => "new" } };
  expect((await render(current)).preimage).toBe("new");
  await act(async () => old.resolve("stale"));
  expect(decode).not.toHaveBeenCalled();
  expect(result.preimage).toBe("new");
  expect((await render(null)).preimage).toBeNull();
});
it("uses a known length directly and clears the decoded proposal when storage fails", async () => {
  const preimageFor = vi
    .fn()
    .mockResolvedValueOnce({
      isSome: true,
      unwrap: () => ({ toHex: () => "0x1234" }),
    })
    .mockRejectedValueOnce(new Error("offline"));
  const api = {
    query: { preimage: { preimageFor } },
    registry: { createType: () => "call" },
  };
  expect(await render(api, "0xab", 2)).toEqual({
    preimage: "call",
    hex: "0x1234",
    isLoading: false,
  });
  expect(preimageFor).toHaveBeenCalledWith(["0xab", 2]);
  expect(await render(api, "0xab", 3)).toMatchObject({
    preimage: null,
    isLoading: false,
  });
  expect(queryPreimageAtBlock).not.toHaveBeenCalled();
});
it("ends loading on a missing historical API", async () => {
  useConditionalContextApiError.mockReturnValue(new Error("missing block"));
  expect(await render(null)).toMatchObject({
    preimage: null,
    isLoading: false,
  });
  expect(queryPreimageAtBlock).not.toHaveBeenCalled();
});
