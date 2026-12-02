const assert = require('node:assert/strict');
const test = require('node:test');
const { convertUnit, handleExtraCommand, parseExpression, toRoman } = require('../commands/extras');

function createHarness() {
    const sent = [];
    const sock = { sendMessage: async (...args) => sent.push(args) };
    const message = { key: { id: 'extras-test' } };
    return { sent, sock, message };
}

test('calculator parses arithmetic safely and respects operator precedence', () => {
    assert.equal(parseExpression('2 + 3 * 4'), 14);
    assert.equal(parseExpression('(2 + 3) * 4'), 20);
    assert.equal(parseExpression('2^3^2'), 512);
    assert.throws(() => parseExpression('1 / 0'), /zero/);
    assert.throws(() => parseExpression('process.exit()'), /arithmetic expression/);
});

test('unit conversions and Roman numerals cover supported ranges', () => {
    assert.equal(convertUnit(10, 'km', 'mi'), 6.2137119);
    assert.equal(convertUnit(0, 'c', 'f'), 32);
    assert.equal(toRoman(1994), 'MCMXCIV');
    assert.throws(() => toRoman(4000), /1 to 3999/);
});

test('extras handler preserves arguments and quotes command replies', async () => {
    const { sent, sock, message } = createHarness();
    const handled = await handleExtraCommand(sock, 'chat', message, '.calculate (3 + 4) * 2', '!calculate (3 + 4) * 2', 'user@s.whatsapp.net');
    assert.equal(handled, true);
    assert.match(sent[0][1].text, /\(3 \+ 4\) \* 2 = \*14\*/);
    assert.equal(sent[0][2].quoted, message);
});

test('Base64, JSON, hashing, BMI, and games return useful messages', async () => {
    const { sent, sock, message } = createHarness();
    await handleExtraCommand(sock, 'chat', message, '.base64 encode Hello', '.base64 encode Hello', 'user@s.whatsapp.net');
    assert.equal(sent.at(-1)[1].text, 'SGVsbG8=');

    await handleExtraCommand(sock, 'chat', message, '.base64 decode SGVsbG8=', '.base64 decode SGVsbG8=', 'user@s.whatsapp.net');
    assert.equal(sent.at(-1)[1].text, 'Hello');

    await handleExtraCommand(sock, 'chat', message, '.jsonformat {"x":1}', '.jsonformat {"x":1}', 'user@s.whatsapp.net');
    assert.equal(sent.at(-1)[1].text, '{\n  "x": 1\n}');

    await handleExtraCommand(sock, 'chat', message, '.hash hello', '.hash hello', 'user@s.whatsapp.net');
    assert.match(sent.at(-1)[1].text, /SHA-256:\n2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824/);

    await handleExtraCommand(sock, 'chat', message, '.bmi 70 175', '.bmi 70 175', 'user@s.whatsapp.net');
    assert.match(sent.at(-1)[1].text, /BMI estimate: \*22\.9\*/);

    await handleExtraCommand(sock, 'chat', message, '.rpsls rock', '.rpsls rock', 'user@s.whatsapp.net');
    assert.match(sent.at(-1)[1].text, /You: \*rock\*/);
});

test('interactive math challenge checks an answer and custom prefix is reflected', async () => {
    const { sent, sock, message } = createHarness();
    await handleExtraCommand(sock, 'chat', message, '.math', '!math', 'math-user');
    const challenge = sent.at(-1)[1].text;
    assert.match(challenge, /Solve: \*\d+ (?:\+|-|\*) \d+\*/);
    assert.match(challenge, /Reply with !math <answer>/);
    const [, left, operator, right] = challenge.match(/Solve: \*(\d+) (\+|-|\*) (\d+)\*/);
    const answer = operator === '+' ? Number(left) + Number(right) : operator === '-' ? Number(left) - Number(right) : Number(left) * Number(right);
    await handleExtraCommand(sock, 'chat', message, `.math ${answer}`, `!math ${answer}`, 'math-user');
    assert.match(sent.at(-1)[1].text, /Correct/);
});

test('unknown commands are left for existing bot dispatch', async () => {
    const { sent, sock, message } = createHarness();
    const handled = await handleExtraCommand(sock, 'chat', message, '.existing', '.existing', 'user@s.whatsapp.net');
    assert.equal(handled, false);
    assert.equal(sent.length, 0);
});
