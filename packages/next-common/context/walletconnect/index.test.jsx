// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import WalletConnectProvider, { useWalletConnect } from "./index";
import WalletConnectWallet from "next-common/components/wallet/walletConnectWallet";
import LoginWeb3WalletConnect from "next-common/components/login/web3/walletconnect";

const { init, load, dispatch, setView } = vi.hoisted(() => ({
  init: vi.fn(),
  load: vi.fn(),
  dispatch: vi.fn(),
  setView: vi.fn(),
}));
const genesis = "ab".repeat(32);
const chain = "polkadot:" + genesis.slice(0, 32);
const session = {
  topic: "test",
  namespaces: { polkadot: { accounts: [chain + ":alice"] } },
};
let api, root, current, provider, container;

vi.mock("@walletconnect/universal-provider", () => {
  load();
  return { default: { init } };
});
vi.mock("@walletconnect/utils", () => ({
  getSdkError: () => ({ code: 6000 }),
}));
vi.mock("react-redux", () => ({ useDispatch: () => dispatch }));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("../connectedAccount", () => ({
  useConnectedAccountContext: () => ({}),
}));
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  CACHE_KEY: { walletConnectSession: "testSession" },
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ description: "Test", supportWalletconnect: true }),
}));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newErrorToast: (message) => message,
}));
vi.mock("next-common/hooks/connect/useWeb3WalletView", () => ({
  useWeb3WalletView: () => ({ setView }),
}));
vi.mock("next-common/hooks/connect/useWeb3Login", () => ({
  useWeb3Login: () => [vi.fn()],
}));
vi.mock("next-common/hooks/connect/useWalletConnectAccounts", () => ({
  useWalletConnectAccounts: () => [],
}));
vi.mock("next-common/components/wallet/walletOption", () => ({
  default: ({ loading, onClick }) => (
    <button disabled={loading} onClick={onClick} />
  ),
}));
vi.mock("next-common/components/wallet/options/styled", () => ({
  WalletOptionsWrapper: "div",
  WalletGroupTitle: "div",
}));
vi.mock("@osn/icons/subsquare", () => ({ ArrowCircleLeft: () => null }));
vi.mock("next-common/components/skeleton", () => ({ Skeleton: () => null }));
vi.mock("qrcode", () => ({ toDataURL: async (uri) => "data:" + uri }));

function Probe({ qr }) {
  current = useWalletConnect();
  return qr ? (
    <LoginWeb3WalletConnect />
  ) : (
    <WalletConnectWallet wallet={{ logo: () => null }} />
  );
}

async function render(qr = false) {
  await act(async () => {
    root.render(
      <React.StrictMode>
        <WalletConnectProvider>
          <Probe qr={qr} />
        </WalletConnectProvider>
      </React.StrictMode>,
    );
  });
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const storage = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  });

  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID", "local-project");
  container = document.createElement("div");
  root = createRoot(container);
  api = { genesisHash: { toHex: () => "0x" + genesis } };
  provider = {
    client: {
      session: { get: vi.fn(() => session) },
      core: { pairing: { disconnect: vi.fn(async () => {}) } },
      on: vi.fn(),
      off: vi.fn(),
      disconnect: vi.fn(),
    },
    on: vi.fn(),
    off: vi.fn(),
    once: vi.fn(),
    removeListener: vi.fn(),
    connect: vi.fn(() => new Promise(() => {})),
  };
  init.mockResolvedValue(provider);
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

it("keeps the option clickable without loading the SDK or reading chain metadata", async () => {
  await render();
  expect(load).not.toHaveBeenCalled();
  expect(init).not.toHaveBeenCalled();
  container.querySelector("button").click();
  expect(setView).toHaveBeenCalledWith("walletconnect");
});

it("loads once on selection, waits for the chain and shows the QR code", async () => {
  const selected = api;
  api = null;
  await render(true);
  await act(async () => vi.dynamicImportSettled());
  expect(init).toHaveBeenCalledTimes(1);
  expect(provider.connect).not.toHaveBeenCalled();

  api = selected;
  await render(true);
  expect(provider.connect).toHaveBeenCalledTimes(1);
  expect(provider.connect.mock.calls[0][0].namespaces.polkadot.chains).toEqual([
    chain,
  ]);
  await act(async () => provider.once.mock.calls[0][1]("test-uri"));
  expect(container.querySelector("img").getAttribute("src")).toBe(
    "data:test-uri",
  );
});

it("restores and validates a saved session without a new pairing", async () => {
  localStorage.setItem("testSession", JSON.stringify(session));
  await render();
  expect(init).toHaveBeenCalledTimes(1);
  expect(provider.client.session.get).toHaveBeenCalledWith("test");
  expect(await current.fetchAddresses()).toEqual(["alice"]);
  expect(provider.connect).not.toHaveBeenCalled();
  await act(async () => current.disconnect());
  expect(provider.client.disconnect).toHaveBeenCalledWith({
    topic: "test",
    reason: { code: 6000 },
  });
  expect(current.session).toBeNull();
});

