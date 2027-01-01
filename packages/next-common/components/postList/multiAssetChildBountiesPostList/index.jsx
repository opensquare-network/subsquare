import Pagination from "next-common/components/pagination/index.js";
import ListTitleBar from "../../listTitleBar";
import MaybeEmpty from "next-common/components/emptyList";
import { ListWrapper } from "../styled";
import PostItem from "./postItem";

export default function MultiAssetChildBountiesPostList({
  title = "List",
  titleCount = null,
  items,
  filtered,
  pagination,
  titleExtra,
}) {
  return (
    <ListWrapper>
      <ListTitleBar
        title={title}
        titleCount={titleCount}
        titleExtra={titleExtra}
        link="/treasury/multi-asset-child-bounties"
      />
      <MaybeEmpty
        items={items}
        message={
          filtered
            ? "No multi-asset child bounties match your filters"
            : "No multi-asset child bounties found"
        }
      >
        {items.map((data, index) => (
          <PostItem key={index} data={data} />
        ))}
      </MaybeEmpty>
      <Pagination {...pagination} />
    </ListWrapper>
  );
}
