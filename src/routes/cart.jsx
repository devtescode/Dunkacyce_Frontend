import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { formatNGN, HOSTELS, DELIVERY_FEE } from "@/lib/store";
import { getSessionUser } from "@/lib/session";
import { DunnkayceLoader } from "@/components/DunnkayceLoader";
import { FOOD_FALLBACK_SVG } from "@/lib/foodImages";
import {
  useCurrentUserCartQuery,
  useUpdateCartQtyMutation,
  useRemoveFromCartMutation,
} from "@/lib/api";

export const Route = createFileRoute("/cart")({
  head: () => ({ meta: [{ title: "Cart — DUNNKAYCE" }] }),
  component: CartPage,
});

function CartPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => getSessionUser());
  const [hostel, setHostel] = useState(HOSTELS[0]);
  const [room, setRoom] = useState("");
  const [roomError, setRoomError] = useState("");
  const [pendingItemId, setPendingItemId] = useState(null);

  useEffect(() => {
    if (!user) {
      const sessionUser = getSessionUser();
      if (sessionUser) {
        setUser(sessionUser);
        return;
      }
      navigate({ to: "/login", replace: true });
    }
  }, [user, navigate]);

  const cartQuery = useCurrentUserCartQuery();
  const { mutateAsync: updateCartQty } = useUpdateCartQtyMutation();
  const { mutateAsync: removeFromCart } = useRemoveFromCartMutation();

  const cart = cartQuery.data ?? [];
  const subtotal = cart.reduce((s, i) => s + Number(i.price || 0) * Number(i.quantity || 0), 0);
  const total = subtotal + DELIVERY_FEE;

  if (!user) return null;

  const updateQty = async (id, qty) => {
    try {
      setPendingItemId(id);
      await updateCartQty({ cartId: id, quantity: qty });
    } catch (err) {
      toast.error(err?.status ? err.message : "Network error");
    } finally {
      setPendingItemId(null);
    }
  };

  const removeItem = async (id) => {
    try {
      setPendingItemId(id);
      await removeFromCart(id);
      toast.success("Removed from cart");
    } catch (err) {
      toast.error(err?.status ? err.message : "Network error");
    } finally {
      setPendingItemId(null);
    }
  };

  const continueToPayment = () => {
    if (!room.trim()) {
      setRoomError("Enter your room number");
      toast.error("Enter your room number");
      return;
    }
    setRoomError("");
    if (cart.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    sessionStorage.setItem(
      "dk_checkout",
      JSON.stringify({ hostel, room: room.trim(), subtotal, total }),
    );
    navigate({ to: "/checkout" });
  };

  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Your cart</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Review your order
          </h1>
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            Secure payment with Paystack at checkout
          </p>
        </div>
        <span
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="inline-flex min-h-9 items-center rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground"
        >
          {cart.length} {cart.length === 1 ? "item" : "items"}
        </span>
      </div>

      {cartQuery.isPending ? (
        <div className="mt-6 rounded-2xl border border-border bg-card p-6">
          <DunnkayceLoader
            variant="compact"
            label="Loading your cart..."
            caption="Gathering your picks from the kitchen."
          />
        </div>
      ) : cartQuery.isError ? (
        <div
          role="alert"
          className="mt-6 rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center"
        >
          <p className="text-base font-semibold">Could not load your cart</p>
          <p className="mt-1.5 text-sm text-muted-foreground">Please try again.</p>
          <button
            type="button"
            onClick={() => cartQuery.refetch()}
            disabled={cartQuery.isFetching}
            aria-busy={cartQuery.isFetching}
            className={`mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 ${focusRing}`}
          >
            Retry
          </button>
        </div>
      ) : cart.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <div role="status">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary">
              <ShoppingBag className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-xl font-semibold">Your cart is empty</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Add some delicious meals to get started.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate({ to: "/user-dashboard" })}
            className={`mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 ${focusRing}`}
          >
            Browse menu <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <section aria-labelledby="cart-items-heading" className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="cart-items-heading" className="text-lg font-semibold sm:text-xl">
                Items in your cart
              </h2>
              <button
                type="button"
                onClick={() => navigate({ to: "/user-dashboard" })}
                className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent hover:text-accent-foreground ${focusRing}`}
              >
                Add more meals <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {cart.map((item) => {
                const busy = pendingItemId === item._id;
                const quantity = Number(item.quantity || 0);
                const itemName = item.name || "item";
                return (
                  <article
                    key={item._id}
                    aria-busy={busy}
                    className="flex min-w-0 gap-3 rounded-2xl border border-border bg-card p-3 ring-1 ring-primary/10 sm:gap-4 sm:p-4"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name || "Cart item"}
                      className="h-20 w-20 shrink-0 rounded-xl bg-muted object-cover sm:h-28 sm:w-28"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = FOOD_FALLBACK_SVG;
                      }}
                    />

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="break-words text-base font-semibold sm:text-lg">
                            {item.name || "Cart item"}
                          </h3>
                          {item.category && (
                            <span className="mt-1.5 inline-block max-w-full break-words rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                              {item.category}
                            </span>
                          )}
                          {item.soup && (
                            <p className="mt-1 max-w-full break-words text-xs text-muted-foreground sm:text-sm">
                              Soup: {item.soup}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item._id)}
                          disabled={busy}
                          aria-busy={busy}
                          aria-label={`Remove ${itemName} from cart`}
                          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                        >
                          <Trash2 className="h-5 w-5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
                        <div
                          role="group"
                          className="inline-flex items-center rounded-xl border border-border bg-background p-1 ring-1 ring-primary/10"
                          aria-label={`Quantity for ${itemName}`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              updateQty(item._id, Math.max(1, Number(item.quantity || 1) - 1))
                            }
                            disabled={busy || Number(item.quantity || 1) <= 1}
                            aria-busy={busy}
                            aria-label={`Decrease quantity for ${itemName}`}
                            className={`inline-flex h-11 w-11 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span
                            role="status"
                            aria-live="polite"
                            aria-atomic="true"
                            aria-label={`${itemName} quantity: ${item.quantity}`}
                            className="w-10 text-center text-sm font-semibold tabular-nums"
                          >
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(item._id, Number(item.quantity || 1) + 1)}
                            disabled={busy}
                            aria-busy={busy}
                            aria-label={`Increase quantity for ${itemName}`}
                            className={`inline-flex h-11 w-11 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="text-right">
                          <p className="text-xs text-muted-foreground">
                            Each {formatNGN(Number(item.price || 0))}
                          </p>
                          <p className="text-base font-semibold tabular-nums sm:text-lg">
                            {formatNGN(Number(item.price || 0) * quantity)}
                          </p>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <aside className="h-fit min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm lg:sticky lg:top-28">
            <h2 className="text-lg font-semibold sm:text-xl">Delivery details</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose where your order should arrive.
            </p>

            <div className="mt-5 space-y-4">
              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-semibold">Hostel</span>
                <select
                  value={hostel}
                  onChange={(e) => setHostel(e.target.value)}
                  className={`h-12 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm text-foreground transition-colors ${focusRing}`}
                >
                  {HOSTELS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block min-w-0">
                <span className="mb-2 block text-sm font-semibold">
                  Room number <span className="text-destructive" aria-hidden="true">*</span>
                </span>
                <input
                  value={room}
                  onChange={(e) => {
                    setRoom(e.target.value);
                    setRoomError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      continueToPayment();
                    }
                  }}
                  placeholder="e.g. A12"
                  autoComplete="off"
                  aria-required="true"
                  aria-invalid={Boolean(roomError)}
                  aria-describedby={roomError ? "cart-room-hint cart-room-error" : "cart-room-hint"}
                  className={`h-12 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors ${focusRing}`}
                />
                <span id="cart-room-hint" className="mt-1.5 block text-xs text-muted-foreground">
                  Help riders find you faster, e.g. block and room number.
                </span>
                {roomError && (
                  <p id="cart-room-error" role="alert" className="mt-1.5 text-xs text-destructive">
                    {roomError}
                  </p>
                )}
              </label>
            </div>

            <div className="mt-6 border-t border-border pt-5">
              <h3 className="text-base font-semibold">Order summary</h3>
              <div className="mt-3 space-y-2.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium tabular-nums">{formatNGN(subtotal)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">
                    Delivery fee
                    <span className="block text-xs font-normal">Flat campus rate</span>
                  </span>
                  <span className="font-medium tabular-nums">{formatNGN(DELIVERY_FEE)}</span>
                </div>
                <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                  <span className="text-base font-semibold">Total</span>
                  <span className="text-xl font-bold tabular-nums sm:text-2xl">
                    {formatNGN(total)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={continueToPayment}
              className={`mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 ${focusRing}`}
            >
              Continue to Checkout <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              You’ll confirm payment securely on the next step.
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}
