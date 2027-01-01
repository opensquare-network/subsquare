import Pagination from "next-common/components/pagination/index.js";
import ListTitleBar from "next-common/components/listTitleBar";
import { MaybeEmptyReferenda } from "next-common/components/emptyList";
import { ListWrapper } from "next-common/components/postList/styled";
import PostItem from "./postItem";

export default function DemocracyReferendaPostList({
  title = "List",
  titleCount = null,
  items,
  filtered = false,
  voteMarks,
  pagination,
  link,
}) {
  return (
    <ListWrapper>
      <ListTitleBar title={title} titleCount={titleCount} link={link} />
      <MaybeEmptyReferenda items={items} filtered={filtered}>
        {items.map((data, index) => (
          <PostItem
            key={index}
            data={data}
            voteMark={voteMarks?.get(data.referendumIndex)}
          />
        ))}
      </MaybeEmptyReferenda>
      <Pagination {...pagination} />
    </ListWrapper>
  );
}
