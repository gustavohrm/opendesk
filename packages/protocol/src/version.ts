export const PROTOCOL_VERSION = "0.1.0";

const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)$/;

export interface ProtocolSemver {
  major: number;
  minor: number;
  patch: number;
}

const parseProtocolSemver = (version: string): ProtocolSemver => {
  const match = VERSION_PATTERN.exec(version);

  if (match === null) {
    throw new Error(`Invalid protocol version format: ${version}`);
  }

  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
    patch: Number.parseInt(match[3], 10),
  };
};

export const PROTOCOL_SEMVER = parseProtocolSemver(PROTOCOL_VERSION);

export const isSupportedProtocolVersion = (version: string): boolean => version === PROTOCOL_VERSION;
