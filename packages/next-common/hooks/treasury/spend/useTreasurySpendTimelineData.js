import { useMemo } from "react";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import { usePostResource } from "next-common/context/post";

function getTimelineData(method, args) {
  if ("Paid" === method && args?.paymentId != null) {
    return { "Payment Id": args.paymentId };
  }

  return args;
}

function getStatus(method, type) {
  const value = "AssetSpendApproved" === method ? "Approved" : method;
  return { value, type };
}

export default function useTreasurySpendTimelineData(spend) {
  const { detailType } = usePostResource();
  return useMemo(() => {
    return (spend?.timeline || []).map((item) => {
      const indexer = item.indexer;
      const value = item.method ?? item.name;

      return {
        indexer,
        time: formatTime(indexer?.blockTime),
        status: getStatus(value, detailType),
        data: getTimelineData(value, item.args),
      };
    });
  }, [spend, detailType]);
}
