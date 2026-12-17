import { withCommonProps } from "next-common/lib";
import { fetchMenuActiveCountsProps } from "next-common/services/serverSide";
import AccountLayout from "next-common/components/layout/AccountLayout";
import Multisigs from "next-common/components/multisigs";

export default function MyMultisigs() {
  return (
    <AccountLayout seoInfo={{ title: "Account multisigs management" }}>
      <Multisigs />
    </AccountLayout>
  );
}

export const getServerSideProps = withCommonProps(async () => {
  const { summary } = await fetchMenuActiveCountsProps();

  return {
    props: {
      summary,
    },
  };
});
