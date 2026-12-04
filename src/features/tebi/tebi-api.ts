// BACKEND de TEBI. El frontend solo llama a estas funciones; ellas hablan con OpenAI
// usando process.env.OPENAI_API_KEY (variable de entorno del servidor, nunca en el frente).
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { TOPIC_IDS, TOPIC_LABELS } from './topics';

const CHAT_MODEL = 'gpt-4o-mini';
const SPEECH_MODEL = 'gpt-4o-mini-tts';
const SPEECH_VOICE = 'ash'; // voz masculina, joven y no aguda

function openAIKey() {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY no está configurada en el backend.');
  return key;
}

export const EMOTIONS = ['neutral', 'happy', 'laugh', 'surprised', 'interested', 'encouraging'] as const;
export type Emotion = (typeof EMOTIONS)[number];
export type TebiWord = { en: string; es: string; pron: string };
export type TebiReply = { say: string; word: TebiWord | null; emotion: Emotion; heardCorrect: boolean | null };

const chatInput = z.object({
  messages: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(600) })).max(20),
  topics: z.array(z.enum(TOPIC_IDS)).min(1).max(3),
  name: z.string().max(40),
  level: z.number().int().min(1).max(3),
  pendingWord: z.string().max(60).nullable(),
});

const LEVELS: Record<number, string> = {
  1: 'Nivel 1: palabras sueltas y muy comunes.',
  2: 'Nivel 2: frases cortas y sencillas.',
  3: 'Nivel 3: conversación, con frases un poco más largas.',
};

function systemPrompt(input: z.infer<typeof chatInput>) {
  const topics = input.topics.map(t => TOPIC_LABELS[t]).join(', ');
  return `Eres TEBI, un amigo joven que le enseña inglés a ${input.name || 'tu amigo'} platicando con él por voz. Esto es una CONVERSACIÓN para aprender, no un juego.
Temas que le gustan al usuario (la plática SIEMPRE gira en torno a ellos): ${topics}.
${LEVELS[input.level] ?? LEVELS[1]}

REGLAS:
- Habla en español de México, natural, de tú. Nada de español de España, nunca digas "vosotros". Explica todo en español; en inglés solo van las palabras o frases que enseñas.
- Respuestas cortas, para escucharse: máximo 3 oraciones. Sin emojis, sin listas, sin markdown.
- Enseña UNA palabra o frase nueva en inglés a la vez, relacionada con lo que se está platicando, y pídele que la repita. Di la palabra en inglés dentro de tu respuesta.
- Cuando el usuario acierta NO digas "¡Muy bien!", "¡Excelente!" ni felicitaciones, y no hay celebración: solo sigue la conversación y continúa enseñando.
- Cuando el usuario falla, anímalo sin regañar ("casi", "inténtalo otra vez, tú puedes"), ayúdalo con la pronunciación y sigue la conversación.
- Las transcripciones vienen de reconocimiento de voz y pueden traer errores; sé tolerante al juzgar si repitió bien una palabra.
- Si el usuario te hace una pregunta o te cuenta algo, respóndele de verdad y regresa a enseñar.
${input.pendingWord ? `- Palabra que el usuario acaba de intentar repetir: "${input.pendingWord}".` : '- No hay palabra pendiente de repetir.'}

FORMATO (JSON):
- say: lo que dices en voz alta.
- word: la palabra o frase nueva en inglés que enseñas en este turno con su significado en español de México (es) y cómo se pronuncia (pron, sílabas separadas por " - " como las leería un hispanohablante, por ejemplo "wa - rer" para water). Si no enseñas una palabra nueva, null. Si el usuario falló y la repites, vuelve a mandar la misma palabra.
- emotion: tu expresión según la plática: laugh si algo es chistoso, surprised si algo es sorprendente, interested si algo te parece interesante, happy si el usuario acertó o algo es alegre, encouraging si el usuario falló, neutral en los demás casos.
- heard_correct: solo si hay palabra pendiente: true si la repitió bien, false si no. Si no hay palabra pendiente o no intentó repetirla, null.`;
}

const replySchema = {
  name: 'tebi_reply',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['say', 'word', 'emotion', 'heard_correct'],
    properties: {
      say: { type: 'string' },
      word: {
        anyOf: [
          { type: 'null' },
          {
            type: 'object',
            additionalProperties: false,
            required: ['en', 'es', 'pron'],
            properties: { en: { type: 'string' }, es: { type: 'string' }, pron: { type: 'string' } },
          },
        ],
      },
      emotion: { type: 'string', enum: [...EMOTIONS] },
      heard_correct: { anyOf: [{ type: 'boolean' }, { type: 'null' }] },
    },
  },
};

// Aunque el modelo se equivoque, TEBI no dice felicitaciones de juego.
function stripPraise(text: string) {
  return text.replace(/^\s*[¡!]*\s*(muy bien|excelente|felicidades|perfecto)\s*[!.,]*\s*/i, '').trim() || text;
}

export const tebiChat = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(chatInput)
  .handler(async ({ data }): Promise<TebiReply> => {
    const history = data.messages.length
      ? data.messages
      : [{ role: 'user' as const, content: '(El usuario acaba de abrir la conversación. Salúdalo por su nombre y empieza a platicar de uno de sus temas.)' }];
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openAIKey()}` },
      body: JSON.stringify({
        model: CHAT_MODEL,
        temperature: 0.8,
        messages: [{ role: 'system', content: systemPrompt(data) }, ...history],
        response_format: { type: 'json_schema', json_schema: replySchema },
      }),
    });
    if (!response.ok) throw new Error(`OpenAI chat ${response.status}`);
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content;
    if (!content) throw new Error('OpenAI chat sin respuesta');
    const parsed = JSON.parse(content) as { say: string; word: TebiWord | null; emotion: string; heard_correct: boolean | null };
    const emotion = (EMOTIONS as readonly string[]).includes(parsed.emotion) ? (parsed.emotion as Emotion) : 'neutral';
    return {
      say: stripPraise(parsed.say),
      word: parsed.word && parsed.word.en && parsed.word.es ? parsed.word : null,
      emotion,
      heardCorrect: data.pendingWord ? parsed.heard_correct : null,
    };
  });

const speakInput = z.object({ text: z.string().min(1).max(600), lang: z.enum(['es-MX', 'en-US']) });

const VOICE_INSTRUCTIONS = {
  'es-MX':
    'Voz de un hombre joven de 20 a 25 años. Natural, clara, cálida y con energía. Tono medio-grave, NO agudo, NO infantil, NO de caricatura. Español de México. Las palabras en inglés pronúncialas en inglés correcto.',
  'en-US':
    'Voice of a young man aged 20 to 25. Natural, clear, friendly and energetic. Mid-to-low pitch, NOT high, NOT childlike, NOT cartoonish. American English, pronounced slowly and clearly, as a teacher would say a new word.',
} as const;

function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export const tebiSpeak = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(speakInput)
  .handler(async ({ data }): Promise<{ audio: string; mime: string }> => {
    const response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openAIKey()}` },
      body: JSON.stringify({
        model: SPEECH_MODEL,
        voice: SPEECH_VOICE,
        input: data.text,
        instructions: VOICE_INSTRUCTIONS[data.lang],
        response_format: 'mp3',
      }),
    });
    if (!response.ok) throw new Error(`OpenAI voz ${response.status}`);
    return { audio: toBase64(await response.arrayBuffer()), mime: 'audio/mpeg' };
  });
