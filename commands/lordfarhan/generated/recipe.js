'use strict';

const https = require('node:https');
const { URL } = require('node:url');

// Public, keyless TheMealDB v1 search endpoint (API docs: https://www.themealdb.com/api.php).
const API_URL = 'https://www.themealdb.com/api/json/v1/1/search.php';
const REQUEST_TIMEOUT_MS = 7000;
const MAX_RESPONSE_BYTES = 128 * 1024;
const MAX_QUERY_LENGTH = 80;
const MAX_OUTPUT_LENGTH = 3500;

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
                    'user-agent': 'LORD FARHAN BOT-recipe-command/1.0'
                }
            }, response => {
                if (response.statusCode !== 200) {
                    response.resume();
                    finish(new Error('Unexpected API status.'));
                    return;
                }

                const contentType = String(response.headers['content-type'] || '')
                    .split(';', 1)[0].trim().toLowerCase();
                if (contentType !== 'application/json') {
                    response.resume();
                    finish(new Error('Unexpected API content type.'));
                    return;
                }

                const declaredLength = Number(response.headers['content-length']);
                if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES) {
                    response.destroy();
                    finish(new Error('API response exceeded the size limit.'));
                    return;
                }

                const chunks = [];
                let received = 0;
                response.on('data', chunk => {
                    received += chunk.length;
                    if (received > MAX_RESPONSE_BYTES) {
                        response.destroy();
                        finish(new Error('API response exceeded the size limit.'));
                        return;
                    }
                    chunks.push(chunk);
                });
                response.on('end', () => {
                    if (!received) return finish(new Error('API returned an empty response.'));
                    try {
                        finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8')));
                    } catch {
                        finish(new Error('API returned invalid JSON.'));
                    }
                });
                response.on('aborted', () => finish(new Error('API response was interrupted.')));
                response.on('error', error => finish(error));
            });
        } catch (error) {
            finish(error);
            return;
        }

        request.setTimeout(REQUEST_TIMEOUT_MS, () => request.destroy(new Error('Request timed out.')));
        request.on('error', error => finish(error));
    });
}

function cleanText(value, maxLength) {
    if (typeof value !== 'string') return '';
    return value
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLength);
}

function formatMeal(meal) {
    if (!meal || typeof meal !== 'object') return null;
    const title = cleanText(meal.strMeal, 120);
    if (!title) return null;

    const ingredients = [];
    for (let index = 1; index <= 20; index++) {
        const ingredient = cleanText(meal[`strIngredient${index}`], 80);
        if (!ingredient) continue;
        const measure = cleanText(meal[`strMeasure${index}`], 50);
        ingredients.push(`• ${measure ? `${measure} ` : ''}${ingredient}`);
    }
    if (!ingredients.length) return null;

    const category = cleanText(meal.strCategory, 50);
    const area = cleanText(meal.strArea, 50);
    const instructions = cleanText(meal.strInstructions, 1800);
    if (!instructions) return null;

    const lines = [
        `🍽️ *${title}*`,
        [category, area].filter(Boolean).join(' · '),
        '',
        '*Ingredients*',
        ...ingredients,
        '',
        '*Instructions*',
        instructions
    ].filter((line, index) => line || (index > 0 && index < 3));
    const formatted = lines.join('\n').slice(0, MAX_OUTPUT_LENGTH);
    return formatted;
}

module.exports = {
    command: 'recipe',

    async run(context) {
        const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8
            ? context.prefix
            : '.';
        const query = typeof context?.args === 'string' ? context.args.trim() : '';
        if (!query) return `Usage: ${prefix}recipe <dish name>\nExample: ${prefix}recipe chicken curry`;
        if (query.length > MAX_QUERY_LENGTH || /[\u0000-\u001f\u007f]/.test(query)) {
            return `Enter a dish name using plain text (maximum ${MAX_QUERY_LENGTH} characters).`;
        }

        try {
            const url = new URL(API_URL);
            url.searchParams.set('s', query);
            const data = await requestJson(url);
            if (!data || (data.meals !== null && !Array.isArray(data.meals))) {
                return '❌ The recipe service returned an unexpected response. Please try again later.';
            }
            if (data.meals === null || data.meals.length === 0) {
                return `No recipe found for “${query}”. Try another dish name.`;
            }

            const result = formatMeal(data.meals[0]);
            return result || '❌ The recipe service returned incomplete recipe details. Please try another dish.';
        } catch {
            return '❌ Could not look up a recipe right now. Please try again later.';
        }
    }
};
