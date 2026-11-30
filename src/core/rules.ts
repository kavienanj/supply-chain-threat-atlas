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
    ['No attacker (bug or defence)', /^none\b|^no attacker|benign|defensive|red team|adversary simulation/i],
    ['Insider / maintainer', /insider|^maintainer\b|^(?!former\b)[\w.@/-]+ maintainer\b(?! account)/i],
    ['AI agent', /mythos|claude model|hackerbot-claw|ai agent/i],
    ['State-linked (reported)', /dprk|north korea|lazarus|famous chollima|state-sponsored|apt31|unc1069/i],
    [
      'Named group or campaign',
      /teampcp|glassworm|ghostaction|shai-hulud|miasma|megalodon|trapdoor|stardrop|ghost dev|acevatex|vect|polinrider|chaindrop|jeetbot|sckit|hades/i,
    ],
    [
      'Alias or account only',
      /alias|account(?! (takeover|compromise|hijack))|publisher|published (by|under|via)|github user|aliases|handle/i,
    ],
  ],
  actorFallback: 'Unattributed',
  entry: [
    [
      'Maintainer insider or handover',
      /insider|maintainer-authored|by the maintainer|maintainer protestware|maintainer handover|intentionally published|handed (over )?to|handover|transferred (ownership|maintainership)|maintainership/,
    ],
    [
      'Phishing / social engineering',
      /phishing|social engineer|recruiter|fake.interview|spearphish|take-home|impersonated a .*leader|fabricated identities|\blures?\b|phished/,
    ],
    [
      // Only when the CI/CD system itself was the way in; a workflow merely used to publish after
      // an account compromise is not (that is matched by the technique rules instead).
      'CI/CD pipeline abuse',
      /pull_request_target|pwn requests?|cache poison|(workflow|actions|ci|command|template) (script )?injection|interpolated into a github actions|exploit\w* (the )?[\w./@-]+ (github actions )?workflow|hijacked [\w ]{0,30}workflow|jenkins|oidc (configuration|misconfig)|self-hosted runner|re-enabled|attacker-controlled pull-request|pull-request comment trigger|untrusted (pr|pull[- ]request)|upstream ci\/cd compromise|compromised publishing pipeline|publishing workflow compromise/,
    ],
    [
      'Account or token takeover',
      /account (compromise|(?<!dns |subdomain |resource |bucket )takeover|hijack)|compromised (maintainer|contributor|developer|co-founder|publisher|github|service)|stolen (github |npm )?(token|credential|publish)|(?<!dangling and |domain |bucket )hijacked|leaked|publisher access|publishing credentials|maintainer credentials|(?<!dns |subdomain |resource |bucket )takeover|taken over|misuse of the|trusted developer account|organization push access|reused (password|credential)|credential reuse|password reset|expired (email )?domain|unexpired access token|compromised (\w+ )?(engineer|developer|maintainer|employee|staff) account|abused an? (npm |github )?token|gained access to (a |the )?[\w' ]{0,30}account/,
    ],
    [
      'Repository tampering',
      /force-push|(?<!dist-)\btags?\b|rebas|backdat|commits? (pushed|injected)|repository compromise|unreviewed commits|unauthorized (pushes|commits)|malicious change to the|action compromise/,
    ],
    ['Malicious extension or plugin', /extension(?![- ]method)|plugin|skill|marketplace/],
    [
      'Malicious package publication',
      /typosquat|malicious (package|crate|gem|module|npm|pypi)|published|publication|brand-squat|slopsquat|impersonat/,
    ],
    [
      'Platform or infrastructure flaw',
      /vulnerab|isolation|certificate|misconfigur|signup-flow|\bbug|root credentials|error handling|automation|abandoned|dangling|expired (s3|bucket|cloud|external)|reclaimed|exploitation of|cve-\d{4}/,
    ],
  ],
  entryFallback: 'Unclear',
  target: [
    [
      'End users & browsers',
      /browser|visitor|session|clipboard|end user|users|\bios\b|payment-card|search queries/,
    ],
    ['CI/CD & cloud', /\bci\b|ci\/cd|runner|workflow|\bcloud|kubernetes|\baws\b|\bbuild/],
    ['Developer workstations', /developer|workstation|\bides?\b|\bhosts?\b|machine|install|\blocal\b/],
    ['Registries & platforms', /registry|spam|flood|repositories|infrastructure/],
  ],
  technique: [
    [
      'Install-time hook',
      /preinstall|postinstall|install hook|install-time|binding\.gyp|node-gyp|extconf|gem-install|build script|build-time|cargo build|composer plugin|during (npm )?install|package installation|install scripts?|post-installation/,
    ],
    [
      'Import / startup execution',
      /\.pth|sitecustomize|\bimport(?!ant)|startup|on require|when required|autoload|init function|static constructor|on activat|extension activates|when package code loaded|\bctors?\b/,
    ],
    [
      'Account / token takeover',
      /account (compromise|(?<!dns |subdomain |resource |bucket )takeover|hijack)|compromised (maintainer|contributor|developer|co-founder|github|publisher)|stolen (github |npm )?(token|credential|publish)|(?<!dangling and |domain |bucket )hijacked|maintainer credential|publishing credential|leaked|publisher access|(?<!dns |subdomain |resource |bucket )takeover|unauthorized access to maintainer|trusted developer account|misuse of the/,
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
      /phishing|social engineer|recruiter|fake.interview|spearphish|phished|\blures?\b|take-home|fake critical|impersonated a/,
    ],
    [
      'IDE / AI-agent auto-run',
      /tasks\.json|folder-open|vs code task|claude code hook|ai coding|ai-agent|ai agent|ai cli|prompt injection|prompt-inject|mcp|claude\.md|opened in ides|repository open|git hooks/,
    ],
    [
      'Blockchain dead-drop C2',
      /solana|ethereum dead|ethereum c2|blockchain|icp canister|internet computer|\bsui\b|\bmemo\b/,
    ],
    [
      'Steganography / hidden payload',
      /steganograph|\bwav\b|fake.font|font asset|qr code|pastebin|dictionary|invisible[- ]character|unicode|encrypted (payload|blob)|hidden off-screen|remote dynamic dependenc|url-based dependenc/,
    ],
    ['Dependency confusion', /dependency confusion|namespace confusion|internal-looking|substitution attack/],
    ['Self-propagating worm', /\bworm\b|self-propagat|self-spread|propagat/],
    ['Destructive / wiper', /wipe|wiper|destructive|deletion|rm -rf|kill switch|sabotage|shred|deletes/],
  ],
  impact: [
    [
      'Destructive / sabotage',
      /wipe|destruct|deletion|sabotage|kill switch|crash|infinite loop|denial of service|overwrit/,
    ],
    [
      'Backdoor / remote access',
      /\brat\b|backdoor|remote access|reverse shell|remote.code|remote command|shell access|remote payload|remote execution|c2 implant|botnet|hvnc/,
    ],
    [
      'Crypto wallet theft',
      /wallet|crypto(?!-?min|graph|jack|currency min)|\bseeds?\b|mnemonic|private key|\bsol\b|litecoin|recovery phrase/,
    ],
    ['Cryptomining', /crypto-?min|cryptojack|coin ?miner|\bminers?\b|xmrig|monero/],
    ['Payment / card data', /payment|card|stripe|banking/],
    [
      'Credential & secret theft',
      /credential|(?<!im)token|secret|api key|password|\.env|ssh key|info(rmation)?[- ]?stealer/,
    ],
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
