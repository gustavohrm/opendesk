import { describe, expect, it } from "vitest";
import { PROTOCOL_SEMVER, PROTOCOL_VERSION, isSupportedProtocolVersion } from "./version";

describe("version", () => {
  it("returns parsed semver metadata for the current protocol version", () => {
    expect(PROTOCOL_VERSION).toBe("0.1.0");
    expect(PROTOCOL_SEMVER).toEqual({ major: 0, minor: 1, patch: 0 });
  });

  it("accepts only an exact version match in the MVP", () => {
    expect(isSupportedProtocolVersion("0.1.0")).toBe(true);
    expect(isSupportedProtocolVersion("0.1.1")).toBe(false);
    expect(isSupportedProtocolVersion("1.0.0")).toBe(false);
  });
});
