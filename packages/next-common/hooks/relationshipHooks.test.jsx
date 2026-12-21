// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";

const mockFetch = vi.fn();
const mockUseChain = vi.fn();
const mockQueryProxies = vi.fn();
const mockUseProfileAddress = vi.fn(() => "validAddress");

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: (...args) => mockFetch(...args) },
  default: { fetch: (...args) => mockFetch(...args) },
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => mockUseChain(),
}));
vi.mock("next-common/utils/chain", () => ({
  isPolkadotChain: (chain) => chain === "polkadot",
  isKusamaChain: (chain) => chain === "kusama",
}));
vi.mock("@polkadot/util-crypto", () => ({
  isAddress: (address) =>
    ["validAddress", "addressA", "addressB"].includes(address),
}));
vi.mock("next-common/services/gql/proxy", () => ({
  queryProxies: (...args) => mockQueryProxies(...args),
}));
vi.mock("next-common/hooks/apollo", () => ({
  useMultisigQuery: () => ({ data: null, loading: false }),
}));
vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => mockUseProfileAddress(),
}));

const useIsPureProxy = (await import("./useIsPureProxy")).default;
const useMultisigAddress = (await import("./useMultisigAddress")).default;
const useSignatoryMultisig = (await import("./useSignatoryMultisig")).default;
const { default: useDelegated, useDelegators } = await import(
  "./useRelativesDelegators"
);
const useAllServerProxies = (await import("./useAllServerProxies")).default;
const useQueryMyProxies = (await import("./useQueryMyProxies")).default;
const useFetchIdentityInfo = (await import("./useFetchIdentityInfo")).default;
const useFetchProfileProxies = (
  await import("./profile/useFetchProfileProxies")
).default;

global.IS_REACT_ACT_ENVIRONMENT = true;

let container;
let root;

function Probe({ hook, args, onState }) {
  onState(hook(...args));
  return null;
}

async function renderHook(hook, args = []) {
  const renders = [];
  const onState = (state) => renders.push(state);

  await act(async () => {
    root.render(<Probe hook={hook} args={args} onState={onState} />);
  });

  return {
    renders,
    latest: () => renders[renders.length - 1],
    rerender: async (nextArgs) => {
      await act(async () => {
        root.render(<Probe hook={hook} args={nextArgs} onState={onState} />);
      });
    },
  };
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
  await act(async () => {
    await Promise.resolve();
  });
}

