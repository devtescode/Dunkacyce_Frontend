import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  RefreshCw,
  ReceiptText,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Truck,
  UtensilsCrossed,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { getSessionUser } from "@/lib/session";
import { isAdminLoggedIn } from "@/lib/adminSession";
import { useAdminPaymentsQuery, usePaymentHistoryQuery } from "@/lib/api";
import { formatNaira } from "@/lib/formatCurrency";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/payments")({
  head: () => ({ meta: [{ title: "Payments — DUNNKAYCE" }] }),
  component: PaymentsPage,
});

const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "Paid", label: "Successful" },
  { value: "Unpaid", label: "Unpaid" },
  { value: "Failed", label: "Failed" },
  { value: "Cancelled", label: "Cancelled" },
];

const DATE_PRESETS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7days", label: "Last 7 days" },
  { value: "30days", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "custom", label: "Custom range" },
];

const EMPTY_FILTERS = {
  status: "all",
  method: "all",
  minAmount: "",
  maxAmount: "",
  datePreset: "all",
  startDate: "",
  endDate: "",
  dateField: "createdAt",
};

function toDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function presetDates(preset) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const shift = (days) => {
    const date = new Date(today);
    date.setDate(date.getDate() + days);
    return toDateInput(date);
  };

  switch (preset) {
    case "today":
      return { startDate: shift(0), endDate: shift(0) };
    case "yesterday":
      return { startDate: shift(-1), endDate: shift(-1) };
    case "7days":
      return { startDate: shift(-6), endDate: shift(0) };
    case "30days":
      return { startDate: shift(-29), endDate: shift(0) };
    case "month": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { startDate: toDateInput(start), endDate: shift(0) };
    }
    default:
      return { startDate: "", endDate: "" };
  }
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function shortId(id) {
  return `#${String(id || "").slice(-6).toUpperCase()}`;
}

async function downloadPaymentReceipt(payment, customer) {
  const { downloadReceiptPdf } = await import("@/lib/receiptPdf");
  downloadReceiptPdf(payment, customer);
}

function statusMeta(status) {
  const value = String(status || "").toLowerCase();
  if (value === "paid" || value === "successful") {
    return {
      label: status || "Paid",
      className: "bg-success/12 text-success ring-success/20",
      Icon: CheckCircle2,
    };
  }
  if (value === "unpaid" || value === "pending" || value === "unconfirmed") {
    return {
      label: "Unpaid",
      className: "bg-destructive/12 text-destructive ring-destructive/25",
      Icon: AlertCircle,
    };
  }
  if (value === "cancelled" || value === "canceled") {
    return {
      label: status || "Cancelled",
      className: "bg-muted text-muted-foreground ring-border",
      Icon: XCircle,
    };
  }
  return {
    label: status || "Unconfirmed",
    className: "bg-destructive/10 text-destructive ring-destructive/20",
    Icon: AlertCircle,
  };
}

function StatusPill({ status, animate = false, reduceMotion = false }) {
  const { label, className, Icon } = statusMeta(status);
  const content = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        className,
      )}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      <span className="truncate">{label}</span>
    </span>
  );

  if (!animate) return content;
  return (
    <motion.span
      key={label}
      initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
      className="inline-flex"
    >
      {content}
    </motion.span>
  );
}

