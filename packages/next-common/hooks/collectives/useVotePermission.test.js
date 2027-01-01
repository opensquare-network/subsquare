import { beforeEach, expect, it, vi } from "vitest";
import { useChain } from "next-common/context/chain";
import { useRankedCollectivePallet } from "next-common/context/collectives/collectives";
import useSubStorage from "next-common/hooks/common/useSubStorage";
import useSubCollectiveRank from "./useSubCollectiveRank";
import useVotePermission from "./useVotePermission";

vi.mock("next-common/context/chain", () => ({ useChain: vi.fn() }));
vi.mock("next-common/context/post/gov2/track", () => ({
  useTrack: () => ({ id: 41 }),
}));
vi.mock("next-common/context/collectives/collectives", () => ({
  useRankedCollectivePallet: vi.fn(),
}));
vi.mock("next-common/hooks/common/useSubStorage", () => ({ default: vi.fn() }));
vi.mock("./useSubCollectiveRank", () => ({ default: vi.fn() }));

const signer = { address: "Bob", proxyAddress: "Alice" };
const grant = (track) => ({ delegate: "Bob", proxyType: { track }, delay: 0 });

beforeEach(() => {
  useChain.mockReturnValue("collectives");
  useRankedCollectivePallet.mockReturnValue("fellowshipCollective");
  useSubCollectiveRank.mockReturnValue({ rank: 3 });
  useSubStorage.mockReturnValue({ result: [[grant(42), grant(41)]] });
});

it("requires both a matching grant and the delegator's rank", () => {
  expect(useVotePermission(signer)).toEqual({});
  expect(useSubCollectiveRank).toHaveBeenCalledWith(
    "Alice",
    "fellowshipCollective",
  );

  useSubCollectiveRank.mockReturnValue({ rank: 2 });
  expect(useVotePermission(signer).reason).toContain("rank >= 3");
});

it("rechecks the selected proxy, including while permissions are loading", () => {
  const selected = {
    address: "Bob",
    selectedProxyAddress: "Alice",
    realAddress: "Alice",
  };
  expect(
    useVotePermission({ ...selected, selectedProxyType: { track: 42 } }).reason,
  ).toContain("#41");
  expect(
    useVotePermission({ ...selected, selectedProxyType: { track: 41 } }),
  ).toEqual({});

  useSubStorage.mockReturnValue({ loading: true });
  expect(useVotePermission(selected).loading).toBe(true);
  useSubStorage.mockReturnValue({ result: [[]] });
  expect(useVotePermission(selected).reason).toContain("#41");
});

it("does not apply Fellowship tracks to Ambassador votes", () => {
  useRankedCollectivePallet.mockReturnValue("ambassadorCollective");
  expect(useVotePermission(signer).reason).toContain("Ambassador");
});

it("skips proxy subscriptions for direct voters and other chains", () => {
  expect(useVotePermission({ address: "Alice" })).toEqual({});
  expect(useSubStorage.mock.lastCall[3].skip).toBe(true);

  useChain.mockReturnValue("kusama");
  expect(useVotePermission(signer)).toEqual({});
  expect(useSubStorage.mock.lastCall[3].skip).toBe(true);
});
