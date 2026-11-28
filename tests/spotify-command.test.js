const assert = require('node:assert/strict');
const test = require('node:test');

const spotifyCommand = require('../commands/spotify');
const { getSpotifyTrackUrl, resolveSpotifySearchTerm } = spotifyCommand;

const trackId = '4uLU6hMCjMI75M1A2tKUQC';

test('Spotify track links are normalized and resolved through public oEmbed metadata', async () => {
    let requestedUrl;
    const term = await resolveSpotifySearchTerm(
        `https://open.spotify.com/intl-en/track/${trackId}?si=share-value`,
        async url => {
            requestedUrl = url;
            return {
                ok: true,
                json: async () => ({ title: 'Never Gonna Give You Up', author_name: 'Rick Astley' })
            };
        }
    );

    assert.match(requestedUrl, /open\.spotify\.com\/oembed\?url=/);
    assert.match(decodeURIComponent(requestedUrl), new RegExp(`track/${trackId}`));
    assert.equal(term, 'Never Gonna Give You Up Rick Astley');
    assert.equal(getSpotifyTrackUrl(`https://open.spotify.com/track/${trackId}?si=x`), `https://open.spotify.com/track/${trackId}`);
});

test('Spotify metadata errors are reported as a resolvable link failure', async () => {
    await assert.rejects(
        resolveSpotifySearchTerm(`https://open.spotify.com/track/${trackId}`, async () => ({ ok: false, status: 503 })),
        error => error.code === 'SPOTIFY_TRACK_LOOKUP_FAILED'
    );
    assert.throws(() => getSpotifyTrackUrl('https://open.spotify.com/playlist/1234567890123456789012'), /track link/i);
    assert.throws(() => getSpotifyTrackUrl('https://open.spotify.com.attacker.example/track/1234567890123456789012'), /open\.spotify\.com/i);
});

test('`.spotify` downloads the first available matching public YouTube audio result', async () => {
    const sent = [];
    const downloadCalls = [];
    const message = {
        key: { id: 'spotify-download-test' },
        message: { conversation: '.spotify https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC' }
    };

    await spotifyCommand(
        { sendMessage: async (...args) => sent.push(args) },
        'chat@s.whatsapp.net',
        message,
        {
            resolveSearchTerm: async query => {
                assert.match(query, /open\.spotify\.com\/track/);
                return 'Never Gonna Give You Up Rick Astley';
            },
            search: async term => {
                assert.equal(term, 'Never Gonna Give You Up Rick Astley');
                return { videos: [{ title: 'Never Gonna Give You Up', url: 'https://youtu.be/dQw4w9WgXcQ' }] };
            },
            downloader: async (url, options) => {
                downloadCalls.push({ url, options });
                return [{ buffer: Buffer.from('audio-bytes'), mimetype: 'audio/mp4', extension: 'm4a' }];
            }
        }
    );

    assert.deepEqual(downloadCalls, [{
        url: 'https://youtu.be/dQw4w9WgXcQ',
        options: { platform: 'youtube', kind: 'audio' }
    }]);
    const audioMessage = sent.find(([, payload]) => Buffer.isBuffer(payload.audio));
    assert.ok(audioMessage);
    assert.equal(audioMessage[1].audio.toString(), 'audio-bytes');
    assert.equal(audioMessage[1].mimetype, 'audio/mp4');
    assert.equal(audioMessage[1].fileName, 'Never Gonna Give You Up.m4a');
    assert.equal(audioMessage[1].ptt, false);
    assert.equal(audioMessage[2].quoted, message);
});

test('`.spotify` searches plain track and artist text without Spotify API credentials', async () => {
    const sent = [];
    let searched;
    await spotifyCommand(
        { sendMessage: async (...args) => sent.push(args) },
        'chat',
        { key: { id: 'spotify-query-test' }, message: { conversation: '.spotify artist track name' } },
        {
            search: async term => {
                searched = term;
                return { videos: [] };
            }
        }
    );
    assert.equal(searched, 'artist track name');
    assert.ok(sent.some(([, payload]) => /No matching public audio result/.test(payload.text || '')));
});
