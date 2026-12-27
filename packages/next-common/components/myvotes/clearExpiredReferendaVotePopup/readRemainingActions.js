import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { readVotingFor } from "next-common/utils/convictionVotingBatch";
import {
  getVoteExpiredReferendaByTrack,
  shouldUnlockTrack,
} from "next-common/hooks/myOnChainData/referenda/utils/votingActions";
import { normalizeVotingTrack } from "../referenda/readVotingTracks";

async function readOutcomes(at, tracks) {
  const indexes = [
    ...new Set(
      tracks.flatMap((track) => track.votes.map((v) => v.referendumIndex)),
    ),
  ];
  if (!indexes.length) return new Map();
  const records = await at.query.referenda.referendumInfoFor.multi(indexes);
  if (records.length !== indexes.length)
    throw new Error("Incomplete referendum results");
  return new Map(
    indexes.map((index, i) => {
      const record = records[i];
      const info = record.toJSON();
      if (info === null && record.isNone) return [index, null];
      if (!info || Object.keys(info).length !== 1) {
        throw new Error("Unknown referendum result");
      }
      const [state] = Object.keys(info);
      if (state === "approved" || state === "rejected") {
        if (!Number.isSafeInteger(info[state]?.[0]))
          throw new Error("Missing referendum end");
      } else if (
        !["ongoing", "cancelled", "timedOut", "killed"].includes(state) ||
        info[state] == null
      ) {
        throw new Error("Unknown referendum state");
      }
      return [index, info];
    }),
  );
}

// The list may still reflect a previous block when a user retries. Recheck
// only its tracks and never expand the original set of requested actions.
export default async function readRemainingActions(
  api,
  address,
  votes,
  unlockTracks,
) {
  const trackIds = [
    ...new Set([...votes.map((v) => v.trackId), ...unlockTracks]),
  ];
  if (!trackIds.length) return { votes: [], unlockTracks: [] };
  try {
    const header = await api.rpc.chain.getHeader();
    const at = await api.at(header.hash);
    const [tracks, locks, height] = await Promise.all([
      readVotingFor(at, address, trackIds, normalizeVotingTrack),
      unlockTracks.length
        ? at.query.convictionVoting.classLocksFor(address)
        : [],
      isAssetHubMigrated()
        ? at.query.parachainSystem.lastRelayChainBlockNumber()
        : header.number,
    ]);
    const latestHeight = height.toNumber();
    const period = at.consts.convictionVoting.voteLockingPeriod.toNumber();
    const locked = new Map(
      locks.map(([id, amount]) => [id.toNumber(), amount.toString()]),
    );
    const outcomes = await readOutcomes(at, tracks);
    const expired = new Map();
    const unlockable = new Set();
    for (const track of tracks) {
      const { trackId } = track;
      const voting = {
        ...track,
        votes: track.votes.map((v) => ({
          ...v,
          referendumInfo: outcomes.get(v.referendumIndex),
        })),
      };
      const removable = getVoteExpiredReferendaByTrack(
        voting,
        latestHeight,
        period,
      );
      expired.set(trackId, new Set(removable.map((v) => v.referendumIndex)));
      if (
        locked.has(trackId) &&
        shouldUnlockTrack(
          { trackLock: locked.get(trackId), voting },
          latestHeight,
          period,
        )
      ) {
        unlockable.add(trackId);
      }
    }
    return {
      votes: votes.filter((v) => expired.get(v.trackId).has(v.referendumIndex)),
      unlockTracks: unlockTracks.filter((id) => unlockable.has(id)),
    };
  } catch (cause) {
    throw new Error("Could not verify votes and locks. Please try again.", {
      cause,
    });
  }
}
