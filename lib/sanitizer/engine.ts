import { createHash } from 'crypto';
import { SanitizeOptions, SanitizeResult, Metadata, SanitizationCounts, SanitizationExample } from './types';

const DEFAULT_OPTIONS: SanitizeOptions = {
  hash: false,
  report: false,
  maxLineLength: 1000,
  compressRepeats: true,
  truncateStackTraces: true,
};

// Regex Patterns
const PATTERNS = {
  email: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g,
  ipv4: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  // Simplified IPv6 - looks for at least 2 colons and hex groups
  ipv6: /\b([0-9a-fA-F]{1,4}:){2,}[0-9a-fA-F]{1,4}\b/g,
  uuid: /\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}\b/g,
  // Absolute paths (Unix and Windows) - Heuristic
  pathUnix: /(?:\/[a-zA-Z0-9._-]+)+\/[a-zA-Z0-9._-]+/g,
  pathWin: /[a-zA-Z]:\\[a-zA-Z0-9._-]+\\[a-zA-Z0-9._\\]+/g,
  // Auth Headers
  authBearer: /(Authorization:\s*Bearer\s+)([a-zA-Z0-9._-]+)/gi,
  authBasic: /(Authorization:\s*Basic\s+)([a-zA-Z0-9+/=]+)/gi,
  // URL Query
  urlQuery: /(https?:\/\/[^\s?]+)(\?[^\s]*)/g,
  // Long Hex/Secrets (32+ chars)
  longHex: /\b[a-fA-F0-9]{32,}\b/g,
  // Long Base64-like (40+ chars) - careful not to match normal text too aggressively
  longBase64: /\b[a-zA-Z0-9+/]{40,}={0,2}\b/g,
};

