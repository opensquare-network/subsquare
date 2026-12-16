import React from "react";
import { useRouter } from "next/router";
import { H2, P, Wrapper } from "next-common/components/styled/notFound";
import SecondaryButton from "next-common/lib/button/secondary";

export default function DetailUnavailable({ chain = false }) {
  const router = useRouter();
  return (
    <Wrapper className="w-full p-4" role="alert">
      <H2>
        {chain
          ? "Couldn’t check the blockchain"
          : "Details temporarily unavailable"}
      </H2>
      <P>
        {chain
          ? "Check your connection or switch to another node."
          : "We couldn’t load this page. Please try again."}
      </P>
      <SecondaryButton className="mt-4" onClick={() => router.reload()}>
        Try again
      </SecondaryButton>
    </Wrapper>
  );
}
