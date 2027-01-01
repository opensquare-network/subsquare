import MultiAssetChildBountiesPostList from "next-common/components/postList/multiAssetChildBountiesPostList";
import { withCommonProps } from "next-common/lib";
import normalizeMultiAssetChildBountyListItem from "next-common/utils/viewfuncs/treasury/normalizeMultiAssetChildBountyListItem";
import { isNil, upperFirst } from "lodash-es";
import ListLayout from "next-common/components/layout/ListLayout";
import { fetchListWithMenuActiveCounts } from "next-common/services/list";
import { TreasuryProvider } from "next-common/context/treasury";
import { DropdownUrlFilterProvider } from "next-common/components/dropdownFilter/context";
import MultiAssetChildBountiesSummary from "next-common/components/summary/multiAssetChildBountiesSummary";

export default function MultiAssetChildBountiesPage({
  filtered,
  bounties,
  chain,
}) {
  const items = (bounties.items || []).map((item) =>
    normalizeMultiAssetChildBountyListItem(chain, item),
  );
  const title = "Multi-Asset Child Bounties";
  const seoInfo = { title, desc: title };

  return (
    <TreasuryProvider>
      <ListLayout
        seoInfo={seoInfo}
        title={title}
        summary={<MultiAssetChildBountiesSummary />}
        tabs={[
          {
            value: "multi-asset-child-bounties",
            label: "Child Bounties",
            url: "/treasury/multi-asset-child-bounties",
          },
        ]}
      >
        <DropdownUrlFilterProvider
          defaultFilterValues={{ status: "" }}
          shallow={false}
        >
          <MultiAssetChildBountiesPostList
            titleCount={bounties.total}
            filtered={filtered}
            items={items}
            pagination={{
              page: bounties.page,
              pageSize: bounties.pageSize,
              total: bounties.total,
            }}
          />
        </DropdownUrlFilterProvider>
      </ListLayout>
    </TreasuryProvider>
  );
}

export const getServerSideProps = withCommonProps(async (context) => {
  const { parentBountyId, status } = context.query;
  const params = { view: "list" };
  if (!isNil(parentBountyId)) {
    params.parent = parentBountyId;
  }

  if (status) {
    params.status = upperFirst(status);
  }

  const { list: bounties, summaryProps } = await fetchListWithMenuActiveCounts(
    "treasury/multi-asset-child-bounties",
    context,
    params,
  );

  return {
    props: {
      bounties,
      filtered: !!status || !isNil(parentBountyId),
      ...summaryProps,
    },
  };
});
