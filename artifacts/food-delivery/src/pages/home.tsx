import { useState, useMemo, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { Search, ChevronRight, Zap, MapPin } from "lucide-react";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useListRestaurants } from "@workspace/api-client-react";
import { RestaurantCard } from "@/components/RestaurantCard";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";

const TOP_CATEGORIES = [
  { id: "restaurant", label: "Restaurants", emoji: "🍽️", desc: "Repas & plats", bg: "from-orange-100 to-rose-100", ring: "ring-orange-300" },
  { id: "grocery",    label: "Courses",     emoji: "🛒", desc: "Épicerie",       bg: "from-amber-100 to-yellow-100", ring: "ring-amber-300" },
  { id: "health",     label: "Santé",       emoji: "💊", desc: "Pharmacies",     bg: "from-emerald-100 to-teal-100",  ring: "ring-emerald-300" },
  { id: "other",      label: "Cadeaux",     emoji: "🎁", desc: "& plus",         bg: "from-fuchsia-100 to-pink-100",  ring: "ring-fuchsia-300" },
] as const;

type TopCatId = typeof TOP_CATEGORIES[number]["id"];

const SUBCATEGORIES: Record<TopCatId, string[]> = {
  restaurant: ["Tous", "Halal", "Pizza", "Burger", "Sushi", "Marocain", "Sandwichs", "Poulet", "Végé"],
  grocery:    ["Tous", "Épicerie", "Grande surface", "Bio", "Primeur"],
  health:     ["Tous", "Pharmacie", "Parapharmacie", "Optique", "Dentiste"],
  other:      ["Tous", "Fleuriste", "Librairie", "Cadeaux", "Vêtements"],
};

function CardSkeleton() {
  return (
    <div className="rounded-3xl overflow-hidden bg-card">
      <Skeleton className="h-40 w-full rounded-3xl" />
      <div className="p-3 pt-10 space-y-2">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>
  );
}

