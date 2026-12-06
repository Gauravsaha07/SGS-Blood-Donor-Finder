import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Autocomplete, GoogleMap, Marker as GoogleMarker, useJsApiLoader } from "@react-google-maps/api";
import { MapContainer, Marker as LeafletMarker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { ChevronDown, Globe, Loader2, LocateFixed, MapPin, Search, X } from "lucide-react";
import { toast } from "sonner";
import "../../utils/leafletSetup";
import { reverseGeocodeNominatim, searchPlacesNominatim } from "../../utils/nominatim";

const GOOGLE_LIBRARIES = ["places"];
const GOOGLE_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "").trim();

const extractGoogleLabels = (place) => {
  const comps = place?.address_components || [];
  const findComp = (types) =>
    comps.find((c) => types.some((t) => c.types.includes(t)))?.long_name || "";

  const city =
    findComp(["locality", "administrative_area_level_2", "administrative_area_level_1"]) || "";
  const sublocality = findComp(["sublocality_level_1", "sublocality", "neighborhood", "route"]);
  const parts = [place?.name && place.name !== city ? place.name : null, sublocality, city].filter(
    Boolean
  );
  const localityLabel =
    [...new Set(parts)].join(", ").slice(0, 140) ||
    String(place?.formatted_address || "").slice(0, 140);

  return {
    localityLabel,
    city: city.slice(0, 80),
    displayName: place?.formatted_address || localityLabel,
  };
};

// Optional Google Maps implementation (used ONLY when VITE_GOOGLE_MAPS_API_KEY is present)
const GoogleLocationPicker = ({
  lat,
  lng,
  onChange,
  onLocationDetails,
  onPlaceText,
  heightClass,
}) => {
  const { isLoaded, loadError } = useJsApiLoader({
    id: "bloodconnect-google-map",
    googleMapsApiKey: GOOGLE_MAPS_KEY,
    libraries: GOOGLE_LIBRARIES,
  });

  const autocompleteRef = useRef(null);
  const center = useMemo(
    () => ({ lat: Number(lat) || 22.7196, lng: Number(lng) || 75.8577 }),
    [lat, lng]
  );

  const handlePlaceChanged = () => {
    const place = autocompleteRef.current?.getPlace();
    const loc = place?.geometry?.location;
    if (loc) {
      const nextLat = Number(loc.lat().toFixed(5));
      const nextLng = Number(loc.lng().toFixed(5));
      onChange({ lat: nextLat, lng: nextLng });
      const labels = extractGoogleLabels(place);
      if (onLocationDetails) onLocationDetails(labels);
      if (onPlaceText && labels.localityLabel) onPlaceText(labels.localityLabel);
    }
  };

  if (loadError) {
    return (
      <LeafletLocationPicker
        lat={lat}
        lng={lng}
        onChange={onChange}
        onLocationDetails={onLocationDetails}
        onPlaceText={onPlaceText}
        heightClass={heightClass}
      />
    );
  }

  if (!isLoaded) {
    return <div className={`${heightClass} rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse`} />;
  }

  return (
    <div className="space-y-3">
      <Autocomplete
        onLoad={(ac) => {
          autocompleteRef.current = ac;
        }}
        onPlaceChanged={handlePlaceChanged}
      >
        <div className="relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search hospital, landmark, locality, or city..."
            className="focus-ring w-full pl-10 pr-4 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
          />
        </div>
      </Autocomplete>

      <div className={`${heightClass} w-full rounded-2xl overflow-hidden border`}>
        <GoogleMap
          mapContainerStyle={{ width: "100%", height: "100%" }}
          center={center}
          zoom={14}
          onClick={(e) => {
            if (e.latLng) {
              onChange({
                lat: Number(e.latLng.lat().toFixed(5)),
                lng: Number(e.latLng.lng().toFixed(5)),
              });
            }
          }}
          options={{ streetViewControl: false, mapTypeControl: false }}
        >
          <GoogleMarker
            position={center}
            draggable
            onDragEnd={(e) => {
              if (e.latLng) {
                onChange({
                  lat: Number(e.latLng.lat().toFixed(5)),
                  lng: Number(e.latLng.lng().toFixed(5)),
                });
              }
            }}
          />
        </GoogleMap>
      </div>
    </div>
  );
};

// Leaflet helper to recenter map when coordinates change externally
const LeafletMapController = ({ lat, lng, onMapPick }) => {
  const map = useMap();

  useEffect(() => {
    const current = map.getCenter();
    const dist = Math.hypot(current.lat - lat, current.lng - lng);
    if (dist > 0.0005) {
      map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 0.6 });
    }
  }, [lat, lng, map]);

  useMapEvents({
    click(e) {
      onMapPick(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    },
  });

  return null;
};

