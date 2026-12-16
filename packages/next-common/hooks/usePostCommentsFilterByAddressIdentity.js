import useRefCallback from "./useRefCallback";
import { useChain } from "next-common/context/chain";
import fetchBatchIdentities from "next-common/components/data/common/fetchBatchIdentities";
import { useEffect, useState } from "react";

const emptyIdentities = {};

export default function usePostCommentsFilterByAddressIdentity(
  accountList = [],
) {
  const chain = useChain();
  const [result, setResult] = useState(null);

  const isCommentWithIdenticalAddress = useRefCallback(
    (comment, identities) => {
      const address = comment.author?.address;

      return (
        address && Object.prototype.hasOwnProperty.call(identities, address)
      );
    },
  );

  useEffect(() => {
    let cancelled = false;
    fetchBatchIdentities(chain, accountList)
      .catch(() => emptyIdentities)
      .then((identities) => {
        if (!cancelled) setResult({ chain, accountList, identities });
      });
    return () => {
      cancelled = true;
    };
  }, [accountList, chain]);

  const current =
    result?.chain === chain && result?.accountList === accountList;
  return {
    identities: current ? result.identities : emptyIdentities,
    isCommentWithIdenticalAddress,
    loadingAddressIdentity: !current,
  };
}
