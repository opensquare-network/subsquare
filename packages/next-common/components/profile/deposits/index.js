import useReferendaDepositsData from "next-common/components/deposits/sections/referenda";
import useFellowshipDepositsData from "next-common/components/deposits/sections/fellowship";
import useDemocracyDepositsData from "next-common/components/deposits/sections/democracy";
import useTreasuryDepositsData from "next-common/components/deposits/sections/treasury";
import useIdentityDepositsData from "next-common/components/deposits/sections/identity";
import usePreimageDepositsData from "next-common/components/deposits/sections/preimage";
import { useProfileProxyDepositsData } from "next-common/components/profile/deposits/proxy";
import { useDepositSections } from "next-common/components/myDeposits";

export default function ProfileDeposits() {
  const referenda = useReferendaDepositsData();
  const fellowship = useFellowshipDepositsData();
  const democracy = useDemocracyDepositsData();
  const treasury = useTreasuryDepositsData();
  const identity = useIdentityDepositsData();
  const preimageDeposits = usePreimageDepositsData();
  const proxyDeposits = useProfileProxyDepositsData();

  const [activeSections, nonActiveSections] = useDepositSections(
    referenda,
    fellowship,
    democracy,
    treasury,
    identity,
    preimageDeposits,
    proxyDeposits,
  );

  return (
    <div className="space-y-6">
      {activeSections.map((section) => section.content)}
      {nonActiveSections.map((section) => section.content)}
    </div>
  );
}
