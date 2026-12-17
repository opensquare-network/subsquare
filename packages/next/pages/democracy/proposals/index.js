import DemocracyPublicProposalsPostList from "next-common/components/postList/democracyPublicProposalsPostList";
import { withCommonProps } from "next-common/lib";
import businessCategory from "next-common/utils/consts/business/category";
import normalizeProposalListItem from "next-common/utils/viewfuncs/democracy/normalizeProposalListItem";
import ListLayout from "next-common/components/layout/ListLayout";
import DemocracySummary from "next-common/components/summary/democracySummary";
import { fetchListWithOverviewSummary } from "next-common/services/list";
import { useChain, useChainSettings } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";
import NewDemocracyProposalButton from "next-common/components/summary/newDemocracyProposalButton";

export default function DemocracyProposalsPage({ proposals, summary }) {
  const {
    modules: { democracy },
  } = useChainSettings();
  const chain = useChain();
  const noProposeButton = [Chains.crust].includes(chain);

  const hasDemocracyModule = democracy && !democracy?.archived;

  const items = (proposals.items || []).map((item) =>
    normalizeProposalListItem(chain, item),
  );
  const category = businessCategory.democracyProposals;
  const title = category;
  const seoInfo = { title, desc: title };

  return (
    <ListLayout
      seoInfo={seoInfo}
      title={category}
      description="Democracy uses public proposal, external proposal and referenda to manage the governance process."
      summary={<DemocracySummary summary={summary} />}
    >
      <DemocracyPublicProposalsPostList
        titleCount={proposals.total}
        titleExtra={
          hasDemocracyModule &&
          !noProposeButton && <NewDemocracyProposalButton />
        }
        items={items}
        pagination={{
          page: proposals.page,
          pageSize: proposals.pageSize,
          total: proposals.total,
        }}
      />
    </ListLayout>
  );
}

export const getServerSideProps = withCommonProps(async (context) => {
  const { list: proposals, summaryProps } = await fetchListWithOverviewSummary(
    "democracy/proposals",
    context,
  );

  return {
    props: {
      proposals,
      ...summaryProps,
    },
  };
});
