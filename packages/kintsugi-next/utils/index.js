import BigNumber from "bignumber.js";
import { detailPageCategory } from "next-common/utils/consts/business/category";
import { getExecutionArgs } from "next-common/utils/democracy/result";

BigNumber.config({ EXPONENTIAL_AT: 36 });

export function getTimelineStatus(type, method, args) {
  switch (type) {
    case detailPageCategory.DEMOCRACY_PROPOSAL:
      switch (method) {
        case "FastTrack":
          return { value: "FastTracked", type };
      }
      break;
    case detailPageCategory.DEMOCRACY_REFERENDUM:
      switch (method) {
        case "Executed":
          return {
            value: method,
            type,
            args: getExecutionArgs(args?.result),
          };
      }
  }
  return { value: method, type };
}
