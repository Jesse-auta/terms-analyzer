import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  discoverPolicies,
  scoreLink,
  classify,
  buildLinkInfo,
  qualifiesAsCandidate,
  normalizePolicyText,
  MIN_CONFIDENCE_FOR_CANDIDATE,
} from './discovery-engine.ts';

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function makeAnchor(text: string, href: string): HTMLAnchorElement {
  return {
    textContent: text,
    href,
    getAttribute: () => null,
    parentElement: null,
  } as unknown as HTMLAnchorElement;
}

function makeAnchorWithParent(
  text: string,
  href: string,
  parentText: string
): HTMLAnchorElement {
  const parent = {
    textContent: parentText,
    getAttribute: () => null,
    parentElement: null,
  } as unknown as HTMLElement;
  return {
    textContent: text,
    href,
    getAttribute: () => null,
    parentElement: parent,
  } as unknown as HTMLAnchorElement;
}

// Hostname used in unit tests. Only affects the isExternal flag, which does
// not influence qualification or scoring.
const pageHostname = 'github.com';

function assertCandidate(
  candidates: Array<{ type: string; url: string; text: string; confidence: number }>,
  expectedType: 'terms' | 'privacy',
  expectedUrl: string,
  expectedText: string,
  minConfidence: number
): void {
  const found = candidates.find((c) => c.url === expectedUrl);
  assert.ok(found, `Expected candidate with URL "${expectedUrl}" not found`);
  assert.strictEqual(found!.type, expectedType);
  assert.strictEqual(found!.text, expectedText);
  assert.ok(
    found!.confidence >= minConfidence,
    `Expected confidence >= ${minConfidence}, got ${found!.confidence}`
  );
}

