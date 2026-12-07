import type { PolicyCandidate } from '@/shared/messages/message-types';

// ---------------------------------------------------------------------------
// Discovery engine
//
// Pure, testable functions for scanning page anchors and producing
// policy-document candidates. Confidence is a heuristic score from 0-100
// based on link text, URL pattern and surrounding context. It is
// deliberately NOT a statistical probability.
// ---------------------------------------------------------------------------

const PRIVACY_KEYWORDS = [
  'privacy',
  'cookie',
  'data protection',
  'personal data',
  'privacy notice',
  'privacy statement',
];

const TERMS_KEYWORDS = [
  'terms',
  'conditions',
  'terms of service',
  'terms and conditions',
  'terms of use',
  'tos',
  'user agreement',
];

// Any word that indicates a policy/legal document.
const POLICY_KEYWORDS = [
  ...PRIVACY_KEYWORDS,
  ...TERMS_KEYWORDS,
  'policy',
  'legal',
];

// Link text that clearly indicates a non-policy destination. These are always
// excluded regardless of surrounding context.
const EXCLUDE_KEYWORDS = [
  'login',
  'log in',
  'sign in',
  'signout',
  'log out',
  'sign up',
  'signup',
  'register',
  'my account',
  'account',
  'settings',
  'cart',
  'checkout',
  'help',
  'support',
  'contact',
  'about',
  'careers',
  'press',
  'sitemap',
  'feed',
  'rss',
  'xml',
];

// Exact policy phrases that strongly indicate a policy document when they
// appear in link text. Each phrase is explicitly typed as privacy or terms.
const EXACT_POLICY_PHRASES: Array<{ phrase: string; type: 'terms' | 'privacy' }> = [
  { phrase: 'privacy policy', type: 'privacy' },
  { phrase: 'terms of service', type: 'terms' },
  { phrase: 'terms and conditions', type: 'terms' },
  { phrase: 'cookie policy', type: 'privacy' },
  { phrase: 'privacy notice', type: 'privacy' },
  { phrase: 'privacy statement', type: 'privacy' },
  { phrase: 'terms of use', type: 'terms' },
  { phrase: 'data protection notice', type: 'privacy' },
];

// Clean, short URL paths that are typical of policy documents.
const CLEAN_POLICY_PATHS = [
  '/privacy',
  '/terms',
  '/policy',
  '/legal',
  '/cookies',
  '/cookie',
  '/privacy-policy',
  '/terms-of-service',
  '/terms-and-conditions',
];

// URL path segments that clearly indicate a non-policy route, even if they
// contain a policy keyword. Links under these paths should not earn
// URL-based policy evidence.
const NON_POLICY_URL_SEGMENTS = [
  '/search/',
  '/support/',
  '/help/',
  '/about/',
  '/blog/',
  '/news/',
  '/jobs/',
  '/careers/',
  '/press/',
  '/developer/',
  '/api/',
  '/docs/',
];

function isNonPolicyUrlPath(pathname: string): boolean {
  return NON_POLICY_URL_SEGMENTS.some((segment) => pathname.startsWith(segment));
}

interface LinkInfo {
  element: HTMLElement;
  text: string;
  url: string;
  pathname: string;
  title: string;
  context: string;
  isExternal: boolean;
}

/**
 * Normalize anchor text for policy comparison without mutating the original.
 *
 * Steps:
 *   1. NFKC Unicode normalization
 *   2. Non-breaking and unusual whitespace → ordinary space
 *   3. Collapse repeated whitespace
 *   4. Trim leading/trailing whitespace
 *   5. Lowercase for case-insensitive comparisons
 *
 * The original text is preserved separately for display purposes.
 */
