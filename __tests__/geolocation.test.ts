import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isTrustedGeolocationOrigin,
  requestBrowserLocation
} from "../lib/geolocation";

describe("Device Geolocation Helper", () => {
  it("1. trusts localhost and HTTPS origins, blocks plain HTTP LAN IP", async () => {
    assert.equal(isTrustedGeolocationOrigin(false, "localhost"), true);
    assert.equal(isTrustedGeolocationOrigin(false, "127.0.0.1"), true);
    assert.equal(isTrustedGeolocationOrigin(true, "192.168.29.60"), true);
    assert.equal(isTrustedGeolocationOrigin(false, "192.168.29.60"), false);

    const lanRes = await requestBrowserLocation({
      isSecureContext: false,
      hostname: "192.168.29.60",
      geolocation: {
        getCurrentPosition: () => {
          throw new Error("Should not be called on insecure LAN IP");
        }
      }
    });
    assert.equal(lanRes.ok, false);
    if (!lanRes.ok) {
      assert.equal(lanRes.code, "INSECURE_CONTEXT");
      assert.ok(lanRes.message.includes("HTTPS"));
    }
  });

  it("2. handles unsupported browser gracefully", async () => {
    const res = await requestBrowserLocation({
      isSecureContext: true,
      hostname: "localhost",
      geolocation: undefined
    });
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.code, "UNSUPPORTED");
  });

  it("3. returns coordinates on permission granted with high accuracy options", async () => {
    let capturedOpts: PositionOptions | undefined;
    const res = await requestBrowserLocation({
      isSecureContext: true,
      hostname: "localhost",
      geolocation: {
        getCurrentPosition: (ok, _err, opts) => {
          capturedOpts = opts;
          ok({
            coords: {
              latitude: 25.5941234,
              longitude: 85.1376123,
              accuracy: 15,
              altitude: null,
              altitudeAccuracy: null,
              heading: null,
              speed: null,
              toJSON: () => ({})
            },
            timestamp: Date.now(),
            toJSON: () => ({})
          });
        }
      }
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.latitude, 25.594123);
      assert.equal(res.longitude, 85.137612);
    }
    assert.equal(capturedOpts?.enableHighAccuracy, true);
    assert.equal(capturedOpts?.timeout, 10000);
  });

  it("4. handles PERMISSION_DENIED (code 1)", async () => {
    const res = await requestBrowserLocation({
      isSecureContext: true,
      hostname: "localhost",
      geolocation: {
        getCurrentPosition: (_ok, err) => {
          err?.({ code: 1, message: "User denied Geolocation", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
        }
      }
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, "PERMISSION_DENIED");
      assert.equal(res.canRetry, false);
    }
  });

  it("5. handles POSITION_UNAVAILABLE (code 2) with retry", async () => {
    const res = await requestBrowserLocation({
      isSecureContext: true,
      hostname: "localhost",
      geolocation: {
        getCurrentPosition: (_ok, err) => {
          err?.({ code: 2, message: "Position unavailable", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
        }
      }
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, "POSITION_UNAVAILABLE");
      assert.equal(res.canRetry, true);
    }
  });

  it("6. handles TIMEOUT (code 3) with retry", async () => {
    const res = await requestBrowserLocation({
      isSecureContext: true,
      hostname: "localhost",
      geolocation: {
        getCurrentPosition: (_ok, err) => {
          err?.({ code: 3, message: "Timeout", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
        }
      }
    });
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.code, "TIMEOUT");
      assert.equal(res.canRetry, true);
    }
  });
});
