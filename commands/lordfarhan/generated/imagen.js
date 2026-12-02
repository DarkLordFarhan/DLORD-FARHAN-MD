'use strict';

const imagineCommand = require('../../imagine');

const MAX_PROMPT_LENGTH = 4000;

module.exports = {
    // Match the generated filename exactly; the LORD FARHAN BOT loader uses this value for dispatch.
    command: 'imagen',
    async run(context) {
        const prompt = typeof context?.args === 'string' ? context.args.trim() : '';
        if (!prompt) {
            return { text: `Usage: ${context?.prefix || '.'}imagen <image prompt>` };
        }
        if (prompt.length > MAX_PROMPT_LENGTH) {
            return { text: `Please keep the image prompt under ${MAX_PROMPT_LENGTH} characters.` };
        }
        if (!context?.sock || typeof context.sock.sendMessage !== 'function' || !context.chatId || !context.message) {
            return { text: '❌ .imagen could not start because the message context is incomplete.' };
        }

        // Delegate generation to the existing .imagine pipeline (configured OpenAI Images or AI Horde fallback).
        // Its API uses HTTPS and handles provider timeouts, output limits, errors, and honest attribution.
        const delegatedMessage = {
            ...context.message,
            message: { conversation: `.imagine ${prompt}` }
        };
        await imagineCommand(context.sock, context.chatId, delegatedMessage);
        return { handled: true };
    }
};
