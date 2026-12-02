'use strict';

const https = require('node:https');
const { URL } = require('node:url');

const API_URL = 'https://api.thecatapi.com/v1/images/search';
const REQUEST_TIMEOUT_MS = 8000;
const MAX_JSON_BYTES = 16 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function getHttpsResponse(url, { maxBytes, accept, validateType }) {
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
                    accept,
                    'user-agent': 'LORD FARHAN BOT-cat-command/1.0'
                }
            }, response => {
                if (response.statusCode !== 200) {
                    response.resume();
                    finish(new Error('Unexpected response status.'));
                    return;
                }

                const contentType = String(response.headers['content-type'] || '')
                    .split(';', 1)[0]
                    .trim()
                    .toLowerCase();
                if (!validateType(contentType)) {
                    response.resume();
                    finish(new Error('Unexpected response type.'));
                    return;
                }

                const declaredLength = Number(response.headers['content-length']);
                if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
                    response.destroy();
                    finish(new Error('Response exceeded its size limit.'));
                    return;
                }

                const chunks = [];
                let received = 0;
                response.on('data', chunk => {
                    received += chunk.length;
                    if (received > maxBytes) {
                        response.destroy(new Error('Response exceeded its size limit.'));
                        finish(new Error('Response exceeded its size limit.'));
                        return;
                    }
                    chunks.push(chunk);
                });
                response.on('end', () => {
                    if (received === 0) {
                        finish(new Error('The API returned an empty response.'));
                        return;
                    }
                    finish(null, { body: Buffer.concat(chunks), contentType });
                });
                response.on('aborted', () => finish(new Error('The API response was interrupted.')));
                response.on('error', error => finish(error));
            });
        } catch (error) {
            finish(error);
            return;
        }

        request.setTimeout(REQUEST_TIMEOUT_MS, () => request.destroy(new Error('The API request timed out.')));
        request.on('error', error => finish(error));
    });
}

function validateImageUrl(value) {
    if (typeof value !== 'string' || value.length > 2048) return null;
    try {
        const url = new URL(value);
        if (url.protocol !== 'https:' || url.username || url.password) return null;
        if (!['cdn2.thecatapi.com', 'images.thecatapi.com'].includes(url.hostname.toLowerCase())) return null;
        if (!url.pathname.startsWith('/images/')) return null;
        return url;
    } catch {
        return null;
    }
}

module.exports = {
    // The loader requires this to match the filename exactly (without leading whitespace).
    command: 'cat',

    async run(context) {
        const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8
            ? context.prefix
            : '.';
        const args = typeof context?.args === 'string' ? context.args.trim() : '';
        if (args) return `Usage: ${prefix}cat`;

        try {
            // Public, keyless random-cat endpoint; image host is validated before download.
            const apiResponse = await getHttpsResponse(API_URL, {
                maxBytes: MAX_JSON_BYTES,
                accept: 'application/json',
                validateType: type => type === 'application/json'
            });
            let entries;
            try {
                entries = JSON.parse(apiResponse.body.toString('utf8'));
            } catch {
                return '❌ The cat image service returned invalid data. Please try again later.';
            }

            const imageUrl = Array.isArray(entries) ? validateImageUrl(entries[0]?.url) : null;
            if (!imageUrl) return '❌ The cat image service returned an invalid image link. Please try again later.';

            const imageResponse = await getHttpsResponse(imageUrl, {
                maxBytes: MAX_IMAGE_BYTES,
                accept: 'image/jpeg,image/png,image/webp,image/gif',
                validateType: type => ALLOWED_IMAGE_TYPES.has(type)
            });
            return {
                payload: {
                    image: imageResponse.body,
                    mimetype: imageResponse.contentType,
                    caption: '🐈 Random cat'
                }
            };
        } catch {
            return '❌ Could not fetch a cat image right now. Please try again later.';
        }
    }
};
