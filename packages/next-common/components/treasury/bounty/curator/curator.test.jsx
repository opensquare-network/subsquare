// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CuratorProvider } from "next-common/context/treasury/bounties";
import useBountyCurator from "next-common/hooks/treasury/bounty/useBountyCurator";
import { fetchMultisigAddress } from "next-common/hooks/useMultisigAddress";
import { backendApi } from "next-common/services/nextApi";
import BountySidebarCurator from "./index";

let root, container, curator, params, papi, chain;
const getValue = vi.fn();
const multisig = { threshold: 2, signatories: ["x", "y", "z"] };

vi.mock("next-common/context/post", () => ({
  useOnchainData: () => ({ curator }),
  usePostResource: () => ({
    capabilities: { bounty: { getCurator: (data) => data.curator } },
  }),
}));
vi.mock("next-common/context/papi", () => ({
  useContextPapiApi: () => papi.api,
  useContextPapi: () => papi,
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => chain,
  useChainSettings: () => ({ graphqlApiSubDomain: chain }),
}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: (name) => ({ multisigApiPrefix: name === "acala" ? name : null }),
}));
vi.mock("next-common/services/multisig/url", () => ({
  default: (name) => name,
}));
vi.mock("next-common/hooks/useMultisigAddress", () => ({
  fetchMultisigAddress: vi.fn(),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("@polkadot/util-crypto", () => ({ isAddress: (address) => !!address }));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCardDetail: "aside",
}));
vi.mock("next-common/components/callTreeView/indentPanel", () => ({
  default: "section",
}));
vi.mock("./curatorTitle", () => ({ default: () => null }));
vi.mock("../links", () => ({ default: () => null }));
vi.mock("./addressDisplay", () => ({
  default: ({ address, badge, isPure, isProxy }) => (
    <span>
      {address}
      {badge}
      {isPure && "Pure"}
      {isProxy && "Proxy"}
    </span>
  ),
}));

// Same parent hook, provider and recursive account tree as BountyContent.
function Detail({ sidebar }) {
  const data = useBountyCurator();
  params = data.params;
  return (
    <CuratorProvider {...data}>
      {sidebar && <BountySidebarCurator />}
    </CuratorProvider>
  );
}

