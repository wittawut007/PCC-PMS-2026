import { GoogleGenAI } from "@google/genai";
import * as z from "zod";
import type { PreparedDocument } from "./document-reader";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEPRECATED_MODEL_PREFIXES = ["gemini-1.5-", "gemini-2.0-", "gemini-2.5-"];
const MAX_TEXT_INPUT_CHARS = 120_000;

/** Returns true when a non-empty GEMINI_API_KEY is configured in the environment. */
export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

/** Resolves the configured Gemini model while preventing accidental deprecated model usage. */
export function getGeminiModelName(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (!configured) return DEFAULT_GEMINI_MODEL;
  if (DEPRECATED_MODEL_PREFIXES.some((prefix) => configured.startsWith(prefix))) {
    return DEFAULT_GEMINI_MODEL;
  }
  return configured;
}

function stripJsonSchemaMetaKeys(schemaObj: Record<string, unknown>): Record<string, unknown> {
  const { $schema: _ignoredSchema, ...rest } = schemaObj;
  return rest;
}

function extractInteractionText(interaction: {
  output_text?: string | null;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}): string {
  if (typeof interaction.output_text === "string" && interaction.output_text.trim()) {
    return interaction.output_text;
  }

  const chunks: string[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type !== "model_output") continue;
    for (const item of step.content ?? []) {
      if (item.type === "text" && typeof item.text === "string") {
        chunks.push(item.text);
      }
    }
  }
  return chunks.join("\n").trim();
}

function parseJsonResponseText(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const jsonText = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(jsonText);
}

/**
 * Reusable Gemini Interactions API helper for multimodal structured document extraction.
 * Uses @google/genai >= 3.8.0 Interactions API with store: false and JSON Schema response_format.
 */
export async function extractStructuredWithGemini<T extends z.ZodTypeAny>(options: {
  doc: PreparedDocument;
  extractedText?: string;
  systemInstruction: string;
  prompt: string;
  schema: T;
}): Promise<{ data: z.infer<T>; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const model = getGeminiModelName();
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: 120_000 },
  });

  const rawJsonSchema = z.toJSONSchema(options.schema) as Record<string, unknown>;
  const cleanJsonSchema = stripJsonSchemaMetaKeys(rawJsonSchema);

  const input: Array<
    | { type: "document"; mime_type: "application/pdf"; data: string }
    | { type: "image"; mime_type: "image/jpeg" | "image/png" | "image/webp"; data: string }
    | { type: "text"; text: string }
  > = [];

  if (options.doc.kind === "pdf") {
    input.push({
      type: "document",
      mime_type: "application/pdf",
      data: options.doc.buffer.toString("base64"),
    });
    input.push({ type: "text", text: options.prompt });
  } else if (options.doc.kind === "image") {
    input.push({
      type: "image",
      mime_type: options.doc.mimeType as "image/jpeg" | "image/png" | "image/webp",
      data: options.doc.buffer.toString("base64"),
    });
    input.push({ type: "text", text: options.prompt });
  } else {
    const contentText = (options.extractedText || "").slice(0, MAX_TEXT_INPUT_CHARS);
    input.push({
      type: "text",
      text: `${options.prompt}\n\n--- เนื้อหาเอกสาร (${options.doc.filename}) ---\n${contentText}`,
    });
  }

  const interaction = await client.interactions.create({
    model,
    store: false,
    system_instruction: options.systemInstruction,
    input,
    generation_config: {
      thinking_level: "low",
    },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: cleanJsonSchema,
    },
  });

  const rawText = extractInteractionText(interaction as Parameters<typeof extractInteractionText>[0]);
  if (!rawText) {
    throw new Error("Gemini returned empty structured output");
  }

  const parsed = parseJsonResponseText(rawText);
  const validated = options.schema.parse(parsed);
  return { data: validated, model };
}
