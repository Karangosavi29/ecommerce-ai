import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Minus, Plus, ChevronRight, Star, ShoppingCart, Zap } from "lucide-react";
import { getProductById, getProducts } from "@/api/products.api";
import useCartStore from "@/store/cartStore";
import useWishlistStore from "@/store/wishlistStore";
import { useAuth } from "@/hooks/useAuth";
import { recordProductView } from "@/hooks/useRecentlyViewed";
import { AddSpark } from "@/components/shared/AddSpark";
import { buildWhatsAppUrl } from "@/config/contact";
import { Button } from "@/components/ui/button";
import { ImageGallery } from "@/components/product/ImageGallery";
import { ShareWishlistBar } from "@/components/product/ShareWishlistBar";
import { DeliveryEstimate } from "@/components/product/DeliveryEstimate";
import { PaymentOptionsPanel } from "@/components/product/PaymentOptionsPanel";
import { WhyBuyFromUs } from "@/components/product/WhyBuyFromUs";
import { WarrantyInfo } from "@/components/product/WarrantyInfo";
import { ProductKeyDetails } from "@/components/product/ProductKeyDetails";
import { ReviewsSection } from "@/components/reviews/ReviewsSection";
import { ProductRail } from "@/components/home/ProductRail";
import { ProductSpecsTable } from "@/components/product/ProductSpecsTable";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const addItem = useCartStore((state) => state.addItem);
  const isMutating = useCartStore((state) => state.isMutating);

  const [product, setProduct] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [isBuyingNow, setIsBuyingNow] = useState(false);

  const [similar, setSimilar] = useState<Product[]>([]);
  const [similarLoading, setSimilarLoading] = useState(false);

  const isWishlisted = useWishlistStore((s) =>
    product ? s.has(product._id) : false
  );

  const toggleWishlist = useWishlistStore((s) => s.toggle);

  useEffect(() => {
    if (!id) return;

    setIsLoading(true);
    setNotFound(false);
    setLoadFailed(false);

    getProductById(id)
      .then((res) => {
        const p = res.data.product ?? res.data;

        setProduct(p);
        setQuantity(1);
        recordProductView(p._id);
      })
      .catch((err) => {
        // only a missing product is "not found"; anything else can be retried
        if ([400, 404].includes(err.response?.status)) setNotFound(true);
        else setLoadFailed(true);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [id, attempt]);

  useEffect(() => {
    if (!product?.category) return;

    setSimilarLoading(true);

    getProducts({ category: product.category })
      .then((res) => {
        const list: Product[] = res.data.products ?? res.data ?? [];

        setSimilar(
          list
            .filter((p) => p._id !== product._id)
            .slice(0, 8)
        );
      })
      .catch(() => {
        setSimilar([]);
      })
      .finally(() => {
        setSimilarLoading(false);
      });
  }, [product?.category, product?._id]);

  const requireAuthOrRedirect = () => {
    if (isAuthenticated) return true;

    toast.error("Please log in to continue");

    navigate("/login", {
      state: {
        from: {
          pathname: `/products/${id}`,
        },
      },
    });

    return false;
  };

  const handleAddToCart = async () => {
    if (!requireAuthOrRedirect() || !product) return;

    await addItem(product._id, quantity);
  };

  const handleBuyNow = async () => {
    if (!requireAuthOrRedirect() || !product) return;

    setIsBuyingNow(true);

    const ok = await addItem(product._id, quantity);

    setIsBuyingNow(false);

    if (ok) {
      navigate("/checkout");
    }
  };

  const handleWishlist = () => {
    if (!product) return;

    toggleWishlist(product._id);
  };

  if (isLoading) {
    return (
      <div className="container grid animate-pulse gap-8 py-8 lg:grid-cols-[1fr_440px]" role="status" aria-label="Loading product">
        <div className="aspect-square rounded-3xl bg-muted" />
        <div className="space-y-4">
          <div className="h-10 w-3/4 rounded bg-muted" />
          <div className="h-8 w-1/3 rounded bg-muted" />
          <div className="h-40 rounded-2xl bg-muted" />
        </div>
      </div>
    );
  }

  if (loadFailed) {
    return (
      <div className="container flex min-h-[50vh] flex-col items-center justify-center gap-4 py-10 text-center">
        <h1 className="text-xl font-semibold">We couldn't load this product</h1>
        <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="container flex min-h-[50vh] flex-col items-center justify-center gap-4 py-10">
        <h1 className="text-xl font-semibold">
          Product not found
        </h1>

        <Button
          variant="outline"
          onClick={() => navigate("/")}
        >
          Back to shop
        </Button>
      </div>
    );
  }

  const outOfStock = product.stock <= 0;

  const hasRating = !!product.numReviews && !!product.averageRating;

  const hasDiscount =
    !!product.mrp &&
    product.mrp > product.price;

  const discountPercent = hasDiscount
    ? Math.round(
        ((product.mrp! - product.price) / product.mrp!) * 100
      )
    : 0;

  const savings = hasDiscount
    ? product.mrp! - product.price
    : 0;

  const whatsAppUrl = buildWhatsAppUrl(
    `Hi! I have a question about ${product.name} (₹${product.price.toLocaleString("en-IN")}).`
  );

  return (
    <div className="container py-6 pb-28 sm:py-8 md:pb-8">

      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex items-center gap-1.5 text-xs text-muted-foreground"
      >
        <Link
          to="/"
          className="hover:text-foreground"
        >
          Home
        </Link>

        <ChevronRight className="h-3 w-3" />

        <Link
          to={`/?category=${product.category}`}
          className="capitalize hover:text-foreground"
        >
          {product.category}
        </Link>

        <ChevronRight className="h-3 w-3" />

        <span className="line-clamp-1 text-foreground">
          {product.name}
        </span>
      </nav>

      <div className="grid gap-6 md:grid-cols-2 md:items-start md:gap-8 lg:grid-cols-[1fr_440px] lg:gap-12">

        {/* Images */}
        <div className="min-w-0 md:sticky md:top-32 md:self-start">
          <ShareWishlistBar
            productName={product.name}
            isWishlisted={isWishlisted}
            onToggleWishlist={handleWishlist}
          />

          <div className="mx-auto mt-2 w-full max-w-[600px] overflow-hidden rounded-3xl bg-card p-2 sm:p-6">
            <ImageGallery product={product} />
          </div>
        </div>

        {/* Product Information */}
        <div className="min-w-0">

          <div className="flex flex-col gap-5">

            {/* Product Name */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                {product.category}
              </p>

              <h1 className="mt-1 text-3xl font-bold leading-tight text-foreground sm:text-4xl">
                {product.name}
              </h1>

              {/* Rating */}
              {hasRating && (
                <div
                  className="mt-2.5 flex items-center gap-1.5"
                  aria-label={`Rated ${product.averageRating} out of 5`}
                >
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        "h-4 w-4",
                        i < Math.round(product.averageRating as number)
                          ? "fill-warning text-warning"
                          : "fill-muted text-muted"
                      )}
                    />
                  ))}

                  <span className="text-sm font-medium text-muted-foreground">
                    {(product.averageRating as number).toFixed(1)}
                  </span>
                </div>
              )}
            </div>

            {/* Price + Buy */}
            <div className="rounded-[14px] border border-border bg-gradient-to-br from-card to-muted/30 p-5 shadow-soft-lg sm:p-6">

              {/* Price */}
              <div className="flex flex-wrap items-baseline gap-2">
                <p className="text-3xl font-bold text-foreground sm:text-4xl">
                  ₹{product.price.toLocaleString("en-IN")}
                </p>

                {hasDiscount && (
                  <>
                    <span className="text-base text-muted-foreground line-through">
                      ₹{product.mrp!.toLocaleString("en-IN")}
                    </span>

                    <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-bold text-destructive">
                      {discountPercent}% OFF
                    </span>
                  </>
                )}
              </div>

              {/* Tax */}
              <p className="mt-1 text-xs text-muted-foreground">
                Inclusive of all taxes
              </p>

              {/* Savings */}
              {hasDiscount && (
                <p className="mt-1.5 text-sm font-medium text-success">
                  You save ₹{savings.toLocaleString("en-IN")}
                </p>
              )}

              {/* Stock */}
              <p className="mt-3 text-sm">
                {outOfStock ? (
                  <span className="font-semibold text-destructive">
                    Out of stock
                  </span>
                ) : (
                  <span className="font-semibold text-success">
                    In stock ({product.stock} available)
                  </span>
                )}
              </p>

              {/* Quantity */}
              {!outOfStock && (
                <div className="mt-4 flex items-center gap-3">
                  <span className="text-sm font-medium text-foreground">
                    Quantity
                  </span>

                  <div className="flex items-center rounded-lg border border-border bg-card">

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setQuantity((q) => Math.max(1, q - 1))
                      }
                      disabled={quantity <= 1}
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-4 w-4" />
                    </Button>

                    <span
                      className="w-8 text-center text-sm font-semibold"
                      aria-live="polite"
                    >
                      {quantity}
                    </span>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setQuantity((q) =>
                          Math.min(product.stock, q + 1)
                        )
                      }
                      disabled={quantity >= product.stock}
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>

                  </div>
                </div>
              )}

              {/* Buy Buttons */}
              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">

                <Button
                  size="lg"
                  disabled={outOfStock || isBuyingNow}
                  onClick={handleBuyNow}
                  className="flex-1 gap-1.5 rounded-lg shadow-soft transition hover:shadow-soft-lg"
                >
                  <Zap className="h-4 w-4" />

                  {isBuyingNow
                    ? "Processing..."
                    : "Buy Now"}
                </Button>

                <AddSpark className="flex flex-1 [&>button]:w-full">
                <Button
                  size="lg"
                  variant="outline"
                  disabled={outOfStock || isMutating}
                  onClick={handleAddToCart}
                  className="flex-1 gap-1.5 rounded-lg bg-card"
                >
                  <ShoppingCart className="h-4 w-4" />

                  {isMutating
                    ? "Adding..."
                    : "Add to Cart"}
                </Button>
                </AddSpark>

              </div>
            </div>

            {whatsAppUrl && (
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="-mt-2 flex h-11 items-center justify-center rounded-lg border border-success/40 text-sm font-semibold text-success hover:bg-success/10"
              >
                Ask on WhatsApp about this product
              </a>
            )}

            {/* Product Details */}
            <ProductKeyDetails
              description={product.description}
            />

            <ProductSpecsTable
              specifications={(product as any).specifications}
            />

            {/* Delivery */}
            <DeliveryEstimate />

            {/* Payment Options */}
            <PaymentOptionsPanel
              productName={product.name}
              price={product.price}
            />

            {/* Warranty */}
            <WarrantyInfo />

            {/* Why Buy From Us */}
            <WhyBuyFromUs />

            {/* Reviews */}
            <ReviewsSection
              productId={product._id}
            />

          </div>
        </div>
      </div>

      {/* Similar Products */}
      {(similar.length > 0 || similarLoading) && (
        <div className="mt-10 border-t border-border">
          <ProductRail
            title="Similar Products"
            products={similar}
            isLoading={similarLoading}
          />
        </div>
      )}

      {!outOfStock && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-border bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden">
          <p className="font-display text-lg font-bold">₹{product.price.toLocaleString("en-IN")}</p>
          <AddSpark className="ml-auto flex-1">
            <Button size="lg" className="w-full" disabled={isMutating} onClick={handleAddToCart}>
              {isMutating ? "Adding..." : "Add to cart"}
            </Button>
          </AddSpark>
        </div>
      )}

    </div>
  );
}