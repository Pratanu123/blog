import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { publicService } from "../../services/public";
import type { Article, Paginated } from "../../types";
import { ArticleCard } from "../../components/article/ArticleCard";
import { PageTags } from "../../components/seo/PageTags";
import { PageBackLink } from "../../components/nav/PageBackLink";
import { Pagination } from "../../components/ui/Pagination";
import { seoDescriptionFromCopy } from "../../utils/seo";
import { Spinner } from "../../components/ui/Spinner";

type PageMeta = { title: string; description: string; name: string };

export function TaxonomyPage({ kind }: { kind: "category" | "tag" | "author" }) {
  const { slug = "" } = useParams();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [pageMeta, setPageMeta] = useState<PageMeta | null>(null);
  const [loadedFor, setLoadedFor] = useState("");
  const target = `${kind}/${slug}`;
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Article[]>([]);
  const [meta, setMeta] = useState<Paginated<Article>["meta"] | null>(null);

  useEffect(() => {
    setPage(1);
  }, [slug, kind]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (kind === "category") {
        const data = await publicService.category(slug, page);
        if (cancelled) return;
        setTitle(data.category.name);
        setBody(data.category.description || "");
        setPageMeta({
          title: data.category.meta_title || `${data.category.name} articles`,
          description:
            data.category.meta_description ||
            data.category.description ||
            `Journal articles filed under ${data.category.name}.`,
          name: data.category.name,
        });
        setItems(data.items);
        setMeta(data.meta);
      } else if (kind === "tag") {
        const data = await publicService.tag(slug, page);
        if (cancelled) return;
        setTitle(`#${data.tag.name}`);
        setBody("Stories collected under this tag.");
        setPageMeta({
          title: `Articles tagged ${data.tag.name}`,
          description: `Journal articles tagged ${data.tag.name}.`,
          name: data.tag.name,
        });
        setItems(data.items);
        setMeta(data.meta);
      } else {
        const data = await publicService.author(slug, page);
        if (cancelled) return;
        setTitle(data.author.name);
        setBody(data.author.bio || "");
        setPageMeta({
          title: `Articles by ${data.author.name}`,
          description: seoDescriptionFromCopy(data.author.bio) || `Journal articles written by ${data.author.name}.`,
          name: data.author.name,
        });
        setItems(data.items);
        setMeta(data.meta);
      }
      setLoadedFor(`${kind}/${slug}`);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [kind, slug, page]);

  if (!meta || !pageMeta || loadedFor !== target) return <Spinner />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <PageTags
        title={pageMeta.title}
        description={pageMeta.description}
        path={`/${target}`}
        content={{ id: slug, name: pageMeta.name }}
      />
      <div className="mb-6 flex flex-wrap gap-3">
        <PageBackLink to="/blog" label="Back to Journal" />
        <PageBackLink to="/" label="Home" />
      </div>
      <h1 className="font-display text-3xl sm:text-4xl md:text-5xl">{title}</h1>
      <p className="mt-3 max-w-2xl text-ink-700 dark:text-paper-100/70">{body}</p>
      <div className="display-card-grid mt-10">
        {items.map((article) => (
          <ArticleCard key={article.id} article={article} />
        ))}
      </div>
      <Pagination page={meta.current_page} lastPage={meta.last_page} onChange={setPage} />
    </div>
  );
}