// Default primary keyless implementation using Leaflet + OpenStreetMap + Nominatim
const LeafletLocationPicker = ({
  lat,
  lng,
  onChange,
  onLocationDetails,
  onPlaceText,
  heightClass,
  searchPlaceholder = "Search hospital, landmark, locality, or city (min 3 chars)...",
}) => {
  const [query, setQuery] = useState("");
  const [worldwide, setWorldwide] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [reversing, setReversing] = useState(false);

  const reverseAbortRef = useRef(null);
  const searchContainerRef = useRef(null);

  const centerLat = Number(lat) || 22.7196;
  const centerLng = Number(lng) || 75.8577;

  // Close suggestions dropdown on outside click
  useEffect(() => {
    const onDocClick = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  // Debounced Nominatim autocomplete (500ms, min 3 chars)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setSearchError("");
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const results = await searchPlacesNominatim(trimmed, {
          worldwide,
          signal: controller.signal,
        });
        setSuggestions(results);
        setDropdownOpen(true);
      } catch (err) {
        if (err.name !== "AbortError") {
          setSearchError(err.message || "Search failed. Please click the map directly.");
          setSuggestions([]);
          setDropdownOpen(true);
        }
      } finally {
        setSearching(false);
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, worldwide]);

  const applyReverseGeocode = useCallback(
    async (nextLat, nextLng) => {
      if (reverseAbortRef.current) {
        reverseAbortRef.current.abort();
      }
      const controller = new AbortController();
      reverseAbortRef.current = controller;
      setReversing(true);
      try {
        const labels = await reverseGeocodeNominatim(nextLat, nextLng, {
          signal: controller.signal,
        });
        if (labels) {
          if (onLocationDetails) onLocationDetails(labels);
          if (onPlaceText && labels.localityLabel) onPlaceText(labels.localityLabel);
        }
      } catch {
        // Silent fallback: user can still edit Locality/City manually
      } finally {
        setReversing(false);
      }
    },
    [onLocationDetails, onPlaceText]
  );

  const handleMapPick = useCallback(
    (nextLat, nextLng) => {
      onChange({ lat: nextLat, lng: nextLng });
      applyReverseGeocode(nextLat, nextLng);
    },
    [onChange, applyReverseGeocode]
  );

  const handleSelectSuggestion = (item) => {
    onChange({ lat: item.lat, lng: item.lng });
    setQuery(item.localityLabel || item.displayName);
    setDropdownOpen(false);
    if (onLocationDetails) {
      onLocationDetails({
        localityLabel: item.localityLabel,
        city: item.city,
        displayName: item.displayName,
      });
    }
    if (onPlaceText && item.localityLabel) {
      onPlaceText(item.localityLabel);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Search Box + Worldwide Toggle */}
      <div ref={searchContainerRef} className="relative z-20 space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (e.target.value.trim().length >= 3) setDropdownOpen(true);
            }}
            onFocus={() => {
              if (suggestions.length > 0 || searchError) setDropdownOpen(true);
            }}
            placeholder={searchPlaceholder}
            aria-label="Search location"
            className="focus-ring w-full pl-10 pr-16 py-2.5 rounded-xl border bg-surface-card text-sm text-ink"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            {searching && <Loader2 className="w-4 h-4 text-crimson-600 animate-spin" />}
            {query && (
              <button
                type="button"
                aria-label="Clear location search"
                onClick={() => {
                  setQuery("");
                  setSuggestions([]);
                  setDropdownOpen(false);
                }}
                className="p-0.5 rounded text-ink-muted hover:text-ink"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
          <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={worldwide}
              onChange={(e) => setWorldwide(e.target.checked)}
              className="rounded border-slate-300 text-crimson-600 focus:ring-crimson-500"
            />
            <Globe className="w-3 h-3" />
            <span>Search worldwide (default: India)</span>
          </label>
          {reversing && <span className="text-crimson-600 font-medium">Updating address...</span>}
        </div>

        {/* Autocomplete Dropdown */}
        {dropdownOpen && query.trim().length >= 3 && (
          <div className="absolute left-0 right-0 top-[44px] z-30 rounded-xl border bg-surface-card shadow-lg overflow-hidden">
            {searching ? (
              <div className="p-3 text-xs text-ink-muted flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-crimson-600" />
                Searching places...
              </div>
            ) : searchError ? (
              <div className="p-3 text-xs text-amber-700 dark:text-amber-300">{searchError}</div>
            ) : suggestions.length === 0 ? (
              <div className="p-3 text-xs text-ink-muted">
                No matching places found. Try a broader city/locality or click directly on the map.
              </div>
            ) : (
              <ul role="listbox" className="divide-y max-h-60 overflow-y-auto">
                {suggestions.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectSuggestion(item)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-surface-muted/70 transition flex items-start gap-2.5"
                    >
                      <MapPin className="w-4 h-4 text-crimson-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink truncate">
                          {item.localityLabel || item.city || "Selected Location"}
                        </p>
                        <p className="text-[11px] text-ink-muted line-clamp-1">{item.displayName}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Interactive Leaflet Map */}
      <div className={`${heightClass} w-full rounded-2xl overflow-hidden border relative z-0`}>
        <MapContainer
          center={[centerLat, centerLng]}
          zoom={14}
          scrollWheelZoom
          style={{ width: "100%", height: "100%" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <LeafletMapController lat={centerLat} lng={centerLng} onMapPick={handleMapPick} />
          <LeafletMarker
            position={[centerLat, centerLng]}
            draggable
            eventHandlers={{
              dragend(e) {
                const pos = e.target.getLatLng();
                handleMapPick(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
              },
            }}
          />
        </MapContainer>
      </div>

      <p className="text-[11px] text-ink-muted">
        Click anywhere on the map or drag the pin to adjust the exact spot.
      </p>
    </div>
  );
};

export const LocationPicker = ({
  lat = 22.7196,
  lng = 75.8577,
  onChange,
  onLocationDetails,
  onPlaceText,
  label = "Pin Location",
  heightClass = "h-64",
  searchPlaceholder,
}) => {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");

  const handleUseCurrentLocation = useCallback(() => {
    setGeoError("");
    if (!navigator.geolocation) {
      const msg = "Geolocation is not supported by your browser.";
      setGeoError(msg);
      toast.error(msg);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(5));
        const nextLng = Number(pos.coords.longitude.toFixed(5));
        onChange({ lat: nextLat, lng: nextLng });
        toast.success("Pinned to your current location.");

        if (!GOOGLE_MAPS_KEY && (onLocationDetails || onPlaceText)) {
          try {
            const labels = await reverseGeocodeNominatim(nextLat, nextLng);
            if (labels) {
              if (onLocationDetails) onLocationDetails(labels);
              if (onPlaceText && labels.localityLabel) onPlaceText(labels.localityLabel);
            }
          } catch {
            // ignore reverse failure
          }
        }
        setLocating(false);
      },
      (err) => {
        let msg = "Unable to detect your location. Search or click the map to drop a pin.";
        if (err.code === err.PERMISSION_DENIED) {
          msg =
            "Location permission was denied. Allow location access in browser settings or search above.";
        } else if (err.code === err.TIMEOUT) {
          msg = "Location request timed out. Please search or click on the map instead.";
        }
        setGeoError(msg);
        toast.error(msg);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 9000 }
    );
  }, [onChange, onLocationDetails, onPlaceText]);

  const handleManualCoord = (field, rawVal) => {
    const num = Number(rawVal);
    if (Number.isNaN(num)) return;
    if (field === "lat") {
      onChange({ lat: Math.max(-90, Math.min(90, num)), lng });
    } else {
      onChange({ lat, lng: Math.max(-180, Math.min(180, num)) });
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-semibold text-ink">{label}</label>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="focus-ring inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-crimson-50 text-crimson-700 hover:bg-crimson-100 dark:bg-crimson-950/50 dark:text-crimson-300 transition disabled:opacity-60"
        >
          <LocateFixed className={`w-3.5 h-3.5 ${locating ? "animate-spin" : ""}`} />
          {locating ? "Locating..." : "Use my current location"}
        </button>
      </div>

      {geoError && (
        <p className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl px-3 py-2">
          {geoError}
        </p>
      )}

      {GOOGLE_MAPS_KEY ? (
        <GoogleLocationPicker
          lat={lat}
          lng={lng}
          onChange={onChange}
          onLocationDetails={onLocationDetails}
          onPlaceText={onPlaceText}
          heightClass={heightClass}
        />
      ) : (
        <LeafletLocationPicker
          lat={lat}
          lng={lng}
          onChange={onChange}
          onLocationDetails={onLocationDetails}
          onPlaceText={onPlaceText}
          heightClass={heightClass}
          searchPlaceholder={searchPlaceholder}
        />
      )}

      {/* Collapsed Advanced manual coordinate section */}
      <details className="rounded-xl border bg-surface-muted/40 px-3 py-2 text-xs">
        <summary className="cursor-pointer select-none font-semibold text-ink-muted hover:text-ink inline-flex items-center gap-1.5">
          <ChevronDown className="w-3.5 h-3.5" />
          Advanced: coordinates ({Number(lat).toFixed(4)}, {Number(lng).toFixed(4)})
        </summary>
        <div className="grid grid-cols-2 gap-3 pt-3 pb-1">
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">
              Latitude (-90 to 90)
            </label>
            <input
              type="number"
              step="0.0001"
              min={-90}
              max={90}
              value={lat}
              onChange={(e) => handleManualCoord("lat", e.target.value)}
              className="focus-ring w-full px-2.5 py-1.5 rounded-lg border bg-surface-card text-xs text-ink"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">
              Longitude (-180 to 180)
            </label>
            <input
              type="number"
              step="0.0001"
              min={-180}
              max={180}
              value={lng}
              onChange={(e) => handleManualCoord("lng", e.target.value)}
              className="focus-ring w-full px-2.5 py-1.5 rounded-lg border bg-surface-card text-xs text-ink"
            />
          </div>
        </div>
      </details>
    </div>
  );
};
