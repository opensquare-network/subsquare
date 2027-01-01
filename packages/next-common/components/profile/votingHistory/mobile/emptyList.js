import { ListCard } from "../styled";

export default function EmptyList() {
  return (
    <ListCard>
      <div className="w-full text-center text-textTertiary">No votes yet</div>
    </ListCard>
  );
}
