import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { authApi, userApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { OtpInput } from "../components/ui/OtpInput";
import { Logo } from "../components/layout/Logo";

export const VerifyPhonePage = () => {
  const { user, setUser, pendingDemoOtp, setDemoOtp, logout } = useAuth();
  const navigate = useNavigate();

  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (code.length !== 6) {
      toast.error("Please enter the 6-digit verification code.");
      return;
    }

    setVerifying(true);
    try {
      const data = await authApi.verifyOtp({ code });
      setUser(data.user);
      setDemoOtp("");

      if (window.__bcPendingAvatarFile) {
        const file = window.__bcPendingAvatarFile;
        window.__bcPendingAvatarFile = null;
        try {
          const avatarData = await userApi.uploadAvatar(file);
          setUser(avatarData.user);
        } catch {
          toast.info("Mobile verified! You can upload your profile photo later in Account.");
        }
      }

      toast.success("Mobile number verified! Welcome to BloodConnect.");
      navigate(data.user.role === "donor" ? "/app/overview" : "/app/requests", { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Verification failed."));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      const data = await authApi.resendOtp({ purpose: "register" });
      if (data.otp?.demoOtp) {
        setDemoOtp(data.otp.demoOtp);
      }
      setCooldown(data.otp?.resendCooldownSeconds || 30);
      toast.success("A new verification code has been sent.");
    } catch (err) {
      const wait = err?.response?.data?.errors?.waitSeconds;
      if (wait) setCooldown(wait);
      toast.error(getApiErrorMessage(err, "Unable to resend OTP."));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-4">
      <div className="mb-6">
        <Logo />
      </div>

      <div className="card-surface max-w-md w-full p-6 sm:p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-crimson-50 dark:bg-crimson-950/40 text-crimson-600 flex items-center justify-center mx-auto mb-4">
          <Smartphone className="w-7 h-7" />
        </div>

        <h1 className="text-2xl font-extrabold text-ink">Verify your mobile number</h1>
        <p className="text-sm text-ink-muted mt-1.5">
          Enter the 6-digit verification code sent to{" "}
          <span className="font-bold text-ink">{user?.phone}</span>
        </p>

        {pendingDemoOtp && (
          <div className="mt-5 p-4 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-left">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
              Demo mode — SMS is simulated. Your verification code is:{" "}
              <span className="font-mono text-base tracking-widest px-2 py-0.5 rounded bg-white dark:bg-slate-900 border ml-1">
                {pendingDemoOtp}
              </span>
            </p>
          </div>
        )}

        <form onSubmit={handleVerify} className="mt-6 space-y-5">
          <OtpInput value={code} onChange={setCode} disabled={verifying} />

          <button
            type="submit"
            disabled={verifying || code.length !== 6}
            className="focus-ring w-full py-3 rounded-xl bg-crimson-600 text-white font-bold text-sm shadow-glow hover:bg-crimson-700 disabled:opacity-60 transition inline-flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            {verifying ? "Verifying..." : "Verify & Continue"}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-ink-muted">
          <button
            type="button"
            disabled={resending || cooldown > 0}
            onClick={handleResend}
            className="focus-ring inline-flex items-center gap-1.5 font-bold text-crimson-600 disabled:text-ink-muted hover:underline"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`} />
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
          </button>

          <button
            type="button"
            onClick={() => logout().then(() => navigate("/login"))}
            className="font-semibold hover:underline"
          >
            Use different account
          </button>
        </div>
      </div>
    </div>
  );
};
