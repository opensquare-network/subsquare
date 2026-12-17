import { withCommonProps } from "next-common/lib";
import { fetchMenuActiveCountsProps } from "next-common/services/serverSide";
import { TreasuryProvider } from "next-common/context/treasury";
import PendingSpendsProvider from "next-common/components/treasury/spends/pendingContext";
import TreasurySpendsPageContent from "next-common/components/treasury/spends/pageContent";

export default function ProposalsPage({ chain }) {
  return (
    <TreasuryProvider>
      <PendingSpendsProvider>
        <TreasurySpendsPageContent chain={chain} />
      </PendingSpendsProvider>
    </TreasuryProvider>
  );
}

export const getServerSideProps = withCommonProps(async () => {
  const summaryProps = await fetchMenuActiveCountsProps();

  return {
    props: {
      ...summaryProps,
    },
  };
});
