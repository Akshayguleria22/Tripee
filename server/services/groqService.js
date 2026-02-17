/**
 * Groq LLM Service — uses Groq's OpenAI-compatible API via axios.
 *
 * Model: llama-3.3-70b-versatile (fast, high quality)
 * Fallback: mixtral-8x7b-32768
 */

const axios = require('axios');

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = 'llama-3.3-70b-versatile';

/**
 * Low-level chat completion helper.
 * @param {Array<{role: string, content: string}>} messages
 * @param {{ temperature?: number, maxTokens?: number }} [opts]
 * @returns {Promise<string>} assistant reply text
 */
async function chatCompletion(messages, opts = {}) {
	const apiKey = process.env.GROQ_API_KEY;
	if (!apiKey) {
		throw new Error('GROQ_API_KEY is not configured');
	}

	const { data } = await axios.post(
		GROQ_API_URL,
		{
			model: MODEL,
			messages,
			temperature: opts.temperature ?? 0.7,
			max_tokens: opts.maxTokens ?? 2048,
		},
		{
			headers: {
				Authorization: `Bearer ${apiKey}`,
				'Content-Type': 'application/json',
			},
			timeout: 30000,
		},
	);

	return data.choices?.[0]?.message?.content?.trim() ?? '';
}

/**
 * Generate a day-by-day itinerary for a trip.
 *
 * @param {{ destination: string, days: number, budget: number, interests: string[] }} params
 * @returns {Promise<Object>} parsed itinerary JSON
 */
async function generateTripItinerary({ destination, days, budget, interests }) {
	const systemPrompt = `You are Tripee AI, a cultural travel assistant. You create detailed, practical itineraries focused on cultural experiences, museums, historical sites, and local traditions. Always respond with valid JSON.`;

	const userPrompt = `Create a ${days}-day travel itinerary for ${destination}.
Budget: ₹${budget} INR total.
Interests: ${interests.length ? interests.join(', ') : 'General cultural exploration'}.

Respond ONLY with a valid JSON object in this exact format (no markdown, no code fences):
{
  "title": "Trip title",
  "summary": "2-3 sentence overview",
  "dailyBudget": <number in INR>,
  "itinerary": [
    {
      "day": 1,
      "theme": "Day theme",
      "activities": [
        {
          "time": "09:00",
          "name": "Activity name",
          "description": "Brief description",
          "type": "museum|monument|food|walk|transport|shopping|other",
          "estimatedCost": <number in INR>,
          "duration": "2 hours",
          "tip": "Optional insider tip"
        }
      ]
    }
  ],
  "packingTips": ["tip1", "tip2"],
  "culturalEtiquette": ["tip1", "tip2"],
  "estimatedTotalCost": <number in INR>
}`;

	const reply = await chatCompletion(
		[
			{ role: 'system', content: systemPrompt },
			{ role: 'user', content: userPrompt },
		],
		{ temperature: 0.8, maxTokens: 4096 },
	);

	try {
		// Strip potential markdown code fences
		const cleaned = reply.replace(/```json?\s*/gi, '').replace(/```\s*/g, '').trim();
		return JSON.parse(cleaned);
	} catch {
		// Return raw text wrapped in an object if JSON parsing fails
		return { raw: reply };
	}
}

/**
 * Get cultural context and fun facts about a place or artifact.
 *
 * @param {{ name: string, type: 'artifact'|'place', description?: string }} params
 * @returns {Promise<Object>}
 */
async function getCulturalContext({ name, type, description }) {
	const systemPrompt = `You are Tripee AI, a knowledgeable cultural guide. Provide rich historical and cultural context. Always respond with valid JSON.`;

	const userPrompt = `Tell me about this ${type}: "${name}".
${description ? `Additional context: ${description}` : ''}

Respond ONLY with valid JSON (no markdown, no code fences):
{
  "title": "${name}",
  "period": "Historical period or era",
  "significance": "Why it matters (2-3 sentences)",
  "funFacts": ["fact1", "fact2", "fact3"],
  "relatedTopics": ["topic1", "topic2"],
  "visitTips": "Practical advice for visitors (1-2 sentences)"
}`;

	const reply = await chatCompletion(
		[
			{ role: 'system', content: systemPrompt },
			{ role: 'user', content: userPrompt },
		],
		{ temperature: 0.6 },
	);

	try {
		const cleaned = reply.replace(/```json?\s*/gi, '').replace(/```\s*/g, '').trim();
		return JSON.parse(cleaned);
	} catch {
		return { raw: reply };
	}
}

/**
 * Generate smart suggestions for what to add to a trip.
 *
 * @param {{ destination: string, existingItems: string[], interests: string[] }} params
 * @returns {Promise<Object>}
 */
async function getTripSuggestions({ destination, existingItems, interests }) {
	const systemPrompt = `You are Tripee AI, a cultural travel assistant. Suggest unique, culturally enriching activities. Always respond with valid JSON.`;

	const userPrompt = `I'm planning a trip to ${destination}.
${existingItems.length ? `I already have these planned: ${existingItems.join(', ')}.` : ''}
${interests.length ? `My interests: ${interests.join(', ')}.` : ''}

Suggest 5 additional things to do or see that I might be missing.

Respond ONLY with valid JSON (no markdown, no code fences):
{
  "suggestions": [
    {
      "name": "Activity or place name",
      "description": "Why you should visit (1-2 sentences)",
      "type": "museum|monument|food|walk|market|performance|other",
      "estimatedCost": <number in INR or 0 for free>,
      "bestTime": "When to go"
    }
  ]
}`;

	const reply = await chatCompletion(
		[
			{ role: 'system', content: systemPrompt },
			{ role: 'user', content: userPrompt },
		],
		{ temperature: 0.8 },
	);

	try {
		const cleaned = reply.replace(/```json?\s*/gi, '').replace(/```\s*/g, '').trim();
		return JSON.parse(cleaned);
	} catch {
		return { raw: reply };
	}
}

module.exports = {
	chatCompletion,
	generateTripItinerary,
	getCulturalContext,
	getTripSuggestions,
};
