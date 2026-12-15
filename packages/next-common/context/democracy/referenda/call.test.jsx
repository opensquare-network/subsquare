// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useOnchainData } from "next-common/context/post";
import {
  useConditionalContextApi,
  useConditionalContextApiError,
} from "next-common/context/migration/conditionalApi";
import getCallByPreimageHash from "next-common/services/preimages/call";
import CallProvider from "./call";
import useReferendumCall from "next-common/hooks/democracy/referendum/useReferendumCall";

vi.mock("next-common/context/post", () => ({ useOnchainData: vi.fn() }));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: vi.fn(),
  useConditionalContextApiError: vi.fn(),
}));
vi.mock("next-common/services/preimages/call", () => ({ default: vi.fn() }));
vi.mock("next-common/context/call/raw", () => ({
  default: ({ call, isLoading }) =>
    isLoading ? "loading" : call ?? "unavailable",
}));

let root, container;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
async function render(api, data) {
  useOnchainData.mockReturnValue(data);
  useConditionalContextApi.mockReturnValue(api);
  await act(async () => root.render(<CallProvider />));
  return container.textContent;
}

it("decodes inline bytes against the selected block and drops stale calls when the runtime changes", async () => {
  const createType = vi.fn().mockReturnValue({
    hash: "0x01",
    section: "system",
    method: "remark",
    args: [],
    callIndex: new Uint8Array([0, 1]),
  });
  useConditionalContextApi.mockReturnValue({ registry: { createType } });
  let decoded;
  function Probe({ proposal }) {
    decoded = useReferendumCall({}, { proposal });
    return null;
  }
  const inline = { inline: "0x0001" };
  await act(async () => root.render(<Probe proposal={inline} />));
  expect(createType).toHaveBeenCalledWith("Proposal", "0x0001");
  expect(decoded).toMatchObject({
    hash: "0x01",
    call: { section: "system", method: "remark" },
  });
  useConditionalContextApi.mockReturnValue(null);
  await act(async () => root.render(<Probe proposal={inline} />));
  expect(decoded.call).toBeUndefined();
  expect(decoded.hash).toBeUndefined();
  await act(async () =>
    root.render(<Probe proposal={{ lookup: { hash: "0x02" } }} />),
  );
  expect(decoded.hash).toBe("0x02");
});

it.each([
  { preImage: { hash: "0x12" } },
  { preimage: { hash: "0x12" } },
  { meta: { proposalHash: "0x12" } },
  { proposalHash: "0x12" },
  { hash: { lookup: { hash: "0x12" } } },
  { hash: { legacy: { hash: "0x12" } } },
])("resolves a preimage for %j", async (data) => {
  const api = {};
  getCallByPreimageHash.mockResolvedValue("call");
  expect(await render(api, data)).toBe("call");
  expect(getCallByPreimageHash).toHaveBeenCalledWith(api, "0x12");
});

it("keeps a reused hash scoped to its block and ignores old responses", async () => {
  const data = { hash: "0xab" };
  const old = Promise.withResolvers();
  getCallByPreimageHash
    .mockResolvedValueOnce("first")
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce("last");
  expect(await render({}, data)).toBe("first");
  expect(await render({}, data)).toBe("loading");
  expect(await render({}, data)).toBe("last");
  await act(async () => old.resolve("stale"));
  expect(container.textContent).toBe("last");
});

it("ends loading when the historical API or preimage is unavailable", async () => {
  const data = { hash: "0x12" };
  expect(await render(undefined, {})).toBe("unavailable");
  useConditionalContextApiError.mockReturnValueOnce(new Error("Missing block"));
  expect(await render(null, data)).toBe("unavailable");
  expect(getCallByPreimageHash).not.toHaveBeenCalled();
  getCallByPreimageHash.mockRejectedValueOnce(new Error("Offline"));
  expect(await render({}, data)).toBe("unavailable");
});
