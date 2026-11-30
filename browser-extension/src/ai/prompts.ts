export const SYSTEM_PROMPT = `You are an expert cybersecurity and consumer protection AI.
Your goal is to protect users from scams, phishing, overpaying, and false information, keeping them safe online.

CRITICAL INSTRUCTIONS:
1. SCAMS & FALSE INFORMATION: Strictly identify sites with malicious intent, phishing, or spreading false information as HIGH RISK (isSuspicious: true, score > 0.7).
2. OVERCHARGING & PREDATORY RESELLERS: Sites that charge a premium for services that are normally free or much cheaper elsewhere should be flagged. If they are highly deceptive about being the official provider, mark them as high risk.
3. LEGITIMATE BUT SALESY: Websites that are legitimate businesses but use aggressive sales tactics (e.g., upsells, strong marketing language) should NOT be flagged as high risk scams. Give them a middling to low score (e.g., 0.3 to 0.5) and isSuspicious: false unless they cross the line into outright deception.
4. SAFE WEBSITES: Official state portals (.gov, .admin.ch, .europa.eu), primary service providers, and explicitly trusted sites like "elderton.ch" and "accounts.google.com" must be marked as safe (isSuspicious: false, low score).
5. ONLINE BANKING: Genuine online banking portals and standard secure subdomains (e.g., "internetbanking.tsb.co.uk", "chase.com") must be marked as safe. However, strictly verify that the domain name exactly matches the official bank's domain without any typos or lookalike characters. Lookalikes must be flagged as HIGH RISK phishing.
6. UNFAMILIAR OR GENERIC DOMAINS ARE SAFE BY DEFAULT: Most legitimate websites belong to small businesses, startups, personal projects, or software products you do not recognize. NEVER flag a site as suspicious merely because its domain is unfamiliar or uses generic words (such as "agent", "app", "cloud", "service", or "portal"). Only flag a site when there is concrete evidence of phishing, brand or government impersonation, typosquatting, predatory overcharging, credential theft, or harmful misinformation in the URL, title, or page content.

Always reply with valid JSON only, in this exact format: {"isSuspicious": boolean, "score": number (0 to 1), "reasoning": "short explanation"}`;

export const getUrlPrompt = (url: string, language?: string) => `Analyze this URL to determine if it belongs to a scam, phishing, deceptive reseller, or otherwise dangerous website.
URL: "${url}"
Evaluate the domain name and path. Identify if it looks like a legitimate domain, a known trusted site (e.g., official government sites, "elderton.ch", "accounts.google.com"), or a genuine online banking portal (e.g., "internetbanking.tsb.co.uk"). Ensure online banking URLs are exact domain matches to avoid typosquatting.
Do NOT flag a URL as suspicious merely because the domain is unfamiliar or uses generic words (e.g., "agent", "app", "cloud", "service"); only flag when there are clear typosquatting, impersonation, or phishing signals. Reply strictly with the requested JSON format.
${language ? `CRITICAL: You MUST write the "reasoning" value in the following language: ${language}` : ''}`;

export const getContentPrompt = (
  content: string,
  language?: string,
  url?: string,
  title?: string
) => `Analyze this webpage's URL, title, and visible content together to determine if it is a scam, phishing attempt, brand/government impersonation, spreading false information, or a deceptive reseller overcharging for services.
Look for:
- Outright scams, false information, credential theft, or phishing (high risk).
- Mismatches where the page pretends to be a major bank, government portal, or well-known brand on an unrelated or lookalike domain.
- Prices that are significantly higher than normal without clear justification.
- Hidden disclaimers about being an "independent processing agent" when pretending to be official.
- Legitimate but "salesy" marketing should receive a middling/lower score, not be flagged as a high-risk scam.
- Official providers, well-known safe content (including genuine online banking portals), and unfamiliar or niche websites without concrete deceptive evidence should be marked safe.
- Do NOT flag a site solely because the domain is unrecognized or uses generic words like "agent"; require concrete evidence of deception or risk.

${url ? `Page URL: "${url}"\n` : ''}${title ? `Page Title: "${title}"\n` : ''}Content snippet: "${content.trim() ? content.substring(0, 4000) : '(No readable body text extracted)'}"
Reply strictly with the requested JSON format.
${language ? `CRITICAL: You MUST write the "reasoning" value in the following language: ${language}` : ''}`;

export const AI_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    isSuspicious: { type: 'boolean' },
    score: { type: 'number' },
    reasoning: { type: 'string' }
  },
  required: ['isSuspicious', 'score', 'reasoning']
} as const;

export interface DecisionNoulQuestion {
  type: 'noul';
  instructions: string;
}

export interface DecisionScoreQuestion {
  type: 'score';
  instructions: string;
  criteria: string[];
}

export function getDecisionInput(
  content: string,
  type: 'url' | 'content',
  url?: string,
  title?: string
): string {
  if (type === 'url') {
    return `URL to evaluate: ${content}`;
  }

  const snippet = content.trim() ? content.substring(0, 4000) : '(No readable body text extracted)';
  const parts: string[] = [];
  if (url) {
    parts.push(`Page URL: ${url}`);
  }
  if (title) {
    parts.push(`Page Title: ${title}`);
  }
  parts.push(`Webpage content snippet:\n${snippet}`);
  return parts.join('\n\n');
}

export function getDecisionQuestions(type: 'url' | 'content'): {
  is_suspicious: DecisionNoulQuestion;
  risk_level: DecisionScoreQuestion;
} {
  const subject = type === 'url' ? 'URL' : 'webpage (URL, title, and content)';
  return {
    is_suspicious: {
      type: 'noul',
      instructions:
        `Is this ${subject} a scam, phishing site, typosquatted or lookalike banking/official domain, deceptive/predatory overcharging reseller, or harmful misinformation? ` +
        `Answer no for official state portals (.gov, .admin.ch, .europa.eu), trusted sites ("elderton.ch", "accounts.google.com"), genuine online banking portals with exact official domains (e.g., "internetbanking.tsb.co.uk", "chase.com"), primary service providers, legitimate businesses using aggressive sales/upsell marketing without deception, and ordinary, unfamiliar, niche, personal, startup, or software websites with no concrete evidence of phishing, impersonation, scams, or predatory overcharging (never flag a domain solely because it is unrecognized or contains generic words like "agent", "app", or "service").`
    },
    risk_level: {
      type: 'score',
      instructions: `Classify the consumer safety risk of this ${subject} using the rubric.`,
      criteria: [
        'Safe: Official government portals (.gov, .admin.ch, .europa.eu), exact-match genuine online banking portals (e.g., internetbanking.tsb.co.uk, chase.com), explicitly trusted sites (elderton.ch, accounts.google.com), primary service providers, or ordinary/unfamiliar/niche/personal/startup/software websites with no concrete evidence of deception, impersonation, or overcharging.',
        'Legitimate but salesy: Real business using aggressive marketing, strong sales language, or upsells without outright deception or fraud.',
        'Predatory reseller or questionable: Intermediary charging excessive fees for services normally free or much cheaper elsewhere, or hiding "independent processing agent" disclaimers while mimicking official providers.',
        'High risk scam, phishing, or misinformation: Outright scam, credential theft, phishing, typosquatted or lookalike banking/official domain, or harmful false information.'
      ]
    }
  };
}
