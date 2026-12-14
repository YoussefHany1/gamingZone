import type { Article } from "@/types";

const ARTICLE_ID_PATTERN = /^[a-fA-F0-9]{36}$/;
const MAX_SLUG_LENGTH = 90;

export type ArticleLocale = "en" | "ar";

export function slugifyArticleTitle(title: string): string {
  return title
    .normalize("NFKC")
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");
}

export function articleSlug(article: Pick<Article, "$id" | "title">): string {
  return `${slugifyArticleTitle(article.title) || "article"}-${article.$id}`;
}

export function articlePath(
  article: Pick<Article, "$id" | "title">,
  locale?: ArticleLocale,
): string {
  const path = `/news/${articleSlug(article)}`;
  return locale ? `/${locale}${path}` : path;
}

export function resolveArticleId(segment: string): string | null {
  if (ARTICLE_ID_PATTERN.test(segment)) return segment;
  return segment.match(/-([a-fA-F0-9]{36})$/)?.[1] ?? null;
}

/**
 * Next.js hands a dynamic-segment param to server components still
 * percent-encoded ("pok%C3%A9mon-...", "...%D8%A3%D8%B3..."), while every slug
 * this module produces is plain decoded UTF-8. Decode (and NFC-normalize) the
 * incoming segment before comparing it with a canonical slug. Without this, any
 * title with a non-ASCII character (an accented English title, every Arabic
 * headline) never equals its own canonical slug, so the page redirects to
 * itself forever (ERR_TOO_MANY_REDIRECTS).
 */
export function decodeArticleSegment(segment: string): string {
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    // Malformed escape (e.g. a stray "%"): keep the raw segment. The caller's
    // comparison then redirects once to the canonical, encoded path, which
    // resolves on the next request instead of looping.
  }
  return decoded.normalize("NFC");
}

export function canonicalArticleLocale(article: Article): ArticleLocale {
  const language = (article.language ?? "").split(/[-_]/)[0].toLowerCase();
  return language === "ar" ? "ar" : "en";
}
