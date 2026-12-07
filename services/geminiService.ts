import { Exam, GenerationParams, ExerciseParams, ExerciseResult } from "../types";
import { apiGenerateExam, apiGenerateExercises, checkBackendHealth } from "./agentApiService";
import { ModelConfig } from "../lib/modelConfig";

// ─── Settings & provider selection ──────────────────────────────────

export type AiProvider = 'gemini' | 'openrouter' | 'nvidia';

/** Read settings from localStorage (exported for other services) */
export const readSettings = (): any => {
  try {
    return JSON.parse(localStorage.getItem('edutex-settings') || '{}');
  } catch {
    return {};
  }
};

/** Which AI provider the user has selected in Settings (default: Gemini). */
export const getProvider = (): AiProvider => {
  const provider = readSettings().provider;
  if (provider === 'openrouter') return 'openrouter';
  if (provider === 'nvidia') return 'nvidia';
  return 'gemini';
};

/** Get Gemini API key from settings or env (exported for other services) */
export const getApiKey = (): string | undefined => {
  const settings = readSettings();
  if (settings.geminiApiKey) return settings.geminiApiKey;
  return import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.VITE_API_KEY || process.env.GEMINI_API_KEY;
};

// ─── OpenRouter (OpenAI-compatible) client ──────────────────────────