export function sanitize(content: string, options: SanitizeOptions = {}): SanitizeResult {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const counts: SanitizationCounts = {
    emails: 0,
    ips: 0,
    paths: 0,
    uuids: 0,
    secrets: 0,
    auth_headers: 0,
    urls_query: 0,
    json_values: 0,
  };
  const examples: Record<string, SanitizationExample[]> = {};

  const addExample = (category: string, original: string, redacted: string) => {
    if (!opts.report) return;
    if (!examples[category]) examples[category] = [];
    if (examples[category].length < 5) {
      examples[category].push({ redacted }); // Not storing original for safety in this implementation
    }
  };

  const hashValue = (val: string): string => {
    return createHash('sha256').update(val).digest('hex').substring(0, 12); // Short hash for readability
  };

  const replace = (text: string, pattern: RegExp, category: string, placeholderPrefix: string, groupIndex = 0) => {
    return text.replace(pattern, (match, ...args) => {
      const value = groupIndex === 0 ? match : args[groupIndex - 1];
      // If using groups, we might need to reconstruct the string
      // e.g. for Auth header: "Authorization: Bearer " + redacted
      
      counts[category] = (counts[category] || 0) + 1;
      
      let replacement = `<redacted:${placeholderPrefix}>`;
      if (opts.hash) {
        replacement = `<redacted:${placeholderPrefix}:hash:${hashValue(value)}>`;
      }
      
      addExample(category, value, replacement);

      if (groupIndex === 0) {
        return replacement;
      } else {
        // Reconstruct for groups (assumes 2 groups usually: prefix + secret)
        // This is a bit specific to the regex structure.
        // For Auth: group 1 is "Authorization: Bearer ", group 2 is token.
        // We return group 1 + replacement.
        return args[0] + replacement;
      }
    });
  };

  const lines = content.split('\n');
  const processedLines: string[] = [];
  
  let repeatCount = 0;
  let lastLine: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // 1. Truncate long lines (before redaction to save processing, or after? Requirements say "Ensure truncation happens after redaction")
    // Wait, "Ensure truncation happens after redaction". Okay.
    
    // 2. Redactions
    
    // Emails
    line = replace(line, PATTERNS.email, 'emails', 'email');
    
    // IPs
    line = replace(line, PATTERNS.ipv4, 'ips', 'ip');
    line = replace(line, PATTERNS.ipv6, 'ips', 'ip');
    
    // UUIDs
    line = replace(line, PATTERNS.uuid, 'uuids', 'uuid');
    
    // Auth Headers
    line = replace(line, PATTERNS.authBearer, 'auth_headers', 'secret', 2);
    line = replace(line, PATTERNS.authBasic, 'auth_headers', 'secret', 2);
    
    // URL Query
    // For URL query, regex has 2 groups: base + query. We want to keep base and redact query.
    line = line.replace(PATTERNS.urlQuery, (match, base, query) => {
      counts.urls_query++;
      let replacement = `<redacted:query>`;
      if (opts.hash) {
        replacement = `<redacted:query:hash:${hashValue(query)}>`;
      }
      addExample('urls_query', query, replacement);
      return base + '?' + replacement;
    });

    // Paths (Heuristic - be careful)
    if (opts.redactPaths) {
      line = replace(line, PATTERNS.pathUnix, 'paths', 'path');
      line = replace(line, PATTERNS.pathWin, 'paths', 'path');
    }
    
    // Secrets (Hex/Base64)
    line = replace(line, PATTERNS.longHex, 'secrets', 'secret');
    // line = replace(line, PATTERNS.longBase64, 'secrets', 'secret'); // Can be risky

    // 3. Truncate line length
    if (opts.maxLineLength && line.length > opts.maxLineLength) {
      line = line.substring(0, opts.maxLineLength) + '... [truncated]';
    }

    // 4. Stack Trace Truncation
    // This needs context of multiple lines.
    // If we do line-by-line, we need to detect start/end of stack trace.
    // Simple approach: If line looks like stack frame (starts with "    at "), mark it.
    // If we have > 3 frames, start buffering/skipping until non-stack line?
    // This complicates the simple loop.
    // Let's handle stack traces in a second pass or statefully.
    
    // 5. Compress Repeats
    if (opts.compressRepeats) {
      if (line === lastLine) {
        repeatCount++;
      } else {
        if (lastLine !== null) {
          if (repeatCount > 0) {
            processedLines.push(`${lastLine} (repeated ${repeatCount + 1} times)`);
          } else {
            processedLines.push(lastLine);
          }
        }
        lastLine = line;
        repeatCount = 0;
      }
    } else {
      processedLines.push(line);
    }
  }
  
  // Flush repeats
  if (opts.compressRepeats && lastLine !== null) {
    if (repeatCount > 0) {
      processedLines.push(`${lastLine} (repeated ${repeatCount + 1} times)`);
    } else {
      processedLines.push(lastLine);
    }
  }

  // Handle Stack Traces (Post-processing or integrated?)
  // Integrated is better for performance.
  // Let's refine the loop for stack traces.
  // If we see "    at ", it's a stack frame.
  // We keep first 3, then skip until last 1?
  // "Keep the first 3 frames and the last 1 frame."
  // This implies we need to know when the stack trace ends to keep the last one.
  // So we might need to buffer stack frames.

  // Let's do a post-process for stack traces on `processedLines`?
  // Or just implement a smarter loop.
  
  // Re-implementing loop with stack trace support would be:
  // Buffer stack frames. When non-stack line is found, flush buffer (truncated).
  
  const finalLines: string[] = [];
  let stackBuffer: string[] = [];
  
  const flushStack = () => {
    if (stackBuffer.length === 0) return;
    
    if (opts.truncateStackTraces && stackBuffer.length > 4) {
      // Keep first 3
      finalLines.push(...stackBuffer.slice(0, 3));
      // Placeholder
      finalLines.push(`... [stack trace truncated, ${stackBuffer.length - 4} frames omitted]`);
      // Keep last 1
      finalLines.push(stackBuffer[stackBuffer.length - 1]);
    } else {
      finalLines.push(...stackBuffer);
    }
    stackBuffer = [];
  };

  const isStackFrame = (l: string) => /^\s+at\s/.test(l); // Simple check for Node.js

  // We need to run this logic on the *processed* lines (after redaction/truncation)
  // But wait, if we compressed repeats, we might have lost the stack structure?
  // Usually stack frames are unique (line numbers), so they won't be compressed.
  // If they are identical (recursion), they might be compressed.
  // If compressed, `isStackFrame` might fail on "... (repeated ...)"
  
  for (const line of processedLines) {
    if (isStackFrame(line)) {
      stackBuffer.push(line);
    } else {
      flushStack();
      finalLines.push(line);
    }
  }
  flushStack();

  return {
    sanitized: finalLines.join('\n'),
    metadata: opts.report ? {
      enabled: true,
      counts,
      examples
    } : undefined
  };
}
