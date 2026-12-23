import React from "react";
import Link from "next-common/components/link";
import { MobileHiddenInfo } from "../styled";
import LinkInfo from "next-common/components/styled/linkInfo";
import Gov2TrackTag from "next-common/components/gov2/trackTag";

export default function PostItemTrack({ data, href, description }) {
  if (!data.trackName) {
    return null;
  }

  return (
    <MobileHiddenInfo>
      <Link href={href} passHref>
        <LinkInfo>
          <Gov2TrackTag name={data.trackName} description={description} />
        </LinkInfo>
      </Link>
    </MobileHiddenInfo>
  );
}
