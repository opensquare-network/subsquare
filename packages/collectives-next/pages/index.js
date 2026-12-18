import { withCommonProps } from "next-common/lib";
import { useChainSettings } from "next-common/context/chain";
import ListLayout from "next-common/components/layout/ListLayout";
import AllianceOverviewSummary from "next-common/components/summary/allianceOverviewSummary";
import { HeadContent, TitleExtra } from "next-common/components/overview";
import { fetchHomePageProps } from "next-common/services/serverSide/home";
import Overview from "next-common/components/overview/overview";
import UserPapiAccountProvider from "next-common/context/user/papiAccount";

function DefaultOverviewPage() {
  const chainSettings = useChainSettings();

  const tabs = [
    {
      value: "overview",
      label: "Overview",
      url: "/",
      exactMatch: false,
    },
  ];

  return (
    <ListLayout
      title={chainSettings.name}
      titleExtra={<TitleExtra />}
      seoInfo={{ title: "" }}
      description={chainSettings.description}
      headContent={<HeadContent />}
      summary={<AllianceOverviewSummary />}
      tabs={tabs}
    >
      <Overview />
    </ListLayout>
  );
}

export default function HomePage() {
  return (
    <UserPapiAccountProvider>
      <DefaultOverviewPage />
    </UserPapiAccountProvider>
  );
}

export const getServerSideProps = withCommonProps(fetchHomePageProps);
