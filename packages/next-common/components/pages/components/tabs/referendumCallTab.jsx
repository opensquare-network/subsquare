import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import ReferendumCallProvider from "next-common/context/referenda/call";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";

const Gov2ReferendumCall = dynamicClientOnly(() =>
  import("next-common/components/gov2/referendum/call"),
);

const PapiReferendumCallTab = dynamicClientOnly(() =>
  import("./papiReferendumCallTab"),
);

function LegacyReferendumCallTab({ indexer }) {
  return (
    <MigrationConditionalApiProvider indexer={indexer}>
      <ReferendumCallProvider>
        <Gov2ReferendumCall />
      </ReferendumCallProvider>
    </MigrationConditionalApiProvider>
  );
}

export default function ReferendumCallTab({
  enablePapi,
  indexer,
  proposalIndexer,
}) {
  if (enablePapi) {
    return <PapiReferendumCallTab indexer={proposalIndexer} />;
  }
  const block = isAssetHubMigrated() ? proposalIndexer ?? indexer : indexer;
  return <LegacyReferendumCallTab indexer={block} />;
}
