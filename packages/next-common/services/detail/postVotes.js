import { backendApi } from "next-common/services/nextApi";
import Cookies from "cookies";

export async function getPostVotesAndMine(detail, context) {
  const id = detail?.poll?._id;
  if (!id) return { votes: null, myVote: null };

  const cookies = new Cookies(context.req, context.res);
  const authToken = cookies.get("auth-token");
  const [totals, mine] = await Promise.all([
    backendApi.fetch(`polls/${id}/votes`),
    authToken
      ? backendApi.fetch(
          `polls/${id}/myvote`,
          {},
          {
            headers: { Authorization: `Bearer ${authToken}` },
          },
        )
      : null,
  ]);

  return {
    votes: totals.result ?? null,
    myVote: mine?.result ?? null,
  };
}
