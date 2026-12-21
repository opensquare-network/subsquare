export default function getResult(response, fallbackMessage) {
  if (response?.error) {
    throw new Error(response.error.message || fallbackMessage);
  }
  return response?.result;
}
