<?php

namespace App\Services;

use App\Enums\GalleryType;
use App\Models\Article;
use App\Models\Category;
use App\Models\GalleryWork;
use App\Models\Tag;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;

class SeoService
{
    public function __construct(private readonly SettingsService $settings) {}

    public function sitemapXml(): string
    {
        return Cache::remember(CacheService::SITEMAP, 1800, fn () => $this->buildSitemap());
    }

    public function refreshSitemap(): string
    {
        Cache::forget(CacheService::SITEMAP);
        Cache::forget('cms.sitemap');

        return $this->sitemapXml();
    }

    public function robotsTxt(): string
    {
        return Cache::remember(CacheService::ROBOTS, 3600, function () {
            $base = $this->settings->siteUrl();
            $custom = trim((string) $this->settings->get('robots_custom', ''));

            $default = implode("\n", [
                'User-agent: *',
                'Allow: /',
                // The React SPA loads every page's content from /api/public/*.
                // Googlebot must be able to fetch those calls when it renders a
                // page, or it sees the "not found" state and reports a soft 404.
                'Allow: /api/public/',
                'Disallow: /admin',
                'Disallow: /api',
                "Sitemap: {$base}/sitemap.xml",
            ]);

            return trim($custom !== '' ? $custom : $default);
        });
    }

    public function googleVerificationHtml(string $filename): ?string
    {
        $expected = trim((string) $this->settings->get('google_site_verification_filename', ''));
        $content = (string) $this->settings->get('google_site_verification_file_content', '');

        if ($expected === '' || $content === '' || strcasecmp($expected, $filename) !== 0) {
            return null;
        }

        return $content;
    }

    public function rssXml(): string
    {
        return Cache::remember(CacheService::RSS, 900, fn () => $this->buildRss());
    }

    private function buildSitemap(): string
    {
        $base = $this->settings->siteUrl();
        $photoUpdated = GalleryWork::query()
            ->where('type', GalleryType::Photography)
            ->where('is_published', true)
            ->max('updated_at');
        $paintUpdated = GalleryWork::query()
            ->where('type', GalleryType::Painting)
            ->where('is_published', true)
            ->max('updated_at');

        $urls = [
            ['loc' => $base.'/', 'changefreq' => 'daily', 'priority' => '1.0'],
            ['loc' => $base.'/blog', 'changefreq' => 'daily', 'priority' => '0.9'],
            [
                'loc' => $base.'/photography',
                'lastmod' => $photoUpdated ? Carbon::parse($photoUpdated)->toAtomString() : null,
                'changefreq' => 'weekly',
                'priority' => '0.8',
            ],
            [
                'loc' => $base.'/painting',
                'lastmod' => $paintUpdated ? Carbon::parse($paintUpdated)->toAtomString() : null,
                'changefreq' => 'weekly',
                'priority' => '0.8',
            ],
            ['loc' => $base.'/about', 'changefreq' => 'monthly', 'priority' => '0.4'],
            ['loc' => $base.'/about-me', 'changefreq' => 'monthly', 'priority' => '0.4'],
            ['loc' => $base.'/contact', 'changefreq' => 'monthly', 'priority' => '0.3'],
        ];

        foreach (Article::query()->published()->latest('published_at')->get(['slug', 'updated_at']) as $article) {
            $urls[] = [
                'loc' => $base.'/blog/'.$article->slug,
                'lastmod' => $article->updated_at?->toAtomString(),
                'changefreq' => 'weekly',
                'priority' => '0.8',
            ];
        }

        foreach (Category::query()->get(['slug', 'updated_at']) as $category) {
            $urls[] = [
                'loc' => $base.'/category/'.$category->slug,
                'lastmod' => $category->updated_at?->toAtomString(),
                'changefreq' => 'weekly',
                'priority' => '0.6',
            ];
        }

        foreach (Tag::query()->get(['slug', 'updated_at']) as $tag) {
            $urls[] = [
                'loc' => $base.'/tag/'.$tag->slug,
                'lastmod' => $tag->updated_at?->toAtomString(),
                'changefreq' => 'weekly',
                'priority' => '0.5',
            ];
        }

        foreach (User::query()->whereNotNull('slug')->get(['slug', 'updated_at']) as $author) {
            $urls[] = [
                'loc' => $base.'/author/'.$author->slug,
                'lastmod' => $author->updated_at?->toAtomString(),
                'changefreq' => 'weekly',
                'priority' => '0.4',
            ];
        }

        $items = '';
        foreach ($urls as $url) {
            $items .= '<url>';
            $items .= '<loc>'.e($url['loc']).'</loc>';
            if (! empty($url['lastmod'])) {
                $items .= '<lastmod>'.$url['lastmod'].'</lastmod>';
            }
            $items .= '<changefreq>'.$url['changefreq'].'</changefreq>';
            $items .= '<priority>'.$url['priority'].'</priority>';
            $items .= '</url>';
        }

        return '<?xml version="1.0" encoding="UTF-8"?>'
            .'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'.$items.'</urlset>';
    }

    private function buildRss(): string
    {
        $siteName = e((string) $this->settings->get('site_name', config('app.name')));
        $siteUrl = $this->settings->siteUrl();
        $description = e((string) $this->settings->get('site_description', 'A modern editorial blog.'));

        $items = '';
        $articles = Article::query()->with('author')->published()->latest('published_at')->limit(30)->get();

        foreach ($articles as $article) {
            $link = $siteUrl.'/blog/'.$article->slug;
            $items .= '<item>'
                .'<title>'.e($article->title).'</title>'
                .'<link>'.$link.'</link>'
                .'<guid>'.$link.'</guid>'
                .'<pubDate>'.($article->published_at?->toRfc2822String() ?? '').'</pubDate>'
                .'<description>'.e((string) $article->excerpt).'</description>'
                .'</item>';
        }

        return '<?xml version="1.0" encoding="UTF-8"?>'
            .'<rss version="2.0"><channel>'
            .'<title>'.$siteName.'</title>'
            .'<link>'.$siteUrl.'</link>'
            .'<description>'.$description.'</description>'
            .$items
            .'</channel></rss>';
    }
}
