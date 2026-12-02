'use strict';

const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const test = require('node:test');

const { handleLordFarhanCommand, loadHandlers } = require('../commands/lordfarhan');
const helpCommand = require('../commands/help');
const soundSearch = require('../commands/lordfarhan/generated/soundsearch');
const fun = require('../commands/lordfarhan/fun');
const sports = require('../commands/lordfarhan/sports');

const generatedDirectory = path.join(__dirname, '..', 'commands', 'lordfarhan', 'generated');

test('all generated command modules satisfy the loader contract', () => {
    const files = fs.readdirSync(generatedDirectory).filter(name => /^[a-z0-9_-]+\.js$/i.test(name));
    const handlers = loadHandlers();
    assert.ok(files.length >= 1);
    assert.equal(handlers.size, files.length);
    for (const filename of files) {
        const command = filename.slice(0, -3).toLowerCase();
        assert.equal(handlers.get(command)?.command, command, `${filename} should export its matching command name`);
        assert.equal(typeof handlers.get(command)?.run, 'function', `${filename} should export run(context)`);
    }
});

test('generated commands receive the user custom prefix and reply through Baileys', async () => {
    const sent = [];
    const message = { key: { remoteJid: 'chat@s.whatsapp.net' }, message: {} };
    const result = await handleLordFarhanCommand(
        { sendMessage: async (...args) => sent.push(args) },
        'chat@s.whatsapp.net',
        message,
        '.compiler const sum = 1 + 2;',
        '!compiler const sum = 1 + 2;',
        'user@s.whatsapp.net',
        { isGroup: false, isPublic: true, isOwner: false, isSenderAdmin: false, isBotAdmin: false }
    );
    assert.equal(result, true);
    assert.equal(sent.length, 1);
    assert.equal(typeof sent[0][1].text, 'string');
    assert.equal(sent[0][2].quoted, message);
});

test('soundsearch accepts iTunes JSON served as text/javascript', async () => {
    const originalGet = https.get;
    const data = {
        resultCount: 1,
        results: [{
            trackName: 'Dreams',
            artistName: 'Fleetwood Mac',
            collectionName: 'Rumours',
            previewUrl: 'https://audio-ssl.itunes.apple.com/preview.mp3',
            trackViewUrl: 'https://music.apple.com/us/album/dreams/1'
        }]
    };

    https.get = (_url, _options, callback) => {
        const request = new EventEmitter();
        request.setTimeout = () => request;
        setImmediate(() => {
            const response = new EventEmitter();
            response.statusCode = 200;
            response.headers = { 'content-type': 'text/javascript; charset=utf-8' };
            callback(response);
            response.emit('data', Buffer.from(JSON.stringify(data)));
            response.emit('end');
        });
        return request;
    };

    try {
        const result = await soundSearch.run({ args: 'Dreams Fleetwood Mac', prefix: '!' });
        assert.match(result, /Apple Music\/iTunes catalog results/);
        assert.match(result, /Dreams/);
        assert.match(result, /Fleetwood Mac/);
    } finally {
        https.get = originalGet;
    }
});

test('menu lists new working commands with the selected prefix and retains its text borders', async () => {
    const sent = [];
    await helpCommand(
        { sendMessage: async (...args) => sent.push(args) },
        'chat@s.whatsapp.net',
        { key: { remoteJid: 'chat@s.whatsapp.net' } },
        null,
        '!'
    );
    const text = sent[0][1].text;
    for (const command of ['compiler', 'geoip', 'htmltoimg', 'recipe', 'soundsearch', 'translate2', 'analyze', 'blackbox', 'doppleai', 'explaincode', 'generate', 'programming', 'story', 'summarize', 'cat', 'dog', 'valentine', 'zodiac', 'ad', 'dbinary', 'ebinary', 'emojiquiz', 'inspire', 'triviafact', 'blmatches', 'eplupcoming', 'matches']) {
        assert.ok(text.includes(`*!${command}*`), `menu should include !${command}`);
    }
    assert.ok(text.includes('┏▣ ◈ *'));
    assert.match(text, /Commands: \*\d+\*/);
});

test('local fun commands generate responses and binary helpers round-trip UTF-8 text', async () => {
    const context = { command: 'inspire', args: '', prefix: '!' };
    assert.equal(typeof await fun.run(context), 'string');
    assert.equal(await fun.run({ ...context, command: 'ebinary', args: 'Hi!' }), '01001000 01101001 00100001');
    assert.equal(await fun.run({ ...context, command: 'dbinary', args: '01001000 01101001 00100001' }), 'Hi!');
    assert.match(await fun.run({ ...context, command: 'dbinary', args: '0101' }), /eight-bit binary/);
});

test('emoji quiz keeps a per-chat and per-sender answer until it is submitted', async () => {
    const context = { command: 'emojiquiz', args: '', prefix: '!', chatId: 'group@g.us', senderId: 'user@s.whatsapp.net' };
    assert.match(await fun.run(context), /Emoji quiz:/);
    const response = await fun.run({ ...context, args: 'not the answer' });
    assert.match(response, /Not quite\. The answer was/);
    assert.match(await fun.run({ ...context, args: 'answer' }), /Start a round/);
});

test('sports aliases request verified league endpoints and format real fixture fields', async () => {
    const requested = [];
    const fetchImpl = async url => {
        requested.push(String(url));
        return new Response(JSON.stringify({
            events: [{
                date: '2026-12-02T19:30:00Z',
                competitions: [{
                    date: '2026-12-02T19:30:00Z',
                    status: { type: { shortDetail: 'Scheduled' } },
                    competitors: [
                        { homeAway: 'home', team: { displayName: 'Chelsea' }, score: '0' },
                        { homeAway: 'away', team: { displayName: 'Arsenal' }, score: '0' }
                    ]
                }]
            }]
        }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const result = await sports.run({ command: 'eplupcoming', args: '', prefix: '!' }, { fetchImpl });
    assert.match(result, /English Premier League/);
    assert.match(result, /Chelsea vs Arsenal — 0–0/);
    assert.ok(requested[0].endsWith('/soccer/eng.1/scoreboard'));
    assert.ok(sports.ALIASES.blmatches);
    assert.ok(sports.ALIASES.wcupcoming);
});
