'use strict';

const https = require('node:https');
const { URL } = require('node:url');

// MyMemory documents this free, keyless endpoint and its 500-byte query limit:
// https://mymemory.translated.net/doc/spec.php
const API_URL = 'https://api.mymemory.translated.net/get';
const REQUEST_TIMEOUT_MS = 7000;
const MAX_RESPONSE_BYTES = 64 * 1024;
const MAX_INPUT_BYTES = 500;
const MAX_OUTPUT_LENGTH = 4000;
const LANGUAGE_TAG = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/i;

function requestJson(url) {
    return new Promise((resolve, reject) => {
        let settled = false;
        const finish = (error, value) => {
            if (settled) return;
            settled = true;
            if (error) reject(error);
            else resolve(value);
        };

        let request;
        try {
            request = https.get(url, {
                headers: {
                    accept: 'application/json',
                    'user-agent': 'LORD FARHAN BOT-translate2/1.0'
                }
            }, response => {
                if (response.statusCode !== 200) {
                    response.resume();
                    finish(new Error('Unexpected translation service status.'));
                    return;
                }

                const contentType = String(response.headers['content-type'] || '')
                    .split(';', 1)[0].trim().toLowerCase();
                if (contentType !== 'application/json' && !contentType.endsWith('+json')) {
                    response.resume();
                    finish(new Error('Unexpected translation service response type.'));
                    return;
                }

                const declaredLength = Number(response.headers['content-length']);
                if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
                    response.destroy();
                    finish(new Error('Translation response exceeded the size limit.'));
                    return;
                }

                const chunks = [];
                let received = 0;
                response.on('data', chunk => {
                    received += chunk.length;
                    if (received > MAX_RESPONSE_BYTES) {
                        response.destroy();
                        finish(new Error('Translation response exceeded the size limit.'));
                        return;
                    }
                    chunks.push(chunk);
                });
                response.on('end', () => {
                    if (!received) {
                        finish(new Error('Translation service returned an empty response.'));
                        return;
                    }
                    try {
                        finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8')));
                    } catch {
                        finish(new Error('Translation service returned invalid JSON.'));
                    }
                });
                response.on('aborted', () => finish(new Error('Translation response was interrupted.')));
                response.on('error', error => finish(error));
            });
        } catch (error) {
            finish(error);
            return;
        }

        request.setTimeout(REQUEST_TIMEOUT_MS, () => request.destroy(new Error('Translation request timed out.')));
        request.on('error', error => finish(error));
    });
}

function extractQuotedText(message) {
    const quoted = message?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (!quoted || typeof quoted !== 'object') return '';
    const text = quoted.conversation ||
        quoted.extendedTextMessage?.text ||
        quoted.imageMessage?.caption ||
        quoted.videoMessage?.caption ||
        quoted.documentMessage?.caption ||
        '';
    return typeof text === 'string' ? text.trim() : '';
}

function parseArguments(args, quotedText) {
    const tokens = String(args || '').trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) return null;

    let source;
    let target;
    let text;
    const compactPair = tokens[0].match(/^([^|]+)\|([^|]+)$/);
    if (compactPair) {
        source = compactPair[1];
        target = compactPair[2];
        text = tokens.slice(1).join(' ') || quotedText;
    } else if (tokens.length >= 2) {
        source = tokens[0];
        target = tokens[1];
        text = tokens.slice(2).join(' ') || quotedText;
    }

    if (!source || !target || !LANGUAGE_TAG.test(source) || !LANGUAGE_TAG.test(target)) {
        return { error: 'Use valid language codes such as en, fr, es, zh-CN, or pt-BR.' };
    }
    if (source.toLowerCase() === target.toLowerCase()) {
        return { error: 'Choose different source and target language codes.' };
    }
    if (typeof text !== 'string' || !text.trim()) return { error: 'No text provided. Include text or reply to a text message.' };
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text)) {
        return { error: 'The text contains unsupported control characters.' };
    }
    if (Buffer.byteLength(text, 'utf8') > MAX_INPUT_BYTES) {
        return { error: `Text is too long; MyMemory accepts at most ${MAX_INPUT_BYTES} UTF-8 bytes per request.` };
    }

    return {
        source: source.toLowerCase(),
        target: target.toLowerCase(),
        text: text.trim()
    };
}

module.exports = {
    command: 'translate2',

    async run(context) {
        const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8
            ? context.prefix
            : '.';
        const parsed = parseArguments(context?.args, extractQuotedText(context?.message));
        if (!parsed) {
            return `Usage: ${prefix}translate2 <source>|<target> <text>\nOr reply to text with: ${prefix}translate2 <source>|<target>\nExample: ${prefix}translate2 en|fr Good morning`;
        }
        if (parsed.error) return `❌ ${parsed.error}`;

        try {
            const url = new URL(API_URL);
            url.searchParams.set('q', parsed.text);
            url.searchParams.set('langpair', `${parsed.source}|${parsed.target}`);
            const data = await requestJson(url);
            const translated = typeof data?.responseData?.translatedText === 'string'
                ? data.responseData.translatedText.trim()
                : '';
            if (data?.responseStatus !== 200 || !translated) {
                return '❌ No translation was returned. Check the language codes and try again later.';
            }
            const safeOutput = translated
                .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ')
                .slice(0, MAX_OUTPUT_LENGTH);
            if (!safeOutput.trim()) return '❌ No translation was returned. Check the language codes and try again later.';
            return `🌐 ${parsed.source} → ${parsed.target}\n${safeOutput}`;
        } catch {
            return '❌ Translation is unavailable right now. Please try again later.';
        }
    }
};
