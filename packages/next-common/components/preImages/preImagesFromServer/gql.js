import { gql, ApolloClient, InMemoryCache } from "@apollo/client";
import { CHAIN } from "next-common/utils/constants";
import getChainSettings from "next-common/utils/consts/settings";
import { hasPreimagesGraphQL } from "next-common/utils/env/preimage";

const PREIMAGE_QUERY = gql`
  query Preimages($hash: String) {
    preimages(hash: $hash) {
      hash
      hex
      requested {
        count
        len
        maybeLen
        deposit {
          amount
          who
        }
        maybeTicket {
          amount
          who
        }
      }
      unrequested {
        len
        deposit {
          amount
          who
        }
        ticket {
          amount
          who
        }
      }
    }
  }
`;

const { subsquareGraphql } = getChainSettings(CHAIN);

let preimageClient = null;

if (hasPreimagesGraphQL()) {
  preimageClient = new ApolloClient({
    ssrMode: true,
    uri: `https://${subsquareGraphql.domain}.subsquare.io/graphql`,
    cache: new InMemoryCache(),
  });
}

export async function queryPreimages(hash) {
  if (!preimageClient) {
    throw new Error("Intime module is not supported");
  }

  const { data } = await preimageClient.query({
    query: PREIMAGE_QUERY,
    variables: { hash },
    fetchPolicy: "no-cache",
    // A refresh must not reuse an older request still in flight.
    context: { queryDeduplication: false },
  });
  if (
    !Array.isArray(data?.preimages) ||
    data.preimages.some((item) => typeof item?.hash !== "string") ||
    (hash &&
      (data.preimages.length > 1 ||
        data.preimages.some((item) => item.hash !== hash)))
  ) {
    throw new Error("Invalid preimage list response");
  }
  return data.preimages;
}
