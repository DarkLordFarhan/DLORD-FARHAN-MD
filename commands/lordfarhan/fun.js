'use strict';

const crypto = require('node:crypto');

const QUIZZES = new Map();
const RESPONSES = {
    ad: [
        'Today’s offer: take a breath, drink some water, and get back to it when you are ready.',
        'Sponsored by a good night’s sleep: tomorrow’s tasks may look smaller.',
        'Limited-time deal: one kind message to someone can improve both your days.'
    ],
    angry2: ['Steam rising. Take a slow breath before you hit send.', 'The imaginary kettle is whistling. Pause, breathe, then reply.', 'Anger detected; dramatic eyebrow activated.'],
    avengers: ['A small team can still do something heroic: check on a friend today.', 'Teamwork beats doing everything alone.', 'Big problems get smaller when people help each other.'],
    bite2: ['*pretends to nibble the air* Nom. No humans were harmed.', '*cartoon bite sound* chomp!', 'A tiny imaginary nibble, delivered with zero damage.'],
    bully: ['Bullying is not a joke. Set a boundary, save evidence if needed, and ask someone you trust for support.', 'You deserve respectful treatment. If you feel unsafe, get help from a trusted adult or local support service.'],
    caution: ['⚠️ Caution: unusually high levels of brilliance detected nearby.', '⚠️ Take care: look both ways and remember to hydrate.', '⚠️ Warning: this chat may contain excessive dad jokes.'],
    coffee: ['☕ Coffee break! Take a moment to stretch and reset.', '☕ Brewing a fresh cup of motivation… ready.', '☕ Coffee is a beverage, not a substitute for sleep.'],
    confuse2: ['I followed the instructions, but they led me to the instructions.', 'The answer is clear, except for the part that is not.', 'Loading a sensible explanation… still loading.'],
    cry2: ['🥲 Sending a little cartoon sympathy. Want to talk about it?', 'A soft virtual pat. Take your time.', 'It is okay to have a rough moment.'],
    dance2: ['♪┏(・o･)┛♪ ┗ ( ･o･) ┓♪', '💃 Tiny dance break unlocked.', '♪ One small groove for the group chat.'],
    facepalm2: ['🤦 Sometimes the best reply is a pause and a second look.', 'That moment when you realize the obvious answer was right there.', 'Facepalm, reset, continue.'],
    hack: ['FICTIONAL hacker screen: ACCESS GRANTED to a fresh cup of tea. No systems were accessed.', 'Movie-hacker mode: green text, dramatic music, absolutely no real hacking.', 'Simulation complete: your password remains private. Never share it here.'],
    hug2: ['🫂 Sending a friendly virtual hug, if you would like one.', 'A warm, strictly virtual hug for the chat.', '🫂 Hope your day gets a little easier.'],
    inspire: ['Start with the next small step. Momentum can follow.', 'You do not need a perfect plan to begin; choose one useful action.', 'Progress is allowed to be quiet and gradual.'],
    jokes: ['Why did the calendar apply for a job? It wanted more dates.', 'I asked my pencil for advice. It said, “Draw your own conclusions.”', 'Why was the math book calm? It had already worked through its problems.'],
    moviequote: ['Original movie-style line: “The map was never the mission; getting everyone home was.”', 'Original movie-style line: “We have one plan, two snacks, and absolutely no backup plan.”', 'Original movie-style line: “The quietest choice was the bravest one.”'],
    nokia: ['That old phone battery lasted so long it saw the sequel before the charger did.', 'Nokia ringtone nostalgia: 🎵♪', 'The phone survived the fall. The floor is filing a complaint.'],
    onepiece: ['A good crew makes a long journey better. Check in on yours.', 'Adventure tip: bring snacks and be kind to your crewmates.', 'Set a goal, find good friends, and keep moving forward.'],
    panda: ['🐼 Panda fact for the chat: bamboo is a grass, not a tree.', '🐼 A tiny panda has entered the conversation.', '🐼 Reminder from the panda: take a stretch break.'],
    pat2: ['*gives a friendly virtual pat*', '*pat pat* You are doing fine.', 'A gentle, imaginary pat for the group.'],
    poke2: ['*pokes the chat gently* Anyone still awake?', 'Boop. That was your friendly notification.', '*tiny poke* No pressure to reply.'],
    prog: ['There are 10 kinds of people: those who understand binary and those who do not.', 'Why do programmers prefer dark mode? Because light attracts bugs.', 'A programmer’s favorite place is the Foo Bar.'],
    progquote: ['“First, solve the problem; then, write the code.” — John Johnson', '“Simplicity is prerequisite for reliability.” — Edsger W. Dijkstra', '“Make it work, make it right, make it fast.” — Kent Beck'],
    respect: ['Respect is shown in how we treat people when we disagree.', 'Give people room to speak and a reason to feel safe.', 'A little patience can make a conversation better.'],
    stupidcheck: ['For fun only: the bot cannot measure intelligence. Today’s silly meter says: pleasantly human.', 'This playful check has no scientific meaning. Verdict: still learning, like everyone.', 'No one gets graded here. Ask a question and keep curious.'],
    tickle2: ['*offers a feather for a pretend tickle; stop if anyone says no*', 'A silly virtual giggle, only if you are in the mood.', 'Consent first; the imaginary feather is staying put until invited.'],
    triviafact: ['A group of flamingos is often called a flamboyance.', 'Octopuses have three hearts.', 'Light from the Sun takes about eight minutes to reach Earth.'],
    warningsign: ['🟨 WARNING: puns may be approaching.', '🛑 Stop, stretch, and check that you have had some water.', '⚠️ Warning: the next message may contain a very bad joke.'],
    wave: ['👋 Hello there!', '👋 Waving from the bot.', 'Hey! Hope your day is going well.'],
    wave2: ['( ﾟ▽ﾟ)/', '👋🌊 Wave received and returned.', 'Hello! *waves enthusiastically*'],
    yeet2: ['A crumpled piece of paper has been safely yeeted into an imaginary bin.', 'Yeet! (A harmless, imaginary object.)', 'That task has been launched into the “done for now” folder.']
};

