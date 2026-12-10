import Divider from "next-common/components/styled/layout/divider";
import {
  ContentWrapper,
  Footer,
  FooterWrapper,
  HeadWrapper,
  Wrapper,
} from "next-common/components/postList/styled";

export default function PostItemLayout({ banner, header, metadata, status }) {
  return (
    <Wrapper>
      <ContentWrapper>
        <HeadWrapper>{header}</HeadWrapper>
        <Divider margin={12} />
        <FooterWrapper>
          <Footer>{metadata}</Footer>
          {status}
        </FooterWrapper>
      </ContentWrapper>
      {banner}
    </Wrapper>
  );
}
