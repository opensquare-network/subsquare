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
  default: () => ({ description: "Test" }),
}));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newErrorToast: (message) => message,
  newWarningToast: (message) => message,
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
  container = document.createElement("div");
  root = createRoot(container);
  api = { genesisHash: { toHex: () => "0x" + genesis } };
  provider = {
    client: {
      session: { get: vi.fn(() => session) },
      pairing: { getAll: () => [] },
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
  await current.prepare();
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
  expect(dispatch).toHaveBeenCalledWith("unavailable");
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
