import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { isAddressId } from "next-common/utils/routeParams";
import { fetchOpenGovTracksProps } from "./tracks";

function validateProfileParams({ params }) {
  const id = params?.[0];
  // Match the username rules in the signup API. Other address routes stay strict.
  return (
    typeof id === "string" &&
    (isAddressId(id) || /^[a-z][a-z0-9_]{2,15}$/i.test(id))
  );
}

export function withProfileProps(loadAddressProfile) {
  return withCommonProps(
    async (context) => {
      const {
        params: [id, ...segments],
      } = context.params;
      if (isAddressId(id)) return loadAddressProfile(context);

      const { result: user, error } = await backendApi.fetch(`users/${id}`);
      if (error?.status === 404 || (!error && !user?.username)) {
        return { notFound: true };
      }
      if (error) return { props: { id, detailUnavailable: true } };

      // A linked user can access all the chain-specific tabs via their address.
      if (user.address && isAddressId(user.address)) {
        const path = [user.address, ...segments]
          .map(encodeURIComponent)
          .join("/");
        const search = new URL(context.resolvedUrl, "https://localhost").search;
        return {
          redirect: { destination: `/user/${path}${search}`, permanent: false },
        };
      }

      const [{ result: userSummary }, navigation] = await Promise.all([
        backendApi.fetch(`users/${id}/counts`),
        fetchOpenGovTracksProps(),
      ]);
      return {
        props: {
          id,
          user,
          userSummary: userSummary ?? {},
          route: segments.join("/"),
          web2Profile: true,
          ...navigation,
        },
      };
    },
    { validateParams: validateProfileParams },
  );
}
