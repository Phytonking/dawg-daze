// Shared world config. Origin = Red Square (Central Plaza), UW Seattle.
export const LAT0 = 47.65605, LON0 = -122.30965;
export const KX = 111320 * Math.cos(LAT0 * Math.PI / 180);
export const KZ = 110574;
export const proj = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
export const unproj = (x, z) => [LAT0 - z / KZ, LON0 + x / KX];
// Core (walkable) bbox: S, W, N, E
export const CORE = [47.6425, -122.3225, 47.6690, -122.2830];
// Outer terrain bbox
export const OUTER = [47.6280, -122.3450, 47.6820, -122.2550];
