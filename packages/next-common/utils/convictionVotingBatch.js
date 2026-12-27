import { chunk } from "lodash-es";

const DEFAULT_CONVICTION_VOTING_CALLS_PER_TX = 4;

// Leave a little headroom for the utility.batch base weight and other normal
// extrinsics already included in the block.
const SAFETY_RATIO = 0.9;
const MAX_CALLS_PER_TX = 256;

function toBigInt(value) {
  if (value === null || value === undefined) {
    return 0n;
  }

  try {
    return BigInt(value.toString());
  } catch {
    return 0n;
  }
}

function getNormalLimit(blockWeights) {
  const normal = blockWeights?.perClass?.normal;
  const limits = [normal?.maxExtrinsic, normal?.maxTotal]
    .map((limit) => limit?.toJSON?.() ?? null)
    .filter(Boolean);
  if (limits.length === 0) {
    return null;
  }

  const refTime = limits
    .map((limit) => toBigInt(limit.refTime))
    .reduce((min, value) => (value < min ? value : min));
  const proofSizes = limits
    .map((limit) => toBigInt(limit.proofSize))
    .filter((value) => value > 0n);
  const proofSize = proofSizes.reduce(
    (min, value) => (value < min ? value : min),
    proofSizes[0] ?? 0n,
  );

  return { refTime, proofSize };
}

// Every requested track needs a known state. In particular, a missing reply
// cannot be treated as a casting account or a vote that has already gone.
export async function readVotingFor(api, address, trackIds, select) {
  if (!address) throw new Error("Voting account unavailable. Reopen the list.");
  try {
    const records = await api.query.convictionVoting.votingFor.multi(
      trackIds.map((trackId) => [address, trackId]),
    );
    if (records.length !== trackIds.length) {
      throw new Error("Incomplete voting records");
    }
    return trackIds.map((_, index) => {
      const voting = records[index];
      const delegating = voting?.isDelegating === true;
      const casting = voting?.isCasting === true;
      if (delegating === casting) {
        throw new Error("Unknown voting state");
      }
      return select(voting, trackIds[index]);
    });
  } catch (cause) {
    throw new Error(
      "Could not verify on-chain voting data. Please try again.",
      { cause },
    );
  }
}

// An interrupted batch keeps earlier changes. Repeating a completed track
// can interrupt a retry before it reaches the remaining calls.
export async function filterConvictionVotingTracks(
  api,
  address,
  trackIds,
  predicate,
) {
  if (!trackIds?.length) return [];
  const keep = await readVotingFor(api, address, trackIds, predicate);
  return trackIds.filter((_, index) => keep[index]);
}

// Group calls by operation so sizing samples each remaining call type once.
// Keep the requested order, including vote removals before unlocks.
export async function buildVotingBatch(api, address, ...groups) {
  const calls = groups.flat();
  if (calls.length <= 1) return calls;
  const size = await getConvictionVotingCallsPerTx({
    api,
    address,
    sampleCalls: groups
      .filter((group) => group.length)
      .map((group) => group[0]),
  });
  return chunk(calls, size).map((items) =>
    items.length === 1 ? items[0] : api.tx.utility.batch(items),
  );
}

export function sameVotingBatch(a, b) {
  // Compare encoded calls, including their arguments, order and batch
  // boundaries. A fresh transaction may have the same count but other tracks.
  return (
    a.length === b.length &&
    a.every((tx, i) => tx.method.toHex() === b[i].method.toHex())
  );
}

/**
 * Work out how many convictionVoting calls fit into one extrinsic on this chain.
 *
 * Calls like `delegate` / `undelegate` are heavy on proof size on Asset Hub
 * (about 1.8MB each, while the normal dispatch class allows about 8.4MB per
 * extrinsic), while `removeVote` / `unlock` are much cheaper. A batch that is
 * too large is rejected by the tx pool with
 * "1010: Invalid Transaction: Transaction would exhaust the block limits", so
 * read the chain's own block weight limits and the call's weight instead of
 * hardcoding a single batch size. Pass several sample calls (`sampleCalls`) to
 * size a mixed batch by the heaviest one.
 */
async function getConvictionVotingCallsPerTx({
  api,
  address,
  sampleCalls: callSamples,
}) {
  try {
    const blockWeights = api?.consts?.system?.blockWeights;
    if (!blockWeights || !address || callSamples.length === 0) {
      return DEFAULT_CONVICTION_VOTING_CALLS_PER_TX;
    }

    const limit = getNormalLimit(blockWeights);
    if (!limit) {
      return DEFAULT_CONVICTION_VOTING_CALLS_PER_TX;
    }

    const infos = await Promise.all(
      callSamples.map((call) => call.paymentInfo(address)),
    );
    let perCallRefTime = 0n;
    let perCallProofSize = 0n;
    for (const info of infos) {
      const weight = info?.weight?.toJSON?.() ?? info?.weight;
      const refTime = toBigInt(weight?.refTime ?? weight);
      const proofSize = toBigInt(weight?.proofSize);
      if (refTime > perCallRefTime) {
        perCallRefTime = refTime;
      }
      if (proofSize > perCallProofSize) {
        perCallProofSize = proofSize;
      }
    }
    if (perCallRefTime <= 0n) {
      return DEFAULT_CONVICTION_VOTING_CALLS_PER_TX;
    }

    const byRefTime =
      limit.refTime > 0n
        ? Number(limit.refTime) / Number(perCallRefTime)
        : MAX_CALLS_PER_TX;
    const byProofSize =
      limit.proofSize > 0n && perCallProofSize > 0n
        ? Number(limit.proofSize) / Number(perCallProofSize)
        : MAX_CALLS_PER_TX;

    const batchSize = Math.floor(
      Math.min(byRefTime, byProofSize) * SAFETY_RATIO,
    );
    if (!Number.isFinite(batchSize) || batchSize < 1) {
      return 1;
    }

    return Math.min(batchSize, MAX_CALLS_PER_TX);
  } catch {
    return DEFAULT_CONVICTION_VOTING_CALLS_PER_TX;
  }
}
