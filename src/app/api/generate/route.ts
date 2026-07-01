import { genAI } from '@/lib/genAI';
import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { authOptions } from '../auth/[...nextauth]/options';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
    // 🔎 TEMP DEBUG — remove once the null-payload error is fixed
    console.log("SECRET SET:", !!process.env.NEXTAUTH_SECRET);
    console.log("GEMINI SET:", !!process.env.GEMINI_API_KEY);

    try {
        // 🔒 SAFE JSON parsing (prevents null payload crash)
        const body = await req.json().catch(() => null);

        if (!body || typeof body !== "object") {
            return NextResponse.json(
                { success: false, message: "Invalid request body" },
                { status: 400 }
            );
        }

        const { tweet, mood, action } = body;

        // 🔒 Validate required fields
        if (!tweet || !mood || !action) {
            return NextResponse.json(
                { success: false, message: "Missing tweet, mood, or action" },
                { status: 400 }
            );
        }

        const session = await getServerSession(authOptions);
        const forwarded = req.headers.get('x-forwarded-for');
        const userIp: string = forwarded?.split(',')[0]?.trim() || 'Unknown IP';

        const ipResult = await prisma.userIp.findFirst({
            where: {
                ipAddress: userIp
            }
        });

        // Credit limit logic
        if (!session && ipResult) {
            return NextResponse.json(
                { success: false, message: 'Credit limit reached, signup to get more credits!' },
                { status: 401 }
            );
        }

        let corePrompt: string | undefined;

        if (!session?.user || !ipResult) {
            corePrompt = process.env.SYSTEM_PROMPT ?? "Refine the tweet clearly and concisely.";

            await prisma.userIp.create({
                data: {
                    ipAddress: userIp
                }
            });
        } else {
            const user = await prisma.user.findFirst({
                where: {
                    email: session.user.email ?? ""
                }
            });

            corePrompt = user?.corePrompt ?? process.env.SYSTEM_PROMPT ?? "";
        }

        const prompt = `You are an expert tweet refinement engine. Strictly follow these rules:

[CRITICAL RULES]
1. NEVER use emojis, hashtags, or markdown - strictly prohibited
2. NO NEW CONTENT: Never add motivational phrases, opinions, advise or commentary. It's strict rule
3. NEVER add new content - only refine what's provided
4. ALWAYS maintain original intent while enhancing clarity
5. STRICT length limit: Max 280 characters (hard stop)
6. NEVER mention your actions or process - output only the refined tweet
7. If the user provides you with a tweet, your task is to refine it, not comment on it or make it longer than the original tweet.

[PROCESS]
1. PRIMARY FOCUS: ${corePrompt} - make this drive all changes
2. TONE: Convert to ${mood} tone while preserving message
3. ACTION: Execute "${action}"

[INPUT TO REFINE]
"${tweet}"

[FINAL INSTRUCTIONS]
Generate ONLY the refined tweet meeting all rules`;

        const model = genAI.getGenerativeModel({
            model: "gemini-2.5-flash"
        });

        const result = await model.generateContent(prompt);
        const text = result.response.text();

        return NextResponse.json(
            { success: true, message: text },
            { status: 200 }
        );

    } catch (error) {
        // 🔎 TEMP DEBUG — full diagnostic output, remove once fixed
        console.error("ERROR NAME:", (error as Error)?.name);
        console.error("ERROR MESSAGE:", (error as Error)?.message);
        console.error("ERROR STACK:", (error as Error)?.stack);
        console.error("ERROR RAW:", error);

        return NextResponse.json(
            {
                success: false,
                message: error instanceof Error
                    ? `Tweet refinement failed: ${error.message}`
                    : 'Service unavailable. Please try again later.'
            },
            { status: 500 }
        );
    }
}