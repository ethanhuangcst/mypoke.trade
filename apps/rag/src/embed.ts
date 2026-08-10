import OpenAI from "openai";

const EMBED_DIM = 1024;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

function client(): OpenAI {
  return new OpenAI({
    apiKey: requireEnv("QWEN_API_KEY"),
    baseURL: requireEnv("QWEN_BASE_URL"),
    defaultHeaders: process.env.QWEN_WORKSPACE
      ? { "X-DashScope-WorkSpace": process.env.QWEN_WORKSPACE }
      : undefined,
  });
}

export function embeddingDim(): number {
  return Number(process.env.RAG_EMBED_DIM ?? EMBED_DIM);
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (!texts.length) return [];
  const model = requireEnv("QWEN_EMBED_MODEL");
  const dim = embeddingDim();
  const batchSize = Number(process.env.RAG_EMBED_BATCH_SIZE ?? 10);
  const out: number[][] = new Array(texts.length);
  const openai = client();

  for (let start = 0; start < texts.length; start += batchSize) {
    const slice = texts.slice(start, start + batchSize);
    const completion = await openai.embeddings.create({
      model,
      input: slice,
      ...(dim > 0 ? { dimensions: dim } : {}),
    });
    const byIndex = new Map(
      completion.data.map((row) => [row.index, row.embedding]),
    );
    for (let i = 0; i < slice.length; i++) {
      const emb = byIndex.get(i);
      if (!emb) throw new Error(`Missing embedding for index ${start + i}`);
      out[start + i] = emb;
    }
  }
  return out;
}

export async function embedQuery(text: string): Promise<number[]> {
  const [row] = await embedTexts([text]);
  if (!row) throw new Error("EMPTY_EMBEDDING");
  return row;
}

export function vectorLiteral(values: number[]): string {
  return `[${values.join(",")}]`;
}