function normalizePolicyText(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[\u00A0\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname.replace(/\/+$/, '')}${u.search}`;
  } catch {
    return url;
  }
}

/**
 * Extract bounded local context around an anchor.
 *
 * Only the immediate parent element's text is collected (bounded to 200
 * characters), avoiding collection of entire footers or large parent
 * containers. Context is supporting evidence only and never independently
 * qualifies a candidate.
 */
function getContext(element: HTMLElement): string {
  const parts: string[] = [];

  const parent = element.parentElement;
  if (parent && parent.tagName !== 'BODY') {
    const parentText = parent.textContent?.trim() || '';
    // Compare normalized forms so a link never counts its own label as context.
    if (
      parentText &&
      normalizePolicyText(parentText) !==
        normalizePolicyText(element.textContent || '')
    ) {
      parts.push(parentText.slice(0, 200));
    }
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 300);
}

function isInFooter(element: Element): boolean {
  let current: Element | null = element;
  while (current) {
    if (current.tagName === 'FOOTER') return true;
    if (current.getAttribute('role') === 'contentinfo') return true;
    const className = (current.getAttribute('class') || '').toLowerCase();
    if (/footer|site-footer|footer-nav/.test(className)) return true;
    current = current.parentElement;
  }
  return false;
}

function buildLinkInfo(
  anchor: HTMLAnchorElement,
  pageHostname: string
): LinkInfo {
  const text = (anchor.textContent || '').trim();
  const url = anchor.href || '';
  let pathname = '';
  let isExternal = false;
  try {
    const u = new URL(url);
    pathname = u.pathname.toLowerCase();
    isExternal = u.hostname !== pageHostname;
  } catch {
    // Ignore malformed URLs.
  }
  return {
    element: anchor,
    text,
    url,
    pathname,
    title: (anchor.getAttribute('title') || '').trim(),
    context: getContext(anchor),
    isExternal,
  }
}

function isExcludedText(text: string): boolean {
  const normalized = normalizePolicyText(text);
  if (!normalized) return true;
  return EXCLUDE_KEYWORDS.some((kw) => normalized.includes(kw));
}

function hasTextPolicyIndicator(text: string): boolean {
  const normalized = normalizePolicyText(text);
  return POLICY_KEYWORDS.some((kw) => normalized.includes(kw));
}

function hasUrlPolicyIndicator(pathname: string): boolean {
  return POLICY_KEYWORDS.some((kw) => pathname.includes(kw));
}

/**
 * A link qualifies as a candidate only if it has direct evidence in its text
 * or URL. Footer location and surrounding context are supporting signals only
 * and cannot qualify a link on their own.
 */
function qualifiesAsCandidate(link: LinkInfo): boolean {
  if (!link.text) return false;
  if (isExcludedText(link.text)) return false;
  return hasTextPolicyIndicator(link.text) || hasUrlPolicyIndicator(link.pathname);
}

function scoreTextPolicy(
  text: string,
  targetType: 'terms' | 'privacy'
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  const normalized = normalizePolicyText(text);
  const keywords =
    targetType === 'privacy' ? PRIVACY_KEYWORDS : TERMS_KEYWORDS;

  // Exact phrase matches are the strongest signal.
  for (const { phrase, type: phraseType } of EXACT_POLICY_PHRASES) {
    const phraseLower = phrase.toLowerCase();
    if (normalized.includes(phraseLower) && phraseType === targetType) {
      score += 40;
      reasons.push(`Link text matches "${phrase}"`);
    }
  }

  // Single keyword matches add smaller amounts.
  for (const kw of keywords) {
    if (normalized.includes(kw)) {
      score += 12;
      reasons.push(`Link text contains "${kw}"`);
    }
  }

  return { score: Math.min(score, 60), reasons };
}

function scoreUrlPolicy(
  pathname: string,
  targetType: 'terms' | 'privacy'
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  const keywords =
    targetType === 'privacy' ? PRIVACY_KEYWORDS : TERMS_KEYWORDS;

  // Generic non-policy routes (e.g. /search/terms) should not earn URL
  // evidence merely because they contain a policy keyword.
  if (isNonPolicyUrlPath(pathname)) {
    return { score: 0, reasons: [] };
  }

  // Clean, short policy paths are strong signals.
  for (const cleanPath of CLEAN_POLICY_PATHS) {
    const cleanPathLower = cleanPath.toLowerCase();
    const isPrivacyPath =
      cleanPathLower.includes('privacy') || cleanPathLower.includes('cookie');
    const isTermsPath =
      cleanPathLower.includes('terms') || cleanPathLower.includes('legal');

    if (pathname === cleanPathLower ||
        pathname === `${cleanPathLower}/`) {
      if ((targetType === 'privacy' && isPrivacyPath) ||
          (targetType === 'terms' && isTermsPath)) {
        score += 25;
        reasons.push(`URL path is a clean policy route ("${cleanPath}")`);
      }
    }
  }

  // Path contains policy keywords.
  for (const kw of keywords) {
    if (pathname.includes(kw)) {
      score += 12;
      reasons.push(`URL path contains "${kw}"`);
    }
  }

  return { score: Math.min(score, 30), reasons };
}

// Awarded when the whole link label is the policy type and the URL agrees.
const EXACT_LABEL_SCORE = 20;

/**
 * Short labels such as "Privacy" or "Terms" count as stronger evidence only
 * when they are the entire link text AND the URL path contains the same word.
 */
function scoreExactLabel(
  link: LinkInfo,
  targetType: 'terms' | 'privacy'
): { score: number; reasons: string[] } {
  // A bare label only earns a bonus when the URL path is a credible policy
  // route, not a generic search/support/about route that happens to contain
  // the keyword.
  if (isNonPolicyUrlPath(link.pathname)) {
    return { score: 0, reasons: [] };
  }
  if (
    normalizePolicyText(link.text) === targetType &&
    link.pathname.includes(targetType)
  ) {
    return {
      score: EXACT_LABEL_SCORE,
      reasons: [`Link label is exactly "${targetType}" and the URL agrees`],
    };
  }
  return { score: 0, reasons: [] };
}

function scoreContextPolicy(
  context: string,
  targetType: 'terms' | 'privacy'
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  const normalized = normalizePolicyText(context);
  const keywords =
    targetType === 'privacy' ? PRIVACY_KEYWORDS : TERMS_KEYWORDS;

  const matches = keywords.filter((kw) => normalized.includes(kw));
  if (matches.length > 0) {
    score += 8;
    reasons.push(
      `Surrounding context mentions ${targetType}`
    );
  }

  return { score: Math.min(score, 10), reasons };
}

function scoreLinkForType(
  link: LinkInfo,
  targetType: 'terms' | 'privacy'
): { score: number; reasons: string[] } {
  const textResult = scoreTextPolicy(link.text, targetType);
  const urlResult = scoreUrlPolicy(link.pathname, targetType);
  const contextResult = scoreContextPolicy(link.context, targetType);
  const labelResult = scoreExactLabel(link, targetType);

  const reasons: string[] = [];
  const isFooter = isInFooter(link.element);
  let footerScore = 0;
  if (isFooter && (textResult.score > 0 || urlResult.score > 0)) {
    footerScore = 5;
    reasons.push('Link appears in page footer');
  }

  const totalScore = Math.min(
    100,
    textResult.score +
      labelResult.score +
      urlResult.score +
      contextResult.score +
      footerScore
  );

  return {
    score: totalScore,
    reasons: [
      ...reasons,
      ...textResult.reasons,
      ...labelResult.reasons,
      ...urlResult.reasons,
      ...contextResult.reasons,
    ],
  };
}

function classify(link: LinkInfo): 'terms' | 'privacy' {
  const termsResult = scoreLinkForType(link, 'terms');
  const privacyResult = scoreLinkForType(link, 'privacy');

  if (privacyResult.score > termsResult.score) return 'privacy';
  if (termsResult.score > privacyResult.score) return 'terms';

  // Tiebreak: if both scores are equal and non-zero, prefer terms (more
  // conservative). If both are zero, default to terms.
  return 'terms';
}

function scoreLink(link: LinkInfo): {
  confidence: number;
  explanation: string;
  type: 'terms' | 'privacy';
} {
  const termsResult = scoreLinkForType(link, 'terms');
  const privacyResult = scoreLinkForType(link, 'privacy');

  let classifiedType: 'terms' | 'privacy';
  let result: { score: number; reasons: string[] };

  if (privacyResult.score > termsResult.score) {
    classifiedType = 'privacy';
    result = privacyResult;
  } else {
    classifiedType = 'terms';
    result = termsResult;
  }

  const confidence = Math.min(100, result.score);
  const explanation =
    result.reasons.length > 0 ? result.reasons.join('; ') : 'No policy indicators detected';

  return { confidence, explanation, type: classifiedType };
}

const MIN_CONFIDENCE_FOR_CANDIDATE = 30;

/**
 * Discovers policy candidates from an array of anchor elements.
 *
 * A link must have direct policy evidence in its text or URL to qualify.
 * Context and footer location are supporting signals only. Candidates below
 * the minimum confidence threshold are excluded.
 *
 * @param anchors - Anchor elements from the current page.
 * @param pageHostname - The hostname of the current page, used to determine
 *   whether a link is external. Required so the engine has no browser global
 *   dependency and can be unit-tested in Node.
 */
export function discoverPolicies(
  anchors: HTMLAnchorElement[],
  pageHostname: string
): PolicyCandidate[] {
  const byUrl = new Map<string, PolicyCandidate>();

  for (const anchor of anchors) {
    const link = buildLinkInfo(anchor, pageHostname);

    if (!qualifiesAsCandidate(link)) continue;

    const { confidence, explanation, type } = scoreLink(link);
    if (confidence < MIN_CONFIDENCE_FOR_CANDIDATE) continue;

    const candidate: PolicyCandidate = {
      type,
      url: link.url,
      text: link.text,
      confidence,
      explanation,
      isExternal: link.isExternal,
    };

    const key = normalizeUrl(link.url);
    const existing = byUrl.get(key);
    if (!existing || confidence > existing.confidence) {
      byUrl.set(key, candidate);
    }
  }

  return Array.from(byUrl.values()).sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    if (a.type !== b.type) return a.type === 'privacy' ? -1 : 1;
    return a.text.localeCompare(b.text);
  });
}

// Export for testing.
export {
  buildLinkInfo,
  scoreLink,
  classify,
  qualifiesAsCandidate,
  normalizePolicyText,
  MIN_CONFIDENCE_FOR_CANDIDATE,
  PRIVACY_KEYWORDS,
  TERMS_KEYWORDS,
  POLICY_KEYWORDS,
  EXCLUDE_KEYWORDS,
  EXACT_POLICY_PHRASES,
  CLEAN_POLICY_PATHS,
  type LinkInfo,
};
