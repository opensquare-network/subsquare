import Pagination from "next-common/components/pagination/index.js";
import ListTitleBar from "../../listTitleBar";
import MaybeEmpty from "next-common/components/emptyList";
import { ListWrapper } from "../styled";
import PostItem from "./postItem";

export default function TreasuryBountiesPostList({
  title = "List",
  titleCount = null,
  items,
  pagination,
  titleExtra,
}) {
  return (
    <ListWrapper>
      <ListTitleBar
        title={title}
        titleCount={titleCount}
        titleExtra={titleExtra}
        link="/treasury/bounties"
      />
      <MaybeEmpty items={items} message="No bounties found">
        {items.map((data, index) => (
          <PostItem key={index} data={data} />
        ))}
      </MaybeEmpty>
      <Pagination {...pagination} />
    </ListWrapper>
  );
}
