import { useChain, useChainSettings } from "next-common/context/chain";
import { Title } from "./styled";
import DepositsTitle from "./depositsTitle";
import ProxiesTitle from "./proxiesTitle";
import { isCollectivesChain } from "next-common/utils/chain";
import transferEnabledChains from "next-common/utils/consts/transferEnabledChains";
import TabsList from "next-common/components/tabs/list";

function TabTitle({ active, children }) {
  return (
    <Title className={active ? "text-textPrimary" : "text-textTertiary"}>
      {children}
    </Title>
  );
}

export default function AccountSubTabs({ className = "" }) {
  const {
    hasMultisig,
    modules: { proxy, recovery },
  } = useChainSettings();
  const chain = useChain();
  const isCollectives = isCollectivesChain(chain);

  const tabs = [];
  if (!isCollectives) {
    tabs.push({
      value: "votes",
      label: ({ active }) => <TabTitle active={active}>Votes</TabTitle>,
      url: "/account/votes",
    });
  }

  tabs.push({
    value: "deposits",
    label({ active }) {
      return <DepositsTitle active={active} />;
    },
    url: "/account/deposits",
  });

  if (hasMultisig) {
    tabs.push({
      value: "multisigs",
      label: ({ active }) => <TabTitle active={active}>Multisigs</TabTitle>,
      url: "/account/multisigs",
    });
  }

  if (!isCollectives) {
    tabs.push({
      value: "delegations",
      label: ({ active }) => <TabTitle active={active}>Delegations</TabTitle>,
      url: "/account/delegations",
    });

    tabs.push({
      value: "been_delegated",
      label: ({ active }) => (
        <TabTitle active={active}>Been Delegated</TabTitle>
      ),
      url: "/account/been-delegated",
    });
  }

  if (proxy) {
    tabs.push({
      value: "proxies",
      label: ({ active }) => <ProxiesTitle active={active} />,
      url: "/account/proxies",
    });
  }

  if (recovery) {
    tabs.push({
      value: "recovery",
      label: ({ active }) => <TabTitle active={active}>Recovery</TabTitle>,
      url: "/account/my-recovery",
    });
  }

  if (transferEnabledChains.includes(chain)) {
    tabs.push({
      value: "contacts",
      label: ({ active }) => <TabTitle active={active}>Contacts</TabTitle>,
      url: "/account/contacts",
    });
  }

  return <TabsList tabs={tabs} className={className} />;
}
