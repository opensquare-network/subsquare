import PostTitle from "next-common/components/detail/common/Title";
import PostMeta from "next-common/components/detail/container/Meta";

export default function DetailHeader() {
  return (
    <>
      <PostTitle />
      <div className="py-2" />
      <PostMeta />
    </>
  );
}
