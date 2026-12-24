// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { subStorageRpc } from "./common/subStorageRpc";
import useOnChainReferendum from "./referenda/useOnChainReferendum";
import usePreimageLength from "./usePreimageLength";

vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/utils/constants", () => ({}));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("./common/subStorageRpc", () => ({ subStorageRpc: vi.fn() }));

const hash = `0x${"ab".repeat(32)}`;
const other = `0x${"cd".repeat(32)}`;
const option = (value) => ({
  isNone: value == null,
  unwrap: () => value,
  unwrapOr: (fallback) => value ?? fallback,
});
const status = (len) => option({ value: { len } });

function storage(name, initial) {
  const query = vi.fn().mockResolvedValue(initial);
  query.key = (key) => `${name}:${key}`;
  return query;
}

let root, api, result;
function Probe({ useInput, value }) {
  result = useInput(value);
  return null;
}
async function render(useInput, value) {
  await act(async () =>
    root.render(<Probe useInput={useInput} value={value} />),
  );
}
function publish(key, value) {
  const subscription = subStorageRpc.mock.calls.find((call) => call[2] === key);
  if (subscription) act(() => subscription[3](value));
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = {
    rpc: {},
    query: {
      preimage: { requestStatusFor: storage("current", status(23)) },
      referenda: {
        referendumInfoFor: storage("info", option({ isOngoing: true })),
      },
    },
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("drops the old length while editing a hash and ignores late updates", async () => {
  await render(usePreimageLength, hash);
  publish(`current:${hash}`, status(23));
  expect(result).toBe("23");
  await render(usePreimageLength, "0xab");
  expect(result).toBeUndefined();
  await render(usePreimageLength, other);
  expect(result).toBeUndefined();
  publish(`current:${other}`, status(42));
  publish(`current:${hash}`, status(23));
  expect(result).toBe("42");
  expect(subStorageRpc).toHaveBeenCalledTimes(2);
});

it("preserves legacy status priority and follows fallback and removal", async () => {
  api.query.preimage.statusFor = storage("old", status(7));
  await render(usePreimageLength, hash);
  publish(`current:${hash}`, status(23));
  expect(result).toBeUndefined();
  publish(`old:${hash}`, status(7));
  expect(result).toBe("7");
  publish(`old:${hash}`, option());
  expect(result).toBe("23");
  publish(`current:${hash}`, option());
  expect(result).toBeUndefined();
});

it("follows the optional length when a preimage becomes requested", async () => {
  await render(usePreimageLength, hash);
  const request = (len) => option({ value: { maybeLen: option(len) } });
  publish(`current:${hash}`, status(23));
  expect(result).toBe("23");
  publish(`current:${hash}`, request(23));
  expect(result).toBe("23");
  publish(`current:${hash}`, request());
  expect(result).toBeUndefined();
});

it("updates the warning for the same referendum and isolates edited indices", async () => {
  await render(useOnChainReferendum, "0");
  publish("info:0", option({ isOngoing: true }));
  expect(result.referendumInfo.isOngoing).toBe(true);
  publish("info:0", option({ isOngoing: false }));
  expect(result.referendumInfo.isOngoing).toBe(false);
  await render(useOnChainReferendum, "1");
  publish("info:0", option({ isOngoing: true }));
  expect(result).toEqual({
    referendumInfo: null,
    isLoading: true,
    isLoaded: false,
  });
  publish("info:1", option());
  expect(result).toEqual({
    referendumInfo: null,
    isLoading: false,
    isLoaded: true,
  });
  await render(useOnChainReferendum, "");
  expect(result).toEqual({
    referendumInfo: null,
    isLoading: false,
    isLoaded: false,
  });
  expect(subStorageRpc).toHaveBeenCalledTimes(2);
});
