import AccountSubTabs from "next-common/components/overview/account/subTabs";
import DepositSections from "next-common/components/deposits/depositSections";
import MyProxyDeposits, { useMyProxyDeposits } from "./proxy";

export default function MyDeposits() {
  const deposits = useMyProxyDeposits();
  const proxySection = {
    activeCount: deposits.total,
    content: <MyProxyDeposits key="myProxy" deposits={deposits} />,
  };

  return (
    <div className="space-y-6">
      <AccountSubTabs className="mx-6" />
      <DepositSections proxySection={proxySection} />
    </div>
  );
}
