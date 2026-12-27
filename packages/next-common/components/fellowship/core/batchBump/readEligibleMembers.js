import {
  getDemotionPeriod,
  isDemotionExpired,
} from "next-common/utils/collective/demotionAndPromotion";

function checkedNumber(value) {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error("Invalid Fellowship data");
  return value;
}

// Read only the requested addresses, in call order, at one block. On
// Collectives, the deadlines use the relay parent, not the local header.
export default async function readEligibleMembers({
  api,
  core,
  collective,
  useRelayHeight,
  members,
}) {
  const addresses = members.map((m) => m.address);
  try {
    const header = await api.rpc.chain.getHeader();
    const { query } = await api.at(header.hash);
    const [statuses, ranks, rawParams, validation] = await Promise.all([
      query[core].member.multi(addresses),
      query[collective].members.multi(addresses),
      query[core].params(),
      useRelayHeight ? query.parachainSystem.validationData() : null,
    ]);
    if (statuses.length !== members.length || ranks.length !== members.length)
      throw new Error("Incomplete Fellowship results");
    const params = rawParams.toJSON();
    const height = useRelayHeight
      ? validation.unwrap().relayParentNumber
      : header.number;
    const latestHeight = checkedNumber(height.toNumber());

    return members.filter((member, index) => {
      const status = statuses[index];
      const record = ranks[index];
      if (status.isNone || record.isNone) return false;
      if (!status.isSome || !record.isSome)
        throw new Error("Incomplete Fellowship member");
      const rank = checkedNumber(record.unwrap().rank.toNumber());
      const lastProof = checkedNumber(status.unwrap().lastProof.toNumber());
      // A bump can change the rank or offboard a candidate. Never retry a
      // previous selection against a new rank or proof.
      if (rank !== member.rank || lastProof !== member.status.lastProof)
        return false;
      checkedNumber(getDemotionPeriod(rank, params));
      return isDemotionExpired({ lastProof, rank, params, latestHeight });
    });
  } catch (cause) {
    throw new Error(
      "Could not verify the selected members. Please try again.",
      { cause },
    );
  }
}
