import findTrack from "next-common/utils/gov2/findTrack";
import { useOnchainData, usePostResource } from "../../../../context/post";
import LinkInfo from "../../../styled/linkInfo";
import Gov2TrackTag from "../../../gov2/trackTag";
import React from "react";
import Link from "next-common/components/link";

export default function ReferendaTrack({ trackDetails }) {
  const onchain = useOnchainData();
  const { name: trackName, id: trackId } = onchain?.trackInfo || {};
  const href = usePostResource().capabilities.getTrackPath(trackId);

  return (
    <div>
      <Link href={href} passHref>
        <LinkInfo>
          <Gov2TrackTag
            name={trackName}
            description={findTrack(trackDetails, trackId)?.description}
          />
        </LinkInfo>
      </Link>
    </div>
  );
}
