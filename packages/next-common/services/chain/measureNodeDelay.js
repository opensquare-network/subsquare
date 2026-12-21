export async function measureNodeDelay(ping) {
  const start = Date.now();
  await ping();
  return Math.max(0, Date.now() - start);
}
