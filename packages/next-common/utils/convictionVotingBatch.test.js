import { expect, it, vi } from "vitest";
import { filterConvictionVotingTracks } from "./convictionVotingBatch";

const delegating = { isDelegating: true };
const casting = {
  isCasting: true,
  asCasting: { votes: [[{ toNumber: () => 12 }, {}]] },
};
const apiFor = (multi) => ({
  query: { convictionVoting: { votingFor: { multi } } },
});

it.each([
  [
    "delegate",
    (api, address) =>
      filterConvictionVotingTracks(api, address, [1, 2], (v) => v.isCasting),
    [2],
  ],
  [
    "undelegate",
    (api, address) =>
      filterConvictionVotingTracks(api, address, [1, 2], (v) => v.isDelegating),
    [1],
  ],
])(
  "requires complete voting data before building calls to %s",
  async (_, filter, remaining) => {
    const multi = vi.fn().mockResolvedValue([delegating, casting]);
    const api = apiFor(multi);
    await expect(filter(api, undefined)).rejects.toThrow();
    await expect(filter({}, "B")).rejects.toThrow();
    expect(multi).not.toHaveBeenCalled();
    multi.mockRejectedValueOnce(new Error("RPC unavailable"));
    await expect(filter(api, "B")).rejects.toThrow(/try again/i);
    for (const records of [
      [delegating],
      [delegating, undefined],
      [delegating, {}],
      [delegating, { isDelegating: true, isCasting: true }],
    ]) {
      multi.mockResolvedValueOnce(records);
      await expect(filter(api, "B")).rejects.toThrow(/try again/i);
    }
    await expect(filter(api, "B")).resolves.toEqual(remaining);
    expect(multi).toHaveBeenLastCalledWith([
      ["B", 1],
      ["B", 2],
    ]);
  },
);
