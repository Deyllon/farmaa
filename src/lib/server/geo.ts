import "server-only";

const EARTH_RADIUS_METERS = 6_371_000;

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
