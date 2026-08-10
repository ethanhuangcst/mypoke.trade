type Props = {
  ariaLabel: string;
  webSub: string;
  agentSub: string;
};

/** Exact SVG from specs/ui-mockup/22-readme.html */
export function ArchitectureDiagram({ ariaLabel, webSub, agentSub }: Props) {
  return (
<svg
              className="readme-diagram-svg"
              viewBox="0 0 880 520"
              role="img"
              aria-label={ariaLabel}
            >
              <defs>
                <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill="#003a70" />
                </marker>
              </defs>

              <rect x="360" y="12" width="160" height="44" rx="8" fill="#fff" stroke="#003a70" strokeWidth="2" />
              <text x="440" y="40" textAnchor="middle" className="t-box">Browser · Next.js UI</text>
              <line x1="440" y1="56" x2="440" y2="78" stroke="#003a70" strokeWidth="1.75" markerEnd="url(#arr)" />

              <rect x="24" y="82" width="480" height="200" rx="12" fill="#fffdf5" stroke="#003a70" strokeWidth="2.25" />
              <text x="40" y="106" className="t-sect">Service 1 · mypoke-web</text>
              <text x="40" y="124" className="t-muted">{webSub}</text>

              <rect x="40" y="140" width="88" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="84" y="160" textAnchor="middle" className="t-sm">BFF</text>
              <text x="84" y="176" textAnchor="middle" className="t-xs">Routes</text>
              <rect x="140" y="140" width="72" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="176" y="160" textAnchor="middle" className="t-sm">Auth</text>
              <text x="176" y="176" textAnchor="middle" className="t-xs">Session</text>
              <rect x="224" y="140" width="72" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="260" y="160" textAnchor="middle" className="t-sm">Catalog</text>
              <text x="260" y="176" textAnchor="middle" className="t-xs">+ Search</text>
              <rect x="308" y="140" width="80" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="348" y="160" textAnchor="middle" className="t-sm">Collection</text>
              <text x="348" y="176" textAnchor="middle" className="t-xs">Copies</text>
              <rect x="400" y="140" width="84" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="442" y="160" textAnchor="middle" className="t-sm">Clients</text>
              <text x="442" y="176" textAnchor="middle" className="t-xs">Agent·RAG</text>

              <rect x="40" y="206" width="120" height="52" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="100" y="228" textAnchor="middle" className="t-sm">MCP Client</text>
              <text x="100" y="244" textAnchor="middle" className="t-xs">catalog / text search</text>
              <rect x="180" y="206" width="140" height="52" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="250" y="228" textAnchor="middle" className="t-sm">App PostgreSQL</text>
              <text x="250" y="244" textAnchor="middle" className="t-xs">users · copies · valuations</text>
              <rect x="340" y="206" width="140" height="52" rx="6" fill="#fff" stroke="#5c6578" strokeWidth="1.5" strokeDasharray="4 3" />
              <text x="410" y="228" textAnchor="middle" className="t-sm">Resend</text>
              <text x="410" y="244" textAnchor="middle" className="t-xs">transactional email</text>

              <rect x="528" y="82" width="328" height="128" rx="12" fill="#f3f8ff" stroke="#003a70" strokeWidth="2.25" />
              <text x="544" y="106" className="t-sect">Service 2 · poketrade-agent</text>
              <text x="544" y="124" className="t-muted">{agentSub}</text>
              <rect x="544" y="140" width="72" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="580" y="160" textAnchor="middle" className="t-sm">Tasks</text>
              <text x="580" y="176" textAnchor="middle" className="t-xs">HTTP</text>
              <rect x="628" y="140" width="88" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="672" y="160" textAnchor="middle" className="t-sm">Harness</text>
              <text x="672" y="176" textAnchor="middle" className="t-xs">tool loop</text>
              <rect x="728" y="140" width="108" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="782" y="160" textAnchor="middle" className="t-sm">Prompts</text>
              <text x="782" y="176" textAnchor="middle" className="t-xs">versioned Git</text>

              <rect x="528" y="228" width="328" height="128" rx="12" fill="#f2faf4" stroke="#003a70" strokeWidth="2.25" />
              <text x="544" y="252" className="t-sect">Service 3 · poke-rag</text>
              <text x="544" y="270" className="t-muted">retrieve · prefetch · build-index</text>
              <rect x="544" y="286" width="88" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="588" y="306" textAnchor="middle" className="t-sm">API</text>
              <text x="588" y="322" textAnchor="middle" className="t-xs">top-k</text>
              <rect x="644" y="286" width="88" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="688" y="306" textAnchor="middle" className="t-sm">Retriever</text>
              <text x="688" y="322" textAnchor="middle" className="t-xs">pgvector</text>
              <rect x="744" y="286" width="92" height="48" rx="6" fill="#fff" stroke="#003a70" strokeWidth="1.5" />
              <text x="790" y="306" textAnchor="middle" className="t-sm">Corpus</text>
              <text x="790" y="322" textAnchor="middle" className="t-xs">knowledge/</text>

              <rect x="24" y="380" width="832" height="120" rx="12" fill="#fafafa" stroke="#5c6578" strokeWidth="1.75" strokeDasharray="5 4" />
              <text x="40" y="406" className="t-sect">External</text>
              <rect x="40" y="424" width="150" height="56" rx="6" fill="#fff" stroke="#5c6578" strokeWidth="1.5" />
              <text x="115" y="448" textAnchor="middle" className="t-sm">TCGdex MCP</text>
              <text x="115" y="464" textAnchor="middle" className="t-xs">catalog · USD · images</text>
              <rect x="210" y="424" width="150" height="56" rx="6" fill="#fff" stroke="#5c6578" strokeWidth="1.5" />
              <text x="285" y="448" textAnchor="middle" className="t-sm">qwen / 千问</text>
              <text x="285" y="464" textAnchor="middle" className="t-xs">Chat / Vision · Agent</text>
              <rect x="380" y="424" width="150" height="56" rx="6" fill="#fff" stroke="#5c6578" strokeWidth="1.5" />
              <text x="455" y="448" textAnchor="middle" className="t-sm">qwen / 千问 Embed</text>
              <text x="455" y="464" textAnchor="middle" className="t-xs">RAG only</text>
              <rect x="550" y="424" width="140" height="56" rx="6" fill="#fff" stroke="#5c6578" strokeWidth="1.5" />
              <text x="620" y="448" textAnchor="middle" className="t-sm">RAG PostgreSQL</text>
              <text x="620" y="464" textAnchor="middle" className="t-xs">chunks · pgvector</text>
              <rect x="710" y="424" width="126" height="56" rx="6" fill="#fff" stroke="#5c6578" strokeWidth="1.5" />
              <text x="773" y="448" textAnchor="middle" className="t-sm">Ports</text>
              <text x="773" y="464" textAnchor="middle" className="t-xs">3000 · 3101 · 3102</text>

              <line x1="504" y1="160" x2="528" y2="160" stroke="#003a70" strokeWidth="1.75" markerEnd="url(#arr)" />
              <text x="508" y="152" className="t-link">tasks</text>
              <line x1="504" y1="230" x2="528" y2="270" stroke="#003a70" strokeWidth="1.5" markerEnd="url(#arr)" />
              <text x="470" y="258" className="t-link">prefetch</text>
              <line x1="692" y1="210" x2="692" y2="228" stroke="#003a70" strokeWidth="1.75" markerEnd="url(#arr)" />
              <text x="702" y="222" className="t-link">C3</text>
              <line x1="100" y1="258" x2="100" y2="380" stroke="#5c6578" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#arr)" />
              <line x1="672" y1="188" x2="285" y2="424" stroke="#5c6578" strokeWidth="1.25" strokeDasharray="4 3" markerEnd="url(#arr)" />
              <line x1="780" y1="334" x2="620" y2="424" stroke="#5c6578" strokeWidth="1.25" strokeDasharray="4 3" markerEnd="url(#arr)" />
              <line x1="720" y1="188" x2="115" y2="424" stroke="#5c6578" strokeWidth="1.25" strokeDasharray="4 3" markerEnd="url(#arr)" />
            </svg>
  );
}
