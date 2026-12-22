import { useCallback } from "react";
import { useContextApi } from "next-common/context/api";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";

function unwrapProposal(option) {
  return option?.isSome ? option.unwrap() : null;
}

export default function useCollectiveProposal(moduleName = "council", hash) {
  const api = useContextApi();
  const load = useCallback(
    () => api.query[moduleName].proposalOf(hash),
    [api, moduleName, hash],
  );
  const result = useAsyncQuery(
    api?.query?.[moduleName]?.proposalOf && hash ? load : null,
    unwrapProposal,
  );
  return {
    proposal: result?.value,
    loading: !result,
    failed: !!result?.failed,
  };
}
