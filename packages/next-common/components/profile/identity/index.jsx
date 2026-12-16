import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import Tabs from "next-common/components/tabs";
import PeopleApiProvider from "next-common/context/people/api";
import { useState, useMemo } from "react";
import useProfileAddress from "next-common/components/profile/useProfileAddress";
import { useFetchIdentity } from "next-common/hooks/identity/useFetchIdentity";
import { usePeopleApi } from "next-common/context/people/api";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";

const DirectIdentity = dynamicClientOnly(() => import("./directIdentity"));
const Judgements = dynamicClientOnly(() => import("./judgements"));
const SubIdentities = dynamicClientOnly(() => import("./subIdentities"));
const ProfileIdentityTimeline = dynamicClientOnly(() =>
  import("../identityTimeline"),
);

function ProfileIdentityImpl() {
  const [activeTabValue, setActiveTabValue] = useState("direct-identity");
  const api = usePeopleApi();
  const address = useProfileAddress();

  const identity = useFetchIdentity(api, address);

  const tabs = useMemo(
    () => [
      {
        value: "direct-identity",
        label: "Direct Identity",
        content: <DirectIdentity identity={identity} />,
      },
      {
        value: "sub-identities",
        label: "Sub Identities",
        content: <SubIdentities />,
      },
      {
        value: "judgements",
        label: "Judgements",
        content: (
          <Judgements
            judgements={identity.judgements}
            isLoading={identity.isLoading}
          />
        ),
      },
      {
        value: "timeline",
        label: "Timeline",
        content: <ProfileIdentityTimeline />,
      },
    ],
    [identity],
  );

  return (
    <Tabs
      tabs={tabs}
      activeTabValue={activeTabValue}
      onTabClick={(tab) => setActiveTabValue(tab.value)}
    />
  );
}

export default function ProfileIdentity() {
  return (
    <PeopleApiProvider>
      <SecondaryCard>
        <ProfileIdentityImpl />
      </SecondaryCard>
    </PeopleApiProvider>
  );
}
