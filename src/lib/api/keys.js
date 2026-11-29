/** Centralized query-key factory. All query and invalidation calls use this. */
const stableParams = (params) => {
  if (!params || typeof params !== "object") return "";
  return Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== "")
    .sort()
    .map((key) => `${key}:${params[key]}`)
    .join("|");
};

export const queryKeys = {
  auth: {
    all: () => ["auth"],
    adminExists: () => ["auth", "admin", "exists"],
  },
  profile: {
    all: () => ["profile"],
    current: () => ["profile", "current"],
  },
  foods: {
    all: () => ["foods"],
  },
  cart: {
    all: () => ["cart"],
    current: () => ["cart", "current"],
  },
  orders: {
    all: () => ["orders"],
    user: (userId) => ["orders", "user", userId],
    receipts: (userId, params) => ["orders", "receipts", userId, stableParams(params)],
  },
  admin: {
    all: () => ["admin"],
    dashboardStats: () => ["admin", "dashboard-stats"],
    orders: () => ["admin", "orders"],
    payments: (params) => ["admin", "payments", stableParams(params)],
    carts: () => ["admin", "carts"],
    users: () => ["admin", "users"],
    admins: () => ["admin", "admins"],
  },
  settings: {
    all: () => ["settings"],
    rushHour: () => ["settings", "rush-hour"],
  },
  superadmin: {
    all: () => ["superadmin"],
    status: () => ["superadmin", "status"],
    me: () => ["superadmin", "me"],
    admins: () => ["superadmin", "admins"],
    activation: () => ["superadmin", "activation"],
  },
};
