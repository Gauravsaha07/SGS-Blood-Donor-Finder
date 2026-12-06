import { useEffect } from "react";
import { Circle as GoogleCircle, GoogleMap, Marker as GoogleMarker, useJsApiLoader } from "@react-google-maps/api";
import { Circle as LeafletCircle, MapContainer, Marker as LeafletMarker, Popup, TileLayer, useMap } from "react-leaflet";
import { ShieldCheck } from "lucide-react";
import "../../utils/leafletSetup";

const MAPS_LIBRARIES = ["places"];
const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "").trim();

const DonorAreaGoogleMapInner = ({ center, donors }) => {
  const { isLoaded, loadError } = useJsApiLoader({
    id: "bloodconnect-google-map",
    googleMapsApiKey: MAPS_API_KEY,
    libraries: MAPS_LIBRARIES,
  });

  if (loadError) {
    return <DonorAreaLeafletMap center={center} donors={donors} />;
  }

  if (!isLoaded) {
    return <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />;
  }

  return (
    <div className="h-72 sm:h-80 rounded-2xl overflow-hidden border">
      <GoogleMap
        mapContainerStyle={{ width: "100%", height: "100%" }}
        center={center}
        zoom={12}
        options={{
          streetViewControl: false,
          mapTypeControl: false,
        }}
      >
        <GoogleMarker position={center} title="Search / Hospital Location" />
        {donors.map((d) => {
          if (!d.approximateArea) return null;
          return (
            <GoogleCircle
              key={d.id}
              center={{ lat: d.approximateArea.lat, lng: d.approximateArea.lng }}
              radius={d.approximateArea.radiusMeters || 500}
              options={{
                strokeColor: d.isAvailable ? "#dc2626" : "#64748b",
                strokeOpacity: 0.75,
                strokeWeight: 1.5,
                fillColor: d.isAvailable ? "#dc2626" : "#64748b",
                fillOpacity: d.isAvailable ? 0.22 : 0.1,
              }}
            />
          );
        })}
      </GoogleMap>
    </div>
  );
};

const LeafletRecenter = ({ lat, lng }) => {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng]);
  }, [lat, lng, map]);
  return null;
};

const DonorAreaLeafletMap = ({ center, donors }) => {
  const lat = Number(center?.lat) || 22.7196;
  const lng = Number(center?.lng) || 75.8577;

  return (
    <div className="h-72 sm:h-80 rounded-2xl overflow-hidden border relative z-0">
      <MapContainer
        center={[lat, lng]}
        zoom={12}
        scrollWheelZoom
        style={{ width: "100%", height: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <LeafletRecenter lat={lat} lng={lng} />
        <LeafletMarker position={[lat, lng]}>
          <Popup>Search / Hospital Location</Popup>
        </LeafletMarker>
        {donors.map((d) => {
          if (!d.approximateArea) return null;
          const color = d.isAvailable ? "#dc2626" : "#64748b";
          return (
            <LeafletCircle
              key={d.id}
              center={[d.approximateArea.lat, d.approximateArea.lng]}
              radius={d.approximateArea.radiusMeters || 500}
              pathOptions={{
                color,
                weight: 1.5,
                opacity: 0.8,
                fillColor: color,
                fillOpacity: d.isAvailable ? 0.22 : 0.1,
              }}
            >
              <Popup>
                <strong>{d.name}</strong> ({d.bloodGroup}) • ~{d.distanceKm} km away
              </Popup>
            </LeafletCircle>
          );
        })}
      </MapContainer>
    </div>
  );
};

export const DonorAreaMap = ({ center, donors = [] }) => {
  return (
    <div className="space-y-2">
      {MAPS_API_KEY ? (
        <DonorAreaGoogleMapInner center={center} donors={donors} />
      ) : (
        <DonorAreaLeafletMap center={center} donors={donors} />
      )}
      <p className="text-xs text-ink-muted flex items-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
        For donor privacy, circles represent approximate ~500m neighborhoods, never exact home pins.
      </p>
    </div>
  );
};
