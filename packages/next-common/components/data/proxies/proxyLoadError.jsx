import { SecondaryCard } from "next-common/components/styled/containers/secondaryCard";

export default function ProxyLoadError() {
  return (
    <SecondaryCard>
      <div role="alert" className="text14Medium text-textTertiary">
        Failed to load proxies.
      </div>
    </SecondaryCard>
  );
}
