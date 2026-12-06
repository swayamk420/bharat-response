export type GeolocationOutcome =
  | {
      ok: true;
      latitude: number;
      longitude: number;
      accuracy?: number;
      message: string;
    }
  | {
      ok: false;
      code: "UNSUPPORTED" | "INSECURE_CONTEXT" | "PERMISSION_DENIED" | "POSITION_UNAVAILABLE" | "TIMEOUT" | "UNKNOWN";
      canRetry: boolean;
      message: string;
    };

export interface GeolocationEnv {
  isSecureContext?: boolean;
  hostname?: string;
  geolocation?: Pick<Geolocation, "getCurrentPosition">;
}

export function isTrustedGeolocationOrigin(
  isSecureContext: boolean | undefined,
  hostname: string | undefined
): boolean {
  if (isSecureContext === true) return true;
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    (hostname && hostname.endsWith(".localhost"))
  ) {
    return true;
  }
  return false;
}

export function requestBrowserLocation(
  env?: GeolocationEnv
): Promise<GeolocationOutcome> {
  const secure =
    env?.isSecureContext ??
    (typeof window !== "undefined" ? window.isSecureContext : undefined);
  const hostname =
    env?.hostname ??
    (typeof window !== "undefined" ? window.location.hostname : undefined);
  const geo =
    env?.geolocation ??
    (typeof navigator !== "undefined" ? navigator.geolocation : undefined);

  if (!geo || typeof geo.getCurrentPosition !== "function") {
    return Promise.resolve({
      ok: false,
      code: "UNSUPPORTED",
      canRetry: false,
      message:
        "Geolocation is not supported by this browser. Click the map or enter coordinates manually."
    });
  }

  if (!isTrustedGeolocationOrigin(secure, hostname)) {
    return Promise.resolve({
      ok: false,
      code: "INSECURE_CONTEXT",
      canRetry: false,
      message:
        "Browser geolocation requires HTTPS (or http://localhost). Over a plain HTTP LAN IP, the browser blocks device location. Use http://localhost:3000, enable HTTPS, or click the map to place a pin."
    });
  }

  return new Promise((resolve) => {
    geo.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lon = Number(pos.coords.longitude.toFixed(6));
        resolve({
          ok: true,
          latitude: lat,
          longitude: lon,
          accuracy: pos.coords.accuracy,
          message: `Device location captured (${lat.toFixed(4)}, ${lon.toFixed(4)}). Drag the pin to adjust if needed.`
        });
      },
      (err) => {
        if (err.code === 1) {
          resolve({
            ok: false,
            code: "PERMISSION_DENIED",
            canRetry: false,
            message:
              "Location permission was denied. Enable location access in your browser's site settings (lock/info icon next to the address bar) or click the map to place a pin."
          });
        } else if (err.code === 2) {
          resolve({
            ok: false,
            code: "POSITION_UNAVAILABLE",
            canRetry: true,
            message:
              "Device location is currently unavailable. Check GPS/network services or click the map to place a pin."
          });
        } else if (err.code === 3) {
          resolve({
            ok: false,
            code: "TIMEOUT",
            canRetry: true,
            message:
              "Location request timed out. You can retry or click the map to place a pin manually."
          });
        } else {
          resolve({
            ok: false,
            code: "UNKNOWN",
            canRetry: true,
            message:
              err.message || "Unable to retrieve device location. Click the map to place a pin."
          });
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  });
}
