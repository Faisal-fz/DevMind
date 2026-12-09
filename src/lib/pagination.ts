export interface PageOptions {
  page: number;
  perPage: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
}

// A page's searchParams prop, which carries ?page=
export type PageSearchParams = Promise<Record<string, string | string[] | undefined>>;

export type PageLink =number | "ellipsis-start" | "ellipsis-end";

// Pages shown without ellipses; longer ranges collapse to this many slots
const MAX_PAGE_LINKS = 7;

// A ?page= value as a page number; anything that isn't a positive whole number is page 1
export function parsePageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return 1;

  const page = Number(raw);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}

// Always at least one page, so an empty list still has a page 1
export function getTotalPages(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(total / perPage));
}

export function getPageQuery({ page, perPage }: PageOptions): { skip: number; take: number } {
  return { skip: (page - 1) * perPage, take: perPage };
}

export function getPageHref(pathname: string, page: number): string {
  return page <= 1 ? pathname : `${pathname}?page=${page}`;
}

// First and last page, the current page and its neighbours, with ellipses for the gaps
export function getPageLinks(current: number, totalPages: number): PageLink[] {
  if (totalPages <= MAX_PAGE_LINKS) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  let start = current - 1;
  let end = current + 1;
  if (current <= 4) {
    start = 2;
    end = 5;
  } else if (current >= totalPages - 3) {
    start = totalPages - 4;
    end = totalPages - 1;
  }

  const links: PageLink[] = [1];
  if (start > 2) links.push("ellipsis-start");
  for (let page = start; page <= end; page += 1) links.push(page);
  if (end < totalPages - 1) links.push("ellipsis-end");
  links.push(totalPages);
  return links;
}
