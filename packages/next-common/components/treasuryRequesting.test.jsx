// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import useTreasuryRequesting from "next-common/hooks/useTreasuryRequesting";
import RequestingPrompt from "./overview/confirmingReferendaStats/requestingPrompt";
import TotalRequestingAssets from "./totalRequestingAssets";

let root, container, enabled, quote, pathname, view;
const native = { symbol: "DOT", decimals: 10 };
const dot = { symbol: "DOT", amount: "10000000000" };
const usdc = { symbol: "USDC", amount: "2500000" };
const response = (requestingSpends = [], confirmingSpends = []) => ({
  result: { requestingSpends, confirmingSpends },
});

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({
    ...native,
    modules: { referenda: { displayTreasuryRequesting: enabled } },
  }),
}));
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  CACHE_KEY: { totalRequestingAssets: "total-requesting-assets" },
}));
vi.mock("next-common/utils/consts/settings", () => ({ default: () => native }));
vi.mock("next-common/hooks/useFiatPrice", () => ({
  useFiatPriceSnapshot: () => quote,
}));
vi.mock("next/router", () => ({ useRouter: () => ({ pathname }) }));
vi.mock("@osn/icons/subsquare", () => ({ SystemClose: "button" }));
vi.mock("./scrollPrompt", () => ({ PromptTypes: {}, colorStyle: {} }));
vi.mock("./styled/containers/greyPanel", () => ({ GreyPanel: "section" }));
vi.mock("./link", () => ({ default: "a" }));
vi.mock("./valueDisplay", () => ({
  default: ({ prefix, value }) => `${prefix}${value.toFixed()}`,
}));

function Probe() {
  view = useTreasuryRequesting();
  return null;
}

async function render(element = <Probe />) {
  await act(async () => root.render(element));
  return container.textContent.replaceAll("\u00a0", " ");
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  enabled = true;
  quote = { loading: false };
  pathname = "/";
});

afterEach(() => {
  act(() => root.unmount());
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("aborts disabled and unmounted requests and ignores late responses", async () => {
  const old = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(old.promise);
  await render();
  expect(view.loading).toBe(true);
  const [path, , options] = backendApi.fetch.mock.calls[0];
  expect(path).toBe("/gov2/referenda/treasury-requesting");
  expect(options.signal.aborted).toBe(false);
  enabled = false;
  await render();
  expect(options.signal.aborted).toBe(true);
  expect(view.loading).toBe(false);
  expect(backendApi.fetch).toHaveBeenCalledTimes(1);

  enabled = true;
  backendApi.fetch.mockResolvedValueOnce(response([usdc]));
  await render();
  await act(async () => old.resolve(response()));
  expect(view.requestingValue.toFixed()).toBe("2.5");
  await render(null);
  expect(backendApi.fetch.mock.calls[1][2].signal.aborted).toBe(true);
});

it.each([
  { error: { message: "offline" } },
  { result: null },
  { result: { requestingSpends: [] } },
  { result: { requestingSpends: {}, confirmingSpends: [] } },
])(
  "reports a failed or invalid response %j without a fake zero",
  async (raw) => {
    backendApi.fetch.mockResolvedValueOnce(raw);
    await render();
    expect(view).toMatchObject({
      failed: true,
      loading: false,
      confirmingValue: null,
      requestingValue: null,
    });
  },
);

it("settles empty arrays as zero without waiting for the quote", async () => {
  quote = { loading: true };
  backendApi.fetch.mockResolvedValue(response());
  await render();
  expect(view).toMatchObject({ failed: false, loading: false });
  expect(view.requestingValue.isZero()).toBe(true);
  expect(await render(<TotalRequestingAssets />)).toBe("");
});

it("keeps the count without reading treasury data on disabled chains", async () => {
  enabled = false;
  quote = { loading: true };
  expect(await render(<RequestingPrompt confirmingCount={1} />)).toContain(
    "There is 1 referendum confirming.",
  );
  expect(await render(<TotalRequestingAssets />)).toBe("");
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("keeps confirmed zero while the native request awaits its quote", async () => {
  quote = { loading: true };
  backendApi.fetch.mockResolvedValueOnce(response([dot]));
  expect(await render(<TotalRequestingAssets />)).toContain(
    "Confirming$0·RequestingLoading...",
  );
  quote = { price: 4, loading: false };
  expect(await render(<TotalRequestingAssets />)).toContain(
    "Confirming$0·Requesting$4",
  );
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("keeps the count and link while pending and on failure", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  const onClose = vi.fn();
  const prompt = <RequestingPrompt confirmingCount={1} onClose={onClose} />;
  expect(await render(prompt)).toContain("There is 1 referendum confirming.");
  await act(async () => pending.resolve({ error: { message: "offline" } }));
  expect(container.textContent).toContain("referendum confirming");
  expect(container.textContent).not.toContain("$");
  expect(container.querySelector("a").getAttribute("href")).toBe("/referenda");
  act(() => container.querySelector("button").click());
  expect(onClose).toHaveBeenCalledOnce();
});

it("shows stablecoins on the home page while DOT is loading", async () => {
  quote = { loading: true };
  backendApi.fetch.mockResolvedValueOnce(response([usdc, dot], [usdc]));
  expect(await render(<RequestingPrompt confirmingCount={2} />)).toContain(
    "There are 2 referenda confirming, requesting $2.5.  Check them here.",
  );
});

it("marks partial confirming amounts and revalues them without a refetch", async () => {
  backendApi.fetch.mockResolvedValueOnce(response([usdc, dot], [usdc, dot]));
  const prompt = () => <RequestingPrompt confirmingCount={2} />;
  expect(await render(prompt())).toContain("requesting $2.5 (partial)");
  quote = { price: "3.1", loading: false };
  expect(await render(prompt())).toContain("requesting $5.6.");
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("labels each total independently and preserves the link and dismissal", async () => {
  quote = { loading: true };
  backendApi.fetch.mockResolvedValueOnce(response([usdc, dot], [usdc]));
  expect(await render(<TotalRequestingAssets />)).toContain(
    "Treasury Requesting:Confirming$2.5·Requesting$2.5 (partial)",
  );
  expect(container.querySelector("a").getAttribute("href")).toBe(
    "/referenda?is_treasury=true&ongoing=true",
  );
  quote = { price: 2, loading: false };
  pathname = "/referenda";
  expect(await render(<TotalRequestingAssets />)).toBe(
    "Treasury Requesting:Confirming$2.5·Requesting$4.5",
  );
  expect(container.querySelector("a")).toBeNull();
  act(() => container.querySelector("button").click());
  expect(container.textContent).toBe("");
  expect(sessionStorage.getItem("total-requesting-assets")).toBe("true");
});

it("distinguishes unavailable amounts from zero and partial totals", async () => {
  backendApi.fetch.mockResolvedValueOnce(response([dot, usdc], [dot]));
  expect(await render(<TotalRequestingAssets />)).toContain(
    "ConfirmingUnavailable·Requesting$2.5 (partial)",
  );
});

it("distinguishes a failed treasury read from an empty response", async () => {
  backendApi.fetch.mockRejectedValueOnce(new Error("offline"));
  expect(await render(<TotalRequestingAssets />)).toContain(
    "Treasury Requesting:Unavailable",
  );
});