function assertNoCandidate(
  candidates: Array<{ url: string }>,
  url: string
): void {
  const found = candidates.find((c) => c.url === url);
  assert.ok(!found, `Expected no candidate with URL "${url}"`);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('GitHub Privacy Statement', () => {
  it('classifies as privacy with high confidence', () => {
    const anchor = makeAnchor(
      'Privacy Statement',
      'https://github.com/site/privacy'
    );
    const link = buildLinkInfo(anchor, pageHostname);
    const result = scoreLink(link);
    assert.strictEqual(result.type, 'privacy');
    assert.ok(result.confidence >= 60, `Expected confidence >= 60, got ${result.confidence}`);
  });
});

describe('GitHub Terms of Service', () => {
  it('classifies as terms with high confidence', () => {
    const anchor = makeAnchor(
      'Terms of Service',
      'https://github.com/site/terms'
    );
    const link = buildLinkInfo(anchor, pageHostname);
    const result = scoreLink(link);
    assert.strictEqual(result.type, 'terms');
    assert.ok(result.confidence >= 60, `Expected confidence >= 60, got ${result.confidence}`);
  });
});

describe('GitHub Community link', () => {
  it('is excluded (no policy evidence)', () => {
    const anchor = makeAnchor('Community', 'https://github.com/community');
    const link = buildLinkInfo(anchor, pageHostname);
    assert.strictEqual(qualifiesAsCandidate(link), false);
  });
});

describe('GitHub Docs link', () => {
  it('is excluded (no policy evidence)', () => {
    const anchor = makeAnchor('Docs', 'https://docs.github.com');
    const link = buildLinkInfo(anchor, pageHostname);
    assert.strictEqual(qualifiesAsCandidate(link), false);
  });
});

describe('GitHub Security link', () => {
  it('is excluded (no policy evidence)', () => {
    const anchor = makeAnchor('Security', 'https://github.com/security');
    const link = buildLinkInfo(anchor, pageHostname);
    assert.strictEqual(qualifiesAsCandidate(link), false);
  });
});

describe('GitHub Status link', () => {
  it('is excluded (no policy evidence)', () => {
    const anchor = makeAnchor('Status', 'https://www.githubstatus.com');
    const link = buildLinkInfo(anchor, pageHostname);
    assert.strictEqual(qualifiesAsCandidate(link), false);
  });
});

describe('Legitimate policy link with unusual wording', () => {
  it('qualifies as privacy with medium-high confidence', () => {
    const anchor = makeAnchor(
      'Data Protection Notice',
      'https://example.com/legal/data-protection'
    );
    const link = buildLinkInfo(anchor, pageHostname);
    assert.strictEqual(qualifiesAsCandidate(link), true);
    const result = scoreLink(link);
    assert.strictEqual(result.type, 'privacy');
    assert.ok(
      result.confidence >= MIN_CONFIDENCE_FOR_CANDIDATE,
      `Expected confidence >= ${MIN_CONFIDENCE_FOR_CANDIDATE}, got ${result.confidence}`
    );
  });
});

describe('Generic footer link without policy evidence', () => {
  it('is excluded even when in footer context', () => {
    const anchor = makeAnchorWithParent(
      'About Us',
      'https://example.com/about',
      'Privacy Policy Terms of Service About Us Careers'
    );
    const link = buildLinkInfo(anchor, pageHostname);
    assert.strictEqual(qualifiesAsCandidate(link), false);
  });
});

describe('Full discovery pipeline', () => {
  it('returns GitHub privacy and terms, excludes unrelated footer links', () => {
    const anchors = [
      makeAnchor('Privacy Statement', 'https://github.com/site/privacy'),
      makeAnchor('Terms of Service', 'https://github.com/site/terms'),
      makeAnchor('Community', 'https://github.com/community'),
      makeAnchor('Docs', 'https://docs.github.com'),
      makeAnchor('Security', 'https://github.com/security'),
      makeAnchor('Status', 'https://www.githubstatus.com'),
    ];

    const candidates = discoverPolicies(anchors, pageHostname);

    assertCandidate(candidates, 'privacy', 'https://github.com/site/privacy', 'Privacy Statement', 60);
    assertCandidate(candidates, 'terms', 'https://github.com/site/terms', 'Terms of Service', 60);
    assertNoCandidate(candidates, 'https://github.com/community');
    assertNoCandidate(candidates, 'https://docs.github.com');
    assertNoCandidate(candidates, 'https://github.com/security');
    assertNoCandidate(candidates, 'https://www.githubstatus.com');
    assert.strictEqual(candidates.length, 2);
  });

  it('excludes candidates below minimum confidence threshold', () => {
    const anchors = [
      makeAnchor('info', 'https://example.com/legal-info'),
    ];
    const candidates = discoverPolicies(anchors, pageHostname);
    assert.strictEqual(candidates.length, 0);
  });
});

describe('Confidence bands are documented and consistent', () => {
  it('minimum confidence threshold is 30', () => {
    assert.strictEqual(MIN_CONFIDENCE_FOR_CANDIDATE, 30);
  });
});

describe('Regression: realistic GitHub browser DOM metadata', () => {
  it('Privacy Statement scores high despite footer context containing both privacy and terms keywords', () => {
    const anchor = makeAnchorWithParent(
      'Privacy Statement',
      'https://github.com/site/privacy',
      'Privacy Statement Terms of Service About Help Status Security Cookies Copyright 2026 GitHub, Inc.'
    );
    const link = buildLinkInfo(anchor, pageHostname);

    assert.strictEqual(qualifiesAsCandidate(link), true);
    assert.strictEqual(scoreLink(link).type, 'privacy');

    const result = scoreLink(link);
    assert.ok(
      result.confidence >= 60,
      `Expected confidence >= 60, got ${result.confidence}`
    );

    assert.ok(
      !result.explanation.includes('terms terms'),
      `Explanation should not contain duplicate wording: "${result.explanation}"`
    );
  });

  it('Terms of Service scores high despite footer context containing both privacy and terms keywords', () => {
    const anchor = makeAnchorWithParent(
      'Terms of Service',
      'https://github.com/site/terms',
      'Privacy Statement Terms of Service About Help Status Security Cookies Copyright 2026 GitHub, Inc.'
    );
    const link = buildLinkInfo(anchor, pageHostname);

    assert.strictEqual(qualifiesAsCandidate(link), true);
    assert.strictEqual(scoreLink(link).type, 'terms');

    const result = scoreLink(link);
    assert.ok(
      result.confidence >= 60,
      `Expected confidence >= 60, got ${result.confidence}`
    );

    assert.ok(
      !result.explanation.includes('terms terms'),
      `Explanation should not contain duplicate wording: "${result.explanation}"`
    );
  });

  it('link text with irregular whitespace still matches exact phrase', () => {
    const anchor = makeAnchorWithParent(
      'Privacy  Statement', // double space
      'https://github.com/site/privacy',
      'Terms of Service About Help'
    );
    const link = buildLinkInfo(anchor, pageHostname);

    assert.strictEqual(qualifiesAsCandidate(link), true);
    assert.strictEqual(scoreLink(link).type, 'privacy');

    const result = scoreLink(link);
    assert.ok(
      result.confidence >= 60,
      `Expected confidence >= 60, got ${result.confidence}`
    );
  });
});

describe('normalizePolicyText', () => {
  it('collapses ordinary repeated spaces', () => {
    assert.strictEqual(
      normalizePolicyText('Privacy   Statement'),
      'privacy statement'
    );
  });

  it('converts non-breaking spaces to ordinary spaces', () => {
    assert.strictEqual(
      normalizePolicyText('Privacy\u00A0Statement'),
      'privacy statement'
    );
  });

  it('normalizes Unicode whitespace (ideographic space)', () => {
    assert.strictEqual(
      normalizePolicyText('Privacy\u3000Statement'),
      'privacy statement'
    );
  });

  it('normalizes mixed casing', () => {
    assert.strictEqual(
      normalizePolicyText('PRIVACY STATEMENT'),
      'privacy statement'
    );
    assert.strictEqual(
      normalizePolicyText('Terms Of Service'),
      'terms of service'
    );
  });

  it('trims leading and trailing whitespace', () => {
    assert.strictEqual(
      normalizePolicyText('  Privacy Statement  '),
      'privacy statement'
    );
  });

  it('applies NFKC Unicode normalization', () => {
    // Full-width Latin characters normalize to ASCII equivalents.
    assert.strictEqual(
      normalizePolicyText('Ｐｒｉｖａｃｙ Ｓｔａｔｅｍｅｎｔ'),
      'privacy statement'
    );
  });
});

describe('Consistent confidence between equivalent inputs', () => {
  it('browser-style input with NBSP matches unit-test input', () => {
    // Both inputs share the same parent context; only the space character
    // differs (NBSP vs ordinary space). Confidence should be identical.
    const parentText = 'Privacy Statement Terms of Service About Help';

    const browserAnchor = makeAnchorWithParent(
      'Privacy\u00A0Statement',
      'https://github.com/site/privacy',
      parentText
    );
    const browserLink = buildLinkInfo(browserAnchor, pageHostname);
    const browserResult = scoreLink(browserLink);

    const testAnchor = makeAnchorWithParent(
      'Privacy Statement',
      'https://github.com/site/privacy',
      parentText
    );
    const testLink = buildLinkInfo(testAnchor, pageHostname);
    const testResult = scoreLink(testLink);

    assert.strictEqual(browserResult.type, testResult.type);
    assert.strictEqual(browserResult.confidence, testResult.confidence);
  });

  it('browser-style input with irregular whitespace matches unit-test input', () => {
    // Both inputs share the same parent context; only internal whitespace
    // differs. Confidence should be identical.
    const parentText = 'Terms of Service About Help';

    const browserAnchor = makeAnchorWithParent(
      'Terms   of   Service',
      'https://github.com/site/terms',
      parentText
    );
    const browserLink = buildLinkInfo(browserAnchor, pageHostname);
    const browserResult = scoreLink(browserLink);

    const testAnchor = makeAnchorWithParent(
      'Terms of Service',
      'https://github.com/site/terms',
      parentText
    );
    const testLink = buildLinkInfo(testAnchor, pageHostname);
    const testResult = scoreLink(testLink);

    assert.strictEqual(browserResult.type, testResult.type);
    assert.strictEqual(browserResult.confidence, testResult.confidence);
  });
});

describe('Nested anchor elements', () => {
  it('scores anchor with nested span elements correctly', () => {
    // Simulates DOM where textContent includes nested element text.
    const anchor = makeAnchorWithParent(
      'Privacy Statement',
      'https://github.com/site/privacy',
      'Footer links: Privacy Statement Terms of Service About'
    );
    const link = buildLinkInfo(anchor, pageHostname);

    assert.strictEqual(qualifiesAsCandidate(link), true);
    assert.strictEqual(scoreLink(link).type, 'privacy');
    assert.ok(
      scoreLink(link).confidence >= 60,
      `Expected confidence >= 60, got ${scoreLink(link).confidence}`
    );
  });
});

describe('Large footer context', () => {
  it('does not let large footer context independently qualify a non-policy link', () => {
    const anchor = makeAnchorWithParent(
      'About Us',
      'https://example.com/about',
      'A very long footer text that goes on and on about many things including privacy policy terms of service cookies and legal notices but the actual link text is just About Us which has no policy meaning'
    );
    const link = buildLinkInfo(anchor, pageHostname);

    assert.strictEqual(qualifiesAsCandidate(link), false);
  });

  it('privacy and terms links within the same footer are both detected', () => {
    const privacyAnchor = makeAnchorWithParent(
      'Privacy Statement',
      'https://example.com/privacy',
      'Footer: Privacy Statement Terms of Service About Help Contact'
    );
    const termsAnchor = makeAnchorWithParent(
      'Terms of Service',
      'https://example.com/terms',
      'Footer: Privacy Statement Terms of Service About Help Contact'
    );

    const candidates = discoverPolicies([
      privacyAnchor as HTMLAnchorElement,
      termsAnchor as HTMLAnchorElement,
    ], pageHostname);

    assertCandidate(candidates, 'privacy', 'https://example.com/privacy', 'Privacy Statement', 60);
    assertCandidate(candidates, 'terms', 'https://example.com/terms', 'Terms of Service', 60);
    assert.strictEqual(candidates.length, 2);
  });

  it('unrelated footer links are excluded even with policy keywords nearby', () => {
    const anchors = [
      makeAnchorWithParent('About Us', 'https://example.com/about', 'Privacy Policy Terms of Service About Us'),
      makeAnchorWithParent('Contact', 'https://example.com/contact', 'Privacy Policy Terms of Service Contact'),
      makeAnchorWithParent('Careers', 'https://example.com/careers', 'Privacy Policy Terms of Service Careers'),
      makeAnchor('Privacy Policy', 'https://example.com/privacy'),
      makeAnchor('Terms of Service', 'https://example.com/terms'),
    ];

    const candidates = discoverPolicies(anchors as HTMLAnchorElement[], pageHostname);

    assert.strictEqual(candidates.length, 2);
    assertNoCandidate(candidates, 'https://example.com/about');
    assertNoCandidate(candidates, 'https://example.com/contact');
    assertNoCandidate(candidates, 'https://example.com/careers');
  });
});

describe('Regression: bare GitHub footer labels', () => {
  const base = 'https://docs.github.com/site-policy';
  const termsUrl = `${base}/github-terms/github-terms-of-service`;
  const privacyUrl = `${base}/privacy-policies/github-privacy-statement`;
  const padded = (label: string) => `\n            ${label}\n          `;

  it('detects both links when the parent only adds whitespace', () => {
    const candidates = discoverPolicies([
      makeAnchorWithParent('Terms', termsUrl, padded('Terms')),
      makeAnchorWithParent('Privacy', privacyUrl, padded('Privacy')),
    ], pageHostname);

    assert.strictEqual(candidates.length, 2);
    assertCandidate(candidates, 'terms', termsUrl, 'Terms', 44);
    assertCandidate(candidates, 'privacy', privacyUrl, 'Privacy', 44);
  });

  it('does not count whitespace inside the anchor as context', () => {
    const anchor = makeAnchorWithParent('\n  Terms\n', termsUrl, 'Terms');
    assert.strictEqual(buildLinkInfo(anchor, pageHostname).context, '');
  });

  it('gives no exact-label bonus when the URL disagrees', () => {
    const candidates = discoverPolicies([
      makeAnchor('Terms', 'https://example.com/glossary'),
      makeAnchor('Privacy', 'https://example.com/blog'),
    ], pageHostname);
    assert.strictEqual(candidates.length, 0);
  });
});

describe('URL false-positive prevention', () => {
  const searchTermsUrl = 'https://example.com/search/terms';
  const searchPrivacyUrl = 'https://example.com/search/privacy';
  const supportTermsUrl = 'https://example.com/support/terms-of-service';
  const helpPrivacyUrl = 'https://example.com/help/privacy';

  it('does not qualify a bare "Terms" label under /search/terms', () => {
    const candidates = discoverPolicies([
      makeAnchor('Terms', searchTermsUrl),
    ], pageHostname);
    assert.strictEqual(candidates.length, 0);
  });

  it('does not qualify a bare "Privacy" label under /search/privacy', () => {
    const candidates = discoverPolicies([
      makeAnchor('Privacy', searchPrivacyUrl),
    ], pageHostname);
    assert.strictEqual(candidates.length, 0);
  });

  it('does not qualify a bare "Terms" label under /support/terms-of-service', () => {
    const candidates = discoverPolicies([
      makeAnchor('Terms', supportTermsUrl),
    ], pageHostname);
    assert.strictEqual(candidates.length, 0);
  });

  it('does not qualify a bare "Privacy" label under /help/privacy', () => {
    const candidates = discoverPolicies([
      makeAnchor('Privacy', helpPrivacyUrl),
    ], pageHostname);
    assert.strictEqual(candidates.length, 0);
  });

  it('still qualifies GitHub policy URLs with short labels', () => {
    const base = 'https://github.com/site';
    const candidates = discoverPolicies([
      makeAnchor('Terms', `${base}/terms`),
      makeAnchor('Privacy', `${base}/privacy`),
    ], pageHostname);
    assert.strictEqual(candidates.length, 2);
  });

  it('still qualifies GitHub policy URLs with full phrases', () => {
    const candidates = discoverPolicies([
      makeAnchor('Terms of Service', 'https://github.com/site/terms'),
      makeAnchor('Privacy Statement', 'https://github.com/site/privacy'),
    ], pageHostname);
    assert.strictEqual(candidates.length, 2);
  });
});

describe('Hostname injection', () => {
  it('marks same-hostname links as not external', () => {
    const link = buildLinkInfo(
      makeAnchor('Privacy', 'https://github.com/site/privacy'),
      'github.com'
    );
    assert.strictEqual(link.isExternal, false);
  });

  it('marks cross-hostname links as external', () => {
    const link = buildLinkInfo(
      makeAnchor('Privacy', 'https://example.com/privacy'),
      'github.com'
    );
    assert.strictEqual(link.isExternal, true);
  });

  it('treats subdomain as external', () => {
    const link = buildLinkInfo(
      makeAnchor('Privacy', 'https://docs.github.com/privacy'),
      'github.com'
    );
    assert.strictEqual(link.isExternal, true);
  });
});
