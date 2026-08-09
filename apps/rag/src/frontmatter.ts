export type CorpusDoc = {
  source_id: string;
  source_url?: string;
  source_type: string;
  locale: string;
  topics: string[];
  print_langs: string[];
  corpus_version: number;
  license_note: string;
  body: string;
};

function parseYamlScalar(raw: string): string {
  let v = raw.trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1);
  }
  return v;
}

function parseYamlList(raw: string): string[] {
  const inner = raw.trim();
  if (!inner.startsWith("[") || !inner.endsWith("]")) {
    return inner ? [parseYamlScalar(inner)] : [];
  }
  return inner
    .slice(1, -1)
    .split(",")
    .map((s) => parseYamlScalar(s))
    .filter(Boolean);
}

/** Minimal YAML frontmatter parser for corpus markdown files. */
export function parseCorpusMarkdown(text: string): CorpusDoc {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error("MISSING_FRONTMATTER");
  }
  const meta: Record<string, string> = {};
  for (const line of match[1]!.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const colon = trimmed.indexOf(":");
    if (colon <= 0) continue;
    meta[trimmed.slice(0, colon).trim()] = trimmed.slice(colon + 1).trim();
  }

  const source_id = parseYamlScalar(meta.source_id ?? "");
  if (!source_id) throw new Error("MISSING_SOURCE_ID");

  return {
    source_id,
    source_url: meta.source_url ? parseYamlScalar(meta.source_url) : undefined,
    source_type: parseYamlScalar(meta.source_type ?? "self"),
    locale: parseYamlScalar(meta.locale ?? "en"),
    topics: parseYamlList(meta.topics ?? "[]"),
    print_langs: parseYamlList(meta.print_langs ?? "[any]"),
    corpus_version: Number(parseYamlScalar(meta.corpus_version ?? "1")) || 1,
    license_note: parseYamlScalar(meta.license_note ?? ""),
    body: match[2]!.trim(),
  };
}

/** Split body into chunks (~800 chars, paragraph-aware). */
export function chunkBody(body: string, maxLen = 800): string[] {
  const paras = body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let buf = "";
  for (const p of paras) {
    if (!buf) {
      buf = p;
      continue;
    }
    if (buf.length + 2 + p.length <= maxLen) {
      buf = `${buf}\n\n${p}`;
    } else {
      chunks.push(buf);
      buf = p;
    }
  }
  if (buf) chunks.push(buf);
  return chunks.length ? chunks : [body.slice(0, maxLen)];
}