async function callOpenRouter(prompt: string, model?: string): Promise<string> {
  const settings = readSettings();
  const key = settings.openrouterApiKey;
  if (!key) throw new Error('Λείπει το OpenRouter API key. Προσθέστε το στις Ρυθμίσεις.');
  const modelToUse = model || settings.openrouterModel || 'anthropic/claude-3.5-sonnet';

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': typeof window !== 'undefined' ? window.location.origin : 'https://edutex.local',
      'X-Title': 'EduTeX',
    },
    body: JSON.stringify({
      model: modelToUse,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw new Error(err?.error?.message || `OpenRouter API error: ${response.status}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('Κενή απάντηση από το OpenRouter.');
  return text;
}

// ─── NVIDIA NIM (OpenAI-compatible) client ──────────────────────────

async function callNvidiaNim(prompt: string, model?: string): Promise<string> {
  const settings = readSettings();
  const key = settings.nvidiaApiKey;
  if (!key) throw new Error('Λείπει το NVIDIA NIM API key. Προσθέστε το στις Ρυθμίσεις.');
  const modelToUse = model || settings.nvidiaModel || 'nvidia/nemotron-3-ultra-550b-a55b';

  let response: Response;
  try {
    response = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: modelToUse,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: 8192,
      }),
    });
  } catch (networkError) {
    // Browser CORS policy blocks direct calls to integrate.api.nvidia.com —
    // NVIDIA NIM requests must go through the Python Agent backend.
    throw new Error(
      'Αποτυχία σύνδεσης με το NVIDIA NIM API. Οι άμεσες κλήσεις από τον browser μπλοκάρονται από CORS — ' +
      'χρειάζεται ο Python Agent backend (EduTeX_Agents) για NVIDIA μοντέλα.'
    );
  }

  if (!response.ok) {
    const err = await response.json().catch(() => null);
    throw new Error(err?.error?.message || `NVIDIA NIM API error: ${response.status}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('Κενή απάντηση από το NVIDIA NIM.');
  return text;
}

// ─── Gemini Direct Client ───────────────────────────────────────────

const getAi = async () => {
  const key = getApiKey();
  if (!key) throw new Error("API Key is missing. Please configure it in Settings or .env");
  // Dynamic import: keeps the heavy @google/genai SDK out of the shared bundle;
  // it is only fetched when a direct Gemini call is actually made.
  const { GoogleGenAI } = await import('@google/genai');
  return new GoogleGenAI({ apiKey: key });
};

/** Strip markdown fences some models wrap JSON in. */
const cleanJsonText = (text: string): string => text.replace(/```json\n?|```/g, '').trim();

// ─── Helper: Resolve provider + model from override or settings ─────

interface ResolvedModel {
  provider: AiProvider;
  model: string;
  useBackend: boolean;
}

function resolveModel(override?: ModelConfig): ResolvedModel {
  if (override) {
    return {
      provider: override.provider,
      model: override.model,
      useBackend: override.provider === 'nvidia' || override.provider === 'gemini',
    };
  }
  const provider = getProvider();
  const settings = readSettings();
  const modelKey = `${provider}Model` as keyof typeof settings;
  const model = (settings[modelKey] as string) || 
    (provider === 'gemini' ? 'gemini-2.5-flash' :
     provider === 'openrouter' ? 'anthropic/claude-3.5-sonnet' :
     'nvidia/nemotron-3-ultra-550b-a55b');
  return {
    provider,
    model,
    useBackend: provider === 'nvidia' || provider === 'gemini',
  };
}

// ─── Exam Generation ────────────────────────────────────────────────

export const generateExam = async (
  params: GenerationParams,
  modelOverride?: ModelConfig
): Promise<Exam> => {
  const { provider, model, useBackend } = resolveModel(modelOverride);

  // Try API backend first for providers supported by backend.
  // NOTE: only an *unreachable* backend falls back to direct calls; errors
  // returned by a working backend are real agent errors and must surface
  // (a direct NVIDIA fallback would just mask them behind a CORS failure).
  if (useBackend) {
    let backendAvailable = false;
    try {
      backendAvailable = await checkBackendHealth();
    } catch {
      backendAvailable = false;
    }
    if (backendAvailable) {
      console.log(`[EduTeX] Using Python Agent backend with ${provider} provider (model: ${model})`);
      return await apiGenerateExam({ ...params, provider, model });
    }
    console.warn(`[EduTeX] Backend unavailable, falling back to direct ${provider} API`);
  }

  // Direct API calls (fallback or OpenRouter)
  if (provider === 'nvidia') {
    console.log(`[EduTeX] Using NVIDIA NIM provider (direct) - model: ${model}`);
    const text = await callNvidiaNim(buildExamPrompt(params), model);
    return parseExamResponse(cleanJsonText(text), params);
  }

  if (provider === 'openrouter') {
    console.log(`[EduTeX] Using OpenRouter provider - model: ${model}`);
    const text = await callOpenRouter(buildExamPrompt(params), model);
    return parseExamResponse(cleanJsonText(text), params);
  }

  // Fallback: direct Gemini API
  console.log(`[EduTeX] Using Gemini API fallback - model: ${model}`);
  return generateExamViaGemini(params, model);
};

function buildExamPrompt(params: GenerationParams): string {
  return `
    Act as EduTeX, an advanced AI system for generating Math and Physics exams in LaTeX.
    
    You are composed of 4 agents:
    1. Curriculum Architect: Structures the exam based on grade ${params.gradeLevel} and topic "${params.topic}".
    2. Math Generator: Creates unique problems.
    3. Solver & Validator: Solves them to ensure correctness.
    4. LaTeX Typesetter: Formats everything in clean LaTeX.

    Generate a JSON response representing a full exam with ${params.questionCount} questions.
    Difficulty Level: ${params.difficulty} (on a scale of 1-5, where 5 is Olympiad level).
    ${params.difficultyDistribution ? `Difficulty Distribution: ${params.difficultyDistribution.easy}% Easy, ${params.difficultyDistribution.medium}% Medium, ${params.difficultyDistribution.hard}% Hard.` : ''}
    ${params.exerciseTypes && params.exerciseTypes.length > 0 ? `Include ONLY the following exercise types: ${params.exerciseTypes.join(', ')}.` : ''}
    
    The response MUST strictly follow this schema:
    {
      "title": "Exam Title",
      "subject": "Math or Physics",
      "gradeLevel": "${params.gradeLevel}",
      "durationMinutes": 60,
      "difficulty": 75,
      "questions": [
        {
          "id": "q1",
          "content": "Question text mixed with LaTeX. Wrap inline math in $...$ and display equations in $$...$$.",
          "solution": "Solution with mixed text and LaTeX. Wrap inline math in $...$ and display equations in $$...$$.",
          "difficulty": "Medium",
          "points": 10,
          "type": "Calculus",
          "tags": ["Derivatives", "Chain Rule"]
        }
      ]
    }

    Ensure LaTeX is valid (escape backslashes properly in JSON).
    Use $...$ for inline math and $$...$$ for display math (equations).
    Use \\begin{align*}...\\end{align*} inside $$...$$ for multi-line equations.
    Do not add markdown formatting like \`\`\`json or \`\`\` around the response.
  `;
}

function parseExamResponse(cleanedText: string, params: GenerationParams): Exam {
  const parsedData = JSON.parse(cleanedText);
  console.log("[EduTeX] Parsed Data:", parsedData);

  return {
    title: parsedData.title || `Διαγώνισμα: ${params.topic}`,
    subject: parsedData.subject || params.topic,
    gradeLevel: parsedData.gradeLevel || params.gradeLevel,
    durationMinutes: typeof parsedData.durationMinutes === 'number' ? parsedData.durationMinutes : 60,
    difficulty: typeof parsedData.difficulty === 'number' ? parsedData.difficulty : params.difficulty,
    questions: Array.isArray(parsedData.questions) ? parsedData.questions : [],
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  } as Exam;
}

/** Direct Gemini API call (fallback mode) */
async function generateExamViaGemini(params: GenerationParams, model?: string): Promise<Exam> {
  const ai = await getAi();
  const modelId = model || readSettings().geminiModel || 'gemini-2.5-flash';

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: buildExamPrompt(params),
      config: {
        responseMimeType: "application/json"
      }
    });

    const responseText = response.text;
    console.log("[EduTeX] Gemini Raw Response:", responseText);
    if (!responseText) throw new Error("No response from Gemini");

    return parseExamResponse(cleanJsonText(responseText), params);
  } catch (error) {
    console.error("Error generating exam:", error);
    throw error;
  }
}

