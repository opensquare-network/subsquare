import { MapDataList } from "next-common/components/dataList";
import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";
import useTableViewColumnsDef from "./hooks/useTableViewColumnsDef";
import useTableViewProjects from "./hooks/useTableViewProjects";

export default function TreasuryProjectsTableView() {
  const columnsDef = useTableViewColumnsDef();
  const { projects, filters } = useTableViewProjects();

  return (
    <SecondaryCard>
      {filters}
      <MapDataList data={projects} columnsDef={columnsDef} />
    </SecondaryCard>
  );
}
