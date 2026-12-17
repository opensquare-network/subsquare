import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import ReferendumCallProvider from "next-common/context/referenda/call";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import { MigrationConditionalPapiProvider } from "next-common/context/migration/conditionalPapi";
import { PapiProvider } from "next-common/context/papi";
import PapiCallTreeProvider from "next-common/context/call/papiCallTree";

const Gov2ReferendumCall = dynamicClientOnly(() =>
  import("next-common/components/gov2/referendum/call"),
);

export default function PapiReferendumCallTab({ indexer }) {
  return (
    <PapiProvider>
      <MigrationConditionalPapiProvider indexer={indexer}>
        <PapiCallTreeProvider>
          <MigrationConditionalApiProvider indexer={indexer}>
            <ReferendumCallProvider>
              <Gov2ReferendumCall />
            </ReferendumCallProvider>
          </MigrationConditionalApiProvider>
        </PapiCallTreeProvider>
      </MigrationConditionalPapiProvider>
    </PapiProvider>
  );
}
