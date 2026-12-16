import { fellowshipApplicationStates as states } from "next-common/utils/consts/fellowship/application";
import { DAY } from "next-common/utils/consts/time";

export function getTerminationActions(
  post,
  { isAdmin, isAuthor },
  now = Date.now(),
) {
  if (post?.status !== states.New) return [];
  const created =
    post.createdAt == null ? NaN : new Date(post.createdAt).getTime();
  const canTimeOut = now - created >= 30 * DAY;
  const adminOnly = isAdmin ? "" : "Only admins can perform this action";
  return [
    { type: states.Rejected, disabled: !isAdmin, tip: adminOnly },
    { type: states.Invalid, disabled: !isAdmin, tip: adminOnly },
    {
      type: states.TimedOut,
      disabled: !isAdmin || !canTimeOut,
      tip:
        adminOnly ||
        (canTimeOut
          ? ""
          : "Available 30 days after the application was created"),
    },
    {
      type: states.Closed,
      disabled: !isAdmin && !isAuthor,
      tip:
        isAdmin || isAuthor
          ? ""
          : "Only admins and the author can close this application",
    },
  ];
}
