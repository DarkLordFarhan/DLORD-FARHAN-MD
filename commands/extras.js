const crypto = require('node:crypto');
const dns = require('node:dns/promises');
const net = require('node:net');
const { domainToASCII } = require('node:url');

const mathChallenges = new Map();
const scrambleChallenges = new Map();

const ADVICE = [
    'Take one small step toward the thing you keep putting off.',
    'Ask a clear question before making a big assumption.',
    'Rest is part of making progress, not the opposite of it.',
    'If a task feels too large, make the next step smaller.',
    'Keep a little room in your plans for things to change.',
    'Listen to understand before you answer.',
    'A kind, honest answer is usually better than a perfect-sounding one.'
];
const DAD_JOKES = [
    'I only know 25 letters of the alphabet. I do not know Y.',
    'I used to hate facial hair, but then it grew on me.',
    'Why did the bicycle fall over? It was two-tired.',
    'I told my suitcase there will be no holiday this year. Now it is dealing with emotional baggage.',
    'What do you call a fake noodle? An impasta.',
    'I tried to write a joke about construction, but I am still working on it.'
];
const FUN_FACTS = [
    'Honey can remain edible for an exceptionally long time when sealed and stored properly.',
    'A group of flamingos is often called a flamboyance.',
    'Octopuses have three hearts.',
    'Bananas are botanically berries, while strawberries are not true berries.',
    'The shortest war in recorded history lasted less than an hour.'
];
const SCIENCE_FACTS = [
    'Light from the Sun takes about eight minutes to reach Earth.',
    'Water expands when it freezes, which is why ice is less dense than liquid water.',
    'A day on Venus is longer than its year.',
    'The DNA in a single human cell is roughly two metres long when stretched out.',
    'Sound travels faster through water than through air.'
];
const GAME_FACTS = [
    'The first widely recognized video game tournament was held at Stanford in 1972.',
    'The word “checkmate” comes from a Persian phrase meaning the king is helpless.',
    'Tetris was created by Alexey Pajitnov and first released in 1984.',
    'The classic arcade game Pong was released in 1972.'
];
const PICKUP_LINES = [
    'Are you a shortcut? Because you just made my day easier.',
    'You must be a good playlist, because I would happily listen to you all day.',
    'Are you a bookmark? I would hate to lose my place without you.',
    'You make even an ordinary chat feel like a highlight.'
];
const ROASTS = [
    'You bring a lot of confidence to a question mark.',
    'Your Wi-Fi signal has fewer dropped connections than your train of thought.',
    'You are proof that “I will do it later” can become a lifestyle.',
    'Your plans are so flexible they might qualify as yoga.'
];
const QUOTES = [
    '“It always seems impossible until it is done.” — Nelson Mandela',
    '“Great things are done by a series of small things brought together.” — Vincent van Gogh',
    '“If you have a garden and a library, you have everything you need.” — Marcus Tullius Cicero',
    '“The secret of getting ahead is getting started.” — Mark Twain'
];
const TRUTHS = [
    'For fun only: the bot cannot detect lies. Today’s playful verdict is: probably telling the truth.',
    'For fun only: the bot cannot detect lies. Today’s playful verdict is: suspiciously convincing.',
    'For fun only: the bot cannot detect lies. Today’s playful verdict is: ask a follow-up question.'
];
const TRUTHS_OR_DARES = {
    truth: [
        'What is one skill you would like to learn this year?',
        'What song can always improve your mood?',
        'What is a small thing you are proud of recently?'
    ],
    dare: [
        'Send a kind compliment to someone in this chat.',
        'Describe your day using only three words.',
        'Share a harmless joke with the group.'
    ]
};
const SCRAMBLE_WORDS = ['planet', 'garden', 'puzzle', 'window', 'camera', 'silver', 'rocket', 'coffee', 'forest', 'guitar'];
const USERNAME_ADJECTIVES = ['bright', 'calm', 'cosmic', 'curious', 'daring', 'golden', 'jolly', 'lucky', 'swift', 'vivid'];
const USERNAME_NOUNS = ['comet', 'falcon', 'fox', 'maple', 'otter', 'panda', 'raven', 'tiger', 'wave', 'wolf'];

function pick(items) {
    return items[crypto.randomInt(items.length)];
}

