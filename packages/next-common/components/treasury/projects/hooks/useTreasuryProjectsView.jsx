import { useState } from "react";
import ListTitleBar from "next-common/components/listTitleBar";
import Tooltip from "next-common/components/tooltip";
import { usePageProps } from "next-common/context/page";
import ViewTypeTabs, { CATEGORIZED_TAB_ID } from "../viewTypeTabs";

export default function useTreasuryProjectsView() {
  const [selectedTabId, setSelectedTabId] = useState(CATEGORIZED_TAB_ID);

  return {
    selectedTabId,
    headerBar: (
      <TreasuryProjectsHeaderBar
        selectedTabId={selectedTabId}
        onSelectTab={setSelectedTabId}
      />
    ),
  };
}

function TreasuryProjectsHeaderBar({ selectedTabId, onSelectTab }) {
  const { projects = [] } = usePageProps();

  return (
    <ListTitleBar
      title={
        <span className="inline-flex items-center gap-x-1">
          Projects
          <Tooltip content="The prices are calculated at awarded time." />
        </span>
      }
      titleCount={projects.length}
      titleExtra={
        <ViewTypeTabs
          selectedTabId={selectedTabId}
          setSelectedTabId={onSelectTab}
        />
      }
    />
  );
}
