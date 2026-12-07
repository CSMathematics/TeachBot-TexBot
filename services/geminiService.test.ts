import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateExam, generateExercises, listAvailableModels, getPrerequisiteSuggestion } from './geminiService';
import * as agentApi from './agentApiService';

// Mock the GoogleGenAI class locally
const mockGenerateContent = vi.fn();
vi.mock('@google/genai', () => ({
    GoogleGenAI: class {
        models = {
            generateContent: mockGenerateContent
        };
    }
}));

// Partially mock agentApiService
vi.mock('./agentApiService', () => ({
    checkBackendHealth: vi.fn(),
    apiGenerateExam: vi.fn(),
    apiGenerateExercises: vi.fn()
}));

// Mock global fetch for listAvailableModels
const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

describe('geminiService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();

        // Setup a dummy API key to avoid initialization errors
        localStorage.setItem('edutex-settings', JSON.stringify({ geminiApiKey: 'test-genai-key' }));

        // Default mock fetch for listAvailableModels
        fetchMock.mockResolvedValue({
            ok: true,
            statusText: 'OK',
            json: async () => ({ models: [{ name: 'models/gemini-pro', supportedGenerationMethods: ['generateContent'] }] })
        });
    });

    describe('generateExam', () => {
        const dummyParams = {
            topic: 'Algebra',
            gradeLevel: 'High School',
            difficulty: 3,
            questionCount: 5,
            includeSolutions: false
        };

        it('should use backend apiGenerateExam if checkBackendHealth is true', async () => {
            vi.mocked(agentApi.checkBackendHealth).mockResolvedValueOnce(true);
            const backendApiResponse = { id: 'backend-1', title: 'Backend Exam' };
            vi.mocked(agentApi.apiGenerateExam).mockResolvedValueOnce(backendApiResponse as any);

            const exam = await generateExam(dummyParams);
            expect(agentApi.checkBackendHealth).toHaveBeenCalled();
            expect(agentApi.apiGenerateExam).toHaveBeenCalledWith(
                expect.objectContaining(dummyParams)
            );
            expect(exam).toEqual(backendApiResponse);
            expect(mockGenerateContent).not.toHaveBeenCalled();
        });

        it('should fallback to direct Gemini API if checkBackendHealth is false', async () => {
            vi.mocked(agentApi.checkBackendHealth).mockResolvedValueOnce(false);

            // Setup mock response from Gemini
            mockGenerateContent.mockResolvedValueOnce({
                text: JSON.stringify({
                    title: 'Gemini Exam',
                    subject: 'Math',
                    gradeLevel: 'High School',
                    durationMinutes: 45,
                    difficulty: 4,
                    questions: []
                })
            });

            const exam = await generateExam(dummyParams);
            expect(agentApi.checkBackendHealth).toHaveBeenCalled();
            expect(agentApi.apiGenerateExam).not.toHaveBeenCalled();
            expect(mockGenerateContent).toHaveBeenCalled();

            expect(exam.title).toBe('Gemini Exam');
            expect(exam.durationMinutes).toBe(45);
            expect(exam.questions).toBeInstanceOf(Array);
        });

        it('should properly strip markdown block from Gemini JSON output', async () => {
            vi.mocked(agentApi.checkBackendHealth).mockResolvedValueOnce(false);

            mockGenerateContent.mockResolvedValueOnce({
                text: "```json\n{\n\"title\": \"Stripped Exam\",\n\"questions\": []\n}\n```"
            });

            const exam = await generateExam(dummyParams);
            expect(exam.title).toBe('Stripped Exam');
        });

        it('should fall back to Gemini API if checkBackendHealth throws an error', async () => {
            vi.mocked(agentApi.checkBackendHealth).mockRejectedValueOnce(new Error('Network error'));

            mockGenerateContent.mockResolvedValueOnce({
                text: JSON.stringify({
                    title: 'Fallback Exam'
                })
            });

            const exam = await generateExam(dummyParams);
            expect(exam.title).toBe('Fallback Exam');
        });
    });

    describe('listAvailableModels', () => {
        it('should return a list of parsed model names', async () => {
            const models = await listAvailableModels();
            expect(fetchMock).toHaveBeenCalledWith('https://generativelanguage.googleapis.com/v1beta/models?key=test-genai-key');
            expect(models).toEqual(['gemini-pro']);
        });

        it('should return fallback list on fetch failure', async () => {
            fetchMock.mockRejectedValueOnce(new Error('Fetch failed'));
            const models = await listAvailableModels();
            expect(models).toContain('gemini-2.5-flash');
            expect(models).toContain('gemini-2.5-pro');
        });
    });

    describe('getPrerequisiteSuggestion', () => {
        it('should request suggestion from Gemini cleanly', async () => {
            mockGenerateContent.mockResolvedValueOnce({
                text: "Derivative basics, Limits"
            });

            const result = await getPrerequisiteSuggestion('Derivatives', 'Section');
            expect(mockGenerateContent).toHaveBeenCalled();
            expect(result).toBe('Derivative basics, Limits');
        });

        it('should throw an error if model generation fails completely', async () => {
            mockGenerateContent.mockRejectedValueOnce(new Error('Quota exceeded'));
            await expect(getPrerequisiteSuggestion('Limits', 'Chapter')).rejects.toThrow('Quota exceeded');
        });
    });

    describe('provider selection (OpenRouter)', () => {
        const setOpenrouter = (extra: Record<string, unknown> = {}) => {
            localStorage.setItem('edutex-settings', JSON.stringify({
                provider: 'openrouter',
                openrouterApiKey: 'sk-or-test',
                openrouterModel: 'anthropic/claude-3.5-sonnet',
                ...extra,
            }));
        };

        const openrouterResponse = (content: string) => ({
            ok: true,
            json: async () => ({ choices: [{ message: { content } }] }),
        });

        it('generateExam calls OpenRouter directly and skips the backend', async () => {
            setOpenrouter();
            fetchMock.mockResolvedValueOnce(openrouterResponse(JSON.stringify({
                title: 'OpenRouter Exam', questions: [],
            })));

            const exam = await generateExam({ topic: 'Algebra', gradeLevel: 'Β Λυκείου', difficulty: 3, questionCount: 2, includeSolutions: true });

            expect(agentApi.checkBackendHealth).not.toHaveBeenCalled();
            expect(mockGenerateContent).not.toHaveBeenCalled();
            expect(fetchMock).toHaveBeenCalledWith(
                'https://openrouter.ai/api/v1/chat/completions',
                expect.objectContaining({ method: 'POST' })
            );
            const body = JSON.parse(fetchMock.mock.calls[0][1].body);
            expect(body.model).toBe('anthropic/claude-3.5-sonnet');
            expect(exam.title).toBe('OpenRouter Exam');
        });

        it('generateExercises calls OpenRouter when selected', async () => {
            setOpenrouter();
            fetchMock.mockResolvedValueOnce(openrouterResponse(JSON.stringify({
                exercises: [{ latex: 'Solve $x=1$.', solution: 'x=1', metadata: { difficulty: 'easy' } }],
            })));

            const result = await generateExercises({ topic: 'Algebra', difficulty: 'easy', count: 1 });

            expect(agentApi.checkBackendHealth).not.toHaveBeenCalled();
            expect(result.count).toBe(1);
            expect(result.exercises[0].latex).toBe('Solve $x=1$.');
        });

        it('getPrerequisiteSuggestion calls OpenRouter when selected', async () => {
            setOpenrouter();
            fetchMock.mockResolvedValueOnce(openrouterResponse('Όρια, Συνέχεια'));

            const result = await getPrerequisiteSuggestion('Παράγωγος', 'Ενότητα');
            expect(result).toBe('Όρια, Συνέχεια');
            expect(mockGenerateContent).not.toHaveBeenCalled();
        });

        it('throws a clear error when the OpenRouter key is missing', async () => {
            setOpenrouter({ openrouterApiKey: '' });
            await expect(generateExercises({ topic: 'Algebra', difficulty: 'easy', count: 1 }))
                .rejects.toThrow(/OpenRouter API key/);
        });

        it('generateExercises uses the backend when provider is gemini (default)', async () => {
            vi.mocked(agentApi.checkBackendHealth).mockResolvedValueOnce(true);
            vi.mocked(agentApi.apiGenerateExercises).mockResolvedValueOnce({ exercises: [], count: 0 });

            await generateExercises({ topic: 'Algebra', difficulty: 'easy', count: 1 });

            expect(agentApi.apiGenerateExercises).toHaveBeenCalled();
            expect(fetchMock).not.toHaveBeenCalledWith('https://openrouter.ai/api/v1/chat/completions', expect.anything());
        });
    });
});
