import { it, expect, vi } from "vitest";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import readRemainingActions from "./readRemainingActions";

vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: vi.fn(() => false),
}));

const num = (n) => ({ toNumber: () => n });
const prior = [num(0), 0];
const standard = {
  isStandard: true,
  asStandard: { balance: 80, vote: { isAye: true, conviction: num(2) } },
};
const casting = (...ids) => ({
  isCasting: true,
  asCasting: {
    prior,
    delegations: { capital: 0, votes: 0 },
    votes: ids.map((id) => [num(id), standard]),
  },
});
const vote = (trackId, referendumIndex) => ({ trackId, referendumIndex });
const info = (result) => ({ toJSON: () => result });
function fixture() {
  const multi = vi.fn(async () => [casting(10)]);
  const locks = vi.fn(async () => [[num(1), 80]]);
  const outcomes = vi.fn(async () => [info({ approved: [100] })]);
  const relay = vi.fn(async () => num(119));
  const snapshot = {
    query: {
      convictionVoting: { classLocksFor: locks, votingFor: { multi } },
      parachainSystem: { lastRelayChainBlockNumber: relay },
      referenda: { referendumInfoFor: { multi: outcomes } },
    },
    consts: { convictionVoting: { voteLockingPeriod: num(10) } },
  };
  const api = {
    rpc: {
      chain: { getHeader: async () => ({ hash: "best", number: num(120) }) },
    },
    at: vi.fn(async () => snapshot),
  };
  const read = (votes = [vote(1, 10)], tracks = [1]) =>
    readRemainingActions(api, "A", votes, tracks);
  return { api, read, multi, locks, outcomes, relay };
}

it("uses one block and keeps only requested, eligible actions in the original order", async () => {
  const { api, read, multi, outcomes, locks } = fixture();
  multi.mockResolvedValue([casting(12), casting(10, 11), casting(13)]);
  locks.mockResolvedValue([
    [num(1), 80],
    [num(2), 90],
    [num(3), 80],
    [num(4), 500],
  ]);
  outcomes.mockResolvedValue([
    info({ cancelled: [80] }),
    info({ approved: [100] }),
    info({ ongoing: {} }),
    info({ killed: 88 }),
  ]);
  const result = await read([vote(2, 12), vote(1, 9), vote(1, 10)], [1, 3, 2]);
  expect(api.at).toHaveBeenCalledWith("best");
  expect(multi).toHaveBeenCalledWith([
    ["A", 2],
    ["A", 1],
    ["A", 3],
  ]);
  expect(locks).toHaveBeenCalledWith("A");
  expect(outcomes).toHaveBeenCalledWith([12, 10, 11, 13]);
  expect(result).toEqual({
    votes: [vote(2, 12), vote(1, 10)],
    unlockTracks: [3, 2],
  });
});

it("checks the relay height on migrated chains, including the last locked block", async () => {
  const { read, relay } = fixture();
  isAssetHubMigrated.mockReturnValueOnce(true).mockReturnValueOnce(true);
  expect(await read()).toEqual({ votes: [], unlockTracks: [] });
  relay.mockResolvedValue(num(120));
  expect(await read()).toEqual({ votes: [vote(1, 10)], unlockTracks: [1] });
});

it("rechecks prior locks and delegated balance without fetching target votes", async () => {
  const { read, multi, locks, outcomes } = fixture();
  const delegated = {
    isDelegating: true,
    asDelegating: {
      prior: [num(121), 90],
      balance: 80,
      conviction: num(1),
      target: "B",
    },
  };
  multi.mockResolvedValue([delegated]);
  locks
    .mockResolvedValueOnce([[num(1), 90]])
    .mockResolvedValueOnce([[num(1), 91]]);
  expect(await read()).toEqual({ votes: [], unlockTracks: [] });
  expect(await read()).toEqual({ votes: [], unlockTracks: [1] });
  expect(outcomes).not.toHaveBeenCalled();
});

it("rechecks an unlock after a partial batch without replaying a removed vote", async () => {
  const { read, multi, locks } = fixture();
  expect(await read()).toEqual({ votes: [vote(1, 10)], unlockTracks: [1] });
  multi.mockResolvedValue([casting()]);
  expect(await read()).toEqual({ votes: [], unlockTracks: [1] });
  locks.mockResolvedValue([]);
  expect(await read()).toEqual({ votes: [], unlockTracks: [] });
});

it("skips class locks for vote-only requests and does not invent unlocks", async () => {
  const { read, locks } = fixture();
  expect(await read([vote(1, 10)], [])).toEqual({
    votes: [vote(1, 10)],
    unlockTracks: [],
  });
  expect(locks).not.toHaveBeenCalled();
});

it("blocks incomplete or unreadable data and retries from a new snapshot", async () => {
  const { read, api, multi, outcomes } = fixture();
  api.at.mockRejectedValueOnce(Error("offline"));
  multi.mockResolvedValueOnce([]).mockResolvedValueOnce([{ isCasting: true }]);
  outcomes
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([info(undefined)])
    .mockResolvedValueOnce([info({})])
    .mockResolvedValueOnce([info({ approved: [] })]);
  for (let i = 0; i < 7; i++)
    await expect(read()).rejects.toThrow(/try again/i);
  expect(await read()).toEqual({ votes: [vote(1, 10)], unlockTracks: [1] });
  expect(api.at).toHaveBeenCalledTimes(8);
});
