import ListPostTitle from "next-common/components/postList/postTitle";

export function getReferendumPostTitleColumn() {
  return {
    name: "Referendum",
    className: "text-left",
    cellRender(data) {
      return (
        <ListPostTitle
          className="line-clamp-1 mr-4 text14Medium"
          data={data}
          href={data.detailLink}
          ellipsis
        />
      );
    },
  };
}

export function getProposalPostTitleColumn() {
  return {
    ...getReferendumPostTitleColumn(),
    name: "Proposal",
  };
}
