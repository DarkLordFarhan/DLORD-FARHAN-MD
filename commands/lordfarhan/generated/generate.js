'use strict';

const imagineCommand = require('../../imagine');

const MAX_PROMPT_LENGTH = 4000;

module.exports = {
    command: 'generate',
    async run(context) {
        const prompt = typeof context?.args === 'string' ? context.args.trim() : '';
        if (!prompt) {
            return { text: `Usage: ${context?.prefix || '.'}generate <image prompt>` };
        }
        if (prompt.length > MAX_PROMPT_LENGTH) {
            return { text: `Please keep the image prompt under ${MAX_PROMPT_LENGTH} characters.` };
        }
        if (!context?.sock || typeof context.sock.sendMessage !== 'function' || !context.chatId || !context.message) {
            return { text: '❌ .generate could not start because the message context is incomplete.' };
        }

        // Reuse the bot's existing image pipeline (configured image provider, or AI Horde fallback).
        // The original key is preserved so the existing handler can quote the requesting message.
        const delegatedMessage = {
            ...context.message,
            message: { conversation: `.imagine ${prompt}` }
        };
        await imagineCommand(context.sock, context.chatId, delegatedMessage);
        return { handled: true };
    }
};
