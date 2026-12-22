import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import { noop } from "lodash-es";
import { useSyncExternalStore } from "react";
import { usePageProperties } from "next-common/context/page";

dayjs.extend(utc);

const subscribe = () => noop;

function createFormatters(parse) {
  function format(time, pattern) {
    return time == null ? "-" : parse(time).format(pattern);
  }

  return {
    formatDate: (time) => format(time, "YYYY-MM-DD"),
    formatTime: (time) => format(time, "HH:mm:ss"),
    formatDateTime: (time) => format(time, "YYYY-MM-DD HH:mm:ss"),
  };
}

const localTime = createFormatters(dayjs);
const utcTime = createFormatters(dayjs.utc);

export default function useCoretimeTime() {
  const { referenceTime } = usePageProperties();
  // SSR and hydration share UTC and the request clock. Client navigation
  // uses the browser's zone and clock from the first render.
  const local = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return local ? localTime : { ...utcTime, referenceTime };
}
