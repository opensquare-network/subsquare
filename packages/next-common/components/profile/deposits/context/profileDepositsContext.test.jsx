// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePathname } from "next/navigation";
import { useChainSettings } from "next-common/context/chain";
import { useContextApi } from "next-common/context/api";
import { useContextPapi } from "next-common/context/papi";
import { usePageProps } from "next-common/context/page";
import useSubscribeIdentityDeposit from "next-common/hooks/account/deposit/fetch/identity";
import queryAddressReferendaDeposits from "next-common/hooks/account/deposit/referenda/deposits";
import { queryAddressDeposits as queryDemocracyAddressDeposits } from "next-common/hooks/account/deposit/useFetchMyDemocracyDeposits";
import { queryAddressDeposits as queryTreasuryProposalAddressDeposits } from "next-common/hooks/account/deposit/useFetchMyTreasuryDeposits/useFetchMyTreasuryProposalDeposits";
import { queryAddressDeposits as queryBountyAddressDeposits } from "next-common/hooks/account/deposit/useFetchMyTreasuryDeposits/useFetchMyTreasuryBountyDeposits";
import { queryAddressDeposits as queryTipAddressDeposits } from "next-common/hooks/account/deposit/useFetchMyTreasuryDeposits/useFetchMyTreasuryTipDeposits";
import queryAddressPreimageDeposits from "next-common/hooks/account/deposit/fetch/preimage";
import queryAddressPreimageDepositsPapi from "next-common/hooks/account/deposit/fetch/preimage/papi";
import {
  ProfileDepositsProvider,
  useProfileDeposits,
} from "./profileDepositsContext";
import { DEPOSIT_QUERY_STATUS as STATUS } from "next-common/hooks/deposits/useDepositQuery";

vi.mock("react-redux", () => ({ useSelector: vi.fn(() => 0) }));
vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("next-common/context/chain", () => ({ useChainSettings: vi.fn() }));
vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/context/papi", () => ({ useContextPapi: vi.fn() }));
vi.mock("next-common/context/page", () => ({ usePageProps: vi.fn() }));
vi.mock("@polkadot/util-crypto", () => ({
  isAddress: (address) => typeof address === "string" && address.length > 20,
}));
vi.mock("next-common/utils/viewfuncs/isPolkadotAddress", () => ({
  isPolkadotAddress: (address) =>
    typeof address === "string" &&
    /^[A-HJ-NP-Za-km-z1-9]{46,49}$/.test(address),
}));
vi.mock("next-common/utils/mixedChainUtil", () => ({
  tryConvertToEvmAddress: (address) => address,
}));
vi.mock("next-common/store/reducers/preImagesSlice", () => ({
  preImagesTriggerSelector: () => 0,
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/hooks/account/deposit/referenda/deposits", () => ({
  default: vi.fn(),
}));
vi.mock(
  "next-common/hooks/account/deposit/useFetchMyDemocracyDeposits",
  () => ({
    queryAddressDeposits: vi.fn(),
  }),
);
vi.mock(
  "next-common/hooks/account/deposit/useFetchMyTreasuryDeposits/useFetchMyTreasuryProposalDeposits",
  () => ({ queryAddressDeposits: vi.fn() }),
);
vi.mock(
  "next-common/hooks/account/deposit/useFetchMyTreasuryDeposits/useFetchMyTreasuryBountyDeposits",
  () => ({ queryAddressDeposits: vi.fn() }),
);
vi.mock(
  "next-common/hooks/account/deposit/useFetchMyTreasuryDeposits/useFetchMyTreasuryTipDeposits",
  () => ({ queryAddressDeposits: vi.fn() }),
);
vi.mock("next-common/hooks/account/deposit/fetch/preimage", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/hooks/account/deposit/fetch/preimage/papi", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/hooks/account/deposit/fetch/identity", () => ({
  default: vi.fn(),
}));

const ADDRESS = "15oF4uVJwmo4TdGW7VfQxNLavjCXviqxT9S1MgbjMNHr6Sp5";
const OTHER_ADDRESS = "14Gjs1TD93gnwEBfDMHoCgsuf1s2TVKUP6Z1qKmAZnZ8cW5q";

const baseModules = {
  referenda: true,
  fellowship: true,
  democracy: false,
  treasury: {
    proposals: true,
    bounties: true,
    tips: { archived: false },
  },
  proxy: true,
};

const identityState = {
  identityName: "Alice",
  identityDeposit: "100",
  subsDeposit: "0",
  subs: [],
  loading: false,
  error: null,
};

let root;
let current;
let api;
let proxies;

function Probe() {
  current = useProfileDeposits();
  return null;
}

function defer() {
  return Promise.withResolvers();
}

function show(pathname, address = ADDRESS, modules = baseModules) {
  usePathname.mockReturnValue(pathname);
  usePageProps.mockReturnValue({ id: address });
  useChainSettings.mockReturnValue({ modules, enablePapi: false });
  useContextApi.mockReturnValue(api);
  useContextPapi.mockReturnValue({ api: null, checkPallet: () => false });
  return act(async () =>
    root.render(
      <ProfileDepositsProvider address={address}>
        <Probe />
      </ProfileDepositsProvider>,
    ),
  );
}

