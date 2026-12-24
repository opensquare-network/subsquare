// @vitest-environment jsdom
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { request } from "graphql-request";
import StakingRewardsList from "./index";

vi.mock("graphql-request", () => ({ gql: String.raw, request: vi.fn() }));
vi.mock("next-common/utils/constants", () => ({ defaultPageSize: 25 }));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "relay",
  useChainSettings: () => ({ graphqlApiSubDomain: "relay" }),
}));
vi.mock("next-common/utils/statescan", () => ({
  getStatescanDomain: () => "relay",
}));
vi.mock("./columns/timeAge", () => ({
  useStakingRewardsTimeAgeColumn: vi.fn(),
}));
vi.mock("./columns/extrinsicId", () => ({
  useStakingRewardsExtrinsicIdColumn: vi.fn(),
}));
vi.mock("./columns/dest", () => ({ useStakingRewardsDestColumn: vi.fn() }));
vi.mock("./columns/validator", () => ({
  useStakingRewardsValidatorColumn: vi.fn(),
}));
vi.mock("./columns/amount", () => ({ useStakingRewardsAmountColumn: vi.fn() }));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ columnsDef, data, loading, noDataText }) =>
    loading
      ? "Loading"
      : data.length
      ? data.map(columnsDef[0].render)
      : noDataText,
}));
vi.mock("next-common/components/pagination/usePaginationComponent", () => ({
  default: function usePaginationComponent(total, pageSize) {
    const [page, setPage] = useState(1);
    const count = Math.max(1, Math.ceil(total / pageSize));
    return {
      page,
      setPage,
      component: (
        <nav>
          <output>
            {page} of {count}
          </output>
          {Array.from({ length: count }, (_, i) => (
            <button key={i} onClick={() => setPage(i + 1)}>
              {i + 1}
            </button>
          ))}
        </nav>
      ),
    };
  },
}));

let root, container, onTotalChange;

function rewards(total, blockHeight) {
  const items = blockHeight
    ? [{ indexer: { blockHeight, eventIndex: 11 } }]
    : [];
  return { stakingRewards: { items, total } };
}

async function show(address = "alice") {
  await act(async () =>
    root.render(
      <StakingRewardsList address={address} onTotalChange={onTotalChange} />,
    ),
  );
}

async function click(label) {
  const button = [...container.querySelectorAll("button")].find(
    (item) => item.textContent === label,
  );
  expect(button).toBeDefined();
  await act(async () => button.click());
}

function expectFailure() {
  expect(container.textContent).toContain("Failed to load staking rewards");
  expect(container.textContent).not.toContain("No staking rewards");
  expect(container.textContent).not.toContain("999101-11");
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  onTotalChange = vi.fn();
  request.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("distinguishes the first failure from an empty result and retries page one", async () => {
  request
    .mockRejectedValueOnce(new Error("503"))
    .mockResolvedValueOnce(rewards(0));
  await show();
  expectFailure();
  expect(onTotalChange).toHaveBeenLastCalledWith(null);
  await click("Retry");
  expect(request.mock.calls.map((call) => call[2].offset)).toEqual([0, 0]);
  expect(container.textContent).toContain("No staking rewards");
  expect(container.textContent).not.toContain("Retry");
  expect(onTotalChange).toHaveBeenLastCalledWith(0);
});

it("keeps the pager and total but hides page one when page two fails and retries", async () => {
  const retry = Promise.withResolvers();
  request
    .mockResolvedValueOnce(rewards(63, 999101))
    .mockRejectedValueOnce(new Error("503"))
    .mockReturnValueOnce(retry.promise);
  await show();
  expect(container.textContent).toContain("999101-11");
  await click("2");
  expectFailure();
  expect(container.querySelector("output").textContent).toBe("2 of 3");
  expect(onTotalChange).toHaveBeenLastCalledWith(63);
  await click("Retry");
  expect(request).toHaveBeenCalledTimes(3);
  expect(request).toHaveBeenLastCalledWith(
    "https://relay.statescan.io/graphql",
    expect.stringContaining("GetAccountStakingRewards"),
    { address: "alice", limit: 25, offset: 25 },
  );
  expect(container.textContent).toContain("Loading");
  expect(container.textContent).not.toContain("Retry");
  expect(container.querySelector("output").textContent).toBe("2 of 3");
  expect(onTotalChange).toHaveBeenLastCalledWith(63);
  await act(async () => retry.resolve(rewards(64, 999102)));
  expect(container.textContent).toContain("999102-11");
  expect(container.textContent).not.toContain("999101-11");
  expect(onTotalChange).toHaveBeenLastCalledWith(64);
});

it("drops the previous account's pagination on a failed account switch", async () => {
  request
    .mockResolvedValueOnce(rewards(63, 999101))
    .mockResolvedValueOnce(rewards(63, 999102))
    .mockRejectedValueOnce(new Error("503"));
  await show();
  await click("2");
  await show("bob");
  expect(request.mock.calls.map((call) => call[2].offset)).toEqual([0, 25, 0]);
  expect(container.textContent).not.toContain("999102-11");
  expect(container.querySelector("output").textContent).toBe("1 of 1");
  expect(onTotalChange).toHaveBeenLastCalledWith(null);
  expectFailure();
});

it("clears the old pager and returns to page one on a successful zero total", async () => {
  request
    .mockResolvedValueOnce(rewards(63, 999101))
    .mockResolvedValue(rewards(0));
  await show();
  await click("3");
  expect(request.mock.calls.map((call) => call[2].offset)).toEqual([0, 50]);
  expect(container.querySelector("output").textContent).toBe("1 of 1");
  expect(container.textContent).toContain("No staking rewards");
  expect(onTotalChange).toHaveBeenLastCalledWith(0);
});

it("fetches the last valid page when the total shrinks", async () => {
  request
    .mockResolvedValueOnce(rewards(63, 999101))
    .mockResolvedValueOnce(rewards(26))
    .mockResolvedValueOnce(rewards(26, 999102));
  await show();
  await click("3");
  expect(request.mock.calls.map((call) => call[2].offset)).toEqual([0, 50, 25]);
  expect(container.querySelector("output").textContent).toBe("2 of 2");
  expect(container.textContent).toContain("999102-11");
  expect(onTotalChange).toHaveBeenLastCalledWith(26);
});
