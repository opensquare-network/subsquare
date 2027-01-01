import findTrack from "next-common/utils/gov2/findTrack";
import Pagination from "next-common/components/pagination/index.js";
import ListTitleBar from "next-common/components/listTitleBar";
import { MaybeEmptyReferenda } from "next-common/components/emptyList";
import { ListWrapper } from "next-common/components/postList/styled";
import PostItem from "./postItem";

export default function AmbassadorReferendaPostList({
  titleCount = null,
  items,
  filtered = false,
  trackDetails,
  pagination,
  titleExtra,
  link,
}) {
  return (
    <ListWrapper>
      <ListTitleBar
        titleExtra={titleExtra}
        title="List"
        titleCount={titleCount}
        link={link}
      />
      <MaybeEmptyReferenda items={items} filtered={filtered}>
        {items.map((data, index) => (
          <PostItem
            key={index}
            data={data}
            trackDescription={findTrack(trackDetails, data.track)?.description}
          />
        ))}
      </MaybeEmptyReferenda>
      <Pagination {...pagination} />
    </ListWrapper>
  );
}