async function flush() {
  await act(async () => {});
}

function resolveAllDefaults() {
  queryAddressReferendaDeposits.mockImplementation(
    async (_api, _address, pallet) =>
      pallet === "referenda"
        ? {
            submissionDeposits: [{ referendumIndex: 1 }],
            decisionDeposits: [{ referendumIndex: 2 }],
          }
        : { submissionDeposits: [], decisionDeposits: [] },
  );
  queryDemocracyAddressDeposits.mockResolvedValue([{ proposalIndex: 1 }]);
  queryTreasuryProposalAddressDeposits.mockResolvedValue([
    { proposalIndex: 1 },
    { proposalIndex: 2 },
  ]);
  queryBountyAddressDeposits.mockResolvedValue({
    bonds: [{ proposalIndex: 1 }],
    curatorDeposits: [],
  });
  queryTipAddressDeposits.mockResolvedValue([{ hash: "0x1" }]);
  queryAddressPreimageDeposits.mockResolvedValue(
    Array.from({ length: 12 }, (_, index) => ({ hash: `0x${index}` })),
  );
  proxies.mockResolvedValue({
    toJSON: () => [[{ delegatee: "x" }], 100],
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  proxies = vi.fn();
  api = {
    query: {
      referenda: { referendumInfoFor: {} },
      fellowshipReferenda: { referendumInfoFor: {} },
      democracy: { depositOf: {} },
      treasury: { proposals: {} },
      bounties: { bounties: {} },
      tips: { tips: {} },
      preimage: { statusFor: {} },
      proxy: { proxies },
      identity: { identityOf: {}, subsOf: {} },
    },
  };
  useSubscribeIdentityDeposit.mockReturnValue({ ...identityState });
  resolveAllDefaults();
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("ProfileDepositsProvider", () => {
  it("does not query anything until the deposits tab is active", async () => {
    await show(`/user/${ADDRESS}/identity`);

    expect(queryAddressReferendaDeposits).not.toHaveBeenCalled();
    expect(queryDemocracyAddressDeposits).not.toHaveBeenCalled();
    expect(queryTreasuryProposalAddressDeposits).not.toHaveBeenCalled();
    expect(queryBountyAddressDeposits).not.toHaveBeenCalled();
    expect(queryTipAddressDeposits).not.toHaveBeenCalled();
    expect(queryAddressPreimageDeposits).not.toHaveBeenCalled();
    expect(proxies).not.toHaveBeenCalled();
    expect(useSubscribeIdentityDeposit).toHaveBeenCalledWith(null, 0);
    expect(current.count).toBeNull();
    expect(current.referenda.status).toBe(STATUS.IDLE);
  });

  it("loads every source once the deposits tab is active and keeps an accurate count", async () => {
    const referendaDeferred = defer();
    queryAddressReferendaDeposits.mockImplementation(
      (_api, _address, pallet) =>
        pallet === "referenda"
          ? referendaDeferred.promise
          : Promise.resolve({ submissionDeposits: [], decisionDeposits: [] }),
    );

    await show(`/user/${ADDRESS}/deposits`);
    await flush();

    expect(queryAddressReferendaDeposits).toHaveBeenCalledWith(
      api,
      ADDRESS,
      "referenda",
    );
    expect(queryAddressReferendaDeposits).toHaveBeenCalledWith(
      api,
      ADDRESS,
      "fellowshipReferenda",
    );
    expect(queryTreasuryProposalAddressDeposits).toHaveBeenCalledWith(
      api,
      ADDRESS,
    );
    expect(queryBountyAddressDeposits).toHaveBeenCalledWith(api, ADDRESS);
    expect(queryTipAddressDeposits).toHaveBeenCalledWith(api, ADDRESS);
    expect(queryAddressPreimageDeposits).toHaveBeenCalledWith(api, ADDRESS);
    expect(queryDemocracyAddressDeposits).not.toHaveBeenCalled();
    expect(proxies).toHaveBeenCalledWith(ADDRESS);
    expect(useSubscribeIdentityDeposit).toHaveBeenCalledWith(ADDRESS, 0);

    expect(current.referenda.status).toBe(STATUS.LOADING);
    expect(current.count).toBeNull();

    await act(async () =>
      referendaDeferred.resolve({
        submissionDeposits: [{ referendumIndex: 1 }],
        decisionDeposits: [{ referendumIndex: 2 }],
      }),
    );
    await flush();

    expect(current.referenda.status).toBe(STATUS.SUCCESS);
    expect(current.preimage.data.items).toHaveLength(10);
    expect(current.preimage.data.total).toBe(12);
    expect(current.proxy.data).toEqual({
      items: [{ delegatee: "x" }],
      total: 1,
      balance: 100,
    });
    expect(current.identity.data.depositsCount).toBe(1);
    // referenda 2 + fellowship 0 + treasury 4 + preimage 12 + identity 1 + proxy 1
    expect(current.count).toBe(20);
  });

  it("keeps loaded deposits and the tab count when switching tabs", async () => {
    await show(`/user/${ADDRESS}/deposits`);
    await flush();
    await flush();
    expect(current.count).toBe(20);

    const referendaCalls = queryAddressReferendaDeposits.mock.calls.length;
    const preimageCalls = queryAddressPreimageDeposits.mock.calls.length;

    await show(`/user/${ADDRESS}/posted`);
    await flush();

    expect(current.count).toBe(20);
    expect(queryAddressReferendaDeposits).toHaveBeenCalledTimes(referendaCalls);
    expect(queryAddressPreimageDeposits).toHaveBeenCalledTimes(preimageCalls);
  });

  it("ignores a late response from the previous address", async () => {
    const oldDeferred = defer();
    const newDeferred = defer();
    queryAddressReferendaDeposits.mockImplementation(
      (_api, address, pallet) => {
        if (pallet !== "referenda") {
          return Promise.resolve({
            submissionDeposits: [],
            decisionDeposits: [],
          });
        }
        return address === ADDRESS ? oldDeferred.promise : newDeferred.promise;
      },
    );

    await show(`/user/${ADDRESS}/deposits`);
    await flush();
    expect(queryAddressReferendaDeposits).toHaveBeenCalledWith(
      api,
      ADDRESS,
      "referenda",
    );

    await show(`/user/${OTHER_ADDRESS}/deposits`, OTHER_ADDRESS);
    await flush();
    expect(queryAddressReferendaDeposits).toHaveBeenCalledWith(
      api,
      OTHER_ADDRESS,
      "referenda",
    );
    expect(current.referenda.status).toBe(STATUS.LOADING);

    await act(async () =>
      newDeferred.resolve({
        submissionDeposits: [{ referendumIndex: 9 }],
        decisionDeposits: [],
      }),
    );
    await flush();
    await act(async () =>
      oldDeferred.resolve({
        submissionDeposits: [{ referendumIndex: 1 }, { referendumIndex: 2 }],
        decisionDeposits: [{ referendumIndex: 3 }],
      }),
    );
    await flush();

    expect(current.referenda.data).toEqual({
      submissionDeposits: [{ referendumIndex: 9 }],
      decisionDeposits: [],
    });
  });

  it("reports a failed source without a partial count and retries it", async () => {
    queryAddressReferendaDeposits.mockRejectedValueOnce(new Error("rpc down"));

    await show(`/user/${ADDRESS}/deposits`);
    await flush();
    await flush();

    expect(current.referenda.status).toBe(STATUS.ERROR);
    expect(current.referenda.error).toBeInstanceOf(Error);
    expect(current.count).toBeNull();

    await act(async () => current.referenda.retry());
    await flush();
    await flush();

    expect(current.referenda.status).toBe(STATUS.SUCCESS);
    expect(current.count).toBe(20);
  });

  it("settles sources whose module is disabled without querying them", async () => {
    const modules = { ...baseModules, fellowship: false };
    await show(`/user/${ADDRESS}/deposits`, ADDRESS, modules);
    await flush();
    await flush();

    expect(
      queryAddressReferendaDeposits.mock.calls.some(
        ([, , pallet]) => pallet === "fellowshipReferenda",
      ),
    ).toBe(false);
    expect(current.fellowship.status).toBe(STATUS.SUCCESS);
    expect(current.fellowship.data).toEqual({
      submissionDeposits: [],
      decisionDeposits: [],
    });
    expect(current.count).toBe(20);
  });

  it("loads democracy deposits when the module is active", async () => {
    await show(`/user/${ADDRESS}/deposits`, ADDRESS, {
      ...baseModules,
      democracy: true,
    });
    await flush();
    await flush();

    expect(queryDemocracyAddressDeposits).toHaveBeenCalledWith(api, ADDRESS);
    expect(current.democracy.data).toEqual([{ proposalIndex: 1 }]);
    expect(current.count).toBe(21);
  });

  it("uses the papi preimage query when enabled", async () => {
    queryAddressPreimageDepositsPapi.mockResolvedValue([
      { hash: "0x1" },
      { hash: "0x2" },
    ]);
    usePathname.mockReturnValue(`/user/${ADDRESS}/deposits`);
    usePageProps.mockReturnValue({ id: ADDRESS });
    useChainSettings.mockReturnValue({
      modules: baseModules,
      enablePapi: true,
    });
    useContextApi.mockReturnValue(api);
    useContextPapi.mockReturnValue({
      api: { query: { Preimage: {} } },
      checkPallet: (name) => name === "Preimage",
    });
    await act(async () =>
      root.render(
        <ProfileDepositsProvider address={ADDRESS}>
          <Probe />
        </ProfileDepositsProvider>,
      ),
    );
    await flush();
    await flush();

    expect(queryAddressPreimageDepositsPapi).toHaveBeenCalled();
    expect(queryAddressPreimageDeposits).not.toHaveBeenCalled();
    expect(current.preimage.data).toEqual({
      items: [{ hash: "0x1" }, { hash: "0x2" }],
      total: 2,
    });
  });
});