// ─── Exercise Generation ────────────────────────────────────────────

function buildExercisesPrompt(params: ExerciseParams): string {
  const types = params.exerciseTypes && params.exerciseTypes.length > 0
    ? `Include ONLY the following exercise types: ${params.exerciseTypes.join(', ')}.`
    : '';
  const remedial = params.mode === 'remedial' && params.mistakes && params.mistakes.length > 0
    ? `The student struggles with: ${params.mistakes.join('; ')}. Target these weaknesses.`
    : '';

  return `
    Act as EduTeX Exercise Generator, an expert math teacher creating exercises in LaTeX.

    Generate ${params.count} ${params.difficulty} exercises for the topic: "${params.topic}".
    ${types}
    ${remedial}

    Respond ONLY with valid JSON (no markdown), strictly following this schema:
    {
      "exercises": [
        {
          "latex": "Exercise text mixed with LaTeX. Wrap inline math in $...$ and display equations in $$...$$.",
          "solution": "Step-by-step solution with mixed text and LaTeX ($...$ / $$...$$).",
          "metadata": { "difficulty": "${params.difficulty}", "tags": ["topic tag"] }
        }
      ]
    }

    Ensure LaTeX is valid (escape backslashes properly in JSON).
    Do not add markdown formatting like \`\`\`json or \`\`\` around the response.
  `;
}

function parseExercisesResponse(text: string): { exercises: ExerciseResult[]; count: number } {
  const parsed = JSON.parse(cleanJsonText(text));
  const exercises: ExerciseResult[] = Array.isArray(parsed.exercises) ? parsed.exercises : [];
  return { exercises, count: exercises.length };
}

/**
 * Provider-aware exercise generation:
 * - OpenRouter: direct call
 * - NVIDIA NIM: Python agent backend first, direct NVIDIA API as fallback
 * - Gemini: Python agent backend first, direct Gemini API as fallback
 */
export const generateExercises = async (
  params: ExerciseParams,
  modelOverride?: ModelConfig
): Promise<{ exercises: ExerciseResult[]; count: number }> => {
  const { provider, model, useBackend } = resolveModel(modelOverride);

  // Try API backend first for providers supported by backend.
  // Only an unreachable backend falls back to direct calls (see generateExam).
  if (useBackend) {
    let backendAvailable = false;
    try {
      backendAvailable = await checkBackendHealth();
    } catch {
      backendAvailable = false;
    }
    if (backendAvailable) {
      console.log(`[EduTeX] Using Python Agent backend with ${provider} provider for exercises (model: ${model})`);
      return await apiGenerateExercises({ ...params, provider, model });
    }
    console.warn(`[EduTeX] Backend unavailable, falling back to direct ${provider} API`);
  }

  // Direct API calls
  if (provider === 'nvidia') {
    console.log(`[EduTeX] Using NVIDIA NIM provider for exercises (direct) - model: ${model}`);
    return parseExercisesResponse(await callNvidiaNim(buildExercisesPrompt(params), model));
  }

  if (provider === 'openrouter') {
    console.log(`[EduTeX] Using OpenRouter provider for exercises - model: ${model}`);
    return parseExercisesResponse(await callOpenRouter(buildExercisesPrompt(params), model));
  }

  const ai = await getAi();
  const modelId = model || readSettings().geminiModel || 'gemini-2.5-flash';
  const response = await ai.models.generateContent({
    model: modelId,
    contents: buildExercisesPrompt(params),
    config: { responseMimeType: 'application/json' },
  });
  if (!response.text) throw new Error('No response from Gemini');
  return parseExercisesResponse(response.text);
}

