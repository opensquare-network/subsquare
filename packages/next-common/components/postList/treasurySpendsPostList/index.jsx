import Pagination from "next-common/components/pagination/index.js";
import ListTitleBar from "../../listTitleBar";
import TreasurySpendFilter from "next-common/components/treasury/spends/treasurySpendFilter";
import PolkadotTreasurySpendFilter from "next-common/components/treasury/spends/polkadotTreasurySpendFilter";
import MaybeEmpty from "next-common/components/emptyList";
import Loading from "next-common/components/loading";
import { ListWrapper } from "../styled";
import PostItem from "./postItem";
import { useChain } from "next-common/context/chain";
import { isPolkadotChain } from "next-common/utils/chain";

export default function PostList({
  titleCount = null,
  items,
  loading = false,
  filtered,
  retry,
  pagination,
}) {
  const chain = useChain();
  const showLoading = loading && !items?.length;

  return (
    <ListWrapper>
      <ListTitleBar
        title="List"
        link="/treasury/spends"
        titleCount={titleCount}
        titleExtra={
          isPolkadotChain(chain) ? (
            <PolkadotTreasurySpendFilter loading={loading} />
          ) : (
            <TreasurySpendFilter loading={loading} />
          )
        }
      />
      {retry ? (
        <div
          role="alert"
          className="py-6 text-center text14Medium text-textSecondary"
        >
          Failed to load treasury spends.{" "}
          <button type="button" className="text-theme500" onClick={retry}>
            Retry
          </button>
        </div>
      ) : showLoading ? (
        <div className="flex justify-center py-6">
          <Loading size={20} />
        </div>
      ) : (
        <>
          <MaybeEmpty
            items={items}
            message={
              filtered
                ? "No treasury spends match your filters"
                : "No treasury spends found"
            }
          >
            {items.map((data, index) => (
              <PostItem key={index} data={data} />
            ))}
          </MaybeEmpty>
          <Pagination {...pagination} />
        </>
      )}
    </ListWrapper>
  );
}