function reply(sock, chatId, message, text) {
    return sock.sendMessage(chatId, { text }, { quoted: message });
}

function parseExpression(source) {
    if (!source || source.length > 160 || !/^[\d\s.+\-*/%^()]+$/.test(source)) {
        throw new Error('Enter a short arithmetic expression using numbers, parentheses, and + - * / % ^.');
    }
    const tokens = source.match(/\d+(?:\.\d+)?|[()+\-*/%^]/g) || [];
    if (tokens.join('').length !== source.replace(/\s/g, '').length) throw new Error('That expression contains an unsupported character.');
    let position = 0;

    function parsePrimary() {
        const token = tokens[position++];
        if (token === '+' || token === '-') {
            const value = parsePrimary();
            return token === '-' ? -value : value;
        }
        if (token === '(') {
            const value = parseAdditive();
            if (tokens[position++] !== ')') throw new Error('Check the parentheses in your expression.');
            return value;
        }
        if (token !== undefined && /^\d/.test(token)) return Number(token);
        throw new Error('That expression is incomplete.');
    }

    function parsePower() {
        const base = parsePrimary();
        if (tokens[position] === '^') {
            position++;
            return base ** parsePower();
        }
        return base;
    }

    function parseMultiplicative() {
        let value = parsePower();
        while (['*', '/', '%'].includes(tokens[position])) {
            const operator = tokens[position++];
            const right = parsePower();
            if ((operator === '/' || operator === '%') && right === 0) throw new Error('Division by zero is undefined.');
            if (operator === '*') value *= right;
            else if (operator === '/') value /= right;
            else value %= right;
        }
        return value;
    }

    function parseAdditive() {
        let value = parseMultiplicative();
        while (tokens[position] === '+' || tokens[position] === '-') {
            const operator = tokens[position++];
            const right = parseMultiplicative();
            value = operator === '+' ? value + right : value - right;
        }
        return value;
    }

    const result = parseAdditive();
    if (position !== tokens.length || !Number.isFinite(result)) throw new Error('Could not calculate that expression.');
    return Number(result.toPrecision(12));
}

