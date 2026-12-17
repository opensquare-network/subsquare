// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePathname } from "next/navigation";
import { usePageProps } from "next-common/context/page";
import { useChainSettings } from "next-common/context/chain";
import { fetchProfileMultisigsData } from "next-common/services/multisig";
import ProfileMultisigsProvider, {
  useProfileMultisigsActiveContext,
  useProfileMultisigsDataContext,
} from "./profileMultisigsContext";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("next-common/context/page", () => ({ usePageProps: vi.fn() }));
vi.mock("next-common/context/chain", () => ({ useChainSettings: vi.fn() }));
vi.mock("next-common/utils/viewfuncs/isPolkadotAddress", () => ({
  isPolkadotAddress: (address) =>
    typeof address === "string" &&
    /^[A-HJ-NP-Za-km-z1-9]{46,49}$/.test(address),
}));
vi.mock("next-common/utils/mixedChainUtil", () => ({
  tryConvertToEvmAddress: (address) => address,
}));
vi.mock("next-common/services/multisig", () => ({
  fetchProfileMultisigsData: vi.fn(),
}));

const ADDRESS_A = "15oF4uVJwmo4TdGW7VfQxNLavjCXviqxT9S1MgbjMNHr6Sp5";
const ADDRESS_B = "14Gjs1TD93gnwEBfDMHoCgsuf1s2TVKUP6Z1qKmAZnZ8cW5q";

let root;
let active;
let summary;

function Probe() {
  active = useProfileMultisigsActiveContext();
  summary = useProfileMultisigsDataContext();
  return null;
}

async function show(pathname, address = ADDRESS_A, hasMultisig = true) {
  usePathname.mockReturnValue(pathname);
  usePageProps.mockReturnValue({ id: address });
  useChainSettings.mockReturnValue({ hasMultisig });
  await act(async () =>
    root.render(
      <ProfileMultisigsProvider address={address}>
        <Probe />
      </ProfileMultisigsProvider>,
    ),
  );
}

async function flush() {
  await act(async () => {});
}

function deferred() {
  return Promise.withResolvers();
}

const dataA = {
  summary: { badge: "2/3", signatories: ["s1", "s2", "s3"], threshold: 2 },
  activeCountAsMultisig: 5,
  activeCountAsSignatory: 4,
};
const dataB = {
  summary: { badge: "1/1", signatories: ["b1"], threshold: 1 },
  activeCountAsMultisig: 0,
  activeCountAsSignatory: 1,
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  fetchProfileMultisigsData.mockReset();
  fetchProfileMultisigsData.mockResolvedValue(dataA);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("does not query multisig data on a profile tab other than multisigs", async () => {
  await show(`/user/${ADDRESS_A}/identity`);
  await flush();

  expect(fetchProfileMultisigsData).not.toHaveBeenCalled();
  expect(active.activeCount).toBeNull();
  expect(active.activeCountAsMultisig).toBeNull();
  expect(active.activeCountAsSignatory).toBeNull();
  expect(summary.loading).toBe(false);
  expect(summary.data).toBeNull();
});

it("loads summary and both counts once the multisigs tab is active", async () => {
  const request = deferred();
  fetchProfileMultisigsData.mockReturnValue(request.promise);

  await show(`/user/${ADDRESS_A}/multisigs`);
  expect(fetchProfileMultisigsData).toHaveBeenCalledTimes(1);
  const [address, options] = fetchProfileMultisigsData.mock.calls[0];
  expect(address).toBe(ADDRESS_A);
  expect(options.signal).toBeInstanceOf(AbortSignal);
  expect(active.isActiveCountAsMultisigLoading).toBe(true);
  expect(summary.loading).toBe(true);

  request.resolve(dataA);
  await flush();

  expect(active.activeCountAsMultisig).toBe(5);
  expect(active.activeCountAsSignatory).toBe(4);
  expect(active.activeCount).toBe(9);
  expect(summary.data).toEqual(dataA.summary);
  expect(summary.loading).toBe(false);
});

it("keeps the loaded counts when leaving and re-entering the multisigs tab", async () => {
  await show(`/user/${ADDRESS_A}/multisigs`);
  await flush();
  expect(active.activeCount).toBe(9);

  await show(`/user/${ADDRESS_A}/identity`);
  expect(active.activeCount).toBe(9);
  expect(summary.loading).toBe(false);

  await show(`/user/${ADDRESS_A}/multisigs`);
  await flush();
  expect(fetchProfileMultisigsData).toHaveBeenCalledTimes(1);
  expect(active.activeCount).toBe(9);
});

it("drops a late response from the previous address", async () => {
  const oldRequest = deferred();
  const newRequest = deferred();
  fetchProfileMultisigsData.mockImplementation((address) =>
    address === ADDRESS_A ? oldRequest.promise : newRequest.promise,
  );

  await show(`/user/${ADDRESS_A}/multisigs`, ADDRESS_A);
  await show(`/user/${ADDRESS_B}/multisigs`, ADDRESS_B);

  expect(fetchProfileMultisigsData).toHaveBeenCalledWith(
    ADDRESS_B,
    expect.any(Object),
  );
  expect(oldRequest.promise).toBeTruthy();
  expect(active.activeCount).toBeNull();
  expect(summary.loading).toBe(true);

  newRequest.resolve(dataB);
  await flush();
  expect(active.activeCountAsSignatory).toBe(1);
  expect(summary.data).toEqual(dataB.summary);

  oldRequest.resolve(dataA);
  await flush();
  expect(active.activeCountAsMultisig).toBe(0);
  expect(active.activeCountAsSignatory).toBe(1);
  expect(summary.data).toEqual(dataB.summary);
});

it("settles to empty multisig data after a failed request", async () => {
  fetchProfileMultisigsData.mockRejectedValue(new Error("gateway down"));

  await show(`/user/${ADDRESS_A}/multisigs`);
  await flush();

  expect(summary.loading).toBe(false);
  expect(summary.data).toEqual({
    badge: "",
    signatories: [],
    threshold: undefined,
  });
  expect(active.activeCount).toBe(0);
  expect(active.activeCountAsMultisig).toBe(0);
  expect(active.activeCountAsSignatory).toBe(0);
});

it("does not query when the chain or address does not support multisig", async () => {
  await show(`/user/${ADDRESS_A}/multisigs`, ADDRESS_A, false);
  await flush();
  expect(fetchProfileMultisigsData).not.toHaveBeenCalled();
  expect(summary.loading).toBe(false);
  expect(active.activeCount).toBe(0);

  await show("/user/not-an-address/multisigs", "not-an-address", true);
  await flush();
  expect(fetchProfileMultisigsData).not.toHaveBeenCalled();
  expect(active.activeCount).toBe(0);
});