const BINARY_COMMANDS = new Set(['dbinary', 'ebinary']);
const MAX_INPUT_LENGTH = 1800;

function randomItem(items) {
    return items[crypto.randomInt(items.length)];
}

function safePrefix(value) {
    return typeof value === 'string' && value.length > 0 && value.length <= 8 ? value : '.';
}

function playerKey(context) {
    return `${context.chatId || 'chat'}:${context.senderId || 'user'}`;
}

function runBinary(command, input, prefix) {
    if (!input) return `Usage: ${prefix}${command} <text>`;
    if (input.length > MAX_INPUT_LENGTH) return `Text is too long (maximum ${MAX_INPUT_LENGTH} characters).`;
    if (command === 'dbinary') {
        const tokens = input.trim().split(/\s+/);
        if (tokens.some(token => !/^[01]{8}$/.test(token))) return 'Use eight-bit binary groups separated by spaces.';
        const bytes = Buffer.from(tokens.map(token => parseInt(token, 2)));
        return bytes.toString('utf8').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '�').slice(0, MAX_INPUT_LENGTH);
    }
    return Array.from(Buffer.from(input, 'utf8')).map(byte => byte.toString(2).padStart(8, '0')).join(' ');
}

async function run(context) {
    const command = String(context?.command || '').toLowerCase();
    const args = typeof context?.args === 'string' ? context.args.trim() : '';
    const prefix = safePrefix(context?.prefix);
    if (BINARY_COMMANDS.has(command)) return runBinary(command, args, prefix);

    if (command === 'emojiquiz') {
        const key = playerKey(context);
        if (!args) {
            const rounds = [
                { puzzle: '🦁👑', answer: 'lion king' },
                { puzzle: '🌧️🐱🐶', answer: 'raining cats and dogs' },
                { puzzle: '🧊☕', answer: 'iced coffee' },
                { puzzle: '⭐🐟', answer: 'starfish' }
            ];
            const round = randomItem(rounds);
            QUIZZES.set(key, round.answer);
            return `Emoji quiz: ${round.puzzle}\nReply with ${prefix}emojiquiz <answer>.`;
        }
        const answer = QUIZZES.get(key);
        if (!answer) return `Start a round with ${prefix}emojiquiz.`;
        QUIZZES.delete(key);
        return args.toLowerCase() === answer ? '✅ Correct! Nice solve.' : `❌ Not quite. The answer was “${answer}”.`;
    }

    if (command === 'msg-react') return 'Use the bot’s existing .autostatus emoji setting for status reactions; message reactions need a target message.';
    if (!RESPONSES[command]) return `Command “${command}” has no local response yet.`;
    if (args && args.length > MAX_INPUT_LENGTH) return `Keep the message under ${MAX_INPUT_LENGTH} characters.`;
    return randomItem(RESPONSES[command]);
}

module.exports = { run, RESPONSES };