beforeEach(() => {
  mockFetch.mockReset();
  mockUseChain.mockReturnValue("polkadot");
  mockQueryProxies.mockReset();
  mockUseProfileAddress.mockReturnValue("validAddress");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

describe.each([
  ["pure proxy", useIsPureProxy, { isPure: false }],
  ["multisig address", useMultisigAddress, { result: null }],
  ["signatory multisigs", useSignatoryMultisig, { result: null }],
])("%s availability", (_, hook, empty) => {
  it.each([
    ["polkadot", "invalid"],
    ["kusama", ""],
    ["hydradx", "validAddress"],
  ])("skips %s with address '%s'", async (chain, address) => {
    mockUseChain.mockReturnValue(chain);
    const { latest } = await renderHook(hook, [address]);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(latest()).toEqual({
      ...empty,
      loading: false,
      failed: false,
      error: null,
    });
  });

  it("starts reading when the chain changes to Kusama", async () => {
    mockUseChain.mockReturnValue("hydradx");
    const { rerender } = await renderHook(hook, ["validAddress"]);
    mockUseChain.mockReturnValue("kusama");
    await rerender(["validAddress"]);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

describe("useIsPureProxy", () => {
  it("reports loading and resolves the pure proxy result", async () => {
    let resolveRequest;
    mockFetch.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );

    const { latest } = await renderHook(useIsPureProxy, ["validAddress"]);
    expect(latest()).toMatchObject({
      isPure: false,
      loading: true,
      failed: false,
    });

    await act(async () => {
      resolveRequest({ result: true });
    });
    await flush();

    expect(mockFetch).toHaveBeenCalledWith("/proxies/pure/validAddress");
    expect(latest()).toMatchObject({
      isPure: true,
      loading: false,
      failed: false,
      error: null,
    });
  });

  it("marks backend errors as failed instead of returning false", async () => {
    mockFetch.mockResolvedValueOnce({
      error: { status: 500, message: "Backend unavailable" },
    });

    const { latest } = await renderHook(useIsPureProxy, ["validAddress"]);
    await flush();

    expect(latest()).toMatchObject({
      isPure: null,
      loading: false,
      failed: true,
    });
    expect(latest().error?.message).toBe("Backend unavailable");
  });

  it("clears a previous failure while a new address is loading", async () => {
    mockFetch.mockResolvedValueOnce({
      error: { message: "Backend unavailable" },
    });
    const { latest, renders, rerender } = await renderHook(useIsPureProxy, [
      "addressA",
    ]);
    await flush();
    expect(latest().failed).toBe(true);

    let resolveRequest;
    mockFetch.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );
    const beforeSwitch = renders.length;
    await rerender(["addressB"]);
    expect(renders[beforeSwitch]).toEqual({
      isPure: false,
      loading: true,
      failed: false,
      error: null,
    });

    await act(async () => {
      resolveRequest({ result: true });
    });
    await flush();

    expect(mockFetch).toHaveBeenLastCalledWith("/proxies/pure/addressB");
    expect(latest()).toMatchObject({
      isPure: true,
      loading: false,
      failed: false,
    });
  });
});

describe("useMultisigAddress", () => {
  it("hides the last multisig immediately when the current chain becomes unsupported", async () => {
    mockFetch.mockResolvedValueOnce({ result: { threshold: 2 } });
    const { latest, renders, rerender } = await renderHook(useMultisigAddress, [
      "addressA",
    ]);
    expect(latest().result).toEqual({ threshold: 2 });
    mockUseChain.mockReturnValue("hydradx");
    const beforeSwitch = renders.length;
    await rerender(["addressA"]);
    expect(renders[beforeSwitch].result).toBeNull();
    expect(latest()).toEqual({
      result: null,
      loading: false,
      failed: false,
      error: null,
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("ignores a rejected request after the next address has loaded", async () => {
    const first = Promise.withResolvers();
    const result = { threshold: 2, signatories: ["x", "y"] };
    mockFetch
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ result });
    const { latest, rerender } = await renderHook(useMultisigAddress, [
      "addressA",
    ]);
    await rerender(["addressB"]);
    await act(async () => first.reject(new Error("offline")));
    expect(latest()).toEqual({
      result,
      loading: false,
      failed: false,
      error: null,
    });
  });

  it("distinguishes an ordinary address from a failed lookup", async () => {
    mockFetch.mockResolvedValueOnce({ result: null });
    const { latest, rerender } = await renderHook(useMultisigAddress, [
      "addressA",
    ]);
    expect(latest()).toEqual({
      result: null,
      loading: false,
      failed: false,
      error: null,
    });

    const error = new Error("offline");
    mockFetch.mockRejectedValueOnce(error);
    await rerender(["addressB"]);
    expect(latest()).toEqual({
      result: null,
      loading: false,
      failed: true,
      error,
    });
  });

  it("loads multisig address data", async () => {
    const result = {
      signatories: ["addressA", "addressB"],
      threshold: 2,
    };
    mockFetch.mockResolvedValueOnce({ result });

    const { latest } = await renderHook(useMultisigAddress, ["validAddress"]);
    await flush();

    expect(mockFetch).toHaveBeenCalledWith("/multisig/addresses/validAddress");
    expect(latest()).toMatchObject({
      result,
      loading: false,
      failed: false,
      error: null,
    });
  });

  it("returns failure metadata for backend errors", async () => {
    mockFetch.mockResolvedValueOnce({
      error: { message: "Request failed" },
    });

    const { latest } = await renderHook(useMultisigAddress, ["validAddress"]);
    await flush();

    expect(latest()).toMatchObject({
      result: null,
      loading: false,
      failed: true,
    });
    expect(latest().error?.message).toBe("Request failed");
  });
});

describe("useSignatoryMultisig", () => {
  it("keeps an empty successful signatory lookup distinct from a skipped lookup", async () => {
    mockFetch.mockResolvedValueOnce({ result: null });
    const { latest } = await renderHook(useSignatoryMultisig, ["validAddress"]);
    expect(latest()).toEqual({
      result: { multisigAddresses: [], total: 0 },
      loading: false,
      failed: false,
      error: null,
    });
  });

  it("wraps signatory addresses with a total", async () => {
    const list = [{ address: "addressA" }, { address: "addressB" }];
    mockFetch.mockResolvedValueOnce({ result: list });

    const { latest } = await renderHook(useSignatoryMultisig, ["validAddress"]);
    await flush();

    expect(mockFetch).toHaveBeenCalledWith(
      "/multisig/signatories/validAddress/addresses",
    );
    expect(latest()).toMatchObject({
      result: { multisigAddresses: list, total: 2 },
      loading: false,
      failed: false,
    });
  });

  it("returns null result when the request fails", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Network down"));

    const { latest } = await renderHook(useSignatoryMultisig, ["validAddress"]);
    await flush();

    expect(latest()).toMatchObject({
      result: null,
      loading: false,
      failed: true,
    });
    expect(latest().error?.message).toBe("Network down");
  });
});

describe("useRelativesDelegators", () => {
  it.each([
    ["outgoing", useDelegated, "Failed to load delegated accounts"],
    ["incoming", useDelegators, "Failed to load delegator accounts"],
  ])(
    "distinguishes empty %s delegations from a backend failure",
    async (_, hook, message) => {
      mockFetch
        .mockResolvedValueOnce({ result: null })
        .mockResolvedValueOnce({ error: {} });
      const { latest, rerender } = await renderHook(hook, ["addressA"]);
      expect(latest()).toEqual({
        result: [],
        loading: false,
        failed: false,
        error: null,
      });
      await rerender(["addressB"]);
      expect(latest()).toEqual({
        result: [],
        loading: false,
        failed: true,
        error: new Error(message),
      });
    },
  );

  it("groups delegated rows by delegatee and track", async () => {
    mockFetch.mockResolvedValueOnce({
      result: [
        { delegatee: "addressA", trackId: 1 },
        { delegatee: "addressA", trackId: 2 },
        { delegatee: "addressB", trackId: 1 },
      ],
    });

    const { latest } = await renderHook(useDelegated, ["validAddress"]);
    await flush();

    expect(mockFetch).toHaveBeenCalledWith(
      "/users/validAddress/referenda/delegated",
    );
    const result = latest().result;
    expect(result).toHaveLength(2);
    expect(result[0].account).toBe("addressA");
    expect(result[0].tracks.size).toBe(2);
    expect(result[1].account).toBe("addressB");
    expect(latest().failed).toBe(false);
  });

  it("groups delegator rows by account and reports backend errors", async () => {
    mockFetch.mockResolvedValueOnce({
      result: [
        { account: "addressA", trackId: 0 },
        { account: "addressB", trackId: 0 },
      ],
    });

    const first = await renderHook(useDelegators, ["validAddress"]);
    await flush();
    expect(mockFetch).toHaveBeenCalledWith(
      "users/validAddress/referenda/delegators",
    );
    expect(first.latest().result.map((item) => item.account)).toEqual([
      "addressA",
      "addressB",
    ]);

    mockFetch.mockResolvedValueOnce({
      error: { message: "Backend failed" },
    });
    await first.rerender(["addressA"]);
    await flush();

    expect(first.latest()).toMatchObject({
      result: [],
      loading: false,
      failed: true,
    });
    expect(first.latest().error?.message).toBe("Backend failed");
  });
});

describe("useAllServerProxies", () => {
  it("loads server proxies", async () => {
    mockFetch.mockResolvedValueOnce({
      result: [{ delegator: "addressA", delegatee: "addressB" }],
    });

    const { latest } = await renderHook(useAllServerProxies);
    await flush();

    expect(mockFetch).toHaveBeenCalledWith("proxies");
    expect(latest()).toMatchObject({
      proxies: [{ delegator: "addressA", delegatee: "addressB" }],
      loading: false,
      failed: false,
    });
  });

  it("reports failures with an empty proxy list", async () => {
    mockFetch.mockResolvedValueOnce({
      error: { message: "Could not load proxies" },
    });

    const { latest } = await renderHook(useAllServerProxies);
    await flush();

    expect(latest()).toMatchObject({
      proxies: [],
      loading: false,
      failed: true,
    });
    expect(latest().error?.message).toBe("Could not load proxies");
  });
});

describe("useQueryMyProxies", () => {
  it("never presents the previous account's proxies during A → B → A", async () => {
    const b = Promise.withResolvers();
    const nextA = Promise.withResolvers();
    mockFetch
      .mockResolvedValueOnce({ result: [{ delegator: "old" }] })
      .mockReturnValueOnce(b.promise)
      .mockReturnValueOnce(nextA.promise);
    const { renders, latest, rerender } = await renderHook(useQueryMyProxies, [
      "addressA",
    ]);
    expect(latest().proxies).toEqual([{ delegator: "old" }]);

    const beforeSwitch = renders.length;
    await rerender(["addressB"]);
    await rerender(["addressA"]);
    await act(async () => b.resolve({ result: [{ delegator: "b" }] }));
    for (const state of renders.slice(beforeSwitch)) {
      expect(state).toEqual({
        proxies: [],
        loading: true,
        failed: false,
        error: null,
      });
    }

    await act(async () => nextA.resolve({ result: [{ delegator: "new" }] }));
    expect(latest().proxies).toEqual([{ delegator: "new" }]);
  });

  it("ignores a late proxy list after the new delegatee query fails", async () => {
    const first = Promise.withResolvers();
    const error = new Error("offline");
    mockFetch.mockReturnValueOnce(first.promise).mockRejectedValueOnce(error);
    const { latest, rerender } = await renderHook(useQueryMyProxies, [
      "addressA",
    ]);
    await rerender(["addressB"]);
    await act(async () => first.resolve({ result: [{ delegator: "old" }] }));
    expect(latest()).toEqual({
      proxies: [],
      loading: false,
      failed: true,
      error,
    });
  });

  it("does not restrict delegatee queries to the pure proxy chains", async () => {
    mockUseChain.mockReturnValue("hydradx");
    mockFetch.mockResolvedValueOnce({ error: {} });
    const { latest } = await renderHook(useQueryMyProxies, ["validAddress"]);
    expect(latest()).toEqual({
      proxies: [],
      loading: false,
      failed: true,
      error: new Error("Failed to load proxies"),
    });
  });

  it("does not query without an address", async () => {
    const { latest } = await renderHook(useQueryMyProxies, [""]);
    await flush();

    expect(mockFetch).not.toHaveBeenCalled();
    expect(latest()).toMatchObject({
      proxies: [],
      loading: false,
      failed: false,
    });
  });

  it("queries proxies delegated to the address", async () => {
    const proxies = [{ delegator: "addressA" }];
    mockFetch.mockResolvedValueOnce({ result: proxies });

    const { latest } = await renderHook(useQueryMyProxies, ["validAddress"]);
    await flush();

    expect(mockFetch).toHaveBeenCalledWith("proxies", {
      delegatee: "validAddress",
      noDelay: true,
    });
    expect(latest()).toMatchObject({
      proxies,
      loading: false,
      failed: false,
    });
  });

  it("treats rejected requests as failures", async () => {
    mockFetch.mockRejectedValueOnce(new Error("Timeout"));

    const { latest } = await renderHook(useQueryMyProxies, ["validAddress"]);
    await flush();

    expect(latest()).toMatchObject({
      proxies: [],
      loading: false,
      failed: true,
    });
    expect(latest().error?.message).toBe("Timeout");
  });
});

describe("useFetchIdentityInfo", () => {
  it.each([
    ["polkadot", ""],
    ["kusama", "invalid"],
    ["hydradx", "validAddress"],
    [undefined, "validAddress"],
  ])(
    "skips %s with address '%s' and settles after loading",
    async (chain, address) => {
      mockUseChain.mockReturnValue(chain);
      const { renders, latest } = await renderHook(useFetchIdentityInfo, [
        address,
      ]);
      expect(mockFetch).not.toHaveBeenCalled();
      expect(renders[0].isLoading).toBe(true);
      expect(latest()).toEqual({
        data: { subs: [], info: undefined },
        isLoading: false,
        failed: false,
        error: null,
      });
    },
  );

  it("hides the previous identity on the first render of a new address", async () => {
    const pending = Promise.withResolvers();
    mockFetch
      .mockResolvedValueOnce({ result: { info: { parent: "old" } } })
      .mockReturnValueOnce(pending.promise);
    const { latest, renders, rerender } = await renderHook(
      useFetchIdentityInfo,
      ["addressA"],
    );
    expect(latest().data.info.parent).toBe("old");
    const before = renders.length;
    await rerender(["addressB"]);
    expect(renders[before]).toEqual({
      data: undefined,
      isLoading: true,
      failed: false,
      error: null,
    });
    await act(async () =>
      pending.resolve({ result: { info: { parent: "new" } } }),
    );
    expect(latest().data.info.parent).toBe("new");
  });

  it("reads the same address again on Kusama and ignores a late Polkadot result", async () => {
    const pending = Promise.withResolvers();
    mockFetch
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce({ result: { info: { parent: "ksm" } } });
    const { latest, rerender } = await renderHook(useFetchIdentityInfo, [
      "addressA",
    ]);
    mockUseChain.mockReturnValue("kusama");
    await rerender(["addressA"]);
    expect(mockFetch).toHaveBeenLastCalledWith(
      "https://id2.statescan.io/kusama/identity/addressA",
    );
    await act(async () => pending.reject(new Error("old request")));
    expect(latest()).toEqual({
      data: { info: { parent: "ksm" }, subs: [] },
      isLoading: false,
      failed: false,
      error: null,
    });
  });

  it("loads identity info and subs", async () => {
    const result = {
      subs: [["addressA", "Sub A"]],
      info: { parent: "addressB" },
    };
    mockFetch.mockResolvedValueOnce({ result });

    const { latest } = await renderHook(useFetchIdentityInfo, ["validAddress"]);
    await flush();

    expect(mockFetch).toHaveBeenCalledWith(
      "https://id2.statescan.io/polkadot/identity/validAddress",
    );
    expect(latest()).toMatchObject({
      data: result,
      isLoading: false,
      failed: false,
      error: null,
    });
  });

  it("reports failures instead of falling back to empty identity", async () => {
    mockFetch.mockResolvedValueOnce({
      error: { message: "Identity service error" },
    });

    const { latest } = await renderHook(useFetchIdentityInfo, ["validAddress"]);
    await flush();

    expect(latest()).toMatchObject({
      data: null,
      isLoading: false,
      failed: true,
    });
    expect(latest().error?.message).toBe("Identity service error");
  });
});

describe("useFetchProfileProxies", () => {
  it("starts loading with empty data", async () => {
    mockQueryProxies.mockReturnValueOnce(new Promise(() => {}));

    const { latest } = await renderHook(useFetchProfileProxies, [
      { delegator: "validAddress" },
    ]);
    expect(latest()).toMatchObject({
      isLoading: true,
      failed: false,
      data: { items: [], total: 0 },
    });
    expect(mockQueryProxies).toHaveBeenCalledWith({
      delegator: "validAddress",
    });
  });

  it("maps proxy type and builds items", async () => {
    mockQueryProxies.mockResolvedValueOnce([
      { delegator: "addressA", delegatee: "addressB", proxyType: "Any" },
    ]);

    const { latest } = await renderHook(useFetchProfileProxies, [
      { delegator: "addressA" },
    ]);
    await flush();

    expect(latest()).toMatchObject({
      isLoading: false,
      failed: false,
      data: {
        items: [
          {
            delegator: "addressA",
            delegatee: "addressB",
            proxyType: "Any",
            type: "Any",
          },
        ],
        total: 1,
      },
    });
  });

  it("marks query errors as failed and empties items", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockQueryProxies.mockRejectedValueOnce(new Error("GraphQL failed"));

    const { latest } = await renderHook(useFetchProfileProxies, [
      { delegatee: "addressB" },
    ]);
    await flush();

    expect(latest()).toMatchObject({
      isLoading: false,
      failed: true,
      data: { items: [], total: 0 },
    });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
