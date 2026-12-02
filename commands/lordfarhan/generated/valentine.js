'use strict';

const crypto = require('node:crypto');

const MAX_NAME_LENGTH = 60;
const NOTES = [
    'You make ordinary moments feel a little brighter. Wishing you a day filled with kindness and smiles.',
    'A small reminder for today: you are appreciated, and the world is better with your warmth in it.',
    'Hope your day brings you the same joy and kindness you share with the people around you.',
    'Sending a little extra appreciation your way today. Keep being wonderfully you.'
];

function cleanName(value) {
    return value
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/[@*_~`]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

module.exports = {
    command: 'valentine',

    async run(context) {
        const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8
            ? context.prefix
            : '.';
        const rawName = typeof context?.args === 'string' ? context.args.trim() : '';

        if (rawName.length > MAX_NAME_LENGTH || /[\u0000-\u001f\u007f]/.test(rawName)) {
            return `Please provide a name up to ${MAX_NAME_LENGTH} characters long, without control characters.`;
        }

        const name = cleanName(rawName);
        if (rawName && !name) {
            return 'Please use a name containing readable characters.';
        }

        const note = NOTES[crypto.randomInt(NOTES.length)];
        return `💌 *A little Valentine note${name ? ` for ${name}` : ''}*\n\n${note}\n\nHappy Valentine’s Day!`;
    }
};
