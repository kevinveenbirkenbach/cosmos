// nocheck: mirrored-unit-test - the unit tests live in the cosmos repository under tests/, outside the role directory core pulls
export const RAD = Math.PI / 180;
export const DAY_MS = 86400000;
export const J2000 = 2451545;
export const AU = 149597870.7;
export const EARTH = 6378.14;
export const MINUTE = 60000;

export const sin = (deg) => Math.sin(deg * RAD);
export const cos = (deg) => Math.cos(deg * RAD);
export const tan = (deg) => Math.tan(deg * RAD);
export const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
export const asin = (value) => Math.asin(clamp(value, -1, 1)) / RAD;
export const acos = (value) => Math.acos(clamp(value, -1, 1)) / RAD;
export const atan2 = (y, x) => Math.atan2(y, x) / RAD;
export const wrap = (deg) => {
  if (!(deg > -360 && deg < 360)) {
    return ((deg % 360) + 360) % 360;
  }
  const up = deg + 360;
  return up < 360 ? up : up < 720 ? up - 360 : 0;
};
export const signed = (deg) => wrap(deg + 180) - 180;
export const finite = (value) => value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));
export const keysLabel = (hotkey) => String(hotkey).split("+").map((part) => part.trim()).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("+");
