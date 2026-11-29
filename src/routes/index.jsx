import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  BadgeCheck,
  Clock3,
  Drumstick,
  Flame,
  Leaf,
  MapPin,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Soup,
  Truck,
  Users2,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { getSessionUser } from "@/lib/session";
import {
  ApiError,
  queryKeys,
  useAddToCartMutation,
  useFoodsQuery,
  useRushHourQuery,
} from "@/lib/api";
import { formatNGN } from "@/lib/store";
import { DunnkayceLoader } from "@/components/DunnkayceLoader";
import { FOOD_FALLBACK_SVG } from "@/lib/foodImages";
import { cn } from "@/lib/utils";

const foodsQueryKey =
  typeof queryKeys.foods.all === "function" ? queryKeys.foods.all() : queryKeys.foods.all;

const CATEGORIES = [
  { id: "All", label: "All", icon: Users2 },
  { id: "Foods", label: "Foods", icon: UtensilsCrossed },
  { id: "Protein", label: "Protein", icon: Drumstick },
  { id: "Swallow", label: "Swallow", icon: Soup },
];

const MENU_PAGE_SIZE = 4;

const HERO_IMAGE =
  "https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?auto=format&fit=crop&w=1400&q=80";

const TRUST_ITEMS = [
  { label: "Freshly prepared", icon: Leaf },
  { label: "Secure Paystack checkout", icon: ShieldCheck },
  { label: "Live order tracking", icon: MapPin },
  { label: "Campus delivery", icon: Truck },
];

const HOW_STEPS = [
  {
    icon: Search,
    title: "Browse the menu",
    description: "Filter by category or search for the meal you are craving.",
  },
  {
    icon: Soup,
    title: "Choose quantity/soup",
    description: "Set your quantity and pick a soup when the meal calls for one.",
  },
  {
    icon: Truck,
    title: "Pay & track delivery",
    description: "Check out securely, then follow your order through to delivery.",
  },
];

const UNAVAILABLE_STATUSES = [
  "preparing",
  "not available",
  "unavailable",
  "out of stock",
  "disabled",
];

const isFoodUnavailable = (food) => {
  const status = String(food?.status || "").toLowerCase();
  return !food?.status || UNAVAILABLE_STATUSES.includes(status);
};

