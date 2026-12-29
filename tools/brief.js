// Test output cut down to failures and totals: node --test --test-reporter=./tools/brief.js
export default async function* brief(events) {
  let passed = 0, failed = 0;
  for await (const { type, data } of events) {
    if (type === "test:pass" && data.details?.type !== "suite") passed++;
    if (type !== "test:fail" || data.details?.error?.failureType === "subtestsFailed") continue;
    const { error } = data.details, cause = error?.cause ?? error;
    failed++;
    yield `FAIL ${data.name}\n  ${data.file}:${data.line}\n  ${String(cause?.stack ?? cause).split("\n").slice(0, 25).join("\n  ")}\n`;
  }
  yield `${passed} passed, ${failed} failed\n`;
}
