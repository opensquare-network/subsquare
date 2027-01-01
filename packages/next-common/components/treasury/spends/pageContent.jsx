import ListLayout from "next-common/components/layout/ListLayout";
import Link from "next-common/components/link";
import TreasurySpendsPostList from "next-common/components/postList/treasurySpendsPostList";
import { DropdownUrlFilterProvider } from "next-common/components/dropdownFilter/context";
import useTreasurySpendsList from "next-common/hooks/treasury/useTreasurySpendsList";
import TreasurySpendsSummary from "next-common/components/summary/treasurySpendsSummary";
import TreasurySpendsPendingNotice from "next-common/components/treasury/spends/treasurySpendsPendingNotice";
import { SelfContainedScheduledTreasurySpendPrompt } from "next-common/components/pages/components/scheduler/scheduledTreasurySpendPrompt";
import { CACHE_KEY } from "next-common/utils/constants";
import normalizeTreasurySpendListItem from "next-common/utils/viewfuncs/treasury/normalizeTreasurySpendListItem";

function SummaryFooter() {
  return (
    <div className="flex flex-col gap-2">
      <TreasurySpendsPendingNotice />
      <SelfContainedScheduledTreasurySpendPrompt
        cacheKey={CACHE_KEY.scheduledTreasurySpendPromptOnSpendList}
      >
        <span>
          , check{" "}
          <Link className="underline" href="/scheduler">
            here
          </Link>
        </span>
      </SelfContainedScheduledTreasurySpendPrompt>
    </div>
  );
}

export default function TreasurySpendsPageContent({ chain }) {
  const {
    spends: pagedSpends,
    loading,
    filtered,
    retry,
  } = useTreasurySpendsList();
  const { items, total, page, pageSize } = pagedSpends;
  const spends = (items || []).map((item) =>
    normalizeTreasurySpendListItem(chain, item),
  );
  const title = "Treasury Spends";
  const seoInfo = { title, desc: title };

  return (
    <ListLayout
      seoInfo={seoInfo}
      title={title}
      summary={<TreasurySpendsSummary />}
      summaryFooter={<SummaryFooter />}
    >
      <DropdownUrlFilterProvider
        defaultFilterValues={{
          status: "",
          symbol: "",
          valid_only: false,
          page: "",
        }}
        shallow
      >
        <TreasurySpendsPostList
          titleCount={total}
          filtered={filtered}
          retry={retry}
          items={spends}
          loading={loading}
          pagination={{ page, pageSize, total, shallow: true }}
        />
      </DropdownUrlFilterProvider>
    </ListLayout>
  );
}
