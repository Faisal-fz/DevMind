import { isSafeHttpUrl } from "@/lib/url";

// react-markdown urlTransform: keep http(s) and mailto links, drop everything else
// (javascript:, data:, relative paths) so the attribute is left out entirely.
export function transformMarkdownUrl(url: string): string | null {
  if (isSafeHttpUrl(url)) return url;
  try {
    return new URL(url).protocol === "mailto:" ? url : null;
  } catch {
    return null;
  }
}
