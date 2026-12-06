import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, HeartHandshake, Upload, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { BLOOD_GROUPS, DEFAULT_CITY_COORDS, DONOR_ELIGIBILITY, MEDICAL_DISCLAIMER } from "../constants/bloodRules";
import { calculateAgeClient, INDIAN_PHONE_REGEX, PASSWORD_REGEX } from "../utils/validators";
import { BloodGroupChips } from "../components/ui/BloodGroupChips";
import { LocationPicker } from "../components/map/LocationPicker";
import { Logo } from "../components/layout/Logo";
import { ThemeToggle } from "../components/ui/ThemeToggle";

export const RegisterPage = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get("role") === "donor" ? "donor" : "requester";
  const { setUser, setDemoOtp } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [avatarFile, setAvatarFile] = useState(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    password: "",
    confirmPassword: "",
    termsAccepted: false,
    bloodGroup: "O+",
    dateOfBirth: "",
    gender: "male",
    weightKg: "65",
    lastDonationDate: "",
    localityLabel: "",
    lat: DEFAULT_CITY_COORDS.Indore.lat,
    lng: DEFAULT_CITY_COORDS.Indore.lng,
    healthConsentAccepted: false,
  });

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const passwordStrength = useMemo(() => {
    const p = form.password || "";
    let score = 0;
    if (p.length >= 8) score += 1;
    if (/[A-Za-z]/.test(p)) score += 1;
    if (/\d/.test(p)) score += 1;
    if (/[^A-Za-z0-9]/.test(p) || p.length >= 12) score += 1;
    return score;
  }, [form.password]);

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = "Full name must be at least 2 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Enter a valid email address.";
    const cleanedPhone = form.phone.replace(/[\s-]/g, "");
    if (!INDIAN_PHONE_REGEX.test(cleanedPhone)) {
      next.phone = "Enter a valid 10-digit Indian mobile number starting with 6-9.";
    }
    if (form.city.trim().length < 2) next.city = "City is required.";
    if (!PASSWORD_REGEX.test(form.password)) {
      next.password = "Password must be 8-64 characters with at least one letter and one number.";
    }
    if (form.password !== form.confirmPassword) {
      next.confirmPassword = "Passwords do not match.";
    }
    if (!form.termsAccepted) {
      next.termsAccepted = "Please accept the terms and medical disclaimer.";
    }

    if (role === "donor") {
      if (!BLOOD_GROUPS.includes(form.bloodGroup)) next.bloodGroup = "Select your blood group.";
      const age = calculateAgeClient(form.dateOfBirth);
      if (!form.dateOfBirth) {
        next.dateOfBirth = "Date of birth is required.";
      } else if (age < DONOR_ELIGIBILITY.MIN_AGE || age > DONOR_ELIGIBILITY.MAX_AGE) {
        next.dateOfBirth = `Donors must be between ${DONOR_ELIGIBILITY.MIN_AGE} and ${DONOR_ELIGIBILITY.MAX_AGE} years old (calculated age: ${age}).`;
      }
      const w = Number(form.weightKg);
      if (!w || w < DONOR_ELIGIBILITY.MIN_WEIGHT_KG || w > 250) {
        next.weightKg = `Minimum donor weight is ${DONOR_ELIGIBILITY.MIN_WEIGHT_KG} kg.`;
      }
      if (form.lastDonationDate && new Date(form.lastDonationDate) > new Date()) {
        next.lastDonationDate = "Last donation date cannot be in the future.";
      }
      if (form.localityLabel.trim().length < 2) {
        next.localityLabel = "Enter your locality or neighborhood.";
      }
      if (!form.healthConsentAccepted) {
        next.healthConsentAccepted = "Please confirm the donor health eligibility consent.";
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error("Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        role,
        termsAccepted: true,
        ...(role === "donor"
          ? {
              donorProfile: {
                bloodGroup: form.bloodGroup,
                dateOfBirth: form.dateOfBirth,
                gender: form.gender,
                weightKg: Number(form.weightKg),
                lastDonationDate: form.lastDonationDate || null,
                localityLabel: form.localityLabel.trim(),
                location: { lat: Number(form.lat), lng: Number(form.lng) },
                healthConsentAccepted: true,
              },
            }
          : {}),
      };

      const data = await authApi.register(payload);
      setUser(data.user);
      if (data.otp?.demoOtp) {
        setDemoOtp(data.otp.demoOtp);
      }
      if (avatarFile) {
        window.__bcPendingAvatarFile = avatarFile;
      }
      toast.success("Account created! Verify your mobile number to continue.");
      navigate("/verify-phone");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface py-6 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto flex items-center justify-between mb-6">
        <Link to="/" className="focus-ring rounded-xl">
          <Logo />
        </Link>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/login" className="text-sm font-bold text-crimson-600 hover:underline">
            Log in
          </Link>
        </div>
      </div>

      <div className="max-w-2xl mx-auto card-surface p-6 sm:p-8">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">Create your BloodConnect account</h1>
          <p className="text-sm text-ink-muted mt-1">
            Join as a verified Blood Donor or as a Patient / Family Requester.
          </p>
        </div>

        {/* Role Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
          <button
            type="button"
            onClick={() => setRole("donor")}
            className={`focus-ring p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
              role === "donor"
                ? "border-crimson-600 bg-crimson-50/70 dark:bg-crimson-950/30 shadow-sm"
                : "bg-surface-card hover:border-crimson-300"
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-crimson-600 text-white flex items-center justify-center shrink-0">
              <HeartHandshake className="w-5 h-5" />
            </div>
            <div>
              <span className="block font-bold text-sm text-ink">Blood Donor</span>
              <span className="block text-xs text-ink-muted mt-0.5">
                Get alerted for nearby emergencies & track eligibility
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setRole("requester")}
            className={`focus-ring p-4 rounded-2xl border text-left transition-all flex items-start gap-3 ${
              role === "requester"
                ? "border-crimson-600 bg-crimson-50/70 dark:bg-crimson-950/30 shadow-sm"
                : "bg-surface-card hover:border-crimson-300"
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <span className="block font-bold text-sm text-ink">Patient / Requester</span>
              <span className="block text-xs text-ink-muted mt-0.5">
                Post urgent requests & become a donor later anytime
              </span>
            </div>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-name" className="block text-sm font-semibold text-ink mb-1.5">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="e.g. Aarav Deshpande"
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
              {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name}</p>}
            </div>

            <div>
              <label htmlFor="reg-city" className="block text-sm font-semibold text-ink mb-1.5">
                City
              </label>
              <input
                id="reg-city"
                type="text"
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
                placeholder="e.g. Indore"
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
              {errors.city && <p className="mt-1 text-xs text-red-600">{errors.city}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-email" className="block text-sm font-semibold text-ink mb-1.5">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="you@example.com"
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-sm font-semibold text-ink mb-1.5">
                Mobile Number (+91)
              </label>
              <div className="flex">
                <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 bg-surface-muted text-xs font-bold text-ink-muted">
                  +91
                </span>
                <input
                  id="reg-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  placeholder="9826012345"
                  className="focus-ring w-full px-3.5 py-2.5 rounded-r-xl border bg-surface-card text-sm text-ink"
                />
              </div>
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="reg-password" className="block text-sm font-semibold text-ink mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => updateField("password", e.target.value)}
                  placeholder="8+ chars, letters & numbers"
                  className="focus-ring w-full pl-3.5 pr-10 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <div className="mt-1.5 flex gap-1">
                {[1, 2, 3, 4].map((lvl) => (
                  <span
                    key={lvl}
                    className={`h-1 flex-1 rounded-full transition ${
                      passwordStrength >= lvl
                        ? passwordStrength >= 3
                          ? "bg-emerald-500"
                          : "bg-amber-500"
                        : "bg-slate-200 dark:bg-slate-700"
                    }`}
                  />
                ))}
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-sm font-semibold text-ink mb-1.5">
                Confirm Password
              </label>
              <input
                id="reg-confirm"
                type={showPassword ? "text" : "password"}
                value={form.confirmPassword}
                onChange={(e) => updateField("confirmPassword", e.target.value)}
                placeholder="Re-enter password"
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-red-600">{errors.confirmPassword}</p>
              )}
            </div>
          </div>

          {/* Optional avatar selection */}
          <div className="p-3.5 rounded-xl border bg-surface-muted/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Upload className="w-4 h-4 text-crimson-600" />
              <div>
                <p className="text-xs font-semibold text-ink">Profile photo (optional)</p>
                <p className="text-[11px] text-ink-muted">
                  {avatarFile ? avatarFile.name : "JPG, PNG, or WebP up to 2 MB (or add later)"}
                </p>
              </div>
            </div>
            <label className="cursor-pointer px-3 py-1.5 rounded-lg border bg-surface-card text-xs font-semibold hover:border-crimson-500 transition">
              Choose file
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && file.size > 2 * 1024 * 1024) {
                    toast.error("Image must be 2 MB or smaller.");
                    return;
                  }
                  setAvatarFile(file || null);
                }}
              />
            </label>
          </div>

          {/* Donor-only fields */}
          {role === "donor" && (
            <div className="pt-4 border-t space-y-4">
              <h2 className="text-base font-bold text-ink">Donor Health & Location Profile</h2>

              <BloodGroupChips
                value={form.bloodGroup}
                onChange={(val) => updateField("bloodGroup", val)}
                error={errors.bloodGroup}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="reg-dob" className="block text-sm font-semibold text-ink mb-1.5">
                    Date of Birth (18+)
                  </label>
                  <input
                    id="reg-dob"
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => updateField("dateOfBirth", e.target.value)}
                    className="focus-ring w-full px-3 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                  />
                  {errors.dateOfBirth && (
                    <p className="mt-1 text-xs text-red-600">{errors.dateOfBirth}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-gender" className="block text-sm font-semibold text-ink mb-1.5">
                    Gender
                  </label>
                  <select
                    id="reg-gender"
                    value={form.gender}
                    onChange={(e) => updateField("gender", e.target.value)}
                    className="focus-ring w-full px-3 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                  >
                    <option value="male">Male (90-day gap)</option>
                    <option value="female">Female (120-day gap)</option>
                    <option value="other">Other (120-day gap)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-weight" className="block text-sm font-semibold text-ink mb-1.5">
                    Weight (kg, min 45)
                  </label>
                  <input
                    id="reg-weight"
                    type="number"
                    min={30}
                    max={250}
                    value={form.weightKg}
                    onChange={(e) => updateField("weightKg", e.target.value)}
                    className="focus-ring w-full px-3 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                  />
                  {errors.weightKg && (
                    <p className="mt-1 text-xs text-red-600">{errors.weightKg}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-last-donation" className="block text-sm font-semibold text-ink mb-1.5">
                    Last Donation Date (optional)
                  </label>
                  <input
                    id="reg-last-donation"
                    type="date"
                    value={form.lastDonationDate}
                    max={new Date().toISOString().split("T")[0]}
                    onChange={(e) => updateField("lastDonationDate", e.target.value)}
                    className="focus-ring w-full px-3 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                  />
                  {errors.lastDonationDate && (
                    <p className="mt-1 text-xs text-red-600">{errors.lastDonationDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="reg-locality" className="block text-sm font-semibold text-ink mb-1.5">
                    Locality / Area Label
                  </label>
                  <input
                    id="reg-locality"
                    type="text"
                    value={form.localityLabel}
                    onChange={(e) => updateField("localityLabel", e.target.value)}
                    placeholder="e.g. Vijay Nagar, Indore"
                    className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                  />
                  {errors.localityLabel && (
                    <p className="mt-1 text-xs text-red-600">{errors.localityLabel}</p>
                  )}
                </div>
              </div>

              <LocationPicker
                label="Home / Base Neighborhood Pin (never shown exact to public)"
                lat={form.lat}
                lng={form.lng}
                onChange={({ lat, lng }) => {
                  updateField("lat", lat);
                  updateField("lng", lng);
                }}
                onLocationDetails={({ localityLabel, city }) => {
                  if (localityLabel) updateField("localityLabel", localityLabel);
                  if (city) updateField("city", city);
                }}
              />

              <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.healthConsentAccepted}
                  onChange={(e) => updateField("healthConsentAccepted", e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500"
                />
                <span>
                  I confirm I am volunteering to donate blood without compensation and understand
                  that {MEDICAL_DISCLAIMER}
                </span>
              </label>
              {errors.healthConsentAccepted && (
                <p className="text-xs text-red-600">{errors.healthConsentAccepted}</p>
              )}
            </div>
          )}

          <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={form.termsAccepted}
              onChange={(e) => updateField("termsAccepted", e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500"
            />
            <span>
              I agree to BloodConnect&apos;s privacy-first terms and understand my phone number and
              email are never publicly displayed.
            </span>
          </label>
          {errors.termsAccepted && <p className="text-xs text-red-600">{errors.termsAccepted}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="focus-ring w-full py-3.5 rounded-xl bg-crimson-600 text-white font-bold text-sm shadow-glow hover:bg-crimson-700 disabled:opacity-60 transition"
          >
            {submitting ? "Creating account..." : "Create Account & Verify Mobile"}
          </button>
        </form>
      </div>
    </div>
  );
};