function FeaturedBanner({ businesses }: { businesses: any[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!businesses.length) return;
    const el = scrollRef.current;
    if (!el) return;
    let frame: number;
    let pos = 0;
    const animate = () => {
      pos += 0.4;
      if (pos >= el.scrollWidth / 2) pos = 0;
      el.scrollLeft = pos;
      frame = requestAnimationFrame(animate);
    };
    const timerId = setTimeout(() => { frame = requestAnimationFrame(animate); }, 800);
    const stop = () => cancelAnimationFrame(frame);
    el.addEventListener("mouseenter", stop);
    el.addEventListener("touchstart", stop, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timerId);
      el.removeEventListener("mouseenter", stop);
      el.removeEventListener("touchstart", stop);
    };
  }, [businesses.length]);

  if (!businesses.length) return null;

  const doubled = [...businesses, ...businesses];

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-primary fill-primary" />
          <h2 className="font-display font-bold text-base text-foreground">À la une</h2>
        </div>
        <Button variant="ghost" size="sm" className="text-primary text-xs gap-1 h-7 px-2" onClick={() => setLocation("/restaurants")}>
          Voir tout <ChevronRight className="w-3 h-3" />
        </Button>
      </div>
      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto pb-2"
        style={{ scrollbarWidth: "none", scrollSnapType: "x mandatory" }}
      >
        {doubled.map((r, i) => (
          <button
            key={`${r.id}-${i}`}
            onClick={() => setLocation(`/restaurants/${r.id}`)}
            style={{ scrollSnapAlign: "start" }}
            className="shrink-0 w-60 rounded-3xl overflow-visible bg-card text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/12 active:scale-[0.97] shadow-md shadow-black/10 group"
          >
            <div className="h-32 bg-muted relative overflow-hidden rounded-3xl">
              {r.imageUrl ? (
                <img src={r.imageUrl} alt={r.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-4xl">
                  {r.category === "Pizza" ? "🍕" : r.category === "Burgers" ? "🍔" : r.category === "Sushi" ? "🍣" : "🍽️"}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
              <div className="absolute bottom-2 left-2">
                <span className="inline-flex items-center gap-1 bg-primary text-primary-foreground text-xs font-bold px-2 py-0.5 rounded-full">
                  <Zap className="w-3 h-3" /> {r.deliveryTime ?? 25} min
                </span>
              </div>
            </div>
            <div className="relative">
              {r.logoUrl ? (
                <div className="absolute -top-5 left-3 w-10 h-10 rounded-xl ring-4 ring-card overflow-hidden shadow-md bg-card">
                  <img src={r.logoUrl} alt={`${r.name} logo`} className="w-full h-full object-cover" loading="lazy" />
                </div>
              ) : (
                <div className="absolute -top-5 left-3 w-10 h-10 rounded-xl ring-4 ring-card overflow-hidden shadow-md bg-primary flex items-center justify-center text-white font-bold text-base">
                  {r.name?.charAt(0)?.toUpperCase() ?? "?"}
                </div>
              )}
            </div>
            <div className="pt-7 px-3 pb-3">
              <p className="font-semibold text-sm leading-tight truncate">{r.name}</p>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">{r.category}</p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

export default function HomePage() {
  const [search, setSearch] = useState("");
  const [activeTop, setActiveTop] = useState<TopCatId>("restaurant");
  const [activeSub, setActiveSub] = useState("Tous");
  const [, setLocation] = useLocation();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();

  const firstName = user?.name?.split(" ")[0] ?? "";
  const greeting =
    i18n.language === "fr" ? `Bonjour${firstName ? `, ${firstName}` : ""} 👋`
    : i18n.language === "ar" ? `مرحبا${firstName ? ` ${firstName}` : ""} 👋`
    : `Hello${firstName ? `, ${firstName}` : ""} 👋`;

  const subPrompt =
    i18n.language === "ar" ? "ماذا تريد أن تطلب اليوم؟"
    : i18n.language === "fr" ? "Que souhaitez-vous commander ?"
    : "What would you like to order?";

  const subs = SUBCATEGORIES[activeTop];
  useEffect(() => { setActiveSub("Tous"); }, [activeTop]);

  const listParams = useMemo(() => {
    const p: Record<string, string | boolean> = { businessType: activeTop };
    if (activeSub !== "Tous") p.category = activeSub;
    if (search) p.search = search;
    return p;
  }, [activeTop, activeSub, search]);

  const { data: businesses, isLoading } = useListRestaurants(listParams as any);
  const { data: allFeatured } = useListRestaurants({});
  const featured = useMemo(() => (allFeatured ?? []).filter((r) => r.isVerified || r.rating != null), [allFeatured]);

  return (
    <div className="space-y-6 pb-24 sm:pb-8">
      {/* Hero section */}
      <div className="-mx-4 sm:-mx-6 bg-gradient-to-br from-primary via-[hsl(340_90%_42%)] to-[hsl(320_100%_38%)] px-5 sm:px-8 pt-6 pb-7 rounded-b-[2rem]">
        {/* Location */}
        <p className="text-white/70 text-xs font-semibold flex items-center gap-1 mb-1.5 tracking-wide uppercase">
          <MapPin className="w-3 h-3" /> Oujda, Maroc
        </p>

        {/* Greeting */}
        <h1 className="text-white font-display font-bold text-2xl leading-tight mb-0.5">
          {user ? greeting : (i18n.language === "ar" ? "مرحباً بكم في جاتيك" : i18n.language === "fr" ? "Bienvenue sur Jatek" : "Welcome to Jatek")}
        </h1>
        <p className="text-white/80 text-sm mb-4">
          {user ? subPrompt : (i18n.language === "ar" ? "توصيل سريع في وجدة" : i18n.language === "fr" ? "Livraison express à Oujda" : "Fast delivery in Oujda")}
        </p>

        {/* Inline search bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder={t("home.search")}
            aria-label={t("home.search")}
            className="pl-10 h-12 bg-white dark:bg-card border-0 shadow-lg text-foreground placeholder:text-muted-foreground text-sm rounded-2xl focus-visible:ring-primary/40"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && search.trim()) setLocation(`/search?q=${encodeURIComponent(search.trim())}`);
            }}
            data-testid="input-search"
          />
        </div>
      </div>

      {/* Category tiles */}
      <div>
        <h2 className="font-display font-bold text-base text-foreground mb-3">
          {i18n.language === "ar" ? "ماذا تريد؟" : i18n.language === "fr" ? "Que cherchez-vous ?" : "What are you looking for?"}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {TOP_CATEGORIES.map((cat) => {
            const active = activeTop === cat.id;
            return (
              <motion.button
                key={cat.id}
                onClick={() => setActiveTop(cat.id)}
                whileTap={{ scale: 0.96 }}
                className={`relative flex items-center justify-between p-4 h-20 rounded-2xl overflow-hidden bg-gradient-to-br ${cat.bg} dark:opacity-90 transition-all duration-200 ${
                  active ? `ring-2 ${cat.ring} shadow-md shadow-black/10` : "ring-1 ring-black/5"
                }`}
                data-testid={`btn-top-cat-${cat.id}`}
              >
                <div className="text-left">
                  <p className="text-sm font-bold text-foreground leading-tight">{cat.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{cat.desc}</p>
                </div>
                <span className="text-3xl leading-none">{cat.emoji}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Promo banner */}
      <div className="relative flex items-center gap-3 rounded-2xl overflow-hidden bg-brand-yellow text-brand-yellow-foreground p-4 shadow-sm shadow-brand-yellow/30">
        <div className="flex-1 min-w-0">
          <p className="font-display font-bold text-base leading-tight">1ère commande offerte 🎉</p>
          <p className="text-xs opacity-80 mt-1">Code <span className="font-bold">JATEK10</span> · livraison gratuite</p>
        </div>
        <span className="text-4xl shrink-0">🛍️</span>
      </div>

      {/* Subcategory pills */}
      {!search && (
        <div className="flex gap-2 overflow-x-auto pb-0.5" style={{ scrollbarWidth: "none" }}>
          {subs.map((sub) => (
            <button
              key={sub}
              onClick={() => setActiveSub(sub)}
              className={`shrink-0 px-3.5 h-8 rounded-full text-xs font-semibold transition-all ${
                activeSub === sub
                  ? "bg-primary text-primary-foreground shadow-sm shadow-primary/30"
                  : "bg-card border border-border text-foreground hover:bg-muted"
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      )}

      {/* Featured banner */}
      {!search && activeSub === "Tous" && <FeaturedBanner businesses={featured.slice(0, 8)} />}

      {/* Business grid */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display font-bold text-base text-foreground">
            {search
              ? t("home.resultsFor", { search })
              : activeSub !== "Tous"
              ? activeSub
              : TOP_CATEGORIES.find((c) => c.id === activeTop)?.label ?? ""}
          </h2>
          {businesses && businesses.length > 0 && (
            <span className="text-xs text-muted-foreground">{businesses.length} résultat{businesses.length > 1 ? "s" : ""}</span>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-8">
            {[...Array(6)].map((_, i) => <CardSkeleton key={i} />)}
          </div>
        ) : businesses?.length === 0 ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-16">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-base font-semibold">{t("home.noRestaurantsFound")}</p>
            <p className="text-sm text-muted-foreground mt-1">{t("home.tryDifferent")}</p>
            <Button variant="outline" className="mt-4 rounded-xl" onClick={() => { setSearch(""); setActiveSub("Tous"); }}>
              {t("home.clearFilters")}
            </Button>
          </motion.div>
        ) : (
          <motion.div
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.055 } } }}
            initial="hidden"
            animate="show"
            className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-10"
          >
            {businesses?.map((r) => (
              <motion.div
                key={r.id}
                variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } } }}
              >
                <RestaurantCard restaurant={r} compact />
              </motion.div>
            ))}
          </motion.div>
        )}
      </section>
    </div>
  );
}
