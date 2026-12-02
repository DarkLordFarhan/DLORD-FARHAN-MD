'use strict';

const aiCommand = require('../../ai');

// Leave headroom for this instruction within commands/ai.js's 6,000-character cap.
const MAX_REQUEST_LENGTH = 5600;
const PROGRAMMING_INSTRUCTION = [
    'You are a programming assistant. Help with software development questions, code explanation, debugging, and examples.',
    'Be accurate, state relevant assumptions, and keep code examples focused. Do not claim to have run code or access files unless the user provided that evidence.',
    'Answer this request:'
].join(' ');

module.exports = {
    command: 'programming',

    async run(context) {
        const request = typeof context.args === 'string' ? context.args.trim() : '';
        if (!request) {
            return 'Usage: .programming <programming question or code task>\nExample: .programming explain JavaScript promises with a short example';
        }
        if (request.length > MAX_REQUEST_LENGTH) {
            return `Please keep the programming request to ${MAX_REQUEST_LENGTH} characters or fewer.`;
        }

        // The existing handler selects configured OpenAI/Gemini credentials or its
        // anonymous AI Horde fallback, handles provider errors, and sends the reply.
        // Preserve the original message key so the existing reply remains quoted correctly.
        const routedMessage = {
            ...context.message,
            message: { conversation: `.gpt ${PROGRAMMING_INSTRUCTION}\n\n${request}` }
        };
        await aiCommand(context.sock, context.chatId, routedMessage);
        return { handled: true };
    }
};
