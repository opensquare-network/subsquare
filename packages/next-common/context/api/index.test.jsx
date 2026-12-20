// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getOriginApi } from "next-common/services/chain/api";
import { useSubAccount } from "next-common/hooks/account/useSubAccount";
import useSubAddressBalance from "next-common/utils/hooks/useSubAddressBalance";
import useQueryExistentialDeposit from "next-common/utils/hooks/chain/useQueryExistentialDeposit";
import { useFellowshipSalaryStats } from "next-common/hooks/fellowship/salary/useFellowshipSalaryStats";
import ApiProvider, { ApiProviderWithApi, useContextApi } from "./index";

let endpoint, container, root;
const dispatch = vi.fn();
vi.mock("react-redux", () => ({
  useSelector: (selector) => selector({ node: {} }),
  useDispatch: () => dispatch,
}));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: () => endpoint,
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "collectives",
  useChainSettings: () => ({ enablePapi: true }),
}));
vi.mock("next-common/context/collectives/collectives", () => ({
  useSalaryFellowshipPallet: () => "salary",
}));
vi.mock("next-common/services/chain/api", () => ({ getOriginApi: vi.fn() }));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("hides the previous connection and ignores a slower endpoint", async () => {
  const slow = Promise.withResolvers();
  const first = { name: "first", disconnect: vi.fn() };
  getOriginApi
    .mockResolvedValueOnce(first)
    .mockReturnValueOnce(slow.promise)
    .mockResolvedValueOnce({ name: "last" });
  function Probe() {
    return useContextApi()?.name ?? "waiting";
  }
  async function select(node) {
    endpoint = node;
    await act(async () =>
      root.render(
        <ApiProvider>
          <Probe />
        </ApiProvider>,
      ),
    );
  }
  await select("first");
  expect(container.textContent).toBe("first");
  await select("slow");
  expect(container.textContent).toBe("waiting");
  await select("last");
  await act(async () => slow.resolve({ name: "slow" }));
  expect(container.textContent).toBe("last");
  await select(null);
  expect(container.textContent).toBe("waiting");
  expect(first.disconnect).not.toHaveBeenCalled();
});

function makeApi() {
  const stop = vi.fn();
  const subscribeStorage = vi.fn().mockResolvedValue(stop);
  function query(name, isOptional = false) {
    const type = { isPlain: true, asPlain: name };
    return {
      key: (id) => `${name}:${id}`,
      creator: { meta: { type, modifier: { isOptional } } },
    };
  }
  const api = {
    rpc: { state: { subscribeStorage } },
    query: {
      system: { account: query("Account") },
      salary: { status: query("Salary", true) },
    },
    registry: { lookup: { getTypeDef: (type) => ({ type }) } },
    createType: (type, value) =>
      type === "Option<Salary>"
        ? { isSome: value != null, unwrap: () => value }
        : value,
    consts: { balances: { existentialDeposit: 100 } },
    derive: {
      balances: { all: vi.fn().mockResolvedValue(stop) },
      staking: { account: vi.fn().mockResolvedValue(stop) },
    },
  };
  function emit(index, value) {
    const change = { isSome: value != null, unwrap: () => value };
    act(() => subscribeStorage.mock.calls[index][1]([change]));
  }
  return { api, subscribeStorage, emit, stop };
}

function Account({ address }) {
  const { data } = useSubAccount(address);
  const { balance } = useSubAddressBalance(address);
  const deposit = useQueryExistentialDeposit();
  return [balance, deposit, data?.balanceAll, data?.stakingInfo].join("/");
}

it("shares account storage, keeps derives across updates and drops them on address changes", async () => {
  const { api, emit, subscribeStorage, stop } = makeApi();
  const late = Promise.withResolvers();
  const lateStop = vi.fn();
  const balances = api.derive.balances.all;
  const staking = api.derive.staking.account;
  staking.mockReturnValueOnce(late.promise);
  async function render(address) {
    await act(async () =>
      root.render(
        <ApiProviderWithApi api={api}>
          <Account address={address} />
        </ApiProviderWithApi>,
      ),
    );
  }
  const account = (free) => ({
    data: { free: { toJSON: () => free }, reserved: { toJSON: () => 5 } },
  });
  await render("Alice");
  expect(subscribeStorage).toHaveBeenCalledTimes(1);
  expect(subscribeStorage.mock.calls[0][0]).toEqual(["Account:Alice"]);
  emit(0, account("9007199254740993"));
  act(() => balances.mock.calls[0][1](1));
  act(() => staking.mock.calls[0][1](2));
  expect(container.textContent).toBe("9007199254740998/100/1/2");
  emit(0, account(10));
  expect(container.textContent).toBe("15/100/1/2");
  expect(balances).toHaveBeenCalledOnce();
  expect(staking).toHaveBeenCalledOnce();
  await render("Bob");
  expect(container.textContent).toBe("0/100//");
  vi.runOnlyPendingTimers();
  emit(1, account(25));
  act(() => staking.mock.calls[0][1](99));
  await act(async () => late.resolve(lateStop));
  expect(container.textContent).toBe("30/100//");
  expect(lateStop).toHaveBeenCalledOnce();
  expect(stop).toHaveBeenCalledTimes(2);
  await act(async () =>
    root.render(
      <ApiProviderWithApi api={null}>
        <Account address="Bob" />
      </ApiProviderWithApi>,
    ),
  );
  expect(container.textContent).toBe("0/0//");
});

it("clears removed salary status and does not carry cycles over to another API", async () => {
  const first = makeApi();
  const second = makeApi();
  function Salary() {
    return useFellowshipSalaryStats()?.cycleStart ?? "none";
  }
  async function render(api) {
    await act(async () =>
      root.render(
        <ApiProviderWithApi api={api}>
          <Salary />
          <Salary />
        </ApiProviderWithApi>,
      ),
    );
  }
  await render(first.api);
  first.emit(0, { toJSON: () => ({ cycleStart: 7 }) });
  expect(container.textContent).toBe("77");
  expect(first.subscribeStorage).toHaveBeenCalledOnce();
  await render(second.api);
  expect(container.textContent).toBe("nonenone");
  second.emit(0, { toJSON: () => ({ cycleStart: 0 }) });
  expect(container.textContent).toBe("00");
  second.emit(0, null);
  expect(container.textContent).toBe("nonenone");
});
