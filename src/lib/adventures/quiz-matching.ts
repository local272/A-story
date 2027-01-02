/**
 * Pure near-match & progressive-hint helpers for Chapter 4 (Story Quiz).
 */

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "of",
  "to",
  "in",
  "on",
  "at",
  "for",
  "with",
  "is",
  "was",
  "it",
  "my",
  "our",
  "we",
  "you",
  "i",
]);

export function normalizeQuizText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function significantTokens(normalized: string): string[] {
  return normalized
    .split(" ")
    .filter((token) => token.length > 0 && !STOP_WORDS.has(token));
}

function isCloseToSingleTarget(submittedNorm: string, targetNorm: string): boolean {
  if (!submittedNorm || !targetNorm) return false;
  if (submittedNorm === targetNorm) return true;

  const maxLen = Math.max(submittedNorm.length, targetNorm.length);
  const dist = editDistance(submittedNorm, targetNorm);
  if (maxLen >= 4 && maxLen <= 6 && dist <= 1) return true;
  if (maxLen >= 7 && dist <= 2) return true;

  const subTokens = significantTokens(submittedNorm);
  const tgtTokens = significantTokens(targetNorm);
  if (subTokens.length === 0 || tgtTokens.length === 0) return false;

  let matched = 0;
  for (const tgt of tgtTokens) {
    const hit = subTokens.some((sub) => {
      if (sub === tgt) return true;
      const len = Math.max(sub.length, tgt.length);
      const d = editDistance(sub, tgt);
      return (len >= 4 && len <= 6 && d <= 1) || (len >= 7 && d <= 2);
    });
    if (hit) matched += 1;
  }

  const coverage = matched / tgtTokens.length;
  const precision = matched / subTokens.length;
  return coverage >= 0.72 && precision >= 0.6;
}

export function isNearMatchAnswer(
  submitted: string,
  target: string,
  acceptedAliases?: string[],
): boolean {
  const submittedNorm = normalizeQuizText(submitted);
  if (!submittedNorm) return false;

  const candidates = [target, ...(acceptedAliases ?? [])]
    .map((c) => normalizeQuizText(c))
    .filter(Boolean);

  return candidates.some((candidate) =>
    isCloseToSingleTarget(submittedNorm, candidate),
  );
}

export function getQuizAttemptHint(
  attemptNumber: number,
  targetLabel: string,
  customHint?: string,
): string {
  const cleanTarget = targetLabel.trim();
  const words = cleanTarget.split(/\s+/).filter(Boolean);
  const firstChar = cleanTarget.charAt(0).toUpperCase();
  const lastChar = cleanTarget.charAt(cleanTarget.length - 1);

  if (attemptNumber <= 1) {
    return "Not quite that one — take another unhurried look.";
  }
  if (attemptNumber === 2) {
    if (customHint) return `Clue: ${customHint}`;
    return words.length > 1
      ? `Clue: Think of a ${words.length}-word memory.`
      : `Clue: It begins with the letter "${firstChar}".`;
  }
  if (attemptNumber === 3) {
    return words.length > 1
      ? `Guidance: ${words.length} words, starting with "${firstChar}…".`
      : `Guidance: Starts with "${firstChar}" and has ${cleanTarget.length} characters.`;
  }
  return cleanTarget.length >= 3
    ? `Final hint: Begins with "${firstChar}" and ends with "${lastChar}" (${cleanTarget.length} characters). One try left before moving on.`
    : `Final hint: Look closely at "${firstChar}…". One try left before moving on.`;
}
