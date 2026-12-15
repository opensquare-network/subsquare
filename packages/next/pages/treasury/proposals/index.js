import TreasuryProposalsPostList, {
  NewTreasuryProposalButton,
} from "next-common/components/postList/treasuryProposalsPostList";
import { withCommonProps } from "next-common/lib";
import normalizeTreasuryProposalListItem from "next-common/utils/viewfuncs/treasury/normalizeProposalListItem";
import { useChainSettings } from "next-common/context/chain";
import ListLayout from "next-common/components/layout/ListLayout";
import { fetchOpenGovTracksProps } from "next-common/services/serverSide";
import { fetchList } from "next-common/services/list";
import {
  TreasuryProvider,
  useTreasuryProposalListUrl,
} from "next-common/context/treasury";
import businessCategory from "next-common/utils/consts/business/category";
import TreasuryProposalsSummary from "next-common/components/summary/treasuryProposalsSummary";
import { PapiProvider } from "next-common/context/papi";
import treasuryPallets from "next-common/utils/treasury/pallets";

const pallet = treasuryPallets.standard;

export default function ProposalsPage({ proposals, chain }) {
  const { integrations } = useChainSettings();

  const items = (proposals.items || []).map((item) =>
    normalizeTreasuryProposalListItem(chain, item),
  );

  const category = businessCategory.treasuryProposals;
  const seoInfo = { title: category, desc: category };

  const treasuryProposalListUrl = useTreasuryProposalListUrl(pallet);

  return (
    <TreasuryProvider pallet={pallet}>
      <PapiProvider>
        <ListLayout
          seoInfo={seoInfo}
          title={category}
          summary={<TreasuryProposalsSummary />}
          tabs={[
            {
              value: "proposals",
              label: "Proposals",
              url: treasuryProposalListUrl,
            },
            integrations?.doTreasury && {
              value: "statistics",
              label: "Statistics",
              url: `https://${chain}.dotreasury.com`,
            },
          ].filter(Boolean)}
        >
          <TreasuryProposalsPostList
            titleCount={proposals.total}
            items={items}
            pagination={{
              page: proposals.page,
              pageSize: proposals.pageSize,
              total: proposals.total,
            }}
            titleExtra={<NewTreasuryProposalButton />}
          />
        </ListLayout>
      </PapiProvider>
    </TreasuryProvider>
  );
}

export const getServerSideProps = withCommonProps(async (context) => {
  const [proposals, tracksProps] = await Promise.all([
    fetchList("treasury/proposals", context),
    fetchOpenGovTracksProps(),
  ]);

  return {
    props: {
      proposals,
      ...tracksProps,
    },
  };
});
