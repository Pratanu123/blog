import { useEffect } from "react";
import { useLocation, useOutletContext } from "react-router-dom";
import type { PublicOutletContext } from "../../types";
import { pushPageView, type PageContent } from "../../utils/analytics";
import { DEFAULT_OG_IMAGE, DEFAULT_SITE_NAME } from "../../utils/seo";
import { DocumentHead, type ArticleMeta } from "./DocumentHead";

/**
 * Everything a public page declares about itself: head tags for search and social,
 * plus one `virtual_page_view` in the data layer for Tag Manager.
 * Render it once the page's own content has loaded, so both describe the real page.
 */
export function PageTags({
  title,
  description,
  path,
  canonical,
  image,
  socialTitle,
  socialDescription,
  article,
  noindex,
  pageType,
  content,
}: {
  /** Page title without the site name, which is appended here. */
  title: string;
  description?: string | null;
  path: string;
  /** Overrides the canonical URL that is otherwise built from `path`. */
  canonical?: string | null;
  image?: string | null;
  socialTitle?: string | null;
  socialDescription?: string | null;
  article?: ArticleMeta;
  noindex?: boolean;
  /** Overrides the page type that is otherwise derived from the URL. */
  pageType?: string;
  content?: PageContent;
}) {
  const { settings, settingsReady } = useOutletContext<PublicOutletContext>();
  const { pathname } = useLocation();
  const siteName = settings.site_name || DEFAULT_SITE_NAME;
  const siteUrl = (settings.site_url || window.location.origin).replace(/\/$/, "");

  // DocumentHead is a child, so its effect has already set document.title when this runs.
  useEffect(() => {
    if (!settingsReady) return;
    pushPageView(pathname, { pageType, content });
    // One push per page: content is complete by the time this component is rendered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsReady, pathname]);

  return (
    <DocumentHead
      title={`${title} · ${siteName}`}
      description={description || settings.site_description}
      canonical={canonical || `${siteUrl}${path}`}
      image={image || settings.default_og_image || DEFAULT_OG_IMAGE}
      type={article ? "article" : "website"}
      socialTitle={socialTitle}
      socialDescription={socialDescription}
      article={article}
      noindex={noindex}
      siteName={settings.site_name}
      siteUrl={settings.site_url}
      twitterHandle={settings.twitter_handle}
    />
  );
}
