export function buildTableUrls(siteUrl, count) {
  const tableCount = Number(count);
  if (!Number.isInteger(tableCount) || tableCount < 1 || tableCount > 500) {
    throw new Error("Enter a whole number of tables from 1 to 500.");
  }

  let baseUrl;
  try {
    baseUrl = new URL(siteUrl.trim());
  } catch {
    throw new Error("Enter a valid website URL, such as https://mycafe.vercel.app.");
  }

  const isLocalHost = ["localhost", "127.0.0.1"].includes(baseUrl.hostname);
  if (
    (baseUrl.protocol !== "https:" && !(isLocalHost && baseUrl.protocol === "http:")) ||
    (baseUrl.pathname !== "/" && baseUrl.pathname !== "") ||
    baseUrl.search ||
    baseUrl.hash ||
    baseUrl.username ||
    baseUrl.password
  ) {
    throw new Error("Use a site URL without a path, query, or fragment.");
  }

  const origin = baseUrl.origin;
  return Array.from({ length: tableCount }, (_, index) => {
    const table = index + 1;
    return {
      table,
      url: `${origin}/menu?table=${table}`,
    };
  });
}
