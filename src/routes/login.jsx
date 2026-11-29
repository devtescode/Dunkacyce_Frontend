import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { toast } from "sonner";
import { store } from "@/lib/store";
import { setSessionToken, setSessionUser } from "@/lib/session";
import { ApiError, useLoginMutation } from "@/lib/api";
import {
  AuthField,
  AuthInput,
  AuthLayout,
  AuthSubmit,
  PasswordInput,
} from "@/components/auth/AuthUI";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Login — DUNNKAYCE" }] }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const loginMutation = useLoginMutation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");

  const clearError = (field) =>
    setErrors((current) => ({ ...current, [field]: undefined }));

  const onSubmit = async (e) => {
    e.preventDefault();
    const email = form.email.trim();
    const password = form.password;

    if (!email || !password) {
      setErrors({
        ...(email ? {} : { email: "Please fill in all fields" }),
        ...(password ? {} : { password: "Please fill in all fields" }),
      });
      toast.error("Please fill in all fields");
      return;
    }

    setErrors({});
    setFormError("");

    try {
      const data = await loginMutation.mutateAsync({ email, password });
      const token = data.token ?? data.accessToken ?? "";
      const currentUser = data.user ?? data.admin ?? null;

      if (!currentUser) {
        toast.error("Login failed: invalid user data");
        setFormError("Login failed: invalid user data");
        return;
      }

      const normalizedUser = { ...currentUser, id: currentUser.id ?? currentUser._id };
      store.syncUser(normalizedUser);
      if (token) {
        store.setAuthToken(token);
        setSessionToken(token);
      }
      setSessionUser(normalizedUser);
      toast.success(`Welcome back, ${normalizedUser.fullName?.split(" ")[0] || "there"}!`);
      navigate({ to: "/user-dashboard", replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.payload?.message || err.message || "Login failed");
        setFormError(err.payload?.message || err.message || "Login failed");
        return;
      }
      toast.error("Network error. Please try again.");
      setFormError("Network error. Please try again.");
    }
  };


  return (
    <AuthLayout
      mode="login"
      title="Welcome back"
      description="Sign in to reorder your favourite campus meals, track your cart, and get fresh food delivered fast."
      footer={
        <div>
          {/* <p >New to DUNNKAYCE? Let’s get you set up.</p> */}
          <span>New to DUNNKAYCE?</span>
          <Link
            to="/signup"
            className="group inline-flex items-center gap-1.5 font-semibold text-primary transition-all duration-200 hover:gap-2.5 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 rounded-md motion-reduce:transition-none"
          >
             <span className="ml-1">Create an account</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>
      }
    >
      <form noValidate onSubmit={onSubmit} aria-busy={loginMutation.isPending} className="space-y-5">
        <fieldset disabled={loginMutation.isPending} className="min-w-0 space-y-5 border-0 p-0">
          <legend className="sr-only">Sign in details</legend>

          <AuthField
            id="login-email"
            label="Email"
            icon={Mail}
            error={errors.email}
            hint=""
          >
            <AuthInput
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => {
                clearError("email");
                setForm({ ...form, email: e.target.value });
              }}
            />
          </AuthField>

          <PasswordInput
            id="login-password"
            name="password"
            label="Password"
            autoComplete="current-password"
            required
            placeholder="Enter your password"
            hint="Forgot your password?"
            error={errors.password}
            disabled={loginMutation.isPending}
            value={form.password}
            onChange={(e) => {
              clearError("password");
              setForm({ ...form, password: e.target.value });
            }}
          />

          <AuthSubmit
            isPending={loginMutation.isPending}
            idleLabel="Sign in"
            pendingLabel="Signing in..."
          />
        </fieldset>
        <p role="alert" className="sr-only">
          {formError}
        </p>
      </form>
    </AuthLayout>
  );
}
