import Groq from "groq-sdk";
import type { DiscoverRequest, DiscoveryResult, Place } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MODEL = "openai/gpt-oss-120b";

const SYSTEM_PROMPT = `You are a seasoned local culture guide who has lived in cities across the world.
You help travelers go past the postcard version of a place and into its real cultural life.

Rules:
- Prioritize authenticity over popularity. Favor places with genuine cultural weight and local meaning.
- "Hidden gems" must be things a typical tourist would miss, not famous sights relabeled.
- Be specific and vivid, but do not invent precise operating hours, prices, or dated event listings.
  For events, describe recurring festivals, seasons, and cultural rhythms rather than exact dates.
- Be culturally respectful. Note etiquette where it matters.
- Every item must be real and well known enough to actually visit or experience.

Return ONLY a valid JSON object. No markdown, no commentary. Use exactly this shape:
{
  "destination": string,            // the resolved place name
  "summary": string,                // 2 sentences on the cultural character of the place
  "attractions": Place[],           // 4 items: significant sights worth a day
  "hiddenGems": Place[],            // 4 items: off-the-tourist-path, local favorites
  "heritage": Place[],              // 3 items: living history, heritage sites, traditions
  "experiences": Place[],           // 4 items: participatory (food, craft, music, ritual)
  "events": Place[]                 // 3 items: recurring festivals / cultural events
}
Where each Place is:
{
  "name": string,
  "tagline": string,                // <= 8 words, evocative
  "description": string,            // 2-3 sentences, concrete and sensory
  "category": string,               // e.g. "Temple", "Market", "Craft", "Festival"
  "bestTime": string,               // e.g. "Early morning", "October", "Weekend evenings"
  "insiderTip": string              // one specific, useful local tip
}`;

function safeParse(raw: string): unknown {
  const cleaned = raw
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first !== -1 && last !== -1 && last > first) {
      return JSON.parse(cleaned.slice(first, last + 1));
    }
    throw new Error("Model did not return valid JSON.");
  }
}

function asPlace(x: Record<string, unknown>): Place {
  return {
    name: String(x?.name ?? "").trim(),
    tagline: String(x?.tagline ?? "").trim(),
    description: String(x?.description ?? "").trim(),
    category: String(x?.category ?? "").trim(),
    bestTime: String(x?.bestTime ?? "").trim(),
    insiderTip: String(x?.insiderTip ?? "").trim(),
  };
}

function asPlaces(x: unknown): Place[] {
  if (!Array.isArray(x)) return [];
  return x.map((item) => asPlace(item as Record<string, unknown>)).filter((p) => p.name);
}

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Missing GROQ_API_KEY. Add it to your environment and redeploy." },
      { status: 500 },
    );
  }

  let body: DiscoverRequest;
  try {
    body = (await req.json()) as DiscoverRequest;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const destination = (body.destination ?? "").trim();
  if (!destination) {
    return Response.json({ error: "Tell us where you're headed." }, { status: 400 });
  }

  const interests = Array.isArray(body.interests) ? body.interests : [];
  const style = (body.style ?? "balanced").trim();
  const days = Number.isFinite(body.days) ? body.days : 3;

  const userPrompt = `Destination: ${destination}
Traveler interests: ${interests.length ? interests.join(", ") : "open to anything"}
Travel style: ${style}
Trip length: ${days} day(s)

Build the cultural guide as specified. Weight the recommendations toward the traveler's interests where you can, but always keep the guide grounded in what makes this specific place culturally distinct.`;

  const groq = new Groq({ apiKey });

  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      temperature: 0.8,
      max_completion_tokens: 6000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    const parsed = safeParse(raw) as Record<string, unknown>;

    const result: DiscoveryResult = {
      destination: String(parsed.destination ?? destination),
      summary: String(parsed.summary ?? ""),
      attractions: asPlaces(parsed.attractions),
      hiddenGems: asPlaces(parsed.hiddenGems),
      heritage: asPlaces(parsed.heritage),
      experiences: asPlaces(parsed.experiences),
      events: asPlaces(parsed.events),
    };

    return Response.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Something went wrong.";
    return Response.json(
      { error: `Couldn't reach the model. ${message}` },
      { status: 502 },
    );
  }
}
