'use strict';

const MAX_INPUT_LENGTH = 8000;
const MAX_OUTPUT_LENGTH = 2200;
const MAX_SENTENCES = 4;

const STOP_WORDS = new Set((
    'a an and are as at be been being but by can could did do does for from had has have he her hers him his how i if in into is it its may me might more most my no not of on or our ours she should so than that the their theirs them then there these they this those to too up us was we were what when where which who will with would you your'
).split(/\s+/));

function extractMessageText(message) {
    if (!message || typeof message !== 'object') return '';
    const content = message.message && typeof message.message === 'object' ? message.message : message;
    const text = content.conversation
        || content.extendedTextMessage?.text
        || content.imageMessage?.caption
        || content.videoMessage?.caption
        || content.documentMessage?.caption
        || content.buttonsResponseMessage?.selectedDisplayText;
    if (typeof text === 'string') return text;

    // Baileys may wrap quoted content in an ephemeral-message envelope.
    const nested = content.ephemeralMessage?.message || content.viewOnceMessage?.message;
    return nested ? extractMessageText({ message: nested }) : '';
}

function getQuotedText(message) {
    const quoted = message?.message?.extendedTextMessage?.contextInfo?.quotedMessage
        || message?.message?.imageMessage?.contextInfo?.quotedMessage
        || message?.message?.videoMessage?.contextInfo?.quotedMessage;
    return extractMessageText(quoted);
}

function splitSentences(text) {
    return text
        .replace(/\r/g, '\n')
        .split(/(?<=[.!?])\s+|\n+/u)
        .map(sentence => sentence.trim())
        .filter(Boolean);
}

function termsIn(sentence) {
    return (sentence.toLocaleLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [])
        .filter(term => !STOP_WORDS.has(term));
}

function extractiveSummary(text) {
    const sentences = splitSentences(text);
    if (sentences.length <= 1) return sentences;

    const frequencies = new Map();
    const sentenceTerms = sentences.map(termsIn);
    for (const terms of sentenceTerms) {
        for (const term of new Set(terms)) frequencies.set(term, (frequencies.get(term) || 0) + 1);
    }

    const ranked = sentences.map((sentence, index) => {
        const terms = sentenceTerms[index];
        const distinctTerms = new Set(terms);
        const relevance = [...distinctTerms].reduce((total, term) => total + 1 + Math.log(frequencies.get(term) || 1), 0);
        const lengthAdjustment = Math.sqrt(Math.max(1, terms.length));
        const openingBonus = index === 0 ? 0.15 : 0;
        return { sentence, index, score: relevance / lengthAdjustment + openingBonus };
    });

    const count = Math.min(MAX_SENTENCES, Math.max(1, Math.ceil(sentences.length * 0.3)));
    const selected = ranked
        .sort((left, right) => right.score - left.score || left.index - right.index)
        .slice(0, count)
        .sort((left, right) => left.index - right.index)
        .map(item => item.sentence);

    // Preserve a useful result for text made almost entirely of common words/punctuation.
    return selected.length ? selected : sentences.slice(0, count);
}

function cleanInput(value) {
    return value
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .replace(/ *\n */g, '\n')
        .trim();
}

module.exports = {
    command: 'summarize',

    async run(context) {
        const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8
            ? context.prefix
            : '.';
        const args = typeof context?.args === 'string' ? context.args : '';
        const rawInput = args.trim() || getQuotedText(context?.message);
        if (!rawInput) return `Usage: ${prefix}summarize <text>\nYou can also reply to a text message with ${prefix}summarize.`;
        if (rawInput.length > MAX_INPUT_LENGTH) {
            return `Please provide up to ${MAX_INPUT_LENGTH.toLocaleString()} characters to summarize.`;
        }

        const input = cleanInput(rawInput);
        if (!input) return 'There is no readable text to summarize.';
        const sentences = extractiveSummary(input);
        const summary = sentences.join(' ');
        if (!summary) return 'There is no readable text to summarize.';

        const result = `📝 *Extractive summary*\n${summary}`;
        return result.length <= MAX_OUTPUT_LENGTH
            ? result
            : `${result.slice(0, MAX_OUTPUT_LENGTH - 1).trimEnd()}…`;
    }
};
