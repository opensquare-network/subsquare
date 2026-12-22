import ListLayout from "next-common/components/layout/ListLayout";
import { withCommonProps } from "next-common/lib";
import CoretimeSalePanel from "next-common/components/coretime/salePanel";
import CoretimeSalesHistorySection from "next-common/components/coretime/salesHistorySection";
import { createStore } from "next-common/store";
import ChainProvider, { useChainSettings } from "next-common/context/chain";
import ApiProvider from "next-common/context/api";
import { Provider } from "react-redux";
import { commonReducers } from "next-common/store/reducers";
import { CHAIN } from "next-common/utils/constants";
import getChainSettings from "next-common/utils/consts/settings";
import queryCoretimeCurrentSale from "next-common/services/gql/coretime/currentSale";
import { CoretimeActiveSaleProvider } from "next-common/context/coretime/sale";
import getCoretimeSaleProps from "next-common/services/serverSide/getCoretimeSaleProps";
import CoretimeCommonProvider from "next-common/context/coretime/common";
import RelayInfoProvider from "next-common/context/relayInfo";
import useCoretimeSale from "next-common/context/coretime/sale/provider";
import PageProvider, { usePageProperties } from "next-common/context/page";
import generateLayoutRawTitle from "next-common/utils/generateLayoutRawTitle";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { PapiProvider } from "next-common/context/papi";

const AccountInfo = dynamicClientOnly(() =>
  import("next-common/components/overview/accountInfo"),
);

const CoretimeMyCoretimePanel = dynamicClientOnly(() =>
  import("next-common/components/coretime/myCoretime"),
);

const isCoretimeSupported = !!getChainSettings(CHAIN).modules?.coretime;

let chain;
let store;

if (isCoretimeSupported) {
  chain = `${CHAIN}-coretime`;
  store = createStore({
    chain,
    reducer: commonReducers,
  });
}

export default function CoretimePage() {
  if (!isCoretimeSupported) {
    return null;
  }

  return (
    <RelayInfoProvider>
      <Provider store={store}>
        <ChainProvider chain={chain}>
          <ApiProvider>
            <CoretimeActiveSaleProvider>
              <CoretimeOverview />
            </CoretimeActiveSaleProvider>
          </ApiProvider>
        </ChainProvider>
      </Provider>
    </RelayInfoProvider>
  );
}

function CoretimeOverview() {
  const page = usePageProperties();
  const coretimeSale = useCoretimeSale();
  const overview = (
    <CoretimeCommonProvider>
      <CoretimeOverviewPageImpl coretimeSale={coretimeSale} />
    </CoretimeCommonProvider>
  );
  if (page.props?.coretimeSale || !coretimeSale) return overview;

  // A sale can start after an empty SSR response. The summary, charts and
  // history still read their initial sale from the page context.
  const props = { ...page.props, coretimeSale };
  return (
    <PageProvider pageProperties={{ ...page, props }}>{overview}</PageProvider>
  );
}

function CoretimeOverviewPageImpl({ coretimeSale }) {
  const { description } = useChainSettings();

  return (
    <ListLayout
      title="Coretime"
      seoInfo={{ rawTitle: generateLayoutRawTitle("Coretime") }}
      description={description}
    >
      <div className="space-y-6">
        <PapiProvider>
          <AccountInfo />
          <CoretimeMyCoretimePanel />
        </PapiProvider>
        {coretimeSale ? (
          <>
            <CoretimeSalePanel />
            <CoretimeSalesHistorySection />
          </>
        ) : (
          <div className="py-6 text-center text-textTertiary">
            No active sale
          </div>
        )}
      </div>
    </ListLayout>
  );
}

export const getServerSideProps = async (ctx) => {
  if (!isCoretimeSupported) {
    return {
      notFound: true,
    };
  }

  return withCommonProps(() =>
    getCoretimeSaleProps(queryCoretimeCurrentSale({ errorPolicy: "none" })),
  )(ctx);
};
