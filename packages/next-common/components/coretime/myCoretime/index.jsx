import { NeutralPanel } from "next-common/components/styled/containers/neutralPanel";
import Divider from "next-common/components/styled/layout/divider";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useMyCoretime from "./useMyCoretime";
import MyCoretimeSummaryItems from "./summaryItems";
import BrokerReadError from "../brokerReadError";

function MyCoretimeContent() {
  const { summary, loading, ...status } = useMyCoretime();

  return (
    <NeutralPanel className="p-6 text-textPrimary">
      <h3 className="text16Bold">My Coretime</h3>
      <Divider className="my-4" />
      {status.contributionsFailed && (
        <BrokerReadError
          subject="pool contributions"
          retry={status.retryContributions}
        />
      )}
      <MyCoretimeSummaryItems summary={summary} loading={loading} />
      {status.renewalsFailed && (
        <BrokerReadError
          subject="renewal information"
          retry={status.retryRenewals}
        />
      )}
    </NeutralPanel>
  );
}

export default function CoretimeMyCoretime() {
  const address = useRealAddress();

  if (!address) {
    return null;
  }

  return <MyCoretimeContent />;
}
