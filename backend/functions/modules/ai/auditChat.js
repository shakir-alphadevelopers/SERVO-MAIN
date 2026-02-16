const { onRequest } = require("firebase-functions/v2/https");
const logger = require("firebase-functions/logger");
const { setCors } = require("../shared/cors");
const { callGeminiTextAnalysisWithFallback } = require("./gemini");
const admin = require("firebase-admin");

const CREDIT_COSTS = {
    CHAT_MESSAGE: 2,
    CHAT_WITH_VISUALIZATION: 3
};

// ============================================================================
// DEEP-DIVE CHAT HANDLER
// ============================================================================

/**
 * Handle deep-dive questions about specific findings
 */
async function handleDeepDiveQuestion(findingId, question, context, userId) {
    const startTime = Date.now();

    try {
        // Build context for Gemini
        const finding = context.finding;
        const conversationHistory = context.conversationHistory || [];

        const systemPrompt = `You are a senior data analyst helping users understand their campaign data.

FINDING CONTEXT:
- Title: ${finding.title}
- Category: ${finding.category}
- Summary: ${finding.summary}
- Key Metrics: ${finding.keyMetrics.map(m => `${m.label}: ${m.value}`).join(', ')}

CONVERSATION HISTORY:
${conversationHistory.map(msg => `${msg.role}: ${msg.content}`).join('\n')}

USER QUESTION: ${question}

Provide a detailed, actionable answer (3-4 paragraphs). Focus on:
1. Direct answer to the question
2. Data-backed evidence
3. Specific recommendations
4. Next steps

FORMATTING RULES:
- Use **Bold** for key metrics and important terms.
- Use bullet points for lists.
- Use > for important takeaways.
- Keep paragraphs short (max 3-4 lines).
- Do NOT use # headings, use **Bold Headers** instead.`;

        // Call Gemini for text-only response (MVP)
        const response = await callGeminiTextAnalysisWithFallback(
            systemPrompt,
            { temperature: 0.7, maxOutputTokens: 1000 }
        );

        // Generate follow-up questions
        const followUpQuestions = generateFollowUpQuestions(finding, question, response);

        return {
            answer: response,
            followUpQuestions,
            creditsUsed: CREDIT_COSTS.CHAT_MESSAGE,
            processingTime: Date.now() - startTime
        };

    } catch (error) {
        logger.error('deepDive.error', { error: error.message });
        throw error;
    }
}

/**
 * Generate contextual follow-up questions
 */
function generateFollowUpQuestions(finding, userQuestion, aiResponse) {
    // MVP: Simple rule-based follow-ups
    const category = finding.category;
    const baseQuestions = {
        CRITICAL: [
            'What is the root cause of this issue?',
            'How quickly should we act on this?',
            'What are the potential consequences if ignored?'
        ],
        OPPORTUNITY: [
            'What is the estimated ROI of this opportunity?',
            'What resources are needed to implement this?',
            'What are the risks of pursuing this?'
        ],
        ANOMALY: [
            'Is this a one-time event or recurring pattern?',
            'What external factors might explain this?',
            'Should we investigate this further?'
        ],
        DATA_QUALITY: [
            'How does this affect our analysis accuracy?',
            'Can we fix this data issue?',
            'What is the source of this data problem?'
        ],
        TREND: [
            'Will this trend continue?',
            'What is driving this trend?',
            'How can we capitalize on this trend?'
        ]
    };

    // Return 3 relevant questions
    const questions = baseQuestions[category] || baseQuestions.CRITICAL;
    return questions.slice(0, 3);
}

// ============================================================================
// CREDIT MANAGEMENT
// ============================================================================

async function checkUserCredits(userId, requiredCredits) {
    const db = admin.firestore();
    const userDoc = await db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
        throw new Error('User not found');
    }

    const userData = userDoc.data();
    const availableCredits = (userData.creditsLimit || 0) - (userData.creditsUsed || 0);

    return {
        available: availableCredits,
        required: requiredCredits,
        sufficient: availableCredits >= requiredCredits
    };
}

async function deductCredits(userId, amount, operation) {
    const db = admin.firestore();
    const userRef = db.collection('users').doc(userId);

    await db.runTransaction(async (transaction) => {
        const userDoc = await transaction.get(userRef);
        if (!userDoc.exists) {
            throw new Error('User not found');
        }

        const currentUsed = userDoc.data().creditsUsed || 0;
        transaction.update(userRef, {
            creditsUsed: currentUsed + amount,
            lastCreditDeduction: admin.firestore.FieldValue.serverTimestamp()
        });
    });

    // Log credit usage
    await db.collection('creditUsage').add({
        userId,
        amount,
        operation,
        timestamp: admin.firestore.FieldValue.serverTimestamp()
    });
}

// ============================================================================
// CLOUD FUNCTION EXPORT
// ============================================================================

const { onCall, HttpsError } = require("firebase-functions/v2/https");

exports.auditDeepDive = onCall(async (request) => {
    try {
        const { userId, findingId, question, context } = request.data;
        const authUserId = request.auth ? request.auth.uid : userId;

        if (!authUserId || !findingId || !question || !context?.finding) {
            throw new HttpsError('invalid-argument', 'Missing required fields: userId, findingId, question, context');
        }

        // Check user credits
        const requiredCredits = CREDIT_COSTS.CHAT_MESSAGE;
        const creditCheck = await checkUserCredits(authUserId, requiredCredits);

        if (!creditCheck.sufficient) {
            throw new HttpsError('resource-exhausted', 'Insufficient credits', {
                required: requiredCredits,
                available: creditCheck.available
            });
        }

        // Deduct credits
        await deductCredits(authUserId, requiredCredits, 'CHAT_MESSAGE');

        try {
            // Handle deep-dive question
            const result = await handleDeepDiveQuestion(findingId, question, context, authUserId);
            return result;

        } catch (analysisError) {
            // Note: We don't refund for chat failures (credits already consumed for API call)
            throw analysisError;
        }

    } catch (error) {
        logger.error('auditDeepDive.error', { error: error.message, stack: error.stack });
        if (error instanceof HttpsError) throw error;

        throw new HttpsError('internal', 'Deep-dive analysis failed: ' + error.message);
    }
});
