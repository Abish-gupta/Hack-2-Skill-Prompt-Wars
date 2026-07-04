import Groq from "groq-sdk";
import type { StoryRequest } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MODEL = "openai/gpt-oss-120b";

const SYSTEM_PROMPT = `You are a travel writer with a gift for immersive, grounded storytelling.
Write a short second-person narrative (about 180-240 words) that drops the reader into a specific place.

Craft:
- Present tense, second person ("you"). Put the reader inside the scene.
- Lead with the senses: light, sound, smell, texture, the feel of the ground.
- Weave in one true piece of cultural or historical meaning, held lightly, never like a plaque.
- Be respectful of the culture. No exoticizing, no cliche, no purple prose.
- No headings, no lists, no meta commentary. Just the narrative.
- End on a small, quiet, specific image rather than a grand summary.`;

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return new Response("Missing GROQ_API_KEY. Add it to your environment and redeploy.", {
      status: 500,
    });
  }

  let body: StoryRequest;
  try {
    body = (await req.json()) as StoryRequest;
  } catch {
    return new Response("Invalid request body.", { status: 400 });
  }

  const place = (body.place ?? "").trim();
  const destination = (body.destination ?? "").trim();
  if (!place) {
    return new Response("Missing place.", { status: 400 });
  }

  const userPrompt = `Place: ${place}${destination ? ` in ${destination}` : ""}
Context: ${(body.context ?? "").trim() || "a place of cultural significance"}

Write the immersive arrival narrative for this place.`;

  const groq = new Groq({ apiKey });

  try {
    const stream = await groq.chat.completions.create({
      model: MODEL,
      temperature: 0.9,
      max_completion_tokens: 900,
      stream: true,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    });

    const encoder = new TextEncoder();
    const readable = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const text = chunk.choices[0]?.delta?.content ?? "";
            if (text) controller.enqueue(encoder.encode(text));
          }
        } catch {
          controller.enqueue(encoder.encode("\n\n(The story was interrupted. Try again.)"));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response("Couldn't reach the model. Check your GROQ_API_KEY and try again.", {
      status: 502,
    });
  }
}
