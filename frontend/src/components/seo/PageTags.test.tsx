import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Outlet, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ArticlePage } from "../../pages/public/ArticlePage";
import { publicService } from "../../services/public";
import type { Article, PublicOutletContext } from "../../types";
import { initGoogleTagManager, trackEvent } from "../../utils/analytics";
import { PageTags } from "./PageTags";

vi.mock("../../services/public", () => ({ publicService: { article: vi.fn() } }));
vi.mock("../engagement/EngagementPanel", () => ({ EngagementPanel: () => null }));
vi.mock("../article/JournalDragon", () => ({ JournalDragon: () => null }));

const settings = { site_name: "Ink & Voltage", site_url: "https://inkandvoltage.com" };
const article = (slug: string) =>
  ({
    id: 1,
    slug,
    title: `Title ${slug}`,
    excerpt: "An excerpt.",
    content: "<p>Body</p>",
    status: "published",
    published_at: "2026-12-01T00:00:00Z",
    og_title: "Share title",
    author_name: "Joe",
    category: { id: 1, name: "Design", slug: "design" },
    tags: [
      { id: 1, name: "Ink", slug: "ink" },
      { id: 2, name: "Paper", slug: "paper" },
    ],
  }) as Article;

const views = () =>
  ((window.dataLayer || []) as Record<string, unknown>[]).filter((entry) => entry.event === "virtual_page_view");
const meta = (key: string) =>
  document.querySelector<HTMLMetaElement>(`meta[name="${key}"], meta[property="${key}"]`)?.content;

function App({ path, ready = true }: { path: string; ready?: boolean }) {
  const context: PublicOutletContext = { settings, settingsReady: ready };
  return (
    <MemoryRouter initialEntries={[path]}>
      <Link to="/blog/two">two</Link>
      <Link to="/search">search</Link>
      <Routes>
        <Route element={<Outlet context={context} />}>
          <Route path="/blog/:slug" element={<ArticlePage />} />
          <Route path="/search" element={<PageTags title="Search" path="/search" noindex />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe("page tags", () => {
  beforeEach(() => {
    window.dataLayer = [];
    document.head.innerHTML = "";
  });
  afterEach(cleanup);

  it("describes each article, and clears article details on the next page", async () => {
    vi.mocked(publicService.article).mockImplementation(async (slug) => article(slug));
    render(<App path="/blog/one" />);

    await waitFor(() => expect(views()).toHaveLength(1));
    expect(views()[0]).toMatchObject({
      page_type: "journal_article",
      page_path: "/blog/one",
      page_title: "Title one · Ink & Voltage",
      content_name: "Title one",
      content_category: "Design",
      content_tags: "Ink, Paper",
    });
    expect(document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href).toBe(
      "https://inkandvoltage.com/blog/one",
    );
    expect(meta("og:title")).toBe("Share title");
    expect(document.querySelectorAll('meta[property="article:tag"]')).toHaveLength(2);

    act(() => screen.getByText("two").click());
    await waitFor(() => expect(views()).toHaveLength(2));
    expect(views()[1]).toMatchObject({ page_path: "/blog/two", content_name: "Title two" });

    act(() => screen.getByText("search").click());
    await waitFor(() => expect(views()).toHaveLength(3));
    expect(views()[2]).toMatchObject({ page_type: "search", page_title: "Search · Ink & Voltage" });
    expect(views()[2]).toHaveProperty("content_name", undefined);
    expect(meta("robots")).toBe("noindex, follow");
    expect(document.querySelectorAll('meta[property="article:tag"]')).toHaveLength(0);
  });

  it("marks a missing article noindex, but not one that failed to load", async () => {
    vi.mocked(publicService.article).mockRejectedValue({ isAxiosError: true, response: { status: 500 } });
    render(<App path="/blog/broken" />);
    await screen.findByText("Story not found");
    expect(meta("robots")).toBeUndefined();
    expect(views()).toHaveLength(0);
    cleanup();

    vi.mocked(publicService.article).mockRejectedValue({ isAxiosError: true, response: { status: 404 } });
    render(<App path="/blog/gone" />);
    await screen.findByText("Story not found");
    expect(meta("robots")).toBe("noindex, follow");
    expect(views()[0]).toMatchObject({ page_type: "not_found" });
  });

  it("waits for site settings before reporting the page", async () => {
    render(<App path="/search" ready={false} />);
    expect(views()).toHaveLength(0);
  });
});

describe("Google Tag Manager", () => {
  it("loads the container once and receives site events", () => {
    window.dataLayer = [];
    document.head.innerHTML = "";
    initGoogleTagManager("GTM-TEST");
    initGoogleTagManager("GTM-TEST");
    trackEvent("newsletter_subscribe", { page_section: "journal" });

    expect(document.querySelectorAll('script[src="https://www.googletagmanager.com/gtm.js?id=GTM-TEST"]')).toHaveLength(1);
    expect(window.dataLayer).toEqual([
      { "gtm.start": expect.any(Number), event: "gtm.js" },
      { event: "newsletter_subscribe", page_section: "journal" },
    ]);
  });
});