function PaymentsPage() {
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const [user, setUser] = useState(() => getSessionUser());
  const adminAvailable = useMemo(() => isAdminLoggedIn(), []);
  const [adminMode, setAdminMode] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [draftFilters, setDraftFilters] = useState(EMPTY_FILTERS);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [showFilters, setShowFilters] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 1024,
  );
  const [selectedPayment, setSelectedPayment] = useState(null);
  const closeReceiptRef = useRef(null);

  useEffect(() => {
    const sessionUser = getSessionUser();
    if (!sessionUser) {
      navigate({ to: "/login", replace: true });
      return;
    }
    setUser(sessionUser);
  }, [navigate]);

  useEffect(() => {
    if (!adminMode) return;
    if (!isAdminLoggedIn()) setAdminMode(false);
  }, [adminMode]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const onChange = (event) => setIsDesktop(event.matches);
    if (media.addEventListener) {
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    }
    media.addListener(onChange);
    return () => media.removeListener(onChange);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!selectedPayment) return undefined;

    const previouslyFocused = document.activeElement;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSelectedPayment(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    const focusTimer = window.setTimeout(() => closeReceiptRef.current?.focus(), 40);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [selectedPayment]);

  const queryParams = useMemo(
    () => ({
      search,
      status: filters.status,
      paymentMethod: filters.method,
      minAmount: filters.minAmount,
      maxAmount: filters.maxAmount,
      startDate: filters.startDate,
      endDate: filters.endDate,
      dateField: filters.dateField,
      page,
      limit,
    }),
    [search, filters, page, limit],
  );

  const userQuery = usePaymentHistoryQuery(adminMode ? undefined : user?.id, queryParams, {
    enabled: !adminMode && Boolean(user?.id),
  });
  const adminQuery = useAdminPaymentsQuery(queryParams, { enabled: adminMode });
  const query = adminMode ? adminQuery : userQuery;

  const payments = query.data?.payments ?? query.data?.orders ?? [];
  const pagination = query.data?.pagination ?? {
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  };
  const summary = query.data?.summary ?? {
    count: 0,
    totalAmount: 0,
    paidCount: 0,
    unpaidCount: 0,
    paidAmount: 0,
  };

  const methodOptions = useMemo(() => {
    const values = payments
      .map((payment) => payment.paymentMethod)
      .filter((value) => typeof value === "string" && value.trim());
    return [...new Set(["Paystack", "Cash", "Bank transfer", "POS", ...values])];
  }, [payments]);

  const applyFilters = (next = draftFilters) => {
    setFilters({ ...next });
    setDraftFilters({ ...next });
    setPage(1);
    setShowFilters(false);
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setFilters({ ...EMPTY_FILTERS });
    setDraftFilters({ ...EMPTY_FILTERS });
    setPage(1);
  };

  const updateDraft = (key, value) => {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  };

  const choosePreset = (preset) => {
    const dates = presetDates(preset);
    setDraftFilters((current) => ({
      ...current,
      datePreset: preset,
      ...dates,
    }));
  };

  if (!user) return null;

  const pageVariants = {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 10 },
    show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: "easeOut" } },
  };
  const listVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: reduceMotion ? 0 : 0.045 },
    },
  };
  const itemVariants = {
    hidden: { opacity: 0, y: reduceMotion ? 0 : 8 },
    show: { opacity: 1, y: 0, transition: { duration: 0.22 } },
  };

  const filterPanel = (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <label className="block min-w-0">
        <span className="mb-1.5 block text-sm font-medium text-foreground">Status</span>
        <select
          value={draftFilters.status}
          onChange={(event) => updateDraft("status", event.target.value)}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {STATUS_FILTERS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block min-w-0">
        <span className="mb-1.5 block text-sm font-medium text-foreground">Payment method</span>
        <select
          value={draftFilters.method}
          onChange={(event) => updateDraft("method", event.target.value)}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="all">All methods</option>
          {methodOptions.map((method) => (
            <option key={method} value={method}>
              {method}
            </option>
          ))}
        </select>
      </label>

      <div className="min-w-0">
        <span className="mb-1.5 block text-sm font-medium text-foreground">Amount range (₦)</span>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min="0"
            inputMode="numeric"
            value={draftFilters.minAmount}
            onChange={(event) => updateDraft("minAmount", event.target.value)}
            placeholder="Min"
            className="h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <span className="text-sm text-muted-foreground">–</span>
          <input
            type="number"
            min="0"
            inputMode="numeric"
            value={draftFilters.maxAmount}
            onChange={(event) => updateDraft("maxAmount", event.target.value)}
            placeholder="Max"
            className="h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </div>

      <label className="block min-w-0">
        <span className="mb-1.5 block text-sm font-medium text-foreground">Date preset</span>
        <select
          value={draftFilters.datePreset}
          onChange={(event) => choosePreset(event.target.value)}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {DATE_PRESETS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block min-w-0 sm:col-span-2">
        <span className="mb-1.5 block text-sm font-medium text-foreground">Custom date range</span>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={draftFilters.startDate}
            onChange={(event) => {
              updateDraft("startDate", event.target.value);
              updateDraft("datePreset", "custom");
            }}
            className="h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <span className="text-sm text-muted-foreground">to</span>
          <input
            type="date"
            value={draftFilters.endDate}
            onChange={(event) => {
              updateDraft("endDate", event.target.value);
              updateDraft("datePreset", "custom");
            }}
            className="h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
      </label>

      <label className="block min-w-0">
        <span className="mb-1.5 block text-sm font-medium text-foreground">Date basis</span>
        <select
          value={draftFilters.dateField}
          onChange={(event) => updateDraft("dateField", event.target.value)}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="createdAt">Order date</option>
          <option value="paidAt">Confirmation date</option>
        </select>
      </label>

      <div className="flex items-end gap-2 sm:col-span-2 xl:col-span-4">
        <button
          type="button"
          onClick={() => applyFilters()}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none"
        >
          <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
          Apply filters
        </button>
        <button
          type="button"
          onClick={clearFilters}
          className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none"
        >
          Clear filters
        </button>
      </div>
    </div>
  );

  return (
    <motion.main
      initial="hidden"
      animate="show"
      variants={pageVariants}
      className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
    >
      <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-success sm:text-sm">
            Payments
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Payment history
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Review confirmed orders, track pending payments, and download receipts for every
            successful transaction.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {adminAvailable && (
            <div className="inline-flex rounded-xl border border-border bg-card p-1" role="group" aria-label="Payment scope">
              <button
                type="button"
                onClick={() => {
                  setAdminMode(false);
                  setPage(1);
                }}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition",
                  !adminMode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                My payments
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdminMode(true);
                  setPage(1);
                }}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition",
                  adminMode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                All payments
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => query.refetch()}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw aria-hidden="true" className={cn("h-4 w-4", query.isFetching && "animate-spin")} />
            Refresh
          </button>
        </div>
      </header>

      <motion.section
        variants={listVariants}
        initial="hidden"
        animate="show"
        aria-label="Payment summary"
        className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <SummaryCard
          icon={Wallet}
          label="Total received"
          value={formatNaira(summary.paidAmount)}
          caption="Confirmed payments"
          tone="primary"
          variants={itemVariants}
        />
        <SummaryCard
          icon={CheckCircle2}
          label="Successful"
          value={String(summary.paidCount)}
          caption={adminMode ? "Across all students" : "Your completed orders"}
          tone="success"
          variants={itemVariants}
        />
        <SummaryCard
          icon={CreditCard}
          label="Unpaid"
          value={String(summary.unpaidCount ?? 0)}
          unit="orders"
          caption="Checkout started, payment not completed"
          tone="danger"
          variants={itemVariants}
        />
        <SummaryCard
          icon={ReceiptText}
          label="Transactions"
          value={String(summary.count)}
          caption="Matching current filters"
          tone="neutral"
          variants={itemVariants}
        />
      </motion.section>

      <section className="mb-5 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <label className="relative block min-w-0 flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <span className="sr-only">Search payments</span>
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search reference, order ID, name, email, method or status"
              className="h-11 w-full rounded-xl border border-input bg-background pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </label>

          <button
            type="button"
            onClick={() => setShowFilters((value) => !value)}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
            aria-expanded={showFilters}
          >
            <SlidersHorizontal aria-hidden="true" className="h-4 w-4" />
            Filters
          </button>

          <label className="hidden shrink-0 items-center gap-2 text-sm text-muted-foreground lg:flex">
            Rows
            <select
              value={limit}
              onChange={(event) => {
                setLimit(Number(event.target.value));
                setPage(1);
              }}
              className="h-10 rounded-xl border border-input bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {[10, 20, 50].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>

        <AnimatePresence initial={false}>
          {(showFilters || isDesktop) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2 }}
              className="overflow-hidden"
            >
              <div className="mt-4 border-t border-border pt-4">{filterPanel}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <AnimatePresence mode="wait">
        {query.isPending ? (
          <motion.section
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-border bg-card p-6"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary">
                <UtensilsCrossed aria-hidden="true" className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">Loading payments</p>
                <p className="text-sm text-muted-foreground">Fetching your transaction records.</p>
              </div>
            </div>
            <div className="mt-6 space-y-3" aria-hidden="true">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="h-16 animate-pulse rounded-xl bg-muted/70" />
              ))}
            </div>
          </motion.section>
        ) : query.isError ? (
          <motion.section
            key="error"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-destructive/25 bg-destructive/5 p-8 text-center"
          >
            <AlertCircle aria-hidden="true" className="mx-auto h-8 w-8 text-destructive" />
            <h2 className="mt-3 text-lg font-semibold text-foreground">Could not load payments</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {query.error?.payload?.message || query.error?.message || "Please try again."}
            </p>
            <button
              type="button"
              onClick={() => query.refetch()}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              Retry
            </button>
          </motion.section>
        ) : payments.length === 0 ? (
          <motion.section
            key="empty"
            initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center"
          >
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary text-primary">
              <ReceiptText aria-hidden="true" className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-xl font-semibold text-foreground">No payments found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              No transactions match the current search or filters. Clear them to see the full
              history, or place a new order to get started.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-10 items-center rounded-xl border border-border bg-background px-4 text-sm font-medium text-foreground hover:bg-secondary"
              >
                Clear filters
              </button>
              <button
                type="button"
                onClick={() => navigate({ to: "/user-dashboard" })}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Browse menu
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </motion.section>
        ) : (
          <motion.section
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
            aria-label="Payment records"
          >
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Transaction</th>
                    {adminMode && <th className="px-5 py-3">Customer</th>}
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                    <th className="px-5 py-3 text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payments.map((payment) => (
                    <tr key={payment._id} className="transition hover:bg-muted/40">
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => setSelectedPayment(payment)}
                          className="block min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="block font-semibold text-foreground">{shortId(payment._id)}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {payment.reference || "No reference"}
                          </span>
                        </button>
                      </td>
                      {adminMode && (
                        <td className="px-5 py-4">
                          <span className="block truncate font-medium text-foreground">
                            {payment.customer?.name || "—"}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {payment.customer?.email || "—"}
                          </span>
                        </td>
                      )}
                      <td className="px-5 py-4 text-muted-foreground">{formatDate(payment.paidAt || payment.createdAt)}</td>
                      <td className="px-5 py-4 text-foreground">{payment.paymentMethod || "—"}</td>
                      <td className="px-5 py-4">
                        <StatusPill status={payment.paymentStatus} animate reduceMotion={reduceMotion} />
                      </td>
                      <td className="px-5 py-4 text-right font-semibold tabular-nums text-foreground">
                        {formatNaira(payment.total)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {payment.paymentStatus === "Paid" ? (
                          <button
                            type="button"
                            onClick={() => downloadPaymentReceipt(payment, payment.customer || user)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <Download aria-hidden="true" className="h-3.5 w-3.5" />
                            PDF
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedPayment(payment)}
                            className="text-xs font-medium text-muted-foreground hover:text-foreground"
                          >
                            View
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <motion.div variants={listVariants} initial="hidden" animate="show" className="divide-y divide-border md:hidden">
              {payments.map((payment) => (
                <motion.button
                  key={payment._id}
                  type="button"
                  variants={itemVariants}
                  onClick={() => setSelectedPayment(payment)}
                  className="block w-full p-4 text-left transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{shortId(payment._id)}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {payment.customer?.name || payment.hostel || payment.reference || "Order"}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                      {formatNaira(payment.total)}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <StatusPill status={payment.paymentStatus} animate reduceMotion={reduceMotion} />
                    <span className="text-xs text-muted-foreground">
                      {formatDate(payment.paidAt || payment.createdAt)}
                    </span>
                  </div>
                </motion.button>
              ))}
            </motion.div>

            <div className="flex flex-col gap-3 border-t border-border bg-muted/30 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                Showing{" "}
                <span className="font-semibold text-foreground">
                  {pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}–
                  {Math.min(pagination.page * pagination.limit, pagination.total)}
                </span>{" "}
                of <span className="font-semibold text-foreground">{pagination.total}</span>{" "}
                {pagination.total === 1 ? "transaction" : "transactions"}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                  Previous
                </button>
                <span className="px-2 text-sm text-muted-foreground">
                  Page <span className="font-semibold text-foreground">{pagination.page}</span> of{" "}
                  <span className="font-semibold text-foreground">{Math.max(1, pagination.pages)}</span>
                </span>
                <button
                  type="button"
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((current) => Math.min(pagination.pages, current + 1))}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedPayment && (
          <motion.div
            key="receipt-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/55 p-3 backdrop-blur-sm sm:items-center sm:p-6"
            onClick={() => setSelectedPayment(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="receipt-title"
              initial={{ opacity: 0, y: reduceMotion ? 0 : 18, scale: reduceMotion ? 1 : 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: reduceMotion ? 0 : 12, scale: reduceMotion ? 1 : 0.98 }}
              transition={{ duration: reduceMotion ? 0 : 0.22, ease: "easeOut" }}
              onClick={(event) => event.stopPropagation()}
              className="relative my-4 max-h-[calc(100vh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-2xl sm:my-0 sm:max-h-[calc(100vh-3rem)] sm:p-7"
            >
              <button
                ref={closeReceiptRef}
                type="button"
                onClick={() => setSelectedPayment(null)}
                aria-label="Close receipt"
                className="absolute right-4 top-4 rounded-lg p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>

              <div className="flex items-start gap-3 pr-10">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <ReceiptText aria-hidden="true" className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-success">
                    Transaction receipt
                  </p>
                  <h2 id="receipt-title" className="mt-1 text-xl font-semibold text-foreground">
                    {shortId(selectedPayment._id)}
                  </h2>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {selectedPayment.reference || "Reference unavailable"}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <StatusPill status={selectedPayment.paymentStatus} animate reduceMotion={reduceMotion} />
                <span className="text-sm text-muted-foreground">
                  {formatDate(selectedPayment.paidAt || selectedPayment.createdAt)}
                </span>
              </div>

              <div className="mt-5 grid gap-4 rounded-xl border border-border bg-muted/30 p-4 sm:grid-cols-2">
                <InfoBlock
                  icon={Store}
                  label="Customer"
                  lines={[
                    selectedPayment.customer?.name || user.fullName || "You",
                    selectedPayment.customer?.email || user.email || "",
                    selectedPayment.customer?.phone || "",
                  ]}
                />
                <InfoBlock
                  icon={Truck}
                  label="Delivery"
                  lines={[
                    `Hostel: ${selectedPayment.hostel || "—"}`,
                    `Room: ${selectedPayment.room || "—"}`,
                  ]}
                />
                <InfoBlock
                  icon={CreditCard}
                  label="Payment method"
                  lines={[
                    selectedPayment.paymentMethod || "—",
                    selectedPayment.paymentChannel
                      ? `Channel: ${selectedPayment.paymentChannel}`
                      : "",
                  ]}
                />
                <InfoBlock
                  icon={ShieldCheck}
                  label="Confirmation"
                  lines={[
                    selectedPayment.paymentStatus === "Paid"
                      ? "Payment confirmed by provider"
                      : "Not paid — checkout only",
                    selectedPayment.reference || "No reference",
                  ]}
                />
              </div>

              <div className="mt-6">
                <h3 className="text-sm font-semibold text-foreground">Items purchased</h3>
                <div className="mt-3 space-y-3">
                  {(selectedPayment.items || []).map((item, index) => (
                    <div key={`${item.name}-${index}`} className="flex items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary text-primary">
                        {item.image ? (
                          <img
                            src={item.image}
                            alt=""
                            className="h-full w-full object-cover"
                            onError={(event) => {
                              event.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <UtensilsCrossed aria-hidden="true" className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {item.qty}× {item.name}
                        </p>
                        {item.soupType && (
                          <p className="truncate text-xs text-muted-foreground">{item.soupType}</p>
                        )}
                      </div>
                      <p className="shrink-0 text-sm font-semibold tabular-nums text-foreground">
                        {formatNaira(Number(item.price || 0) * Number(item.qty || 1))}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 rounded-xl border border-border p-4">
                <TotalRow label="Subtotal" value={formatNaira(selectedPayment.subtotal)} />
                <TotalRow label="Delivery fee" value={formatNaira(selectedPayment.deliveryFee)} />
                <TotalRow label="Discount" value={formatNaira(selectedPayment.discount ?? 0)} />
                <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                  <span className="text-sm font-semibold text-foreground">Total</span>
                  <span className="text-lg font-semibold tabular-nums text-primary">
                    {formatNaira(selectedPayment.total)}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  disabled={selectedPayment.paymentStatus !== "Paid"}
                  onClick={() =>
                    downloadPaymentReceipt(selectedPayment, selectedPayment.customer || user)
                  }
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                >
                  <Download aria-hidden="true" className="h-4 w-4" />
                  Download receipt
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPayment(null)}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-semibold text-foreground transition hover:bg-secondary"
                >
                  Close
                </button>
              </div>
              {selectedPayment.paymentStatus !== "Paid" && (
                <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                  <AlertCircle aria-hidden="true" className="h-3.5 w-3.5" />
                  Receipts are available only after Paystack confirms payment.
                </p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.main>
  );
}

function SummaryCard({ icon: Icon, label, value, unit, caption, tone, variants }) {
  const toneClass = {
    primary: "bg-primary/10 text-primary ring-primary/15",
    success: "bg-success/12 text-success ring-success/15",
    warning: "bg-warning/15 text-warning ring-warning/20",
    danger: "bg-destructive/12 text-destructive ring-destructive/25",
    neutral: "bg-secondary text-foreground ring-border",
  }[tone];

  return (
    <motion.div
      variants={variants}
      className={cn(
        "flex min-w-0 items-start gap-3 rounded-2xl border bg-card p-4 shadow-sm",
        tone === "danger" ? "border-destructive/30" : "border-border",
      )}
    >
      <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset", toneClass)}>
        <Icon aria-hidden="true" className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-0.5 flex min-w-0 items-baseline gap-1.5 text-lg font-semibold tabular-nums text-foreground">
          <span className="truncate">{value}</span>
          {unit && <span className="shrink-0 text-xs font-medium text-muted-foreground">{unit}</span>}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{caption}</p>
      </div>
    </motion.div>
  );
}

function InfoBlock({ icon: Icon, label, lines }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Icon aria-hidden="true" className="h-3.5 w-3.5" />
        {label}
      </div>
      {lines.filter(Boolean).map((line, index) => (
        <p key={index} className="mt-1 truncate text-sm text-foreground">
          {line}
        </p>
      ))}
    </div>
  );
}

function TotalRow({ label, value }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums text-foreground">{value}</span>
    </div>
  );
}
