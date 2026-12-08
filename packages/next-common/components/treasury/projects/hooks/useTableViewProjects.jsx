import { usePageProps } from "next-common/context/page";
import { useMemo, useState } from "react";
import filterAndSortProjects from "../model/filterAndSortProjects";
import TreasuryProjectsTableFilters from "../tableFilters";

export default function useTableViewProjects() {
  const { projects = [] } = usePageProps();
  const [category, setCategory] = useState("");
  const [name, setName] = useState("");

  const filteredProjects = useMemo(
    () => filterAndSortProjects(projects, { category, name }),
    [projects, category, name],
  );

  const filters = (
    <TreasuryProjectsTableFilters
      projects={projects}
      category={category}
      onCategoryChange={setCategory}
      name={name}
      onNameChange={setName}
    />
  );

  return {
    projects: filteredProjects,
    filters,
  };
}
