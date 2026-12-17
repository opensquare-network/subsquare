import { createContext, useContext, useMemo } from "react";
import useFetchUserInfo from "next-common/hooks/profile/useFetchUserInfo";
import useProfileAddress from "next-common/components/profile/useProfileAddress";
import { usePageProps } from "next-common/context/page";

const ProfileUserInfoContext = createContext();

export function PublicProfileUserProvider({ user, children }) {
  return (
    <ProfileUserInfoContext.Provider value={{ user, isLoading: false }}>
      {children}
    </ProfileUserInfoContext.Provider>
  );
}

export default function ProfileUserInfoProvider({ children, address }) {
  const profileAddress = useProfileAddress();
  const targetAddress = address ?? profileAddress;
  const { id, user: serverUser } = usePageProps();
  const initialUser = useMemo(
    () =>
      targetAddress && targetAddress === id ? serverUser ?? {} : undefined,
    [targetAddress, id, serverUser],
  );
  const { user, isLoading, fetch } = useFetchUserInfo(targetAddress, {
    initialUser,
  });

  return (
    <ProfileUserInfoContext.Provider value={{ user, isLoading, fetch }}>
      {children}
    </ProfileUserInfoContext.Provider>
  );
}

export function useProfileUserInfoContext() {
  return useContext(ProfileUserInfoContext);
}
