const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
    DEFAULT_PREFIX,
    getPrefix,
    isCommandMessage,
    isValidPrefix,
    normalizeCommandText,
    prefixCommand,
    setPrefix
} = require('../commands/prefix');
const shouldProcessUpsertMessage = require('../lib/should-process-upsert-message');
const shouldSkipBaileysEcho = shouldProcessUpsertMessage.shouldSkipBaileysEcho;

function tempJsonPath() {
    return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'user-prefix-')), 'prefixes.json');
}

test('each user can persist an exclusive personal prefix without changing other users', () => {
    const filePath = tempJsonPath();
    assert.equal(getPrefix('111@s.whatsapp.net', filePath), DEFAULT_PREFIX);
    assert.equal(setPrefix('111:3@s.whatsapp.net', '!!', filePath), true);

    assert.equal(getPrefix('111@s.whatsapp.net', filePath), '!!');
    assert.equal(getPrefix('222@s.whatsapp.net', filePath), DEFAULT_PREFIX);
    assert.equal(normalizeCommandText('!!menu', '111@s.whatsapp.net', filePath), '.menu');
    assert.equal(normalizeCommandText('!!prefix #', '111@s.whatsapp.net', filePath), '.prefix #');
    assert.equal(normalizeCommandText('.status', '111@s.whatsapp.net', filePath), '.status');
    assert.equal(isCommandMessage('!!status', '111@s.whatsapp.net', filePath), true);
    assert.equal(isCommandMessage('.status', '111@s.whatsapp.net', filePath), false);
    assert.equal(isCommandMessage('.status', '222@s.whatsapp.net', filePath), true);
    assert.equal(normalizeCommandText('hello !!menu', '111@s.whatsapp.net', filePath), 'hello !!menu');
});

test('prefix command is available to users, reports, sets, and resets their prefix', async () => {
    const filePath = tempJsonPath();
    const sent = [];
    const sock = { sendMessage: async (...args) => sent.push(args) };
    const message = { key: { id: 'prefix-request' } };
    const userId = '111@s.whatsapp.net';

    await prefixCommand(sock, 'chat', message, '.prefix', userId, { filePath });
    assert.match(sent[0][1].text, /Your prefix is currently/);
    assert.ok(sent[0][1].text.includes('“.”'));
    assert.ok(sent[0][1].text.includes('.prefix reset'));
    await prefixCommand(sock, 'chat', message, '.prefix 🔥', userId, { filePath });
    assert.equal(getPrefix(userId, filePath), '🔥');
    assert.match(sent[1][1].text, /personal prefix is now “🔥”/);
    assert.match(sent[1][1].text, /Only “🔥” works for you now/);

    await prefixCommand(sock, 'chat', message, normalizeCommandText('🔥prefix reset', userId, filePath), userId, { filePath });
    assert.equal(getPrefix(userId, filePath), DEFAULT_PREFIX);
    assert.match(sent[2][1].text, /reset to “.”/);
});

test('prefix validation only accepts 1–4 punctuation or emoji symbols', () => {
    for (const prefix of ['!', '!!', '#', '🔥', '!?']) assert.equal(isValidPrefix(prefix), true, prefix);
    for (const prefix of ['', 'hello', '1', '! !', '!!!!!', 'a!', '. ']) assert.equal(isValidPrefix(prefix), false, prefix);
});

test('custom-prefixed linked-account commands survive append filtering and BAE5 echo suppression', () => {
    const filePath = tempJsonPath();
    const sock = { user: { id: '111:7@s.whatsapp.net' } };
    assert.equal(setPrefix('111@s.whatsapp.net', '!', filePath), true);
    const now = Date.now();
    const message = {
        key: { id: 'BAE5abcdefghijkl', fromMe: true, remoteJid: '111@s.whatsapp.net' },
        messageTimestamp: Math.floor(now / 1000),
        message: { conversation: '!menu' }
    };

    assert.equal(shouldProcessUpsertMessage(message, 'append', now, sock, { filePath }), true);
    assert.equal(shouldSkipBaileysEcho(message, sock, { filePath }), false);
});
