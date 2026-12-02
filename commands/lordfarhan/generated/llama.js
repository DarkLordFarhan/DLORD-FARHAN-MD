'use strict';

const API_BASE = 'https://oai.aihorde.net/v1';
const MAX_PROMPT_LENGTH = 4000;
const MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_REPLY_LENGTH = 8000;
const MODEL_LIST_TIMEOUT_MS = 15000;
const COMPLETION_TIMEOUT_MS = 60000;

async function readJsonResponse(response) {
    if (!response.ok) {
        throw new Error(`The AI Horde service returned HTTP ${response.status}.`);
    }
    const contentType = response.headers.get('content-type') || '';
    if (!/^application\/json\b/i.test(contentType)) {
        throw new Error('The AI Horde service returned an unexpected response type.');
    }
    const declaredLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
        throw new Error('The AI Horde response was larger than allowed.');
    }
    if (!response.body || typeof response.body.getReader !== 'function') {
        throw new Error('The AI Horde response could not be read.');
    }

    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > MAX_RESPONSE_BYTES) {
                await reader.cancel().catch(() => {});
                throw new Error('The AI Horde response was larger than allowed.');
            }
            chunks.push(Buffer.from(value));
        }
    } finally {
        reader.releaseLock();
    }

    try {
        return JSON.parse(Buffer.concat(chunks, total).toString('utf8'));
    } catch {
        throw new Error('The AI Horde service returned invalid JSON.');
    }
}

function chooseLlamaModel(data) {
    if (!Array.isArray(data?.data)) return null;
    const eligible = data.data.filter(model =>
        typeof model?.id === 'string' &&
        /llama/i.test(model.id) &&
        (model.architecture?.input_modalities || []).includes('text') &&
        (model.architecture?.output_modalities || []).includes('text') &&
        Number(model.x_horde?.workers) > 0 &&
        Number(model.top_provider?.max_completion_tokens) >= 64
    );
    eligible.sort((a, b) => {
        const queueDifference = Number(a.x_horde?.queued || 0) - Number(b.x_horde?.queued || 0);
        if (queueDifference) return queueDifference;
        return Number(b.x_horde?.workers || 0) - Number(a.x_horde?.workers || 0);
    });
    return eligible[0]?.id || null;
}

function getAnswer(data) {
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === 'string') return content.trim();
    if (Array.isArray(content)) {
        return content.map(part => typeof part?.text === 'string' ? part.text : '').filter(Boolean).join('\n').trim();
    }
    return '';
}

module.exports = {
    // The loader requires this value to match generated/llama.js exactly.
    command: 'llama',

    async run(context) {
        const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8 ? context.prefix : '.';
        const prompt = typeof context?.args === 'string' ? context.args.trim() : '';
        if (!prompt) {
            return `Usage: ${prefix}llama <question>\nExample: ${prefix}llama Explain how solar panels work.`;
        }
        if (prompt.length > MAX_PROMPT_LENGTH) {
            return `Please keep your question under ${MAX_PROMPT_LENGTH} characters.`;
        }
        if (!context?.sock || typeof context.sock.sendMessage !== 'function' || !context.chatId || !context.message) {
            return 'I could not read this chat message. Please try again.';
        }

        try {
            const headers = {
                accept: 'application/json'
            };
            // API docs: https://oai.aihorde.net/docs (GET /v1/models; POST /v1/chat/completions).
            const modelsResponse = await fetch(`${API_BASE}/models`, {
                headers,
                signal: AbortSignal.timeout(MODEL_LIST_TIMEOUT_MS),
                redirect: 'error'
            });
            const modelId = chooseLlamaModel(await readJsonResponse(modelsResponse));
            if (!modelId) {
                return 'No text-capable Llama model is currently online on AI Horde. Please try again later.';
            }

            const response = await fetch(`${API_BASE}/chat/completions`, {
                method: 'POST',
                headers: { ...headers, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    model: modelId,
                    messages: [{ role: 'user', content: prompt }],
                    max_tokens: 512,
                    horde: { include_reasoning: false }
                }),
                signal: AbortSignal.timeout(COMPLETION_TIMEOUT_MS),
                redirect: 'error'
            });
            const data = await readJsonResponse(response);
            const answer = getAnswer(data);
            if (!answer) return 'The Llama worker returned no text. Please try again later.';

            const reportedModel = typeof data.model === 'string' && /llama/i.test(data.model) ? data.model : modelId;
            return `Llama model: ${reportedModel} (AI Horde volunteer workers)\nAvoid including private or sensitive information in prompts.\n\n${answer.slice(0, MAX_REPLY_LENGTH)}`;
        } catch (error) {
            const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
            if (timedOut) return 'The Llama request timed out. AI Horde volunteer workers may be busy; please try again later.';
            if (typeof error?.message === 'string' && /^The AI Horde service returned HTTP (?:401|403|429)\./.test(error.message)) {
                return 'AI Horde is temporarily refusing anonymous requests or has reached its rate limit. Please try again later.';
            }
            return 'The Llama request could not be completed because AI Horde is unavailable or returned an invalid response. Please try again later.';
        }
    }
};
