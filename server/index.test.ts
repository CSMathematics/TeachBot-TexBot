import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from './index';

describe('Express API Tests', () => {
    let createdSyllabusId: string | null = null;
    const testOwnerId = 'user_1'; // Seeded default user

    describe('User API', () => {
        it('Should fetch default user', async () => {
            const response = await request(app).get('/api/user/default');
            expect([200, 404]).toContain(response.status); // Might be 404 if not seeded yet
            if (response.status === 200) {
                expect(response.body).toHaveProperty('email');
            }
        });
    });

    describe('Syllabus API', () => {
        it('Should create a new syllabus', async () => {
            const payload = {
                name: 'Test Syllabus Integration',
                type: 'PERSONAL',
                ownerId: testOwnerId,
                gradeLevel: 'A_LYCEUM'
            };

            const response = await request(app).post('/api/syllabus').send(payload);
            expect(response.status).toBe(201);
            expect(response.body).toHaveProperty('id');
            expect(response.body.name).toBe(payload.name);

            createdSyllabusId = response.body.id;
        });

        it('Should fetch syllabuses for owner', async () => {
            const response = await request(app).get(`/api/syllabus?ownerId=${testOwnerId}`);
            expect(response.status).toBe(200);
            expect(Array.isArray(response.body)).toBe(true);
            expect(response.body.length).toBeGreaterThanOrEqual(1);
            const found = response.body.find((s: any) => s.id === createdSyllabusId);
            expect(found).toBeDefined();
        });

        it('Should delete the created syllabus', async () => {
            // Clean up
            if (createdSyllabusId) {
                const response = await request(app).delete(`/api/syllabus/${createdSyllabusId}`);
                expect(response.status).toBe(200);
                expect(response.body).toHaveProperty('success', true);
            }
        });
    });
});