const normalizeFood = (food) => {
  const availableSoups = Array.isArray(food?.availableSoups)
    ? food.availableSoups
    : Array.isArray(food?.soups)
      ? food.soups
      : [];

  return {
    ...food,
    id: food?._id ?? food?.id,
    name: food?.name ?? "Meal",
    description: food?.description || "Freshly prepared and delicious.",
    price: Number(food?.price ?? 0),
    image:
      food?.imageUrl ||
      food?.image ||
      "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80",
    category: food?.category ?? "Foods",
    status: food?.status ?? "Available",
    isSwallow: Boolean(food?.isSwallow ?? food?.is_swallow),
    availableSoups,
    swallowStock: Number(food?.swallowStock ?? food?.stock ?? 0),
  };
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DUNNKAYCE — Swift Campus Feast" },
      {
        name: "description",
        content:
          "Order your favourite campus meals with ease. Fresh. Tasty. Delivered.",
      },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [category, setCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [menuPage, setMenuPage] = useState(1);

  const foodsQuery = useFoodsQuery({ refetchInterval: 15000 });
  const rushHourQuery = useRushHourQuery({ refetchInterval: 15000 });
  const foods = useMemo(() => (foodsQuery.data ?? []).map(normalizeFood), [foodsQuery.data]);
  const rushHour = Boolean(rushHourQuery.data);
  const todaysPick = useMemo(() => foods.find((food) => !isFoodUnavailable(food)), [foods]);

  useEffect(() => {
    if (!socket) return undefined;

    const onAdd = (food) => {
      queryClient.setQueryData(foodsQueryKey, (prev = []) => {
        const current = Array.isArray(prev) ? prev : [];
        const id = food?._id ?? food?.id;
        if (current.some((f) => (f?._id ?? f?.id) === id)) return current;
        return [food, ...current];
      });
    };
    const onUpdate = (food) => {
      queryClient.setQueryData(foodsQueryKey, (prev = []) => {
        const current = Array.isArray(prev) ? prev : [];
        const id = food?._id ?? food?.id;
        return current.map((f) => ((f?._id ?? f?.id) === id ? food : f));
      });
    };
    const onDelete = (id) => {
      queryClient.setQueryData(foodsQueryKey, (prev = []) => {
        const current = Array.isArray(prev) ? prev : [];
        return current.filter((f) => (f?._id ?? f?.id) !== id);
      });
    };

    socket.on("food_added", onAdd);
    socket.on("food_updated", onUpdate);
    socket.on("food_deleted", onDelete);
    return () => {
      socket.off("food_added", onAdd);
      socket.off("food_updated", onUpdate);
      socket.off("food_deleted", onDelete);
    };
  }, [queryClient]);

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return foods.filter((food) => {
      const matchesCategory =
        category === "All" ||
        (category === "Swallow" ? food.isSwallow : food.category === category);
      const matchesSearch =
        !q ||
        food.name.toLowerCase().includes(q) ||
        String(food.description || "").toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [foods, category, search]);

  useEffect(() => {
    setMenuPage(1);
  }, [category, search]);

  const menuTotalPages = Math.max(1, Math.ceil(filteredFoods.length / MENU_PAGE_SIZE));

  useEffect(() => {
    setMenuPage((p) => Math.min(p, menuTotalPages));
  }, [menuTotalPages]);

  const paginatedFoods = useMemo(() => {
    const start = (menuPage - 1) * MENU_PAGE_SIZE;
    return filteredFoods.slice(start, start + MENU_PAGE_SIZE);
  }, [filteredFoods, menuPage]);

  const menuPageStart = filteredFoods.length === 0 ? 0 : (menuPage - 1) * MENU_PAGE_SIZE + 1;
  const menuPageEnd = Math.min(menuPage * MENU_PAGE_SIZE, filteredFoods.length);

  const scrollToMenu = () => {
    const reduceMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    document.getElementById("menu")?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const clearFilters = () => {
    setSearch("");
    setCategory("All");
  };

  return (
    <main className="overflow-x-hidden bg-background">
      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-background">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -left-24 -top-28 h-80 w-80 rounded-full bg-accent/20 blur-3xl motion-safe:animate-[dk-float_9s_ease-in-out_infinite] motion-reduce:animate-none" />
          <div className="absolute right-[4%] top-[6%] h-72 w-72 rounded-full bg-success/15 blur-3xl motion-safe:animate-[dk-float_11s_ease-in-out_infinite] motion-reduce:animate-none" />
          <div className="absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-primary/20 blur-3xl motion-safe:animate-[dk-float_13s_ease-in-out_infinite] motion-reduce:animate-none" />
        </div>

        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-10 sm:gap-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-8 lg:py-20">
          <div className="min-w-0 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-card px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-primary shadow-sm shadow-primary/10">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-warning/20 text-primary">
                <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              Campus Food, Made Easy
            </div>

            <h1
              aria-label="Good food. Zero hassle."
              className="mt-6 text-[clamp(2.75rem,10vw,6rem)] font-normal uppercase leading-[1.02] tracking-[0.01em] text-primary"
              style={{ fontFamily: '"Bebas Neue", "Arial Narrow", "Inter", sans-serif' }}
            >
              Good food.
              <span className="block text-foreground">
                Zero hassle<span className="text-primary">.</span>
              </span>
              <span aria-hidden="true" className="mt-2 block h-1 w-24 rounded-full bg-gold sm:w-32" />
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Discover today&apos;s menu, choose exactly what you&apos;re craving, and follow your
              order from the kitchen to your doorstep. Fresh. Tasty. Delivered.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-start">
              <form
                role="search"
                aria-label="Search the menu"
                onSubmit={(event) => {
                  event.preventDefault();
                  scrollToMenu();
                }}
                className="flex w-full flex-col gap-3 sm:flex-1 sm:flex-row sm:items-stretch"
              >
                <div className="relative min-w-0 flex-1">
                  <label htmlFor="hero-food-search" className="sr-only">
                    Search the menu
                  </label>
                  <p id="hero-search-hint" className="sr-only">
                    Type a meal name, then choose Find meals to jump to the menu.
                  </p>
                  <Search
                    className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    id="hero-food-search"
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    aria-controls="menu"
                    aria-describedby="hero-search-hint"
                    placeholder="Search for jollof, chicken, swallow..."
                    className="h-14 w-full rounded-2xl border border-border bg-card pl-12 pr-4 text-sm text-foreground shadow-sm transition-colors motion-reduce:transition-none focus-visible:ring-4 focus-visible:ring-ring/20 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-14 w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary px-8 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90 motion-reduce:transition-none focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto"
                >
                  Find meals <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>

              <button
                type="button"
                onClick={scrollToMenu}
                className="inline-flex h-14 w-full shrink-0 items-center justify-center gap-2 rounded-2xl border border-primary/25 bg-primary/5 px-6 text-sm font-bold text-primary transition-colors hover:bg-primary/10 motion-reduce:transition-none focus-visible:ring-4 focus-visible:ring-ring/30 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto"
              >
                Browse all
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/70 px-2.5 py-1.5 text-[11px] font-semibold text-foreground sm:px-3 sm:py-2 sm:text-xs">
                <BadgeCheck className="h-4 w-4 text-success" aria-hidden="true" /> Freshly prepared
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/70 px-2.5 py-1.5 text-[11px] font-semibold text-foreground sm:px-3 sm:py-2 sm:text-xs">
                <ShieldCheck className="h-4 w-4 text-success" aria-hidden="true" /> Secure checkout
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/70 px-2.5 py-1.5 text-[11px] font-semibold text-foreground sm:px-3 sm:py-2 sm:text-xs">
                <Truck className="h-4 w-4 text-success" aria-hidden="true" /> Campus delivery
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full min-w-0 max-w-[620px]">
            <div aria-hidden="true" className="pointer-events-none absolute -inset-4 -z-10">
              <div className="absolute -left-4 -top-4 h-32 w-32 rounded-full bg-accent/20 blur-2xl" />
              <div className="absolute -bottom-6 -right-4 h-36 w-36 rounded-full bg-success/15 blur-2xl" />
            </div>
            <div className="relative rounded-[2.25rem] border border-border bg-card p-3 shadow-2xl shadow-primary/20">
              <div className="relative overflow-hidden rounded-[1.75rem] bg-muted">
                <img
                  src={HERO_IMAGE}
                  alt="Jollof rice, grilled chicken and fried plantain"
                  className="h-[320px] w-full object-cover object-[center_55%] sm:h-[440px] lg:h-[520px]"
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = FOOD_FALLBACK_SVG;
                    e.currentTarget.alt = "Illustration of a plated campus meal";
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-forest-deep/75 via-forest-deep/10 to-transparent"
                />

                <div
                  aria-hidden="true"
                  className="absolute left-3 top-3 inline-flex max-w-[40%] items-center gap-1.5 rounded-full border border-border/60 bg-card/95 px-3 py-2 text-[10px] font-bold text-foreground shadow-sm sm:left-4 sm:top-4 sm:max-w-none sm:text-xs"
                >
                  <Leaf className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                  Fresh daily
                </div>

                <div
                  className="absolute right-3 top-3 max-w-[52%] rounded-2xl border border-border bg-card px-3 py-2.5 shadow-lg shadow-primary/20 sm:right-4 sm:top-4 sm:max-w-[240px] sm:px-4 sm:py-3"
                >
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                    <span
                      className={cn(
                        "relative flex h-2.5 w-2.5",
                        rushHour ? "text-warning" : "text-success",
                      )}
                      aria-hidden="true"
                    >
                      <span
                        className={cn(
                          "absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping motion-reduce:animate-none",
                          rushHour ? "bg-warning" : "bg-success",
                        )}
                      />
                      <span
                        className={cn(
                          "relative inline-flex h-2.5 w-2.5 rounded-full",
                          rushHour ? "bg-warning ring-2 ring-warning-foreground/60" : "bg-success",
                        )}
                      />
                    </span>
                    <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    Rush Hour
                  </div>
                  <p
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="mt-1 text-sm font-semibold text-card-foreground"
                  >
                    {rushHourQuery.isPending
                      ? "Checking status…"
                      : rushHourQuery.isError
                        ? "Status unavailable"
                        : rushHour
                          ? "Active — order online now"
                          : "Calm — great time to order"}
                  </p>
                </div>

                <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-2xl border border-primary-foreground/20 bg-primary/95 px-4 py-3 text-primary-foreground shadow-lg shadow-primary/20">
                  {todaysPick ? (
                    <>
                      <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-primary-foreground">
                        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary-foreground" />
                        Today&apos;s pick
                      </p>
                      <p className="mt-1 truncate text-lg font-bold">{todaysPick.name}</p>
                      <p className="mt-0.5 text-xs text-primary-foreground/80">
                        {[
                          todaysPick.category,
                          todaysPick.price > 0 ? formatNGN(todaysPick.price) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-primary-foreground">
                        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary-foreground" />
                        Campus kitchen
                      </p>
                      <p className="mt-1 truncate text-lg font-bold">Fresh meals daily</p>
                      <p className="mt-0.5 text-xs text-primary-foreground/80">
                        Browse today&apos;s menu below
                      </p>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* TRUST / VALUE STRIP */}
      <section aria-label="Why order from DUNNKAYCE" className="border-y border-border bg-card/60">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-4 px-4 py-5 sm:px-6 lg:grid-cols-4 lg:px-8">
          {TRUST_ITEMS.map(({ label, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-foreground sm:text-sm">{label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* CATALOGUE */}
      <section id="menu" className="scroll-mt-24 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-success">
                Today&apos;s favourites
              </p>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-foreground sm:text-4xl">
                Fresh meals for campus days
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Browse delicious campus favourites, pick your quantity, and add them to your cart in
                seconds.
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Filter menu by category"
            className="mt-8 flex flex-wrap gap-3"
          >
            {CATEGORIES.map(({ id, label, icon: Icon }) => {
              const active = category === id;
              return (
                <button
                  key={id}
                  onClick={() => setCategory(id)}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground shadow-md shadow-primary/15"
                      : "border-border bg-card text-foreground hover:border-primary/20 hover:bg-secondary",
                  )}
                  aria-pressed={active}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>

          <div className="mt-10">
            {foodsQuery.isPending && foods.length === 0 ? (
              <div className="flex min-h-52 items-center justify-center rounded-3xl border border-border bg-card p-8">
                <DunnkayceLoader
                  variant="compact"
                  label="Loading today's favourites"
                  caption="Fetching fresh meals from the kitchen."
                />
              </div>
            ) : foodsQuery.isError ? (
              <div
                role="alert"
                className="rounded-3xl border border-destructive/20 bg-destructive/10 p-8 text-center"
              >
                <p className="text-lg font-bold text-foreground">Could not load the menu</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Please check your connection and try again.
                </p>
                <button
                  onClick={() => foodsQuery.refetch()}
                  className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Retry
                </button>
              </div>
            ) : filteredFoods.length === 0 ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-3xl border border-dashed border-border bg-card p-12 text-center"
              >
                <UtensilsCrossed
                  className="mx-auto h-10 w-10 text-muted-foreground/60"
                  aria-hidden="true"
                />
                <p className="mt-4 text-lg font-bold text-foreground">No meals found</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try a different category or search term.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full border border-border bg-secondary px-6 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-secondary/70"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <>
                <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p
                    aria-live="polite"
                    aria-atomic="true"
                    className="text-sm text-muted-foreground"
                  >
                    Showing{" "}
                    <span className="font-semibold text-foreground">
                      {menuPageStart}–{menuPageEnd}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold text-foreground">{filteredFoods.length}</span>{" "}
                    {filteredFoods.length === 1 ? "meal" : "meals"}
                  </p>
                  {menuTotalPages > 1 && (
                    <p className="text-sm text-muted-foreground">
                      Page <span className="font-semibold text-foreground">{menuPage}</span> of{" "}
                      <span className="font-semibold text-foreground">{menuTotalPages}</span>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-4">
                  {paginatedFoods.map((food) => (
                    <FoodCard key={food.id} food={food} />
                  ))}
                </div>

                {menuTotalPages > 1 && (
                  <nav
                    className="mt-8 flex flex-col items-center justify-between gap-4 sm:flex-row"
                    aria-label="Menu pagination"
                  >
                    <button
                      type="button"
                      onClick={() => setMenuPage((p) => Math.max(1, p - 1))}
                      disabled={menuPage === 1}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Previous
                    </button>

                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {Array.from({ length: menuTotalPages }, (_, i) => i + 1).map((pageNum) => {
                        const active = pageNum === menuPage;
                        return (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setMenuPage(pageNum)}
                            aria-label={`Go to page ${pageNum}`}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "inline-flex h-11 min-w-11 items-center justify-center rounded-xl px-3 text-sm font-semibold transition-colors",
                              active
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "border border-border bg-card text-foreground hover:bg-secondary",
                            )}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setMenuPage((p) => Math.min(menuTotalPages, p + 1))}
                      disabled={menuPage === menuTotalPages}
                      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Next
                    </button>
                  </nav>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-24 bg-secondary/35 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-success">
              How it works
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight text-foreground sm:text-4xl">
              From browsing to your doorstep
            </h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              Three simple steps between you and your next meal.
            </p>
          </div>

          <div className="relative mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
            <div
              aria-hidden="true"
              className="absolute left-[16.66%] right-[16.66%] top-7 hidden h-px bg-border md:block"
            />
            {HOW_STEPS.map(({ icon: Icon, title, description }, index) => (
              <div key={title} className="relative text-center">
                <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-card shadow-sm">
                  <span className="absolute -right-2 -top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                  <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-foreground">{title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY DUNNKAYCE */}
      <section aria-labelledby="why-dunkayce-title" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-success">
              Why DUNNKAYCE
            </p>
            <h2
              id="why-dunkayce-title"
              className="mt-2 text-3xl font-black tracking-tight text-foreground sm:text-4xl"
            >
              Built for hungry campus days
            </h2>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <BenefitCard
              icon={Leaf}
              title="Freshly Prepared"
              description="Meals are prepared in the kitchen and added to the live menu, so you can see what is available today."
            />
            <BenefitCard
              icon={ShieldCheck}
              title="Secure Paystack Checkout"
              description="Check out through Paystack, then view your order details in your account."
            />
            <BenefitCard
              icon={Clock3}
              title="Live Order Updates"
              description="Follow your order status from placement through delivery instead of guessing when it will arrive."
            />
          </div>
        </div>
      </section>

      {/* CLOSING CTA */}
      <section className="px-4 pb-16 sm:px-6 lg:px-8 lg:pb-20">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2rem] border border-gold/20 bg-forest-deep px-6 py-12 text-center shadow-xl sm:px-10 sm:py-14">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -left-10 -top-16 h-56 w-56 rounded-full bg-gold/15 blur-3xl" />
            <div className="absolute -bottom-20 right-0 h-56 w-56 rounded-full bg-fresh/20 blur-3xl" />
          </div>
          <p className="relative text-xs font-bold uppercase tracking-[0.24em] text-gold">
            Ready when you are
          </p>
          <h2 className="relative mx-auto mt-3 max-w-2xl text-3xl font-black tracking-tight text-gold sm:text-4xl">
            Hungry? Your next meal is a few taps away.
          </h2>
          <button
            type="button"
            onClick={scrollToMenu}
            className="relative mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-gold px-8 text-sm font-bold text-forest-deep transition-colors hover:bg-gold/90"
          >
            Explore Menu <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </main>
  );
}

function BenefitCard({ icon: Icon, title, description }) {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-border bg-card p-8 shadow-sm transition duration-300 motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-lg motion-reduce:transform-none">
      <div aria-hidden="true" className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-accent/15" />
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <h3 className="mt-5 text-xl font-bold text-foreground">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
    </div>
  );
}

function FoodCard({ food }) {
  const navigate = useNavigate();
  const { mutateAsync: addToCart, isPending } = useAddToCartMutation();
  const [quantity, setQuantity] = useState(1);
  const [selectedSoup, setSelectedSoup] = useState("");
  const [adding, setAdding] = useState(false);

  const unavailable = isFoodUnavailable(food);
  const hasSoups = food.isSwallow && Array.isArray(food.availableSoups) && food.availableSoups.length > 0;
  const canAdd = !unavailable && !adding && !isPending && (!hasSoups || selectedSoup);

  const handleAdd = async () => {
    const user = getSessionUser();
    if (!user) {
      toast.error("Please log in to add items to your cart");
      navigate({ to: "/login" });
      return;
    }
    if (hasSoups && !selectedSoup) {
      toast.error("Please select a soup");
      return;
    }

    try {
      setAdding(true);
      await addToCart({
        foodId: food.id,
        quantity,
        ...(selectedSoup ? { soup: selectedSoup } : {}),
      });
      toast.success(`${food.name} added to cart`);
      setQuantity(1);
      setSelectedSoup("");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Unable to add to cart");
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-sm transition duration-300 motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-xl motion-reduce:transform-none">
      <div className="relative aspect-[4/4.6] overflow-hidden bg-muted sm:aspect-[4/4.2]">
        <img
          src={food.image}
          alt={food.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 motion-safe:group-hover:scale-[1.04] motion-reduce:transform-none"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = FOOD_FALLBACK_SVG;
          }}
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-bold text-secondary-foreground shadow-sm">
            {food.category}
          </span>
          {food.isSwallow && (
            <span className="rounded-full bg-accent px-3 py-1 text-[11px] font-bold text-accent-foreground shadow-sm">
              Swallow
            </span>
          )}
        </div>
        <div className="absolute right-3 top-3">
          <span
            className={cn(
              "rounded-full px-3 py-1 text-[11px] font-bold shadow-sm",
              unavailable ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success",
            )}
          >
            {unavailable ? "Unavailable" : "Available"}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold leading-tight text-foreground sm:text-lg">
              {food.name}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {food.description}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Price
            </p>
            <p className="text-xl font-black text-primary sm:text-2xl">{formatNGN(food.price)}</p>
          </div>
          {food.isSwallow && food.swallowStock > 0 && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
              {food.swallowStock} left
            </span>
          )}
        </div>

        {hasSoups && (
          <div className="mt-4">
            <label htmlFor={`landing-soup-${food.id}`} className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Soup
              </span>
              <span className="text-[11px] text-muted-foreground">
                {food.availableSoups.length} option{food.availableSoups.length === 1 ? "" : "s"}
              </span>
            </label>
            <select
              id={`landing-soup-${food.id}`}
              value={selectedSoup}
              onChange={(e) => setSelectedSoup(e.target.value)}
              className={cn(
                "h-11 w-full rounded-xl border bg-background px-3 text-sm text-foreground outline-none transition focus:border-primary/40 focus:ring-2 focus:ring-primary/10",
                selectedSoup ? "border-primary/40" : "border-border text-muted-foreground",
              )}
              aria-label={`Select soup for ${food.name}`}
              aria-describedby={`landing-soup-hint-${food.id}`}
            >
              <option value="">Select a soup...</option>
              {food.availableSoups.map((soup) => (
                <option key={soup} value={soup}>
                  {soup}
                </option>
              ))}
            </select>
            <p id={`landing-soup-hint-${food.id}`} className="mt-1.5 text-[11px] text-muted-foreground">
              {selectedSoup ? `Selected: ${selectedSoup}` : "Choose a soup to go with this swallow."}
            </p>
          </div>
        )}

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between rounded-2xl border border-border bg-background px-3 py-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={`Decrease quantity for ${food.name}`}
              disabled={unavailable || quantity <= 1}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="text-sm font-bold text-foreground">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={`Increase quantity for ${food.name}`}
              disabled={unavailable}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={!canAdd}
            aria-busy={adding || isPending}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShoppingCart className="h-4 w-4" aria-hidden="true" />
            {adding ? "Adding..." : unavailable ? "Unavailable" : "Add to Cart"}
          </button>
          {(adding || (hasSoups && !selectedSoup && !unavailable)) && (
            <p
              role="status"
              aria-live="polite"
              className="mt-2 text-center text-xs font-medium text-muted-foreground"
            >
              {adding ? "Adding..." : "Choose a soup before adding"}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
