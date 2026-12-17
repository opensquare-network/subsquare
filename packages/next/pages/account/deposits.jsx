import MyDeposits from "next-common/components/myDeposits";
import AccountLayout from "next-common/components/layout/AccountLayout";
import { getServerSideProps as getServerSidePropsFn } from "./votes";

export default function AccountDepositsPage() {
  return (
    <AccountLayout seoInfo={{ title: "Account deposits management" }}>
      <MyDeposits />
    </AccountLayout>
  );
}

export const getServerSideProps = getServerSidePropsFn;
