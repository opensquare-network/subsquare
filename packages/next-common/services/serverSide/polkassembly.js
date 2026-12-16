import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { polkassemblyConfig } from "next-common/utils/polkassembly/detailConfig";
import { fetchOpenGovTracksProps } from "./tracks";

const { apiPath, validateId } = polkassemblyConfig;

// External comments and reactions load in the browser by Polkassembly ID.
export const getPolkassemblyServerSideProps = withCommonProps(
  async ({ query: { id } }) => {
    const [{ result }, navigation] = await Promise.all([
      backendApi.fetch(`${apiPath}/${id}`),
      fetchOpenGovTracksProps(),
    ]);
    return { props: { detail: result ?? null, ...navigation } };
  },
  { validateParams: { id: validateId } },
);
