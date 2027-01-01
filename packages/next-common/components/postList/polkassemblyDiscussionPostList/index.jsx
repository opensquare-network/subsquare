import Pagination from "next-common/components/pagination/index.js";
import ListTitleBar from "next-common/components/listTitleBar";
import MaybeEmpty from "next-common/components/emptyList";
import { ListWrapper } from "next-common/components/postList/styled";
import PostItem from "./postItem";

export default function PolkassemblyDiscussionPostList({
  title = "List",
  titleCount = null,
  items,
  pagination,
}) {
  return (
    <ListWrapper>
      <ListTitleBar title={title} titleCount={titleCount} />
      <MaybeEmpty items={items} message="No Polkassembly discussions found">
        {items.map((data, index) => (
          <PostItem key={index} data={data} />
        ))}
      </MaybeEmpty>
      <Pagination {...pagination} />
    </ListWrapper>
  );
}