// ─── Prerequisite Suggestion ────────────────────────────────────────

/** Suggest prerequisites for a syllabus node using the selected provider */
export const getPrerequisiteSuggestion = async (
  title: string, 
  type: string, 
  context?: string,
  modelOverride?: ModelConfig
): Promise<string> => {
  const prompt = `
    Ως ειδικός παιδαγωγός μαθηματικών/φυσικής, πρότεινε προαπαιτούμενες γνώσεις για την ενότητα: "${title}" (${type}).
    ${context ? `Πλαίσιο: ${context}` : ''}
    
    Απάντησε ΜΟΝΟ με μια λίστα εννοιών χωρισμένων με κόμμα. Όχι επεξηγήσεις.
    Παράδειγμα: "Βασικά όρια, Συνέχεια συνάρτησης, Τριγωνομετρικοί αριθμοί"
  `;

  const { provider, model } = resolveModel(modelOverride);

  if (provider === 'nvidia') {
    const text = (await callNvidiaNim(prompt, model)).trim();
    if (!text) throw new Error('Κενή απάντηση από το NVIDIA NIM');
    return text;
  }

  if (provider === 'openrouter') {
    const text = (await callOpenRouter(prompt, model)).trim();
    if (!text) throw new Error('Κενή απάντηση από το OpenRouter');
    return text;
  }

  const ai = await getAi();
  const modelId = model || readSettings().geminiModel || 'gemini-2.5-flash';

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
    });
    const text = response.text?.trim() || "";
    if (!text) {
      throw new Error("Empty response from Gemini");
    }
    return text;
  } catch (error) {
    console.error("Gemini suggestion failed:", error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(String(error));
  }
};

// ─── Syllabus Generation ────────────────────────────────────────────

export interface SyllabusGenerationParams {
    content: string;
    exerciseTypes: { id: string; name: string; description?: string }[];
    gradeLevel: string;
    language?: 'el' | 'en';
    subject?: string;
}

export interface GeneratedSyllabusNode {
    Id: string;
    Name: string;
    Description?: string;
    nodeType: 'FIELD' | 'CHAPTER' | 'SECTION' | 'PARAGRAPH' | 'EXERCISE_TYPE' | 'CONTENT_ITEM';
    orderIndex: number;
    contentType?: 'THEORY' | 'METHODOLOGY';
    prerequisites?: string;
    children?: GeneratedSyllabusNode[];
}

export interface SyllabusGenerationResult {
    fields: GeneratedSyllabusNode[];
    exerciseTypeMappings: { sourceName: string; targetId: string; isNew: boolean }[];
}

