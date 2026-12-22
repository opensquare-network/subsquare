// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import useMultisigPrompt from "./useMultisigPrompt";

let root, pathname, visible, address, settings, prompt;
vi.mock("next/router", () => ({ useRouter: () => ({ pathname }) }));
vi.mock("next-common/utils/hooks/useCookieValue", () => ({
  useCookieValue: () => [
    visible,
    (value) => {
      visible = value;
    },
  ],
}));
vi.mock("next-common/components/scrollPrompt", () => ({
  PromptTypes: { INFO: "info" },
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  CACHE_KEY: { multisigPromptVisible: "prompt" },
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => address,
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => settings,
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => settings,
}));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => true,
}));

function Probe() {
  prompt = useMultisigPrompt();
  return null;
}
const show = () => act(async () => root.render(<Probe />));
const result = (total) => ({
  result: { data: { multisigAddresses: { total } } },
});
const queries = () =>
  backendApi.fetch.mock.calls.filter(([url]) => url.startsWith("https"));
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  root = createRoot(document.createElement("div"));
  address = "alice";
  pathname = "/";
  visible = true;
  settings = {
    multisigApiPrefix: "hub",
    relayChainMultisigApiPrefix: "relay",
    assethubMigration: {},
  };
  backendApi.fetch
    .mockReset()
    .mockImplementation(async (url) =>
      url.startsWith("users/") ? { result: [] } : result(500),
    );
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("makes no requests off the homepage, when dismissed, disconnected or unsupported", async () => {
  pathname = "/account/multisigs";
  await show();
  pathname = "/";
  visible = false;
  await show();
  visible = true;
  address = "";
  await show();
  address = "alice";
  settings = {};
  await show();
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(prompt).toBeNull();
});

it.each([
  { result: [{ multisigAddress: "imported" }] },
  { error: { message: "offline" } },
])(
  "waits for an empty imported list and skips history for %j",
  async (accounts) => {
    const pending = Promise.withResolvers();
    backendApi.fetch.mockReturnValueOnce(pending.promise);
    await show();
    expect(queries()).toHaveLength(0);
    await act(async () => pending.resolve(accounts));
    expect(queries()).toHaveLength(0);
    expect(prompt).toBeNull();
  },
);

it("checks existence only and stops after a positive result or dismissal", async () => {
  await show();
  expect(queries()).toHaveLength(1);
  const query = JSON.parse(queries()[0][2].body).query;
  expect(query).toMatch(/limit: 1\b/);
  expect(query).not.toContain("signatories");
  expect(prompt.key).toBe("prompt");
  prompt.close();
  await show();
  expect(prompt).toBeNull();
  expect(queries()).toHaveLength(1);
});

it("checks the relay chain when Asset Hub is empty and aborts on navigation", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: [] })
    .mockResolvedValueOnce(result(0));
  await show();
  expect(queries().map(([url]) => new URL(url).hostname)).toEqual([
    "hub.statescan.io",
    "relay.statescan.io",
  ]);
  expect(prompt).toBeTruthy();
  pathname = "/account/multisigs";
  await show();
  expect(prompt).toBeNull();
  expect(queries()[1][2].signal.aborted).toBe(true);
});