async function render(address, sidebar = true) {
  curator = address;
  await act(async () => root.render(<Detail sidebar={sidebar} />));
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  chain = "polkadot";
  papi = { api: { query: { Proxy: { Proxies: { getValue } } } } };
  getValue.mockResolvedValue([[]]);
  fetchMultisigAddress.mockResolvedValue(null);
  backendApi.fetch.mockResolvedValue({});
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function expectReads(addresses) {
  const calls = (fn) => fn.mock.calls.map(([address]) => address).sort();
  expect({
    proxies: calls(getValue),
    multisig: calls(fetchMultisigAddress),
  }).toEqual({
    proxies: addresses,
    multisig: addresses,
  });
}

it("reads an ordinary curator once even if the sidebar mounts late", async () => {
  await render("a", false);
  await render("a");
  expect(params).toMatchObject({
    badge: "",
    signatories: [],
    delegateAddress: "",
    loading: false,
    error: null,
  });
  expectReads(["a"]);
});

it("shares concurrent reads for an ordinary curator", async () => {
  await render("a");
  expectReads(["a"]);
});

it("reads a returning curator again after an earlier proxy failure", async () => {
  getValue.mockRejectedValueOnce(new Error("offline"));
  await render("a");
  expect(params.error.message).toBe("offline");
  await render("b");
  await render("a");
  expect(params.error).toBeNull();
  expectReads(["a", "a", "b"]);
});

it("keeps a direct multisig ahead of its proxy while the sidebar shows both", async () => {
  fetchMultisigAddress.mockImplementation(async (address) =>
    address === "a" ? multisig : null,
  );
  getValue.mockImplementation(async (address) => [
    address === "a" ? [{ delegate: "b" }] : [],
  ]);
  await render("a", false);
  expect(getValue).not.toHaveBeenCalled();
  await render("a");
  expect(params).toMatchObject({
    badge: "2/3",
    signatories: multisig.signatories,
    delegateAddress: "",
  });
  expect(container.textContent).toBe("a2/3bProxyxyz");
  expectReads(["a", "b", "x", "y", "z"]);
});

it("uses the sole delegate badge in metadata but only on the delegate in the tree", async () => {
  backendApi.fetch.mockImplementation(async (url) => ({
    result: url === "/proxies/pure/a",
  }));
  fetchMultisigAddress.mockImplementation(async (address) =>
    address === "b" ? multisig : null,
  );
  getValue.mockImplementation(async (address) => [
    address === "a" ? [{ delegate: "b" }] : [],
  ]);
  await render("a");
  expect(params).toMatchObject({
    badge: "2/3",
    signatories: multisig.signatories,
    delegateAddress: "b",
  });
  expect(container.textContent).toBe("aPureb2/3Proxyxyz");
  expectReads(["a", "b", "x", "y", "z"]);
});

it("does not choose a delegate among multiple proxies", async () => {
  getValue.mockImplementation(async (address) => [
    address === "a" ? [{ delegate: "b" }, { delegate: "c" }] : [],
  ]);
  fetchMultisigAddress.mockImplementation(async (address) =>
    address === "b" ? multisig : null,
  );
  await render("a");
  expect(params).toMatchObject({
    badge: "",
    signatories: [],
    delegateAddress: "",
  });
  expect(container.textContent).toBe("ab2/3ProxyxyzcProxy");
  expectReads(["a", "b", "c", "x", "y", "z"]);
});

it("clears badges, delegates and errors when the curator disappears", async () => {
  getValue.mockImplementation(async (address) => [
    address === "a" ? [{ delegate: "b" }] : [],
  ]);
  fetchMultisigAddress.mockImplementation(async (address) =>
    address === "b" ? multisig : null,
  );
  await render("a");
  await render(null);
  expect(container.textContent).toBe("");
  expect(params).toMatchObject({
    badge: null,
    delegateAddress: "",
    signatories: [],
    loading: false,
    error: null,
  });
  expectReads(["a", "b", "x", "y", "z"]);
});

it("ignores late results from a previous address", async () => {
  const slow = Promise.withResolvers();
  fetchMultisigAddress.mockImplementation(async (address) =>
    address === "a" ? slow.promise : null,
  );
  await render("a");
  await render("b");
  await act(async () => slow.resolve(multisig));
  expect(params).toMatchObject({
    badge: "",
    delegateAddress: "",
    signatories: [],
    loading: false,
  });
  expect(container.textContent).toBe("b");
});

it("clears the old tree and pure tag while a new address is pending", async () => {
  const slow = Promise.withResolvers();
  backendApi.fetch.mockImplementation(async (url) =>
    url.endsWith("/c") ? slow.promise : { result: true },
  );
  getValue.mockImplementation(async (address) =>
    address === "c"
      ? slow.promise
      : [address === "a" ? [{ delegate: "b" }] : []],
  );
  fetchMultisigAddress.mockImplementation(async (address) =>
    address === "c" ? slow.promise : multisigFor(address),
  );
  function multisigFor(address) {
    return address === "b" ? multisig : null;
  }
  await render("a");
  await render("c");
  expect(params).toMatchObject({
    badge: null,
    signatories: [],
    delegateAddress: "",
    loading: true,
  });
  expect(container.textContent).toBe("c");
});

it("retains the proxy tag without a delegate multisig", async () => {
  getValue.mockImplementation(async (address) => [
    address === "a" ? [{ delegate: "b" }] : [],
  ]);
  await render("a");
  expect(params).toMatchObject({
    badge: "",
    signatories: [],
    delegateAddress: "b",
  });
  expect(container.textContent).toBe("abProxy");
  expectReads(["a", "b"]);
});

it("isolates client, block, chain and page changes", async () => {
  await render("a");
  papi.client = {};
  await render("a");
  papi.blockHash = "0x01";
  await render("a");
  chain = "kusama";
  await render("a");
  await act(async () => root.render(null));
  await render("a");
  expectReads(Array(5).fill("a"));
});

it("ignores late proxy results from the old API", async () => {
  const slow = Promise.withResolvers();
  getValue.mockImplementation(() => slow.promise);
  await render("a");
  papi.api = {
    query: {
      Proxy: { Proxies: { getValue: vi.fn().mockResolvedValue([[]]) } },
    },
  };
  await render("a");
  await act(async () => slow.resolve([[{ delegate: "b" }]]));
  expect(params.delegateAddress).toBe("");
  expect(container.textContent).toBe("a");
  expect(fetchMultisigAddress).not.toHaveBeenCalledWith("b");
});

it("reports a proxy failure, keeps independent pure info, and recovers on another page", async () => {
  const error = new Error("offline");
  backendApi.fetch.mockResolvedValue({ result: true });
  getValue.mockRejectedValue(error);
  await render("a");
  expect(params).toMatchObject({ loading: false, error, badge: null });
  expect(container.textContent).toBe("aPure");
  expectReads(["a"]);
  getValue.mockResolvedValue([[]]);
  await render("b");
  expect(params).toMatchObject({ error: null, loading: false, badge: "" });
});

it("keeps the sidebar working without metadata on a child bounty", async () => {
  await act(async () =>
    root.render(
      <CuratorProvider curator="a">
        <BountySidebarCurator />
      </CuratorProvider>,
    ),
  );
  expect(container.textContent).toBe("a");
  expectReads(["a"]);
});

it("skips unsupported off-chain services but still reads proxies", async () => {
  chain = "unsupported";
  vi.stubGlobal("fetch", vi.fn());
  await render("a");
  expect(fetch).not.toHaveBeenCalled();
  expect(fetchMultisigAddress).not.toHaveBeenCalled();
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(getValue).toHaveBeenCalledTimes(1);
  expect(params).toMatchObject({ badge: "", loading: false });
});

it("shares a GraphQL lookup without a node and keeps signatories with no threshold", async () => {
  chain = "acala";
  papi.api = null;
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { multisigAddress: { signatories: ["x"] } } }),
    }),
  );
  await render("a", false);
  expect(params).toMatchObject({
    badge: "",
    signatories: ["x"],
    loading: false,
  });
  expect(getValue).not.toHaveBeenCalled();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetch.mock.calls[0][1].body).variables.account).toBe("a");
});
