const IDENTIFIER_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const SESSION_CODE_PATTERN = /^[0-9]{6}$/;

const isDotSegmentIdentifier = (value: string): boolean => value === "." || value === "..";

const isValidIdentifier = (value: string): boolean => IDENTIFIER_PATTERN.test(value) && !isDotSegmentIdentifier(value);

export const isValidSessionId = (value: string): boolean => isValidIdentifier(value);

export const isValidHostId = (value: string): boolean => isValidIdentifier(value);

export const isValidViewerId = (value: string): boolean => isValidIdentifier(value);

export const isValidActorId = (value: string): boolean => isValidIdentifier(value);

export const isValidSessionCode = (value: string): boolean => SESSION_CODE_PATTERN.test(value);
