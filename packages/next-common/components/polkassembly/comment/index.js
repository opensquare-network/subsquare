import styled from "styled-components";
import NoComment from "next-common/components/comment/noComment";
import PolkassemblyCommentButton from "./commentButton";
import Loading from "next-common/components/loading";
import { TitleContainer } from "next-common/components/styled/containers/titleContainer";
import { PolkassemblyRootComment } from "next-common/components/comment/rootComment";

const LoadingDiv = styled.div`
  display: flex;
  justify-content: center;
  padding: 18px 0;
`;

export default function PolkassemblyComments({ isLoading, comments = [] }) {
  return (
    <div>
      <div className="mb-4">
        <TitleContainer className="w-full !px-0 !block">
          <div className="text14Bold">Comments</div>
        </TitleContainer>
      </div>
      {isLoading ? (
        <LoadingDiv>
          <Loading size={14} />
        </LoadingDiv>
      ) : comments?.length > 0 ? (
        <div>
          {comments.map((item) => (
            <PolkassemblyRootComment key={item.id} data={item} />
          ))}
        </div>
      ) : (
        <NoComment />
      )}
      <PolkassemblyCommentButton />
    </div>
  );
}
