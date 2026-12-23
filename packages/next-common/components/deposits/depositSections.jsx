import { partition } from "lodash-es";
import { useChainSettings } from "next-common/context/chain";
import WithPallet from "../common/withPallet";
import DepositTemplate from "../myDeposits/depositTemplate";
import MyDepositPreimages from "../myDeposits/preimages";
import IdentityDeposit from "../myDeposits/identity";
import useReferendaDepositsData from "./sections/referenda";
import useFellowshipDepositsData from "./sections/fellowship";
import useDemocracyDepositsData from "./sections/democracy";
import useTreasuryDepositsData from "./sections/treasury";
import useIdentityDepositsData from "./sections/identity";
import usePreimageDepositsData from "./sections/preimage";

function useDepositSections(proxySection) {
  const { modules } = useChainSettings();
  const referenda = useReferendaDepositsData();
  const fellowship = useFellowshipDepositsData();
  const democracy = useDemocracyDepositsData();
  const treasury = useTreasuryDepositsData();
  const identity = useIdentityDepositsData();
  const preimageDeposits = usePreimageDepositsData();

  const { proposals, bounties, childBounties, tips } = modules.treasury || {};
  const hasTreasury = proposals || bounties || childBounties || tips === true;
  const preimages = Array.isArray(preimageDeposits)
    ? {
        deposits: preimageDeposits,
        total: preimageDeposits.length,
        loading: false,
      }
    : preimageDeposits ?? { deposits: null, total: 0, loading: true };

  const sections = [
    modules.referenda && {
      activeCount: referenda.activeCount,
      content: <DepositTemplate key="referenda" {...referenda} />,
    },
    modules.fellowship && {
      activeCount: fellowship.activeCount,
      content: <DepositTemplate key="fellowship" {...fellowship} />,
    },
    modules.democracy &&
      !modules.democracy.archived && {
        activeCount: democracy.activeCount,
        content: <DepositTemplate key="democracy" {...democracy} />,
      },
    hasTreasury && {
      activeCount: treasury.activeCount,
      content: <DepositTemplate key="treasury" {...treasury} />,
    },
    {
      activeCount: preimages.total || 0,
      content: <MyDepositPreimages key="preimages" {...preimages} />,
    },
    {
      activeCount: identity?.depositsCount || 0,
      content: (
        <WithPallet key="identity" pallet="identity">
          <IdentityDeposit deposits={identity} />
        </WithPallet>
      ),
    },
    modules.proxy && proxySection,
  ].filter(Boolean);

  return partition(sections, (section) => section.activeCount > 0);
}

export default function DepositSections({ proxySection }) {
  const [activeSections, nonActiveSections] = useDepositSections(proxySection);
  return (
    <div className="space-y-6">
      {activeSections.map((section) => section.content)}
      {nonActiveSections.map((section) => section.content)}
    </div>
  );
}
