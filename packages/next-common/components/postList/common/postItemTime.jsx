import React, { useSyncExternalStore } from "react";
import { usePageProperties } from "next-common/context/page";
import { Info } from "../styled";
import Flex from "next-common/components/styled/flex";
import Tooltip from "next-common/components/tooltip";
import { SystemActivity } from "@osn/icons/subsquare";
import { formatTimeAgo } from "next-common/utils/viewfuncs/formatTimeAgo";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import { isNil, noop } from "lodash-es";

const subscribe = () => noop;

function useReferenceTime() {
  const { referenceTime } = usePageProperties();
  // Only SSR and hydration use the request clock. Undefined lets dayjs read
  // the browser clock on every client render, including first navigation.
  return useSyncExternalStore(subscribe, noop, () => referenceTime);
}

export default function PostItemTime({ data, elapseIcon }) {
  const referenceTime = useReferenceTime();
  const activeAgo = formatTimeAgo(data?.time, { referenceTime });
  const activeTime = formatTime(data?.time);
  const createTime = formatTime(data?.createdAt);

  if (!data.time) {
    return null;
  }

  return (
    <Info>
      <Tooltip
        className="flex"
        content={
          <div className="text12Medium">
            <ul className="list-disc list-inside">
              <li>Created at {createTime}</li>
              <li>Latest activity at {activeTime}</li>
            </ul>
          </div>
        }
      >
        <SystemActivity className="w-4 h-4 stroke-textTertiary [&_path]:stroke-2 mr-1" />
        <span className="cursor-pointer">{activeAgo}</span>
      </Tooltip>
      {elapseIcon && <Flex className="elapseIcon">{elapseIcon}</Flex>}
    </Info>
  );
}

export function SimpleTime({ timestamp }) {
  const referenceTime = useReferenceTime();
  if (isNil(timestamp)) {
    return null;
  }

  const concreteTime = formatTime(timestamp);
  const activeAgo = formatTimeAgo(timestamp, { referenceTime });

  return (
    <Info>
      <Tooltip className="flex" content={concreteTime}>
        <SystemActivity className="w-4 h-4 stroke-textTertiary [&_path]:stroke-2 mr-1" />
        <span className="cursor-pointer">{activeAgo}</span>
      </Tooltip>
    </Info>
  );
}
