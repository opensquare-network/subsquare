import { withCommonProps } from "next-common/lib";
import { backendApi } from "next-common/services/nextApi";
import { readDetailResponse } from "next-common/services/detail/response";
import { polkassemblyConfig } from "next-common/utils/polkassembly/detailConfig";
import { fetchOpenGovTracksProps } from "./tracks";

const { apiPath, validateId } = polkassemblyConfig;

// External comments and reactions load in the browser by Polkassembly ID.
export const getPolkassemblyServerSideProps = withCommonProps(
  async ({ query: { id } }) => {
    const [response, navigation] = await Promise.all([
      backendApi.fetch(`${apiPath}/${id}`),
      fetchOpenGovTracksProps(),
    ]);
    return { props: { ...readDetailResponse(response), ...navigation } };
  },
  { validateParams: { id: validateId } },
);
