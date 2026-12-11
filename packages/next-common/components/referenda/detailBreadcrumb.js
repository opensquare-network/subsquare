import Breadcrumb from "next-common/components/_Breadcrumb";
import BreadcrumbWrapper, {
  BreadcrumbHideOnMobileText,
} from "next-common/components/detail/common/BreadcrumbWrapper";
import { usePost, usePostResource } from "next-common/context/post";
import { useTrack } from "next-common/context/post/gov2/track";

function renderBreadcrumbItem(item) {
  if (!item.itemLabel) {
    return item;
  }

  const ItemLabel = item.hideItemLabelOnMobile
    ? BreadcrumbHideOnMobileText
    : "span";
  return {
    ...item,
    content: (
      <>
        <ItemLabel>{item.itemLabel}</ItemLabel> {item.content}
      </>
    ),
  };
}

export function ReferendumDetailBreadcrumbBase({
  referendumIndex,
  track,
}) {
  const post = usePost();
  const resource = usePostResource();
  const getBreadcrumbs = resource?.capabilities?.getBreadcrumbs;

  if (!getBreadcrumbs) {
    throw new Error("Referendum breadcrumbs must be provided by post resource");
  }

  const items = getBreadcrumbs(post, {
    referendumIndex: referendumIndex ?? post?.referendumIndex,
    track,
  }).map(renderBreadcrumbItem);

  return (
    <BreadcrumbWrapper>
      <Breadcrumb items={items} />
    </BreadcrumbWrapper>
  );
}

export default function ReferendumDetailBreadcrumb(props) {
  const track = useTrack();
  return <ReferendumDetailBreadcrumbBase {...props} track={track} />;
}
