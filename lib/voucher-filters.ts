export function getVoucherFilters(params: URLSearchParams) {
  return {
    types: params.getAll("type").map((value) => value.trim()).filter(Boolean),
    modes: params.getAll("mode").map((value) => value.trim()).filter(Boolean),
  };
}
