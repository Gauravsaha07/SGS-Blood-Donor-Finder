import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Lock, Mail, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { loginFormSchema } from "../utils/validators";
import { Logo } from "../components/layout/Logo";
import { ThemeToggle } from "../components/ui/ThemeToggle";

export const LoginPage = () => {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values) => {
    try {
      const data = await authApi.login(values);
      setUser(data.user);
      toast.success(`Welcome back, ${data.user.name}!`);
      if (!data.user.phoneVerified) {
        navigate("/verify-phone");
      } else {
        navigate(data.user.role === "donor" ? "/app/overview" : "/app/requests");
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Invalid email or password."));
    }
  };

  const fillDemo = (email) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", "BloodDemo@123", { shouldValidate: true });
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col justify-between p-4 sm:p-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link to="/" className="focus-ring rounded-xl">
          <Logo />
        </Link>
        <ThemeToggle />
      </div>

      <div className="max-w-md w-full mx-auto my-8">
        <div className="card-surface p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-extrabold text-ink">Sign in to BloodConnect</h1>
            <p className="text-sm text-ink-muted mt-1">
              Coordinate emergency donations and live donor chats.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-ink mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  {...register("email")}
                  className="focus-ring w-full pl-10 pr-4 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                />
              </div>
              {errors.email && (
                <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-semibold text-ink mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  {...register("password")}
                  className="focus-ring w-full pl-10 pr-10 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="focus-ring w-full py-3 rounded-xl bg-crimson-600 text-white font-bold text-sm shadow-glow hover:bg-crimson-700 disabled:opacity-60 transition"
            >
              {isSubmitting ? "Signing in..." : "Log in"}
            </button>
          </form>

          {/* Quick demo autofill */}
          <div className="mt-6 pt-5 border-t">
            <p className="text-xs font-semibold text-ink-muted flex items-center gap-1.5 mb-2.5">
              <Sparkles className="w-3.5 h-3.5 text-crimson-500" />
              Quick Demo Accounts (Autofill)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo("rohan.donor@bloodconnect.demo")}
                className="focus-ring px-3 py-2 rounded-xl border text-xs font-semibold text-ink hover:border-crimson-500 transition text-left"
              >
                <span className="block font-bold">Donor (O+)</span>
                <span className="text-[11px] text-ink-muted">Indore • Eligible</span>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("aarav.requester@bloodconnect.demo")}
                className="focus-ring px-3 py-2 rounded-xl border text-xs font-semibold text-ink hover:border-crimson-500 transition text-left"
              >
                <span className="block font-bold">Requester</span>
                <span className="text-[11px] text-ink-muted">Indore • Patient Family</span>
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-ink-muted">
            New to BloodConnect?{" "}
            <Link to="/register" className="font-bold text-crimson-600 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>

      <p className="text-center text-xs text-ink-muted">
        BloodConnect — Emergency Blood Donor Finder
      </p>
    </div>
  );
};
