export function getBeneficiaryTagOptions(beneficiaries = []) {
  const tags = new Set(
    beneficiaries.flatMap(({ tags = [] }) => tags).filter(Boolean),
  );

  return [
    { value: "", label: "All Tags" },
    ...[...tags]
      .sort((a, b) => a.localeCompare(b))
      .map((tag) => ({ value: tag, label: tag })),
  ];
}

export function filterBeneficiaries(
  beneficiaries = [],
  { tag = "", search = "" } = {},
) {
  const normalizedSearch = search.trim().toLowerCase();

  return beneficiaries.filter((beneficiary) => {
    const matchesTag = !tag || beneficiary.tags?.includes(tag);
    const matchesSearch =
      !normalizedSearch ||
      beneficiary.address?.toLowerCase().includes(normalizedSearch) ||
      beneficiary.identity?.toLowerCase().includes(normalizedSearch);

    return matchesTag && matchesSearch;
  });
}
