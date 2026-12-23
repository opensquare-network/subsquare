import DepositSections from "next-common/components/deposits/depositSections";
import ProfileProxyDeposits, { useProfileProxyDepositsData } from "./proxy";

export default function ProfileDeposits() {
  const deposits = useProfileProxyDepositsData();
  const proxySection = {
    activeCount: deposits.total,
    content: <ProfileProxyDeposits key="proxy" deposits={deposits} />,
  };

  return <DepositSections proxySection={proxySection} />;
}
