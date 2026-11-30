/**
 * Keyword rules that turn the free-text CSV columns into derived attributes.
 *
 * Edit these to tune tagging. Order matters: for "first match" dimensions
 * (actor type, initial access, ecosystem normalisation) the first rule that
 * matches wins. Run `npm test` afterwards: the rule snapshot shows exactly
 * which incidents changed tags.
 */
export type Rule = readonly [label: string, pattern: RegExp]

export interface RuleSet {
  /** Normalise each `;`-separated Ecosystems entry (first match, else "Other platforms"). */
  ecosystems: Rule[]
  /** Campaign families, matched on Incident_Name + Threat_Actor (all matches). */
  campaigns: Rule[]
  /** If this matches, DPRK family is not assigned (hedged / negated attributions). */
  campaignSkip: RegExp
  /** Threat actor type, matched on Threat_Actor + Incident_Name (first match). */
  actorTypes: Rule[]
  actorFallback: string
  /** Initial access, matched on Attack_Vectors + Incident_Types (first match). */
  entry: Rule[]
  entryFallback: string
  /** Target surface, matched on Impact + Artifact_Types + ecosystems (all matches). */
  target: Rule[]
  /** Techniques, matched on Attack_Vectors + Incident_Types + Artifact_Types of all reports (all matches). */
  technique: Rule[]
  /** Impact, matched on Impact + Title of all reports (all matches). */
  impact: Rule[]
}

