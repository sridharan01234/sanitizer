export interface SanitizeOptions {
  /**
   * If true, sensitive values are replaced with a deterministic hash.
   * Format: <redacted:type:hash:sha256>
   */
  hash?: boolean;

  /**
   * If true, generates a metadata report with counts and examples.
   */
  report?: boolean;

  /**
   * Maximum line length before truncation.
   * Default: 1000
   */
  maxLineLength?: number;

  /**
   * If true, compresses consecutive identical lines.
   * Default: true
   */
  compressRepeats?: boolean;

  /**
   * If true, truncates long stack traces.
   * Default: true
   */
  truncateStackTraces?: boolean;

  /**
   * If true, redacts file paths.
   * Default: false
   */
  redactPaths?: boolean;
}

export interface SanitizationCounts {
  emails: number;
  ips: number;
  paths: number;
  uuids: number;
  secrets: number;
  auth_headers: number;
  urls_query: number;
  json_values: number;
  [key: string]: number;
}

export interface SanitizationExample {
  redacted: string;
  original?: string; // Only if safe/hashed, or maybe omitted for privacy
}

export interface Metadata {
  enabled: boolean;
  counts: SanitizationCounts;
  examples: Record<string, SanitizationExample[]>;
}

export interface SanitizeResult {
  sanitized: string;
  metadata?: Metadata;
}
