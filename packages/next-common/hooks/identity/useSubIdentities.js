import { useMemo, useReducer } from "react";
import useSubStorage from "../common/useSubStorage";
import useIdentityRequest from "./useIdentityRequest";

const empty = [];

async function readSubs({ api, address, result }, signal) {
  const [deposit, accounts] =
    result ?? (await api.query.identity.subsOf(address));
  if (signal.aborted || !accounts.length)
    return { subsDeposit: "0", subs: empty };

  const parents = await api.query.identity.superOf.multi(accounts);
  const subs = accounts.map((account, index) => {
    const [, name] = parents[index].unwrapOr([]);
    return [account.toJSON(), name?.isRaw ? name.asRaw.toHuman() : null];
  });
  return { subsDeposit: deposit.toString(), subs };
}

export default function useSubIdentities(api, address) {
  const { result, loading } = useSubStorage("identity", "subsOf", [address], {
    api,
    skip: !api || !address,
  });
  // Renaming a child only changes superOf, not the parent's list of addresses.
  const [revision, retry] = useReducer((value) => value + 1, 0);
  const request = useMemo(() => {
    if (!api?.query?.identity?.subsOf || !address || loading) return null;
    return { api, address, result, revision };
  }, [api, address, loading, result, revision]);
  const response = useIdentityRequest(request, readSubs);
  return {
    subsDeposit: response?.value?.subsDeposit ?? null,
    subs: response?.value?.subs ?? empty,
    isLoading: Boolean(address && (!api || loading || (request && !response))),
    retry,
  };
}