export const RULES: RuleSet = {
  ecosystems: [
    ['GitHub Actions', /github actions/],
    ['npm', /\bnpm\b|node\.js/],
    ['PyPI', /pypi/],
    ['IDE extensions', /vs ?code|open vsx|cursor|jetbrains|melpa|emacs/],
    ['Browser extensions', /chrome|firefox|browser ext/],
    ['GitHub repos', /^github$|github releases|neutralinojs|github container/],
    ['RubyGems', /ruby/],
    ['crates.io', /crates/],
    ['Go modules', /\bgo modules?\b/],
    ['NuGet', /nuget/],
    ['Packagist', /packagist/],
    ['Containers', /docker|container/],
    ['AI agent skills', /clawhub|openclaw/],
  ],
  campaigns: [
    [
      'DPRK-linked (PolinRider / Contagious Interview)',
      /polinrider|contagious interview|lazarus|dprk|north korea|famous chollima|tasksjacker|dev#popper/,
    ],
    ['GlassWorm & ForceMemo', /glassworm|forcememo|glasswasm/],
    ['GhostAction', /ghostaction/],
    ['TeamPCP & linked waves', /teampcp|team pcp|trivy|checkmarx|canisterworm|canistersprawl/],
    [
      'Shai-Hulud lineage (Miasma, Hades, ChainDrop)',
      /shai-hulud|sha1-hulud|shai hulud|miasma|hades|chaindrop|sandworm/,
    ],
    ['Axios maintainer compromise', /axios/],
    ['AI agents as actors', /mythos|claude model|hackerbot-claw|ai agent operating/],
  ],
  campaignSkip: /not polinrider|tentative, unconfirmed/,
  actorTypes: [
    ['No attacker (bug or defence)', /^none\b|^no attacker|benign|defensive/i],
    ['AI agent', /mythos|claude model|hackerbot-claw|ai agent/i],
    ['State-linked (reported)', /dprk|north korea|lazarus|famous chollima|state-sponsored|apt31|unc1069/i],
    [
      'Named group or campaign',
      /teampcp|glassworm|ghostaction|shai-hulud|miasma|megalodon|trapdoor|stardrop|ghost dev|acevatex|vect|polinrider|chaindrop|jeetbot|sckit|hades/i,
    ],
    ['Alias or account only', /alias|account|publisher|published (by|under|via)|github user|aliases|handle/i],
  ],
  actorFallback: 'Unattributed',
  entry: [
    [
      'Phishing / social engineering',
      /phishing|social engineer|recruiter|fake.interview|spearphish|take-home|impersonated a .*leader|fabricated identities|lure/,
    ],
    [
      'CI/CD pipeline abuse',
      /pull_request_target|pwn request|cache poison|script injection|workflow|oidc|release pipeline|publishing pipeline|jenkins|github actions/,
    ],
    [
      'Account or token takeover',
      /account (compromise|takeover|hijack)|compromised (maintainer|contributor|developer|co-founder|publisher|github|service)|stolen (github |npm )?(token|credential|publish)|hijacked|leaked|publisher access|publishing credentials|maintainer credentials|takeover|misuse of the|trusted developer account|organization push access/,
    ],
    [
      'Repository tampering',
      /force-push|tag|rebas|backdat|commits? (pushed|injected)|repository compromise|unreviewed commits/,
    ],
    ['Malicious extension or plugin', /extension|plugin|skill|marketplace/],
    [
      'Malicious package publication',
      /typosquat|malicious (package|crate|gem|module|npm|pypi)|published|publication|brand-squat|slopsquat|impersonat/,
    ],
    [
      'Platform or infrastructure flaw',
      /vulnerab|isolation|certificate|misconfigur|signup-flow|bug|root credentials|error handling|automation/,
    ],
  ],
  entryFallback: 'Unclear',
  target: [
    [
      'End users & browsers',
      /browser|visitor|session|clipboard|end user|users|ios|payment-card|search queries/,
    ],
    ['CI/CD & cloud', /\bci\b|ci\/cd|runner|workflow|cloud|kubernetes|aws|build/],
    ['Developer workstations', /developer|workstation|ide|host|machine|install|local/],
    ['Registries & platforms', /registry|spam|flood|repositories|infrastructure/],
  ],
  technique: [
    [
      'Install-time hook',
      /preinstall|postinstall|install hook|install-time|binding\.gyp|node-gyp|extconf|gem-install|build script|build-time|cargo build|composer plugin|during (npm )?install|package installation|install scripts/,
    ],
    [
      'Import / startup execution',
      /\.pth|sitecustomize|import|startup|on require|when required|autoload|init function|static constructor|on activat|extension activates|when package code loaded|ctor/,
    ],
    [
      'Account / token takeover',
      /account (compromise|takeover|hijack)|compromised (maintainer|contributor|developer|co-founder|github|publisher)|stolen (github |npm )?(token|credential|publish)|hijacked|maintainer credential|publishing credential|leaked|publisher access|takeover|unauthorized access to maintainer|trusted developer account|misuse of the/,
    ],
    [
      'CI/CD workflow abuse',
      /workflow|github actions|pull_request_target|pwn request|oidc|cache poison|runner|jenkins|release pipeline|publishing pipeline|ci\/cd/,
    ],
    ['Tag / history rewriting', /\btags?\b|force-push|release asset|rebas|backdated|rewr/],
    [
      'Typosquat / impersonation',
      /typosquat|impersonat|brandjack|brand-squat|lookalike|homoglyph|slopsquat|clone|namesquat|evil-twin|masquerad|posing as|posed as|disguised|deceptive|fake corepack|mimick/,
    ],
    [
      'Phishing / social engineering',
      /phishing|social engineer|recruiter|fake.interview|spearphish|lure|take-home|fake critical|impersonated a/,
    ],
    [
      'IDE / AI-agent auto-run',
      /tasks\.json|folder-open|vs code task|claude code hook|ai coding|ai-agent|ai agent|ai cli|prompt injection|prompt-inject|mcp|claude\.md|opened in ides|repository open|git hooks/,
    ],
    [
      'Blockchain dead-drop C2',
      /solana|ethereum dead|ethereum c2|blockchain|icp canister|internet computer|\bsui\b|memo/,
    ],
    [
      'Steganography / hidden payload',
      /steganograph|\bwav\b|fake.font|font asset|qr code|pastebin|dictionary/,
    ],
    ['Self-propagating worm', /\bworm\b|self-propagat|self-spread|propagat/],
    ['Destructive / wiper', /wipe|wiper|destructive|deletion|rm -rf|kill switch|sabotage|shred|deletes/],
  ],
  impact: [
    ['Destructive / sabotage', /wipe|destruct|deletion|sabotage|kill switch|crash/],
    [
      'Backdoor / remote access',
      /\brat\b|backdoor|remote access|reverse shell|remote.code|remote command|shell access|remote payload|remote execution|c2 implant|botnet|hvnc/,
    ],
    ['Crypto wallet theft', /wallet|crypto|seed|mnemonic|private key|\bsol\b|litecoin|recovery phrase/],
    ['Payment / card data', /payment|card|stripe|banking/],
    ['Credential & secret theft', /credential|token|secret|api key|password|\.env|ssh key/],
    ['Spam, fraud & redirects', /spam|\bads?\b|ad-fraud|referral|affiliate|redirect|traffic|tracking|scam/],
  ],
}

/** Placeholder values that are drawn grey and sorted last. */
export const GREY = new Set([
  'Independent or unattributed',
  'Unattributed',
  'Unclear',
  'Other platforms',
  'No technique tagged',
  'Not stated',
])
