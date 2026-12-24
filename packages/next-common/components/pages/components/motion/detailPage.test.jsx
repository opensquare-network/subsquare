// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { usePageProps } from "next-common/context/page";
import { useChain } from "next-common/context/chain";
import { usePostTitle, usePost } from "next-common/context/post";
import { useCollectivePallet } from "next-common/context/collective";
import useCouncilPallet from "next-common/hooks/collective/useCouncilPallet";
import useTechcommPallet from "next-common/hooks/techcomm/useTechcommPallet";
import MotionDetailPage from "./detailPage";

vi.mock("next-common/context/page", () => ({
  usePageProps: vi.fn(),
  usePageProperties: () => ({}),
}));
vi.mock("next-common/context/chain", () => ({ useChain: vi.fn() }));
vi.mock("next-common/context/papi", () => ({ useContextPapi: () => ({}) }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("react-redux", () => ({ useSelector: () => 6000 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("next-common/components/layout/DetailLayout", () => ({
  default: ({ children, hasSidebar, seoInfo }) => (
    <main data-sidebar={hasSidebar} data-title={seoInfo.title}>
      {children}
    </main>
  ),
}));
vi.mock("next-common/components/detail/maybeSimaContent", () => ({
  default: "article",
}));
vi.mock("next-common/components/detail/common/contentWithComment", () => ({
  default: "section",
}));
vi.mock("next-common/components/checkUnFinalizedBase", () => ({
  default: () => "pending",
}));
vi.mock("./commonMotionDetail", () => ({
  default: function Probe() {
    return <h1 data-pallet={useCollectivePallet()}>{usePostTitle()}</h1>;
  },
}));

let root, container;
function render(props) {
  act(() => root.render(<MotionDetailPage {...props} />));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  usePageProps.mockReturnValue({ id: "0" });
  container = document.createElement("div");
  root = createRoot(container);
  backendApi.fetch.mockResolvedValue({});
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const first = Object.freeze({
  height: 0,
  hash: "0xabc",
  title: "First",
  state: "Voting",
  onchainData: { state: { state: "Voting" } },
});
it.each([
  ["council", "motions"],
  ["generalCouncil", "motions"],
  ["allianceMotion", "alliance/motions"],
  ["financialCouncil", "financial-motions"],
  ["communityCouncil", "community-council/motions"],
  ["technicalCommittee", "tech-comm/motions"],
  ["technicalCollective", "tech-comm/motions"],
])("provides the %s pallet and polls its API", async (pallet, apiPath) => {
  render({ detail: first, pallet });
  expect(container.querySelector("main").dataset.sidebar).toBe("true");
  expect(container.querySelector("article section h1").dataset.pallet).toBe(
    pallet,
  );
  expect(container.textContent).toBe("First");
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(backendApi.fetch.mock.calls[0][0]).toBe(`${apiPath}/0_0xabc`);
});
it.each([
  ["polkadot", "council", "technicalCommittee"],
  ["acala", "generalCouncil", "technicalCommittee"],
  ["karura", "generalCouncil", "technicalCommittee"],
  ["hyperbridge", "council", "technicalCollective"],
])("preserves chain-specific pallet names for %s", (chain, council, tech) => {
  useChain.mockReturnValue(chain);
  function Pallets() {
    return `${useCouncilPallet()}/${useTechcommPallet()}`;
  }
  act(() => root.render(<Pallets />));
  expect(container.textContent).toBe(`${council}/${tech}`);
});
it("isolates two motions with the same hash and stops refreshing at finality", async () => {
  const pending = Promise.withResolvers();
  const next = { ...first, height: 1, title: "Second" };
  backendApi.fetch.mockReturnValueOnce(pending.promise).mockResolvedValueOnce({
    result: { ...next, title: "Closed", onchainData: { isFinal: true } },
  });
  render({ pallet: "council", detail: first });
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  const [path, , { signal }] = backendApi.fetch.mock.calls[0];
  expect(path).toBe("motions/0_0xabc");
  render({ pallet: "council", detail: next });
  expect(signal.aborted).toBe(true);
  await act(async () => pending.resolve({ result: first }));
  expect(container.textContent).toBe("Second");
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(backendApi.fetch.mock.calls[1][0]).toBe("motions/1_0xabc");
  expect(container.querySelector("main").dataset.title).toBe("Closed");
  await act(async () => vi.advanceTimersByTimeAsync(30000));
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});
it("allows off-chain actions and a sidebar-free body reading the current post", async () => {
  function Custom() {
    return usePost().title;
  }
  render({
    detail: first,
    pallet: "technicalCommittee",
    ActionsProvider: "aside",
    hasSidebar: false,
    children: <Custom />,
  });
  expect(container.querySelector("main").dataset.sidebar).toBe("false");
  expect(container.querySelector("aside section").textContent).toBe("First");
  backendApi.fetch.mockResolvedValueOnce({
    result: { ...first, title: "Updated" },
  });
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(backendApi.fetch.mock.calls[0][0]).toBe("tech-comm/motions/0_0xabc");
  expect(container.textContent).toBe("Updated");
});
it("does not mount actions or start polling on a pending page", async () => {
  render({ pallet: "allianceMotion", detail: null });
  expect(container.textContent).toBe("pending");
  expect(container.querySelector("section")).toBeNull();
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(backendApi.fetch).not.toHaveBeenCalled();
});
