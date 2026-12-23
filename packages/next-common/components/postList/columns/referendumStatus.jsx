import { getGov2ReferendumStateArgs } from "next-common/utils/gov2/result";
import { Gov2ReferendaTag } from "next-common/components/tags/state/gov2";
import { getStatusColumn } from "./status";

export default function getReferendumStatusColumn() {
  return getStatusColumn(({ status, state }) => {
    if (!status) return null;
    return (
      <Gov2ReferendaTag
        state={state?.state || state?.name || status}
        args={getGov2ReferendumStateArgs(state ?? {})}
      />
    );
  });
}
