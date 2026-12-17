import Bio from "./bio";
import useProfileTabs from "next-common/components/profile/tabs";
import useProfileTabContent from "next-common/components/profile/tabs/content";
import useProfileAddress from "./useProfileAddress";
import ProfileHeaderWithBanner from "./header";
import ProfileLayout from "next-common/components/layout/ProfileLayout";
import AvatarPermissionsProvider from "./header/context/avatarPermissionsContext";
import ProfileUserInfoProvider from "./header/context/profileUserInfoContext";
import ProfileMultisigsProvider from "next-common/components/profile/multisigs/context/profileMultisigsContext";
import ReviveEvmProfile from "next-common/components/profile/reviveEvm";
import { usePageProps } from "next-common/context/page";
import isReviveEvmAddress from "next-common/utils/isRevive";
import NoData from "../noData";
import DetailUnavailable from "../detail/common/detailUnavailable";
import Web2Profile from "./web2Profile";
import { ProfileDepositsProvider } from "./deposits/context/profileDepositsContext";

function ProfilePageContent({ postListByCategory }) {
  const address = useProfileAddress();

  const tabs = useProfileTabs();
  const tabContent = useProfileTabContent({ postListByCategory });

  return (
    <AvatarPermissionsProvider>
      <ProfileUserInfoProvider>
        <ProfileLayout
          pageHeader={<ProfileHeaderWithBanner />}
          header={<Bio />}
          tabs={tabs}
        >
          {address ? tabContent : <NoData text="No profile data" />}
        </ProfileLayout>
      </ProfileUserInfoProvider>
    </AvatarPermissionsProvider>
  );
}

function ProfilePageImpl({ postListByCategory }) {
  const address = useProfileAddress();

  return (
    <ProfileDepositsProvider key={address} address={address}>
      <ProfileMultisigsProvider address={address}>
        <ProfilePageContent postListByCategory={postListByCategory} />
      </ProfileMultisigsProvider>
    </ProfileDepositsProvider>
  );
}

export default function ProfilePage({ postListByCategory }) {
  const { id, web2Profile, detailUnavailable } = usePageProps();

  if (detailUnavailable) {
    return (
      <ProfileLayout>
        <DetailUnavailable />
      </ProfileLayout>
    );
  }

  if (web2Profile) {
    return <Web2Profile key={id} />;
  }

  if (isReviveEvmAddress(id)) {
    return <ReviveEvmProfile />;
  }

  return <ProfilePageImpl postListByCategory={postListByCategory} />;
}
