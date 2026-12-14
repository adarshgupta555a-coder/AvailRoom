export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginationOptions {
  defaultLimit?: number | undefined;
  maxLimit?: number | undefined;
}

/**
 * Parses `page` and `limit` query params into safe pagination bounds.
 */
export const parsePagination = (
  query: Record<string, unknown>,
  options: PaginationOptions = {}
): PaginationParams => {
  const defaultLimit = options.defaultLimit ?? 20;
  const maxLimit = options.maxLimit ?? 100;

  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);

  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1
      ? Math.min(rawLimit, maxLimit)
      : defaultLimit;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

export const buildPaginationMeta = (
  total: number,
  params: Pick<PaginationParams, "page" | "limit">
): PaginationMeta => ({
  page: params.page,
  limit: params.limit,
  total,
  totalPages: total === 0 ? 0 : Math.ceil(total / params.limit),
});
