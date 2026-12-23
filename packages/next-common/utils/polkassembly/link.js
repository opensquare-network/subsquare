export default function createPolkassemblyLink(section, getId) {
  return (post) => {
    const id = post && getId(post);
    if (id == null || id === "") return null;
    return `https://${process.env.NEXT_PUBLIC_CHAIN}.polkassembly.io/${section}/${id}`;
  };
}