function shuffleText(text) {
    const chars = Array.from(text);
    for (let i = chars.length - 1; i > 0; i--) {
        const j = crypto.randomInt(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
}

function toRoman(number) {
    if (!Number.isInteger(number) || number < 1 || number > 3999) throw new Error('Enter a whole number from 1 to 3999.');
    const values = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let remaining = number;
    let result = '';
    for (const [value, symbol] of values) while (remaining >= value) { result += symbol; remaining -= value; }
    return result;
}

function convertUnit(value, from, to) {
    const units = {
        mm: { group: 'length', factor: 0.001 }, cm: { group: 'length', factor: 0.01 }, m: { group: 'length', factor: 1 }, km: { group: 'length', factor: 1000 },
        in: { group: 'length', factor: 0.0254 }, ft: { group: 'length', factor: 0.3048 }, yd: { group: 'length', factor: 0.9144 }, mi: { group: 'length', factor: 1609.344 },
        mg: { group: 'mass', factor: 0.000001 }, g: { group: 'mass', factor: 0.001 }, kg: { group: 'mass', factor: 1 }, lb: { group: 'mass', factor: 0.45359237 }, oz: { group: 'mass', factor: 0.028349523125 },
        ml: { group: 'volume', factor: 0.001 }, l: { group: 'volume', factor: 1 },
        c: { group: 'temperature' }, f: { group: 'temperature' }, k: { group: 'temperature' }
    };
    const source = units[from];
    const target = units[to];
    if (!source || !target || source.group !== target.group) throw new Error('Supported groups: length (mm, cm, m, km, in, ft, yd, mi), mass (mg, g, kg, lb, oz), volume (ml, l), temperature (c, f, k).');
    let result;
    if (source.group === 'temperature') {
        const celsius = from === 'c' ? value : from === 'f' ? (value - 32) * 5 / 9 : value - 273.15;
        result = to === 'c' ? celsius : to === 'f' ? celsius * 9 / 5 + 32 : celsius + 273.15;
    } else {
        result = value * source.factor / target.factor;
    }
    if (!Number.isFinite(result)) throw new Error('That conversion is out of range.');
    return Number(result.toPrecision(8));
}

function getUserKey(senderId, chatId) {
    return String(senderId || chatId || 'unknown');
}

function remember(map, key, value) {
    if (map.size >= 500 && !map.has(key)) map.delete(map.keys().next().value);
    map.set(key, value);
}

async function handleExtraCommand(sock, chatId, message, userMessage, rawText, senderId) {
    const match = String(userMessage || '').match(/^\.([a-z0-9_-]+)(?:\s+([\s\S]*))?$/i);
    if (!match) return false;
    const command = match[1].toLowerCase();
    const rawCommandToken = String(rawText || '').trim().split(/\s+/, 1)[0] || `.${command}`;
    const args = String(rawText || '').trim().replace(/^\S+\s*/, '');
    const key = getUserKey(senderId, chatId);
    const usagePrefix = rawCommandToken.slice(0, Math.max(0, rawCommandToken.length - command.length)) || '.';
    let text;

    try {
        switch (command) {
            case 'anagram': {
                const word = args.trim();
                if (!word) text = `Usage: ${usagePrefix}anagram <word>`;
                else if (Array.from(word).length < 2) text = 'Give me a word with at least two characters.';
                else {
                    let shuffled = shuffleText(word);
                    for (let attempt = 0; attempt < 5 && shuffled.toLowerCase() === word.toLowerCase(); attempt++) shuffled = shuffleText(word);
                    text = `🔀 ${word} → ${shuffled}`;
                }
                break;
            }
            case 'base64': {
                const operation = args.trim().match(/^(encode|decode)\s+([\s\S]+)$/i);
                if (!operation) text = `Usage: ${usagePrefix}base64 encode <text> or ${usagePrefix}base64 decode <base64>`;
                else if (operation[2].length > 3000) text = 'Input is too long (maximum 3,000 characters).';
                else if (operation[1].toLowerCase() === 'encode') text = Buffer.from(operation[2], 'utf8').toString('base64');
                else {
                    const encoded = operation[2].trim();
                    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded) || encoded.length % 4 === 1) text = 'That does not look like valid Base64.';
                    else text = Buffer.from(encoded, 'base64').toString('utf8');
                }
                break;
            }
            case 'bmi': {
                const values = args.trim().split(/[\s,]+/).map(Number);
                if (values.length !== 2 || values.some(v => !Number.isFinite(v) || v <= 0) || values[0] > 400 || values[1] > 250) {
                    text = `Usage: ${usagePrefix}bmi <weight kg> <height cm>\nExample: ${usagePrefix}bmi 70 175`;
                } else {
                    const bmi = values[0] / ((values[1] / 100) ** 2);
                    const category = bmi < 18.5 ? 'below the common adult reference range' : bmi < 25 ? 'within the common adult reference range' : bmi < 30 ? 'above the common adult reference range' : 'well above the common adult reference range';
                    text = `BMI estimate: *${bmi.toFixed(1)}* (${category}).\nThis is a rough adult screening estimate, not a diagnosis.`;
                }
                break;
            }
            case 'calculate':
                if (!args.trim()) text = `Usage: ${usagePrefix}${command} <arithmetic expression>\nExample: ${usagePrefix}${command} (12 + 8) * 3`;
                else text = `🧮 ${args.trim()} = *${parseExpression(args.trim())}*`;
                break;
            case 'color': {
                const color = args.trim() || `#${crypto.randomBytes(3).toString('hex')}`;
                if (!/^#?[\da-f]{6}$/i.test(color)) text = `Usage: ${usagePrefix}color [#RRGGBB]`;
                else {
                    const hex = color.startsWith('#') ? color : `#${color}`;
                    const value = hex.slice(1);
                    const r = parseInt(value.slice(0, 2), 16);
                    const g = parseInt(value.slice(2, 4), 16);
                    const b = parseInt(value.slice(4, 6), 16);
                    text = `🎨 *${hex.toUpperCase()}*\nRGB: ${r}, ${g}, ${b}`;
                }
                break;
            }
            case 'coin':
            case 'coinflip':
            case 'eflip':
                text = `🪙 ${pick(['Heads', 'Tails'])}`;
                break;
            case 'coinbattle': {
                const tosses = Array.from({ length: 5 }, () => pick(['H', 'T']));
                const heads = tosses.filter(side => side === 'H').length;
                const tails = tosses.length - heads;
                text = `🪙 ${tosses.join(' · ')}\nHeads: ${heads} | Tails: ${tails}\n${heads > tails ? 'Heads wins!' : 'Tails wins!'}`;
                break;
            }
            case 'dice':
            case 'dice2':
            case 'edice': {
                const count = args.trim() ? Number(args.trim()) : 1;
                if (!Number.isInteger(count) || count < 1 || count > 6) text = `Usage: ${usagePrefix}${command} [1–6 dice]`;
                else {
                    const rolls = Array.from({ length: count }, () => crypto.randomInt(1, 7));
                    text = `🎲 ${rolls.join(' + ')}${count > 1 ? ` = ${rolls.reduce((sum, roll) => sum + roll, 0)}` : ''}`;
                }
                break;
            }
            case 'dns': {
                const host = args.trim().replace(/^https?:\/\//i, '').split(/[/?#]/, 1)[0].replace(/:\d+$/, '');
                const normalizedHost = domainToASCII(host).toLowerCase();
                if (!normalizedHost || (!net.isIP(normalizedHost) && !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(normalizedHost))) {
                    text = `Usage: ${usagePrefix}dns <public hostname>`;
                } else {
                    let timer;
                    try {
                        const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('DNS lookup timed out.')), 5000); });
                        const results = await Promise.race([dns.lookup(normalizedHost, { all: true, verbatim: true }), timeout]);
                        text = `🌐 ${normalizedHost}\n${[...new Set(results.map(item => item.address))].slice(0, 8).join('\n') || 'No addresses found.'}`;
                    } finally {
                        clearTimeout(timer);
                    }
                }
                break;
            }
            case 'fliptext': {
                const input = args.trim();
                if (!input) text = `Usage: ${usagePrefix}fliptext <text>`;
                else {
                    const map = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'ן', m: 'ɯ', n: 'u', p: 'd', q: 'b', r: 'ɹ', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', y: 'ʎ', '.': '˙', ',': "'", '?': '¿', '!': '¡', '(': ')', ')': '(', '[': ']', ']': '[', '<': '>', '>': '<', '&': '⅋', '_': '‾' };
                    text = Array.from(input).reverse().map(char => map[char.toLowerCase()] || char).join('');
                }
                break;
            }
            case 'genpass': {
                const length = args.trim() ? Number(args.trim()) : 16;
                if (!Number.isInteger(length) || length < 8 || length > 64) text = `Usage: ${usagePrefix}genpass [length 8–64]`;
                else {
                    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*+-_';
                    text = `🔐 ${Array.from({ length }, () => alphabet[crypto.randomInt(alphabet.length)]).join('')}`;
                }
                break;
            }
            case 'genusername':
            case 'namegen':
                text = `✨ ${pick(USERNAME_ADJECTIVES)}${pick(USERNAME_NOUNS)}${crypto.randomInt(100, 1000)}`;
                break;
            case 'funfact':
                text = `💡 ${pick(FUN_FACTS)}`;
                break;
            case 'gamefact':
                text = `🎮 ${pick(GAME_FACTS)}`;
                break;
            case 'sciencefact':
                text = `🔬 ${pick(SCIENCE_FACTS)}`;
                break;
            case 'advice':
                text = `💬 ${pick(ADVICE)}`;
                break;
            case 'dadjoke':
                text = `😄 ${pick(DAD_JOKES)}`;
                break;
            case 'pickupline':
                text = `💌 ${pick(PICKUP_LINES)}`;
                break;
            case 'quotes':
                text = `📜 ${pick(QUOTES)}`;
                break;
            case 'rate':
                text = `⭐ For fun: ${args.trim() || 'you'} gets ${crypto.randomInt(1, 11)}/10 today.`;
                break;
            case 'roast':
                text = `🔥 ${pick(ROASTS)}`;
                break;
            case 'truthdetector':
                text = `🕵️ ${pick(TRUTHS)}`;
                break;
            case 'truthordare': {
                const kind = pick(['truth', 'dare']);
                text = `${kind === 'truth' ? '🟦 TRUTH' : '🟥 DARE'}\n${pick(TRUTHS_OR_DARES[kind])}`;
                break;
            }
            case 'hash': {
                if (!args) text = `Usage: ${usagePrefix}hash <text>`;
                else if (args.length > 10000) text = 'Input is too long (maximum 10,000 characters).';
                else text = `SHA-256:\n${crypto.createHash('sha256').update(args, 'utf8').digest('hex')}`;
                break;
            }
            case 'jsonformat': {
                if (!args) text = `Usage: ${usagePrefix}jsonformat <JSON>`;
                else if (args.length > 12000) text = 'JSON input is too long (maximum 12,000 characters).';
                else text = JSON.stringify(JSON.parse(args), null, 2);
                break;
            }
            case 'roman': {
                const number = Number(args.trim());
                text = args.trim() ? `🏛️ ${number} → ${toRoman(number)}` : `Usage: ${usagePrefix}roman <1–3999>`;
                break;
            }
            case 'unit': {
                const values = args.trim().split(/\s+/);
                if (values.length !== 3 || !Number.isFinite(Number(values[0]))) text = `Usage: ${usagePrefix}unit <value> <from> <to>\nExample: ${usagePrefix}unit 10 km mi`;
                else {
                    const amount = Number(values[0]);
                    const converted = convertUnit(amount, values[1].toLowerCase(), values[2].toLowerCase());
                    text = `📏 ${amount} ${values[1]} = *${converted} ${values[2]}*`;
                }
                break;
            }
            case 'whoami':
                text = `Your WhatsApp ID: ${senderId || chatId}`;
                break;
            case 'scramble': {
                if (!args.trim()) {
                    const word = pick(SCRAMBLE_WORDS);
                    let scrambled = shuffleText(word);
                    while (scrambled === word) scrambled = shuffleText(word);
                    remember(scrambleChallenges, key, word);
                    text = `🔤 Unscramble: *${scrambled}*\nReply with ${usagePrefix}scramble <answer>.`;
                } else {
                    const answer = scrambleChallenges.get(key);
                    if (!answer) text = `Start a round with ${usagePrefix}scramble.`;
                    else {
                        scrambleChallenges.delete(key);
                        text = args.trim().toLowerCase() === answer ? '✅ Correct! Nice solve.' : `❌ Not quite. The word was *${answer}*.`;
                    }
                }
                break;
            }
            case 'math': {
                if (!args.trim()) {
                    const left = crypto.randomInt(2, 21);
                    const right = crypto.randomInt(2, 13);
                    const operator = pick(['+', '-', '*']);
                    const answer = operator === '+' ? left + right : operator === '-' ? left - right : left * right;
                    remember(mathChallenges, key, String(answer));
                    text = `🧠 Solve: *${left} ${operator} ${right}*\nReply with ${usagePrefix}math <answer>.`;
                } else {
                    const answer = mathChallenges.get(key);
                    if (!answer) text = `Start a round with ${usagePrefix}math.`;
                    else {
                        mathChallenges.delete(key);
                        text = args.trim() === answer ? '✅ Correct! You got it.' : `❌ Not quite. The answer was *${answer}*.`;
                    }
                }
                break;
            }
            case 'rpsls': {
                const choices = ['rock', 'paper', 'scissors', 'lizard', 'spock'];
                const player = args.trim().toLowerCase();
                if (!choices.includes(player)) text = `Usage: ${usagePrefix}rpsls <rock|paper|scissors|lizard|spock>`;
                else {
                    const bot = pick(choices);
                    const wins = { rock: ['scissors', 'lizard'], paper: ['rock', 'spock'], scissors: ['paper', 'lizard'], lizard: ['paper', 'spock'], spock: ['rock', 'scissors'] };
                    const result = player === bot ? 'It is a tie.' : wins[player].includes(bot) ? 'You win!' : 'I win!';
                    text = `You: *${player}*\nBot: *${bot}*\n${result}`;
                }
                break;
            }
            default:
                return false;
        }
    } catch (error) {
        text = error.message || 'I could not complete that command.';
    }

    await reply(sock, chatId, message, text);
    return true;
}

module.exports = {
    convertUnit,
    handleExtraCommand,
    parseExpression,
    toRoman
};
