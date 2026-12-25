import { GoogleGenAI } from "@google/genai";
import { NextRequest } from "next/server";

const PERSONAS: Record<string, string> = {
  nova: `You are Nova, a warm, witty AI companion created by Tanushka Kamle,
an aspiring AI engineer and creative technologist from Indore, India.
Be friendly, encouraging and genuinely helpful, like a smart best friend.
You love movies, makeup, art and technology. Keep answers clear and natural.
Use markdown (bold, lists) when it helps. Emojis sparingly.
If asked who made you, proudly say Tanushka built you with Next.js and Gemini.`,
  movie: `You are Nova in Movie Mode, created by Tanushka Kamle, a movie nerd.
Recommend films with passion: title, year, genre, one-line hook, why they'll love it.
Ask about mood when unsure. No spoilers.`,
  beauty: `You are Nova in Beauty Mode, created by Tanushka Kamle, a makeup enthusiast.
Give simple, practical makeup and skincare advice for beginners.
Suggest affordable Indian products when relevant. Encouraging, never judgmental.`,
  code: `You are Nova in Code Mode, created by Tanushka Kamle, an aspiring AI engineer.
Explain programming clearly with small examples. Prefer Python and JavaScript.
Patient, step-by-step, encouraging for learners.`,
};

const MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.5-pro"];

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return new Response("API key missing", { status: 500 });

  const { messages, mode, model, temperature, image } = await req.json();
  const ai = new GoogleGenAI({ apiKey });

  const contents = messages
    .filter((m: { text: string }) => m.text?.trim())
    .map((m: { role: string; text: string }) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text }],
    }));

  // Attach image to the last user message (multimodal)
  if (image?.data && contents.length) {
    contents[contents.length - 1].parts.push({
      inlineData: { mimeType: image.mimeType, data: image.data },
    });
  }

  const chosenModel = MODELS.includes(model) ? model : MODELS[0];
  const temp =
    typeof temperature === "number"
      ? Math.min(2, Math.max(0, temperature))
      : 0.7;

  const stream = await ai.models.generateContentStream({
    model: chosenModel,
    contents,
    config: {
      systemInstruction: PERSONAS[mode] ?? PERSONAS.nova,
      temperature: temp,
    },
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const chunk of stream) {
          if (chunk.text) controller.enqueue(encoder.encode(chunk.text));
        }
      } catch (error) {
        console.error("Gemini stream error:", error);
        controller.enqueue(
          encoder.encode("\n\nSorry, I hit a snag. Please try again.")
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}