export const generateSyllabusFromContent = async (
  params: SyllabusGenerationParams,
  modelOverride?: ModelConfig
): Promise<SyllabusGenerationResult> => {
  const { provider, model } = resolveModel(modelOverride);

  const exerciseTypesList = params.exerciseTypes
      .map(et => `- ${et.name}: ${et.description || 'No description'}`)
      .join('\n');

  const languagePrompt = params.language === 'en' 
      ? 'Respond in English.' 
      : 'Απάντησε στα Ελληνικά.';

  const prompt = `
Είσαι εξειδικευμένος AI (EduTeX Syllabus Architect) που μετατρέπει υλικό μαθήματος σε δομημένο πρόγραμμα σπουδών για την πλατφόρμα EduTeX.

${languagePrompt}

--- ΥΛΙΚΟ ΓΙΑ ΑΝΑΛΥΣΗ ---
${params.content}

--- ΔΙΑΘΕΣΙΜΑ ΕΙΔΗ ΑΣΚΗΣΕΩΝ ΣΤΗΝ ΠΛΑΤΦΌΡΜΑ ---
${exerciseTypesList || 'Δεν υπάρχουν προκαθορισμένα είδη ασκήσεων.'}

--- ΠΑΡΑΜΕΤΡΟΙ ---
Τάξη/Βαθμίδα: ${params.gradeLevel}
Μάθημα: ${params.subject || 'Μαθηματικά'}

--- ΟΔΗΓΙΕΣ ---
1. Ανάλυσε το υλικό και органωσε το σε πεδία (FIELD), κεφάλαια (CHAPTER), ενότητες (SECTION) και παραγράφους (PARAGRAPH).
2. Κάθε παράγραφος να έχει contentType: "THEORY" ή "METHODOLOGY".
3. Προσθέστε prerequisites όπου είναι απαραίτητα (π.χ. "Παραγώγιση, Όρια").
4. Αντιστοιχίστε τις ασκήσεις στα διαθέσιμα είδη ασκήσεων της πλατφόρμας.
5. Αν υπάρχει τύπος άσκησης που δεν υπάρχει, σημειώστε το ως νέο (isNew: true).
6. Δημιουργήστε λογική ιεραρχία: FIELD → CHAPTER → SECTION → PARAGRAPH.
7. Κάθε κόμβο να έχει μοναδικό Id (χρησιμοποιήστε UUID format), Name, orderIndex.
8. Το output να είναι ΜΟΝΟ valid JSON χωρίς markdown.

--- ΣΧΗΜΑ ΕΞΟΔΟΥ ---
{
  "fields": [
    {
      "Id": "uuid",
      "Name": "Όνομα Πεδίου",
      "Description": "Περιγραφή",
      "nodeType": "FIELD",
      "orderIndex": 0,
      "children": [
        {
          "Id": "uuid",
          "Name": "Όνομα Κεφαλαίου",
          "nodeType": "CHAPER",
          "orderIndex": 0,
          "prerequisites": "Προαπαιτούμενα εδώ",
          "children": [
            {
              "Id": "uuid",
              "Name": "Όνομα Ενότητας",
              "nodeType": "SECTION",
              "orderIndex": 0,
              "prerequisites": "Προαπαιτούμενα εδώ",
              "children": [
                {
                  "Id": "uuid",
                  "Name": "Όνομα Παραγράφου",
                  "nodeType": "PARAGRAPH",
                  "orderIndex": 0,
                  "contentType": "THEORY",
                  "prerequisites": "Προαπαιτούμενα εδώ",
                  "children": []
                }
              ]
            }
          ]
        }
      ]
    }
  ],
  "exerciseTypeMappings": [
    { "sourceName": "Όνομα από υλικό", "targetId": "uuid-από-πλατφόρμα", "isNew": false }
  ]
}
`;

  if (provider === 'nvidia') {
      const parsedData = JSON.parse(cleanJsonText(await callNvidiaNim(prompt, model)));
      if (!parsedData.fields || !Array.isArray(parsedData.fields)) {
          throw new Error("Invalid response structure: missing fields array");
      }
      return {
          fields: parsedData.fields,
          exerciseTypeMappings: parsedData.exerciseTypeMappings || []
      };
  }

  if (provider === 'openrouter') {
      const parsedData = JSON.parse(cleanJsonText(await callOpenRouter(prompt, model)));
      if (!parsedData.fields || !Array.isArray(parsedData.fields)) {
          throw new Error("Invalid response structure: missing fields array");
      }
      return {
          fields: parsedData.fields,
          exerciseTypeMappings: parsedData.exerciseTypeMappings || []
      };
  }

  const ai = await getAi();
  const modelId = model || readSettings().geminiModel || 'gemini-2.5-pro';
  try {
      const response = await ai.models.generateContent({
          model: modelId,
          contents: prompt,
          config: {
              responseMimeType: "application/json"
          }
      });

      const responseText = response.text;
      if (!responseText) throw new Error("No response from Gemini");

      const cleanedText = responseText.replace(/```json\n?|```/g, '').trim();

      const parsedData = JSON.parse(cleanedText);
      
      if (!parsedData.fields || !Array.isArray(parsedData.fields)) {
          throw new Error("Invalid response structure: missing fields array");
      }

      return {
          fields: parsedData.fields,
          exerciseTypeMappings: parsedData.exerciseTypeMappings || []
      };
  } catch (error) {
      console.error("Syllabus generation failed:", error);
      if (error instanceof Error) {
          throw error;
      }
      throw new Error(String(error));
  }
};

// ─── Model Listing ──────────────────────────────────────────────────

export const listAvailableModels = async (): Promise<string[]> => {
  try {
    const key = getApiKey();
    if (!key) return [];
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
    if (!response.ok) throw new Error(response.statusText);
    const data = await response.json();
    return data.models
      .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m: any) => m.name.replace('models/', ''));
  } catch (e) {
    console.error("Failed to list models", e);
    return ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.5-flash-lite'];
  }
};