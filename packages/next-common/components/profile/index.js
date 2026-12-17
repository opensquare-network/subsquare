import { useEffect } from "react";
import Bio from "./bio";
import useProfileTabs from "next-common/components/profile/tabs";
import useProfileTabContent from "next-common/components/profile/tabs/content";
import useFetchProfileData from "next-common/components/profile/useFetchProfileData";
import { useDispatch } from "react-redux";
import { setProfileTransfers } from "next-common/store/reducers/profile/transfer";
import { setProfileIdentityTimeline } from "next-common/store/reducers/profile/identityTimeline";
import useProfileAddress from "./useProfileAddress";
import ProfileHeaderWithBanner from "./header";
import ProfileLayout from "next-common/components/layout/ProfileLayout";
import AvatarPermissionsProvider from "./header/context/avatarPermissionsContext";
import ProfileUserInfoProvider from "./header/context/profileUserInfoContext";
import ProfileMultisigsActiveProvider from "next-common/components/profile/multisigs/context/profileMultisigsActiveContext";
import ReviveEvmProfile from "next-common/components/profile/reviveEvm";
import { usePageProps } from "next-common/context/page";
import isReviveEvmAddress from "next-common/utils/isRevive";
import NoData from "../noData";
import DetailUnavailable from "../detail/common/detailUnavailable";
import Web2Profile from "./web2Profile";
import { ProfileDepositsProvider } from "./deposits/context/profileDepositsContext";

function ProfilePageContent({ postListByCategory }) {
  useFetchProfileData();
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
      <ProfilePageContent postListByCategory={postListByCategory} />
    </ProfileDepositsProvider>
  );
}

export default function ProfilePage({ postListByCategory }) {
  const { id, web2Profile, detailUnavailable } = usePageProps();
  const address = useProfileAddress();
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(setProfileTransfers(null));
    dispatch(setProfileIdentityTimeline(null));
  }, [dispatch, address]);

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

  return (
    <ProfileMultisigsActiveProvider>
      <ProfilePageImpl postListByCategory={postListByCategory} />
    </ProfileMultisigsActiveProvider>
  );
}