it("retries a failed initialization when reopened", async () => {
  init.mockRejectedValueOnce(new Error("unavailable"));
  await render(true);
  expect(container.textContent).toContain("Retry");
  await render(false);
  await render(true);
  expect(init).toHaveBeenCalledTimes(2);
  expect(current.provider).toBeTruthy();
});

it("clears a stale cached session", async () => {
  localStorage.setItem("testSession", JSON.stringify(session));
  provider.client.session.get.mockReturnValue(null);
  await render();
  expect(current.session).toBeNull();
  expect(JSON.parse(localStorage.getItem("testSession"))).toBeNull();
});

it("does not initialize a missing project, even with a cached session", async () => {
  vi.stubEnv("NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID", "  ");
  localStorage.setItem("testSession", JSON.stringify(session));
  await render();

  expect(init).not.toHaveBeenCalled();
  expect(current.session).toBeNull();
  expect(JSON.parse(localStorage.getItem("testSession"))).toEqual(session);
});

it("times out a stalled relay, retries with the SDK default and ignores late callbacks", async () => {
  vi.useFakeTimers();
  let approve;
  provider.connect.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        approve = resolve;
      }),
  );
  await render(true);

  expect(init.mock.calls[0][0]).toMatchObject({
    projectId: "local-project",
    relayUrl: "wss://relay.walletconnect.com",
  });
  const stale = provider.once.mock.calls[0][1];
  await act(async () => vi.advanceTimersByTime(20_000));
  expect(container.textContent).toContain("timed out");
  expect(provider.removeListener).toHaveBeenCalledWith("display_uri", stale);

  const fresh = { ...provider, once: vi.fn() };
  init.mockResolvedValueOnce(fresh);
  await act(async () => container.querySelector("button[type=button]").click());
  expect(init).toHaveBeenCalledTimes(2);
  expect(init.mock.calls[1][0].relayUrl).toBeUndefined();
  expect(init.mock.calls[1][0].customStoragePrefix).toBe(
    "subsquare-substrate-fallback",
  );

  await act(async () => {
    fresh.once.mock.calls[0][1]("new-uri");
    stale("old-uri");
    approve(session);
  });
  expect(current.session).toBeNull();
  expect(localStorage.getItem("testSession")).toBeNull();
  expect(container.querySelector("img").getAttribute("src")).toBe(
    "data:new-uri",
  );
});

it("does not time out phone approval or disconnect an approved pairing", async () => {
  vi.useFakeTimers();
  let approve;
  provider.connect.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        approve = resolve;
      }),
  );
  await render(true);
  await act(async () => provider.once.mock.calls[0][1]("wc:ours@2"));
  await act(async () => vi.advanceTimersByTime(30_000));
  expect(container.textContent).not.toContain("Retry");
  await act(async () => approve(session));
  expect(current.session).toEqual(session);
  expect(JSON.parse(localStorage.getItem("testSession"))).toEqual(session);
});

it("only disconnects the pairing displayed in a dismissed QR view", async () => {
  const { disconnect } = provider.client.core.pairing;
  await render(true);
  await act(async () => provider.once.mock.calls[0][1]("wc:ours@2"));
  await render(false);
  expect(disconnect).toHaveBeenCalledWith({ topic: "ours" });
  expect(disconnect).toHaveBeenCalledTimes(1);
});

it("does not let a stalled initialization replace a successful retry", async () => {
  vi.useFakeTimers();
  let finish;
  init.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await render(true);
  await act(async () => vi.advanceTimersByTime(20_000));
  await act(async () => container.querySelector("button[type=button]").click());
  expect(current.provider).toBe(provider);
  await act(async () => finish({}));
  expect(current.provider).toBe(provider);
  expect(provider.connect).toHaveBeenCalledTimes(1);
});

it("reports pairing rejection without displaying a stale QR code", async () => {
  let reject;
  provider.connect.mockImplementationOnce(
    () =>
      new Promise((_, fail) => {
        reject = fail;
      }),
  );
  await render(true);
  await act(async () => provider.once.mock.calls[0][1]("test-uri"));
  await act(async () => reject(new Error("rejected")));
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toContain("Retry");
});

it("can restore the cached session after a temporary initialization error", async () => {
  localStorage.setItem("testSession", JSON.stringify(session));
  init.mockRejectedValueOnce(new Error("offline"));
  await render();

  expect(current.session).toBeNull();
  expect(JSON.parse(localStorage.getItem("testSession"))).toEqual(session);
  await render(true);
  expect(current.session).toEqual(session);
  expect(provider.connect).not.toHaveBeenCalled();
});

it("restores a fallback approval from the same SDK storage after reload", async () => {
  provider.connect
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(session);
  await render(true);
  await act(async () => container.querySelector("button[type=button]").click());
  expect(current.session).toEqual(session);
  expect(JSON.parse(localStorage.getItem("testSession")).useDefaultRelay).toBe(
    true,
  );

  await act(async () => root.unmount());
  root = createRoot(container);
  await render();
  expect(init.mock.calls.at(-1)[0].customStoragePrefix).toBe(
    "subsquare-substrate-fallback",
  );
  expect(current.session).toEqual(session);
  expect(provider.connect).toHaveBeenCalledTimes(2);
});
