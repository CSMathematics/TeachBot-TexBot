import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    console.log("Fetching last exercise...");
    const lastExercise = await prisma.exercise.findFirst({
        orderBy: { createdAt: 'desc' },
        include: { topic: true }
    });

    if (!lastExercise) {
        console.log("No exercises found.");
        return;
    }

    console.log(`Exercise: "${lastExercise.title}"`);
    if (!lastExercise.topic) {
        console.log("No topic mapped.");
        return;
    }

    let current = lastExercise.topic as any;
    console.log(`- Base Topic: [${current.nodeType}] ${current.title}`);

    while (current.parentId) {
        const parent = await prisma.syllabusNode.findUnique({
            where: { id: current.parentId }
        });
        if (!parent) {
            console.log("  -> Parent ID not found:", current.parentId);
            break;
        }
        console.log(`  -> Parent: [${parent.nodeType}] ${parent.title}`);
        current = parent;
    }
}

main().catch(console.error).finally(() => prisma.$disconnect());
