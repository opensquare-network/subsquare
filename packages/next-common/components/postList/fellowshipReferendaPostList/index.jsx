import findTrack from "next-common/utils/gov2/findTrack";
import React from "react";
import { ListWrapper } from "next-common/components/postList/styled";
import { MaybeEmptyReferenda } from "next-common/components/emptyList";
import ListTitleBar from "next-common/components/listTitleBar";
import Pagination from "next-common/components/pagination/index.js";
import PostItem from "./postItem";

export default function FellowshipReferendaPostList({
  title = "List",
  items,
  filtered = false,
  showEmpty = true,
  trackDetails,
  pagination,
  titleCount,
  titleExtra,
}) {
  return (
    <ListWrapper>
      <ListTitleBar
        title={title}
        titleCount={titleCount}
        titleExtra={titleExtra}
        link="/fellowship"
      />
      <MaybeEmptyReferenda
        items={items}
        filtered={filtered}
        showEmpty={showEmpty}
      >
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
