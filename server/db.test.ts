import 'dotenv/config';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';

let prisma: PrismaClient;
let pool: Pool;

beforeAll(() => {
    const connectionString = process.env.DATABASE_URL;
    pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);
    prisma = new PrismaClient({ adapter });
});

afterAll(async () => {
    await prisma.$disconnect();
    await pool.end();
});

describe('Database Operations - Exercise Model', () => {
    it('should have the Exercise model defined in PrismaClient', () => {

        // Αυτό το test θα ελέγξει αν το Prisma Client έχει ανανεωθεί.
        // Αν αποτύχει, σημαίνει ότι χρειάζεται `npx prisma generate`.
        expect(prisma.exercise, 'The Exercise model is undefined. Please run `npx prisma generate`.').toBeDefined();
    });

    it('should be able to insert and delete a dummy exercise', async () => {

        // Προσπέλαση της βάσης χωρίς το API και το Gemini
        const testExercise = await (prisma as any).exercise.create({
            data: {
                title: 'Automated Test Exercise',
                content: 'Test content with $e^{i\\pi} + 1 = 0$',
                difficulty: 3,
                isPublic: false,
                ownerId: 'user_1'
            }
        });

        expect(testExercise.id).toBeDefined();
        expect(testExercise.content).toContain('Test content');

        // Καθαρισμός μετά το test
        await (prisma as any).exercise.delete({
            where: { id: testExercise.id }
        });
    });
});
