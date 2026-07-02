import "server-only";

const EARTH_RADIUS_METERS = 6_371_000;

type GeocodingAddress = {
  label?: string | null;
  street: string;
  number?: string | null;
  district?: string | null;
  city: string;
  state: string;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export function distanceMetersBetween(
  origin: { latitude: number; longitude: number },
  destination: { latitude: number; longitude: number }
): number {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const lat1 = toRadians(origin.latitude);
  const lat2 = toRadians(destination.latitude);
  const deltaLat = toRadians(destination.latitude - origin.latitude);
  const deltaLon = toRadians(destination.longitude - origin.longitude);

  const haversine =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLon / 2) ** 2;

  return Math.round(2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(haversine)));
}

export function estimateDeliveryMinutes(distanceMeters: number, preparationMinutes: number): number {
  const travelMinutes = Math.max(1, Math.ceil(distanceMeters / 250));
  return preparationMinutes + travelMinutes;
}

export async function resolveAddressCoordinates(
  address: GeocodingAddress
): Promise<{ latitude: number | null; longitude: number | null }> {
  if (typeof address.latitude === "number" && typeof address.longitude === "number") {
    return {
      latitude: address.latitude,
      longitude: address.longitude
    };
  }

  const parts = [
    address.street.trim(),
    address.number?.trim(),
    address.district?.trim(),
    address.city.trim(),
    address.state.trim(),
    address.postalCode?.trim(),
    "Brazil"
  ].filter((value): value is string => Boolean(value));

  if (parts.length < 3) {
    return { latitude: null, longitude: null };
  }

  try {
    const query = encodeURIComponent(parts.join(", "));
    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&addressdetails=1&q=${query}`,
      {
        headers: {
          "User-Agent": "Farmaa/1.0"
        }
      }
    );

    if (!response.ok) {
      return { latitude: null, longitude: null };
    }

    const payload = (await response.json()) as Array<{ lat?: string; lon?: string }>;
    const first = payload[0];
    if (!first?.lat || !first.lon) {
      return { latitude: null, longitude: null };
    }

    return {
      latitude: Number(first.lat),
      longitude: Number(first.lon)
    };
  } catch {
    return { latitude: null, longitude: null };
  }
}
