import React from "react";
import { isNil } from "lodash-es";
import ReasonLink from "next-common/components/reasonLink";
import Link from "next-common/components/link";
import { cn, isExternalLink } from "next-common/utils";
import getPostTitleText from "next-common/utils/post/getPostTitleText";

export default function PostItemTitle({
  data = {},
  href,
  prefetch,
  className = "",
  ellipsis = false,
}) {
  const titleText = getPostTitleText(data.title);
  const title = titleText || "--";

  return (
    <p
      title={title}
      className={cn(
        "flex-1 overflow-hidden text-textPrimary text16Medium",
        ellipsis && "flex",
        className,
      )}
    >
      {!isNil(data?.index) && (
        <span className="after:content-['·'] after:mx-2 after:text-textTertiary">{`#${data.index}`}</span>
      )}

      <Link
        href={href}
        prefetch={prefetch}
        target={isExternalLink(href) ? "_blank" : null}
        className={cn(
          "cursor-pointer hover:underline",
          ellipsis && "!break-all line-clamp-1",
        )}
        style={{ wordBreak: "break-word" }}
      >
        {title}
      </Link>
      <ReasonLink text={titleText} hideText={true} />
    </p>
  );
}
