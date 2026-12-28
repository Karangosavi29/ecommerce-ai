import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Search,
  Sparkles,
  SlidersHorizontal,
  X,
  ArrowUpRight,
} from "lucide-react";
import toast from "react-hot-toast";

import { getProducts, getCategories } from "@/api/products.api";
import {
  getAllHomeSections,
  type HomeSectionKey,
} from "@/api/homeSections.api";

import ProductCard from "@/components/shared/ProductCard";
import Spinner from "@/components/shared/Spinner";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { HeroBanner } from "@/components/home/HeroBanner";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { ProductRail } from "@/components/home/ProductRail";
import { TopBrands } from "@/components/home/TopBrands";
import { AIFinderBanner } from "@/components/home/AIFinderBanner";

import { WhyBuyFromUs } from "@/components/product/WhyBuyFromUs";

import { scrollToElement } from "@/utils/scroll";
import { useRecentlyViewedIds } from "@/hooks/useRecentlyViewed";

import type { Product } from "@/types";

const PAGE_SIZE = 12;

export default function Home() {
  const [curatedSections, setCuratedSections] = useState<
    Record<HomeSectionKey, Product[]>
  >({
    flashSale: [],
    featured: [],
    bestSellers: [],
  });
  const [isSectionsLoading, setIsSectionsLoading] = useState(true);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [isCatalogLoading, setIsCatalogLoading] = useState(true);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  const [activeCategory, setActiveCategory] = useState<string>("all");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const shopGridRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [searchParams] = useSearchParams();

  useEffect(() => {
    getAllHomeSections()
      .then((res) => {
        const data = res.data?.data ?? res.data ?? [];

        const next: Record<HomeSectionKey, Product[]> = {
          flashSale: [],
          featured: [],
          bestSellers: [],
        };

        for (const section of data as {
          key: HomeSectionKey;
          productIds: Product[];
        }[]) {
          next[section.key] = section.productIds ?? [];
        }

        setCuratedSections(next);
      })
      .catch(() => {
      })
      .finally(() => {
        setIsSectionsLoading(false);
      });
  }, []);


  useEffect(() => {
    getProducts({})
      .then((res) => {
        setAllProducts(res.data.products ?? res.data ?? []);
      })
      .catch(() => {
        // Catalog request failure is handled by individual sections.
      })
      .finally(() => {
        setIsCatalogLoading(false);
      });
  }, []);


  useEffect(() => {
    getCategories()
      .then((res) => {
        setCategories(res.data.categories ?? res.data ?? []);
      })
      .catch(() => {
        setCategories([]);
      });
  }, []);

  useEffect(() => {
    const urlSearch = searchParams.get("search") ?? "";
    const urlCategory = searchParams.get("category") ?? "all";

    setSearch(urlSearch);
    setSearchInput(urlSearch);
    setActiveCategory(urlCategory);

    if (urlSearch || urlCategory !== "all") {
      window.setTimeout(() => {
        scrollToElement(shopGridRef.current);
      }, 100);
    }
  }, [searchParams]);

  const fetchProducts = useCallback(async () => {
    setIsLoading(true);
    setLoadFailed(false);
    setVisibleCount(PAGE_SIZE);
    try {
      const res = await getProducts({
        search: search || undefined,
        category:
          activeCategory !== "all" ? activeCategory : undefined,
      });

      setProducts(res.data.products ?? res.data ?? []);
    } catch {
      toast.error("Failed to load products");
      setLoadFailed(true);
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  }, [search, activeCategory]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    setSearch(searchInput.trim());

    window.setTimeout(() => {
      scrollToElement(shopGridRef.current);
    }, 50);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
    }, 400);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const handleCategorySelect = (category: string) => {
    setActiveCategory(category);

    window.setTimeout(() => {
      scrollToElement(shopGridRef.current);
    }, 50);
  };
  const scrollToShop = useCallback(() => {
    scrollToElement(shopGridRef.current);
  }, []);

  const newArrivals = useMemo(() => {
    const withDates = allProducts.filter(
      (product: any) => product.createdAt
    );

    const sorted =
      withDates.length > 0
        ? [...withDates].sort(
          (a: any, b: any) =>
            new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
        )
        : [...allProducts].reverse();

    return sorted.slice(0, 8);
  }, [allProducts]);

  const recentlyViewedIds = useRecentlyViewedIds();

  const recentlyViewed = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => allProducts.find((product) => product._id === id))
        .filter((product): product is Product => Boolean(product)),
    [recentlyViewedIds, allProducts]
  );


  const clearFilters = () => {
    setSearch("");
    setSearchInput("");
    setActiveCategory("all");

    window.setTimeout(() => {
      scrollToElement(shopGridRef.current);
    }, 50);
  };

  const hasActiveFilters =
    Boolean(search) || activeCategory !== "all";

  return (
    <div className="min-h-screen bg-background">
      <HeroBanner products={curatedSections.featured.length ? curatedSections.featured : allProducts} />
      <CategoryGrid
        categories={categories}
        activeCategory={activeCategory}
        onSelect={handleCategorySelect}
        isLoading={categories.length === 0 && isLoading}
      />

      {/* Curated rows only appear when they have products */}
      {(isSectionsLoading || curatedSections.featured.length > 0) && (
        <ProductRail
          title="Featured products"
          products={curatedSections.featured}
          isLoading={isSectionsLoading}
          onViewAll={scrollToShop}
        />
      )}
      {curatedSections.flashSale.length > 0 && (
        <ProductRail title="Flash sale" products={curatedSections.flashSale} onViewAll={scrollToShop} />
      )}

      <AIFinderBanner />

      {curatedSections.bestSellers.length > 0 && (
        <ProductRail title="Best sellers" products={curatedSections.bestSellers} onViewAll={scrollToShop} />
      )}
      {(isCatalogLoading || newArrivals.length > 0) && (
        <ProductRail title="New arrivals" products={newArrivals} isLoading={isCatalogLoading} />
      )}
      {recentlyViewed.length > 0 && <ProductRail title="Recently viewed" products={recentlyViewed} />}

      <section
        id="shop"
        ref={shopGridRef}
        className="scroll-mt-20 border-t border-border py-12 sm:py-16"
      >
        <div className="container">
          <div className="mb-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  All products
                </h2>

                <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                  Browse everything available in our store or search for
                  exactly what you need.
                </p>
              </div>

              {/* Search */}
              <form
                onSubmit={handleSearchSubmit}
                className="w-full lg:w-[380px]"
              >
                <div className="group relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground transition group-focus-within:text-primary" />

                  <Input
                    ref={searchInputRef}
                    placeholder="Search products..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    aria-label="Search products"
                    className="h-11 rounded-xl border-border bg-card pl-10 pr-10 shadow-sm transition focus-visible:border-primary/40 focus-visible:ring-primary/10"
                  />

                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("");
                        setSearch("");
                        searchInputRef.current?.focus();
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      aria-label="Clear search"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>

          {/* Active filters */}
          {hasActiveFilters && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Active filters:
              </div>

              {search && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
                  Search: "{search}"
                </span>
              )}

              {activeCategory !== "all" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium capitalize text-primary">
                  {activeCategory}
                </span>
              )}

              <button
                type="button"
                onClick={clearFilters}
                className="ml-1 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Category filters */}
          {categories.length > 0 && (
            <div className="mb-8">
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                <Button
                  size="sm"
                  variant={
                    activeCategory === "all"
                      ? "default"
                      : "outline"
                  }
                  onClick={() => setActiveCategory("all")}
                  className="shrink-0 rounded-full px-4"
                >
                  All products
                </Button>

                {categories.map((cat) => (
                  <Button
                    key={cat}
                    size="sm"
                    variant={
                      activeCategory === cat
                        ? "default"
                        : "outline"
                    }
                    onClick={() => setActiveCategory(cat)}
                    className="shrink-0 rounded-full px-4 capitalize"
                  >
                    {cat}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Result count */}
          {!isLoading && products.length > 0 && (
            <div className="mb-5 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">
                  {products.length}
                </span>{" "}
                {products.length === 1 ? "product" : "products"} found
              </p>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    scrollToElement(document.body);
                  }}
                  className="hidden items-center gap-1 text-xs font-medium text-muted-foreground transition hover:text-primary sm:flex"
                >
                  Back to top
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Loading */}
          {isLoading ? (
            <div className="flex min-h-[360px] items-center justify-center">
              <Spinner />
            </div>
          ) : loadFailed ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 text-center">
              <p className="text-muted-foreground">We couldn't load the products. Check your connection.</p>
              <Button onClick={fetchProducts}>Try again</Button>
            </div>
          ) : products.length === 0 ? (
            /* Empty state */
            <div className="flex min-h-[400px] flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/40 px-6 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                <Search className="h-6 w-6 text-primary" />
              </div>

              <h3 className="text-lg font-semibold text-foreground">
                {search
                  ? `No results for "${search}"`
                  : "No products found"}
              </h3>

              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                {search
                  ? 'Try a different keyword, or ask our AI assistant. It understands requests like "laptops under ₹30,000".'
                  : "Try changing your category or check back soon."}
              </p>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                {hasActiveFilters && (
                  <Button
                    variant="outline"
                    onClick={clearFilters}
                    className="rounded-full"
                  >
                    Clear filters
                  </Button>
                )}

                <Button
                  onClick={() => {
                    // FloatingAIProductAssistant is `fixed`-position, so scrolling to its
                    // wrapper has no visible effect — open it directly instead.
                    window.dispatchEvent(new CustomEvent("open-ai-assistant"));
                  }}
                  className="rounded-full"
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  Ask AI Assistant
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                {products.slice(0, visibleCount).map((product) => (
                  <div key={product._id} className="min-w-0">
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>
              {visibleCount < products.length && (
                <div className="mt-8 flex justify-center">
                  <Button variant="outline" size="lg" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>
                    Show more products
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      <section className="border-t border-border py-12 sm:py-16">
        <div className="container">
          <h2 className="mb-8 text-2xl font-bold tracking-tight sm:text-3xl">Why shop with GIRI Electronics</h2>
          <WhyBuyFromUs size="lg" />
        </div>
      </section>

      <TopBrands />
    </div>
  );
}