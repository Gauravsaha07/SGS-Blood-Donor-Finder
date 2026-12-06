import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Camera, HeartHandshake, KeyRound, Phone, Save, Trash2, User } from "lucide-react";
import { toast } from "sonner";
import { authApi, donorApi, userApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { DEFAULT_CITY_COORDS, DONOR_ELIGIBILITY, MEDICAL_DISCLAIMER } from "../constants/bloodRules";
import { calculateAgeClient } from "../utils/validators";
import { Avatar } from "../components/ui/Avatar";
import { BloodGroupChips } from "../components/ui/BloodGroupChips";
import { OtpInput } from "../components/ui/OtpInput";
import { LocationPicker } from "../components/map/LocationPicker";

export const AccountPage = () => {
  const { user, setUser, logout } = useAuth();
  const [searchParams] = useSearchParams();
  const isDonor = user?.role === "donor";

  const [tab, setTab] = useState(searchParams.get("tab") === "donor" ? "donor" : "profile");

  // Basic profile state
  const [name, setName] = useState(user?.name || "");
  const [city, setCity] = useState(user?.city || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Phone change state
  const [newPhone, setNewPhone] = useState("");
  const [phoneStep, setPhoneStep] = useState("idle"); // idle | verify
  const [phoneOtp, setPhoneOtp] = useState("");
  const [demoPhoneOtp, setDemoPhoneOtp] = useState("");
  const [phoneBusy, setPhoneBusy] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Donor edit / upgrade state
  const [donorForm, setDonorForm] = useState({
    bloodGroup: user?.donorProfile?.bloodGroup || "O+",
    dateOfBirth: user?.donorProfile?.dateOfBirth
      ? new Date(user.donorProfile.dateOfBirth).toISOString().split("T")[0]
      : "",
    gender: user?.donorProfile?.gender || "male",
    weightKg: user?.donorProfile?.weightKg || 65,
    lastDonationDate: user?.donorProfile?.lastDonationDate
      ? new Date(user.donorProfile.lastDonationDate).toISOString().split("T")[0]
      : "",
    localityLabel: user?.donorProfile?.localityLabel || `${user?.city || "Indore"}`,
    lat: user?.donorProfile?.location?.coordinates?.[1] ?? DEFAULT_CITY_COORDS.Indore.lat,
    lng: user?.donorProfile?.location?.coordinates?.[0] ?? DEFAULT_CITY_COORDS.Indore.lng,
    healthConsentAccepted: false,
  });
  const [savingDonor, setSavingDonor] = useState(false);

  const handleSaveBasic = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const data = await userApi.updateMe({ name: name.trim(), city: city.trim() });
      setUser(data.user);
      toast.success("Account details updated.");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Image must be 2 MB or smaller.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const data = await userApi.uploadAvatar(file);
      setUser(data.user);
      toast.success("Profile photo updated.");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Upload failed."));
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleAvatarRemove = async () => {
    setUploadingAvatar(true);
    try {
      const data = await userApi.removeAvatar();
      setUser(data.user);
      toast.success("Profile photo removed.");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRequestPhoneChange = async (e) => {
    e.preventDefault();
    setPhoneBusy(true);
    try {
      const data = await userApi.requestPhoneChange({ phone: newPhone.trim() });
      if (data.otp?.demoOtp) setDemoPhoneOtp(data.otp.demoOtp);
      setPhoneStep("verify");
      toast.success("Verification code sent to your new mobile number.");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyPhoneChange = async (e) => {
    e.preventDefault();
    setPhoneBusy(true);
    try {
      const data = await userApi.verifyPhoneChange({ code: phoneOtp });
      setUser(data.user);
      setPhoneStep("idle");
      setNewPhone("");
      setPhoneOtp("");
      setDemoPhoneOtp("");
      toast.success("Mobile number updated and verified!");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword, confirmNewPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      toast.success("Password updated.");
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDonorSaveOrUpgrade = async (e) => {
    e.preventDefault();
    setSavingDonor(true);
    try {
      if (isDonor) {
        const data = await donorApi.updateProfile({
          weightKg: Number(donorForm.weightKg),
          lastDonationDate: donorForm.lastDonationDate || null,
          localityLabel: donorForm.localityLabel.trim(),
          location: { lat: Number(donorForm.lat), lng: Number(donorForm.lng) },
        });
        setUser(data.user);
        toast.success("Donor profile updated.");
      } else {
        const age = calculateAgeClient(donorForm.dateOfBirth);
        if (age < DONOR_ELIGIBILITY.MIN_AGE || age > DONOR_ELIGIBILITY.MAX_AGE) {
          toast.error(`Donors must be ${DONOR_ELIGIBILITY.MIN_AGE}-${DONOR_ELIGIBILITY.MAX_AGE} years old.`);
          setSavingDonor(false);
          return;
        }
        if (!donorForm.healthConsentAccepted) {
          toast.error("Please accept the donor health eligibility consent.");
          setSavingDonor(false);
          return;
        }
        const data = await donorApi.upgrade({
          bloodGroup: donorForm.bloodGroup,
          dateOfBirth: donorForm.dateOfBirth,
          gender: donorForm.gender,
          weightKg: Number(donorForm.weightKg),
          lastDonationDate: donorForm.lastDonationDate || null,
          localityLabel: donorForm.localityLabel.trim(),
          location: { lat: Number(donorForm.lat), lng: Number(donorForm.lng) },
          healthConsentAccepted: true,
        });
        setUser(data.user);
        toast.success("Welcome! Your account is now a Blood Donor profile.");
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setSavingDonor(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">Account & Settings</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Manage your profile, verified phone, password, and donor details.
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="focus-ring px-4 py-2 rounded-xl border text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
        >
          Sign out
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "profile", label: "Profile & Avatar", icon: User },
          { key: "phone", label: "Mobile & Security", icon: KeyRound },
          { key: "donor", label: isDonor ? "Donor Profile" : "Become a Donor", icon: HeartHandshake },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`focus-ring inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
                tab === t.key
                  ? "bg-crimson-600 text-white border-crimson-600"
                  : "bg-surface-card text-ink-muted hover:text-ink"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "profile" && (
        <div className="card-surface p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-5 pb-6 border-b">
            <Avatar src={user?.avatar?.url} name={user?.name} size="xl" />
            <div className="space-y-2">
              <h2 className="font-bold text-ink">{user?.name}</h2>
              <p className="text-xs text-ink-muted">
                JPG, PNG, or WebP up to 2 MB. Cropped automatically.
              </p>
              <div className="flex flex-wrap gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700 transition">
                  <Camera className="w-3.5 h-3.5" />
                  {uploadingAvatar ? "Uploading..." : user?.avatar?.url ? "Replace Photo" : "Upload Photo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingAvatar}
                    onChange={handleAvatarUpload}
                  />
                </label>
                {user?.avatar?.url && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={handleAvatarRemove}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveBasic} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="account-name" className="block text-sm font-semibold text-ink mb-1.5">
                  Full Name
                </label>
                <input
                  id="account-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="account-city" className="block text-sm font-semibold text-ink mb-1.5">
                  City
                </label>
                <input
                  id="account-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-ink-muted">
              <div className="p-3 rounded-xl bg-surface-muted/60">
                Email: <strong className="text-ink">{user?.email}</strong>
              </div>
              <div className="p-3 rounded-xl bg-surface-muted/60">
                Verified Mobile: <strong className="text-ink">{user?.phone}</strong>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="focus-ring inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-crimson-600 text-white text-sm font-bold hover:bg-crimson-700 disabled:opacity-60 transition"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? "Saving..." : "Save Changes"}
            </button>
          </form>
        </div>
      )}

      {tab === "phone" && (
        <div className="space-y-6">
          <div className="card-surface p-6 space-y-4">
            <h2 className="text-base font-bold text-ink flex items-center gap-2">
              <Phone className="w-4 h-4 text-crimson-600" />
              Change Mobile Number
            </h2>
            <p className="text-xs text-ink-muted">
              Current verified number: <strong>{user?.phone}</strong>. Your current number stays active until the new one is verified.
            </p>

            {phoneStep === "idle" ? (
              <form onSubmit={handleRequestPhoneChange} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="New 10-digit mobile number"
                  className="focus-ring flex-1 px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                />
                <button
                  type="submit"
                  disabled={phoneBusy}
                  className="focus-ring px-5 py-2.5 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700 transition"
                >
                  {phoneBusy ? "Sending..." : "Send OTP"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyPhoneChange} className="space-y-4">
                {demoPhoneOtp && (
                  <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-800 dark:text-amber-300">
                    Demo mode — SMS is simulated. Your verification code is: {demoPhoneOtp}
                  </div>
                )}
                <OtpInput value={phoneOtp} onChange={setPhoneOtp} disabled={phoneBusy} />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={phoneBusy || phoneOtp.length !== 6}
                    className="focus-ring px-5 py-2.5 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700 disabled:opacity-60"
                  >
                    Verify New Number
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhoneStep("idle")}
                    className="px-4 py-2.5 rounded-xl border text-xs font-bold text-ink-muted"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="card-surface p-6 space-y-4">
            <h2 className="text-base font-bold text-ink flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-crimson-600" />
              Change Password
            </h2>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (8+ chars, letter & number)"
                  className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                />
                <input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Confirm new password"
                  className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={savingPassword}
                className="focus-ring px-5 py-2.5 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700 disabled:opacity-60"
              >
                {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </form>
          </div>
        </div>
      )}

      {tab === "donor" && (
        <form onSubmit={handleDonorSaveOrUpgrade} className="card-surface p-6 space-y-5">
          <div>
            <h2 className="text-lg font-extrabold text-ink">
              {isDonor ? "Edit Donor Profile" : "Become a Verified Blood Donor"}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {isDonor
                ? "Update your weight, last donation date, or neighborhood pin."
                : "Your verified mobile number carries over automatically. Complete your donor health details below."}
            </p>
          </div>

          {!isDonor && (
            <>
              <BloodGroupChips
                value={donorForm.bloodGroup}
                onChange={(v) => setDonorForm((f) => ({ ...f, bloodGroup: v }))}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1.5">
                    Date of Birth (18+)
                  </label>
                  <input
                    type="date"
                    value={donorForm.dateOfBirth}
                    onChange={(e) => setDonorForm((f) => ({ ...f, dateOfBirth: e.target.value }))}
                    className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-1.5">Gender</label>
                  <select
                    value={donorForm.gender}
                    onChange={(e) => setDonorForm((f) => ({ ...f, gender: e.target.value }))}
                    className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
                  >
                    <option value="male">Male (90-day gap)</option>
                    <option value="female">Female (120-day gap)</option>
                    <option value="other">Other (120-day gap)</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-ink mb-1.5">Weight (kg)</label>
              <input
                type="number"
                min={30}
                max={250}
                value={donorForm.weightKg}
                onChange={(e) => setDonorForm((f) => ({ ...f, weightKg: e.target.value }))}
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink mb-1.5">
                Last Donation Date
              </label>
              <input
                type="date"
                max={new Date().toISOString().split("T")[0]}
                value={donorForm.lastDonationDate}
                onChange={(e) => setDonorForm((f) => ({ ...f, lastDonationDate: e.target.value }))}
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-ink mb-1.5">Locality Label</label>
              <input
                type="text"
                value={donorForm.localityLabel}
                onChange={(e) => setDonorForm((f) => ({ ...f, localityLabel: e.target.value }))}
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
            </div>
          </div>

          <LocationPicker
            label="Home Neighborhood Pin"
            lat={donorForm.lat}
            lng={donorForm.lng}
            onChange={({ lat, lng }) => setDonorForm((f) => ({ ...f, lat, lng }))}
            onLocationDetails={({ localityLabel }) => {
              if (localityLabel) {
                setDonorForm((f) => ({ ...f, localityLabel }));
              }
            }}
          />

          {!isDonor && (
            <label className="flex items-start gap-2.5 text-xs text-ink-muted cursor-pointer">
              <input
                type="checkbox"
                checked={donorForm.healthConsentAccepted}
                onChange={(e) =>
                  setDonorForm((f) => ({ ...f, healthConsentAccepted: e.target.checked }))
                }
                className="mt-0.5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500"
              />
              <span>
                I confirm voluntary donation consent and understand that {MEDICAL_DISCLAIMER}
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={savingDonor}
            className="focus-ring px-6 py-3 rounded-xl bg-crimson-600 text-white text-sm font-bold shadow-glow hover:bg-crimson-700 disabled:opacity-60 transition"
          >
            {savingDonor
              ? "Saving..."
              : isDonor
                ? "Save Donor Profile"
                : "Upgrade to Blood Donor"}
          </button>
        </form>
      )}
    </div>
  );
};
