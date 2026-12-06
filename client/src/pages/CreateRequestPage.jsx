import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Minus, Plus, Siren } from "lucide-react";
import { toast } from "sonner";
import { requestsApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { DEFAULT_CITY_COORDS, URGENCY_OPTIONS } from "../constants/bloodRules";
import { useAuth } from "../context/AuthContext";
import { BloodGroupChips } from "../components/ui/BloodGroupChips";
import { LocationPicker } from "../components/map/LocationPicker";

const defaultRequiredBy = () => {
  const d = new Date(Date.now() + 12 * 60 * 60 * 1000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export const CreateRequestPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cityKey = Object.keys(DEFAULT_CITY_COORDS).find(
    (c) => c.toLowerCase() === (user?.city || "").toLowerCase()
  );
  const initialCoords = cityKey ? DEFAULT_CITY_COORDS[cityKey] : DEFAULT_CITY_COORDS.Indore;

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState({
    patientName: "",
    patientAge: "",
    bloodGroup: "O+",
    unitsRequired: 1,
    includeCompatible: true,
    urgency: "critical",
    requiredBy: defaultRequiredBy(),
    hospitalName: "",
    hospitalCity: user?.city || "Indore",
    hospitalAddress: "",
    lat: initialCoords.lat,
    lng: initialCoords.lng,
    notes: "",
  });

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (form.patientName.trim().length < 2) next.patientName = "Patient name is required.";
    if (!form.requiredBy || new Date(form.requiredBy) <= new Date()) {
      next.requiredBy = "Required-by date/time must be in the future.";
    }
    if (form.hospitalName.trim().length < 2) next.hospitalName = "Hospital name is required.";
    if (form.hospitalCity.trim().length < 2) next.hospitalCity = "City is required.";
    if (form.hospitalAddress.trim().length < 4) {
      next.hospitalAddress = "Enter hospital address, ward, or gate.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error("Please check the highlighted fields.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await requestsApi.create({
        patientName: form.patientName.trim(),
        patientAge: form.patientAge ? Number(form.patientAge) : null,
        bloodGroup: form.bloodGroup,
        unitsRequired: Number(form.unitsRequired),
        includeCompatible: form.includeCompatible,
        urgency: form.urgency,
        requiredBy: new Date(form.requiredBy).toISOString(),
        notes: form.notes.trim(),
        hospital: {
          name: form.hospitalName.trim(),
          city: form.hospitalCity.trim(),
          address: form.hospitalAddress.trim(),
          location: { lat: Number(form.lat), lng: Number(form.lng) },
        },
      });

      toast.success(
        `Request created! ${data.notifiedCount} nearby eligible donor(s) alerted.`
      );
      navigate(`/app/requests/${data.request._id}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not create request."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">Create Emergency Blood Request</h1>
        <p className="text-sm text-ink-muted mt-0.5">
          Eligible, available, compatible donors within 5 km are notified immediately.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-8 space-y-6" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="req-patient" className="block text-sm font-semibold text-ink mb-1.5">
              Patient Name
            </label>
            <input
              id="req-patient"
              type="text"
              value={form.patientName}
              onChange={(e) => updateField("patientName", e.target.value)}
              placeholder="e.g. Ramesh Deshpande"
              className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
            />
            {errors.patientName && <p className="mt-1 text-xs text-red-600">{errors.patientName}</p>}
          </div>

          <div>
            <label htmlFor="req-age" className="block text-sm font-semibold text-ink mb-1.5">
              Patient Age (optional)
            </label>
            <input
              id="req-age"
              type="number"
              min={0}
              max={120}
              value={form.patientAge}
              onChange={(e) => updateField("patientAge", e.target.value)}
              placeholder="e.g. 54"
              className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
            />
          </div>
        </div>

        <BloodGroupChips
          label="Required Blood Group"
          value={form.bloodGroup}
          onChange={(val) => updateField("bloodGroup", val)}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
          <div>
            <label className="block text-sm font-semibold text-ink mb-2">
              Units Required (1–10)
            </label>
            <div className="inline-flex items-center gap-3 p-1.5 rounded-xl border bg-surface-card">
              <button
                type="button"
                aria-label="Decrease units"
                onClick={() => updateField("unitsRequired", Math.max(1, form.unitsRequired - 1))}
                className="focus-ring w-9 h-9 rounded-lg bg-surface-muted flex items-center justify-center hover:bg-crimson-50 text-ink"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center text-lg font-extrabold text-ink">
                {form.unitsRequired}
              </span>
              <button
                type="button"
                aria-label="Increase units"
                onClick={() => updateField("unitsRequired", Math.min(10, form.unitsRequired + 1))}
                className="focus-ring w-9 h-9 rounded-lg bg-surface-muted flex items-center justify-center hover:bg-crimson-50 text-ink"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-xl border bg-surface-muted/40 cursor-pointer">
            <input
              type="checkbox"
              checked={form.includeCompatible}
              onChange={(e) => updateField("includeCompatible", e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500"
            />
            <div>
              <span className="block text-sm font-bold text-ink">
                Also notify compatible blood groups
              </span>
              <span className="block text-xs text-ink-muted">
                Expands reach to medically compatible donors nearby (e.g. O-).
              </span>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="req-urgency" className="block text-sm font-semibold text-ink mb-1.5">
              Urgency Level
            </label>
            <select
              id="req-urgency"
              value={form.urgency}
              onChange={(e) => updateField("urgency", e.target.value)}
              className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
            >
              {URGENCY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="req-by" className="block text-sm font-semibold text-ink mb-1.5">
              Required By
            </label>
            <input
              id="req-by"
              type="datetime-local"
              value={form.requiredBy}
              onChange={(e) => updateField("requiredBy", e.target.value)}
              className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
            />
            {errors.requiredBy && <p className="mt-1 text-xs text-red-600">{errors.requiredBy}</p>}
          </div>
        </div>

        <div className="pt-4 border-t space-y-4">
          <h2 className="text-base font-bold text-ink">Hospital Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="req-hosp-name" className="block text-sm font-semibold text-ink mb-1.5">
                Hospital Name
              </label>
              <input
                id="req-hosp-name"
                type="text"
                value={form.hospitalName}
                onChange={(e) => updateField("hospitalName", e.target.value)}
                placeholder="e.g. Bombay Hospital Indore"
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
              {errors.hospitalName && (
                <p className="mt-1 text-xs text-red-600">{errors.hospitalName}</p>
              )}
            </div>

            <div>
              <label htmlFor="req-hosp-city" className="block text-sm font-semibold text-ink mb-1.5">
                City
              </label>
              <input
                id="req-hosp-city"
                type="text"
                value={form.hospitalCity}
                onChange={(e) => updateField("hospitalCity", e.target.value)}
                placeholder="e.g. Indore"
                className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
              />
              {errors.hospitalCity && (
                <p className="mt-1 text-xs text-red-600">{errors.hospitalCity}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="req-hosp-addr" className="block text-sm font-semibold text-ink mb-1.5">
              Full Address / Ward / Gate
            </label>
            <input
              id="req-hosp-addr"
              type="text"
              value={form.hospitalAddress}
              onChange={(e) => updateField("hospitalAddress", e.target.value)}
              placeholder="e.g. Ring Road, Vijay Nagar, ICU Wing Gate 2"
              className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
            />
            {errors.hospitalAddress && (
              <p className="mt-1 text-xs text-red-600">{errors.hospitalAddress}</p>
            )}
          </div>

          <LocationPicker
            label="Hospital Map Pin"
            lat={form.lat}
            lng={form.lng}
            onChange={({ lat, lng }) => {
              updateField("lat", lat);
              updateField("lng", lng);
            }}
            onLocationDetails={({ localityLabel, city, displayName }) => {
              if (city) updateField("hospitalCity", city);
              if (displayName || localityLabel) {
                updateField("hospitalAddress", (displayName || localityLabel).slice(0, 240));
              }
            }}
          />
        </div>

        <div>
          <label htmlFor="req-notes" className="block text-sm font-semibold text-ink mb-1.5">
            Notes for Donors (optional)
          </label>
          <textarea
            id="req-notes"
            rows={3}
            maxLength={500}
            value={form.notes}
            onChange={(e) => updateField("notes", e.target.value)}
            placeholder="Any helpful instructions (e.g., blood bank counter timings, requisition slip ready)..."
            className="focus-ring w-full px-3.5 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="focus-ring w-full py-3.5 rounded-xl bg-crimson-600 text-white font-bold text-sm shadow-glow hover:bg-crimson-700 disabled:opacity-60 transition inline-flex items-center justify-center gap-2"
        >
          <Siren className="w-4 h-4" />
          {submitting ? "Broadcasting Alert..." : "Submit & Notify Nearby Donors"}
        </button>
      </form>
    </div>
  );
};
