import { isSameAddress } from "../isSameAddress";
import { normalizeProxyType, proxyTypeLabel } from "../proxyType";

export function immediateProxyTypes(definitions, delegate, selectedType) {
  return definitions
    .filter(
      (entry) =>
        Number(entry.delay) === 0 &&
        isSameAddress(entry.delegate.toString(), delegate),
    )
    .map(({ proxyType }) => normalizeProxyType(proxyType))
    .filter(
      (type) =>
        type &&
        (!selectedType ||
          proxyTypeLabel(type) === proxyTypeLabel(selectedType)),
    );
}

export function fellowshipProxy(types, trackId) {
  return (
    types.find((type) => type?.Track != null && type.Track === trackId) ??
    types.find((type) => ["Fellowship", "NonTransfer", "Any"].includes(type))
  );
}

export function ambassadorProxy(types) {
  return types.find((type) =>
    ["Ambassador", "NonTransfer", "Any"].includes(type),
  );
}

async function submittedTrack(origin) {
  // Track names do not always match the RuntimeOrigin variant.
  const name = origin.toJSON().fellowshipOrigins;
  if (!name) return;

  const { backendApi } = await import("next-common/services/nextApi");
  const { result } = await backendApi.fetch("fellowship/tracks");
  return result?.find((track) => track.origins?.FellowshipOrigins === name)?.id;
}

async function resolveType(api, call, types) {
  const { section, method, args } = call;
  if (
    method === "payoutOther" &&
    ["fellowshipSalary", "secretarySalary", "ambassadorSalary"].includes(
      section,
    )
  ) {
    if (!types.includes("Any")) {
      throw new Error("Paying another account requires an Any proxy.");
    }
    return "Any";
  }

  if (section === "ambassadorCollective" && method === "vote") {
    return ambassadorProxy(types);
  }

  const poll =
    (section === "fellowshipCollective" && method === "vote") ||
    (section === "fellowshipReferenda" && method === "placeDecisionDeposit");
  const submit = section === "fellowshipReferenda" && method === "submit";

  if (section === "fellowshipSalary") return fellowshipProxy(types);
  if (section === "ambassadorSalary") return ambassadorProxy(types);

  if (!poll && !submit) {
    // A Track grant cannot wrap batches, multisigs or unrelated calls.
    return types.find((type) => typeof type === "string" && type !== "Track");
  }

  if (!types.some((type) => type.Track != null)) {
    return fellowshipProxy(types);
  }

  if (submit) {
    return fellowshipProxy(types, await submittedTrack(args[0]));
  }

  const info = await api.query.fellowshipReferenda.referendumInfoFor(args[0]);
  const status = info.unwrapOr(null);
  if (!status?.isOngoing) {
    throw new Error("This Fellowship referendum is no longer ongoing.");
  }

  return fellowshipProxy(types, status.asOngoing.track.toNumber());
}

export async function collectivesProxyType(
  api,
  tx,
  delegator,
  delegate,
  selectedType,
) {
  if (api.runtimeVersion?.specName?.toString() !== "collectives") return null;

  // A delegate can hold several grants for one account. Check again at
  // submission and pin the grant so proxy.proxy won't pick the first one.
  const [definitions] = await api.query.proxy.proxies(delegator);
  const types = immediateProxyTypes(definitions, delegate, selectedType);
  const type = await resolveType(api, tx.method, types);
  if (!type) {
    throw new Error(
      "This proxy cannot perform the selected action or vote on this track.",
    );
  }

  return type;
}
