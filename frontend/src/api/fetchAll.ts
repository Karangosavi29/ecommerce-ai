import axiosClient from "./axiosClient";

// The API returns at most 50 rows per request. These screens have no pager yet,
// so collect every page and hand back the same response shape.
export async function fetchAllPages(url: string, key: string, params: object = {}) {
  const get = (page: number) => axiosClient.get(url, { params: { ...params, page, limit: 50 } });
  const first = await get(1);
  const pages: number = first.data.pagination?.pages ?? 1;
  const rows = [...first.data[key]];
  for (let page = 2; page <= pages; page++) {
    rows.push(...(await get(page)).data[key]);
  }
  return { ...first, data: { ...first.data, [key]: rows } };
}