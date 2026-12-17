import { withCommonProps } from "next-common/lib";
import { TreasuryProvider } from "next-common/context/treasury";
import ListLayout from "next-common/components/layout/ListLayout";
import { fetchMenuActiveCountsProps } from "next-common/services/serverSide";
import panelTabs from "next-common/components/treasury/status/panelTabs";
import TreasuryStatusContent from "next-common/components/treasury/status/treasuryStatusContent";
import { CHAIN } from "next-common/utils/constants";
import isTreasuryStatusSupported from "next-common/components/treasury/status/isTreasuryStatusSupported";

const seoInfo = {
  title: "Treasury Status",
  desc: "Provides an overview of treasury status",
};

export default function TreasuryStatusPage() {
  if (!isTreasuryStatusSupported(CHAIN)) {
    return null;
  }

  return (
    <TreasuryProvider>
      <ListLayout
        seoInfo={seoInfo}
        title={seoInfo.title}
        description={seoInfo.desc}
        tabs={panelTabs}
      >
        <TreasuryStatusContent />
      </ListLayout>
    </TreasuryProvider>
  );
}

export const getServerSideProps = async (context) => {
  if (!isTreasuryStatusSupported(CHAIN)) {
    return { notFound: true };
  }

  return withCommonProps(async () => {
    const summaryProps = await fetchMenuActiveCountsProps();

    return {
      props: {
        ...summaryProps,
      },
    };
  })(context);
};
