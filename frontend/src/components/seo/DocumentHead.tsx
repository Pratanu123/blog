import { useEffect } from "react";

function upsertMeta(attr: "name" | "property", key: string, content: string | undefined | null) {
  const selector = `meta[${attr}="${key}"]`;
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!content) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

/** Tags that may repeat, such as article:tag: replace the whole set. */
function replaceMetaList(property: string, values: string[] = []) {
  document.querySelectorAll(`meta[property="${property}"]`).forEach((el) => el.remove());
  for (const value of values) {
    const el = document.createElement("meta");
    el.setAttribute("property", property);
    el.content = value;
    document.head.appendChild(el);
  }
}

function upsertLink(rel: string, href: string | undefined | null) {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!href) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("link");
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
}

function absoluteUrl(url: string | undefined | null, siteUrl?: string | null): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//i.test(url)) return url;
  const base = (siteUrl || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/$/, "");
  if (!base) return url;
  return `${base}${url.startsWith("/") ? url : `/${url}`}`;
}

export type ArticleMeta = {
  publishedAt?: string | null;
  modifiedAt?: string | null;
  section?: string;
  tags?: string[];
};

export function DocumentHead({
  title,
  description,
  canonical,
  image,
  type = "website",
  siteName,
  siteUrl,
  twitterHandle,
  socialTitle,
  socialDescription,
  article,
  noindex = false,
}: {
  title?: string | null;
  description?: string | null;
  canonical?: string | null;
  image?: string | null;
  type?: "website" | "article";
  siteName?: string | null;
  siteUrl?: string | null;
  twitterHandle?: string | null;
  /** Share-card title and description, when they differ from the search ones. */
  socialTitle?: string | null;
  socialDescription?: string | null;
  article?: ArticleMeta;
  noindex?: boolean;
}) {
  const articleTags = article?.tags?.join("\n");

  useEffect(() => {
    const prevTitle = document.title;
    const resolvedTitle = title?.trim() || siteName || "Ink & Voltage";
    document.title = resolvedTitle;

    const desc = description?.trim() || undefined;
    const shareTitle = socialTitle?.trim() || resolvedTitle;
    const shareDesc = socialDescription?.trim() || desc;
    const canon = absoluteUrl(canonical, siteUrl);
    const img = absoluteUrl(image, siteUrl);

    upsertMeta("name", "description", desc);
    upsertMeta("property", "og:title", shareTitle);
    upsertMeta("property", "og:description", shareDesc);
    upsertMeta("property", "og:type", type);
    upsertMeta("property", "og:url", canon);
    upsertMeta("property", "og:image", img);
    upsertMeta("property", "og:site_name", siteName || undefined);
    upsertMeta("name", "twitter:card", img ? "summary_large_image" : "summary");
    upsertMeta("name", "twitter:title", shareTitle);
    upsertMeta("name", "twitter:description", shareDesc);
    upsertMeta("name", "twitter:image", img);
    upsertMeta("name", "twitter:site", twitterHandle || undefined);
    upsertMeta("name", "robots", noindex ? "noindex, follow" : undefined);
    upsertMeta("property", "article:published_time", article?.publishedAt);
    upsertMeta("property", "article:modified_time", article?.modifiedAt);
    upsertMeta("property", "article:section", article?.section);
    replaceMetaList("article:tag", articleTags ? articleTags.split("\n") : []);
    upsertLink("canonical", canon);

    return () => {
      document.title = prevTitle;
    };
  }, [title, description, canonical, image, type, siteName, siteUrl, twitterHandle, socialTitle, socialDescription, article?.publishedAt, article?.modifiedAt, article?.section, articleTags, noindex]);

  return null;
}
