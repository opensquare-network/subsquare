import { useMemo } from "react";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import { SpendTag } from "next-common/components/tags/state/treasury";

function getTimelineData(method, args) {
  if ("Paid" === method && args?.paymentId != null) {
    return { "Payment Id": args.paymentId };
  }

  return args;
}

export default function useTreasurySpendTimelineData(spend) {
  return useMemo(() => {
    return (spend?.timeline || []).map((item) => {
      const indexer = item.indexer;
      const method = item.method ?? item.name;

      return {
        indexer,
        time: formatTime(indexer?.blockTime),
        status: {
          Tag: SpendTag,
          value: method === "AssetSpendApproved" ? "Approved" : method,
        },
        data: getTimelineData(method, item.args),
      };
    });
  }, [spend]);
}
