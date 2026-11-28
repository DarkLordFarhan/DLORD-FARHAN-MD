const {
    cleanUrlCandidate,
    downloadMedia,
    formatDownloaderError,
    getCommandArgument
} = require('../lib/media-downloader');
const { downloadFirstAvailableAudio } = require('./song');
const { withTimeout } = require('../lib/with-timeout');

const SPOTIFY_LOOKUP_TIMEOUT_MS = 8000;
const YOUTUBE_SEARCH_TIMEOUT_MS = 15000;

function getSpotifyTrackUrl(value) {
    const candidate = cleanUrlCandidate(value);
    if (!candidate) return null;

    let parsed;
    try {
        parsed = new URL(candidate);
    } catch {
        return null;
    }

    if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'open.spotify.com' || parsed.username || parsed.password) {
        throw new Error('Use an open.spotify.com track link or search by track name.');
    }

    const match = parsed.pathname.match(/^\/(?:intl-[a-z]{2}(?:-[a-z]{2})?\/)?track\/([A-Za-z0-9]{10,64})\/?$/i);
    if (!match) throw new Error('Please provide a Spotify track link, not an album, playlist, or artist link.');
    return `https://open.spotify.com/track/${match[1]}`;
}

async function resolveSpotifySearchTerm(query, fetchImpl = globalThis.fetch) {
    const trackUrl = getSpotifyTrackUrl(query);
    if (!trackUrl) return String(query || '').trim();
    if (typeof fetchImpl !== 'function') throw new Error('Spotify track details are temporarily unavailable.');

    try {
        const oEmbedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(trackUrl)}`;
        const response = await fetchImpl(oEmbedUrl, { signal: AbortSignal.timeout(SPOTIFY_LOOKUP_TIMEOUT_MS) });
        if (!response.ok) throw new Error(`Spotify returned HTTP ${response.status}.`);
        const data = await response.json();
        const title = String(data?.title || '').trim();
        const artist = String(data?.author_name || '').trim();
        if (!title) throw new Error('Spotify returned no track title.');
        return [title, artist].filter(Boolean).join(' ');
    } catch (error) {
        error.code = 'SPOTIFY_TRACK_LOOKUP_FAILED';
        throw error;
    }
}

async function spotifyCommand(sock, chatId, message, options = {}) {
    try {
        const query = getCommandArgument(message);
        if (!query) {
            await sock.sendMessage(chatId, {
                text: 'Usage: .spotify <Spotify track link or track/artist search terms>\nThe command downloads a matching public YouTube audio result.'
            }, { quoted: message });
            return;
        }
        if (query.length > 150) {
            await sock.sendMessage(chatId, { text: 'Please keep the Spotify track search under 150 characters.' }, { quoted: message });
            return;
        }

        await sock.sendMessage(chatId, { text: '🎵 Finding a matching audio track...' }, { quoted: message });
        const searchTerm = await (options.resolveSearchTerm || resolveSpotifySearchTerm)(query, options.fetch || globalThis.fetch);
        const searchVideos = options.search || require('yt-search');
        const searchResult = await withTimeout(
            () => searchVideos(searchTerm),
            options.searchTimeoutMs ?? YOUTUBE_SEARCH_TIMEOUT_MS,
            'YouTube audio search timed out.'
        );
        const videos = Array.isArray(searchResult?.videos) ? searchResult.videos : [];
        if (!videos.length) {
            await sock.sendMessage(chatId, { text: 'No matching public audio result was found. Try a different track or artist search.' }, { quoted: message });
            return;
        }

        const result = await downloadFirstAvailableAudio(videos, options.downloader || downloadMedia);
        const safeTitle = String(result.video.title || searchTerm || 'spotify-audio')
            .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
            .trim()
            .slice(0, 90) || 'spotify-audio';
        await sock.sendMessage(chatId, {
            audio: result.audio.buffer,
            mimetype: result.audio.mimetype || 'audio/mp4',
            fileName: `${safeTitle}.${result.audio.extension || 'm4a'}`,
            ptt: false
        }, { quoted: message });
    } catch (error) {
        console.error('[SPOTIFY] Download failed:', error?.message || error);
        const text = error?.code === 'SPOTIFY_TRACK_LOOKUP_FAILED'
            ? 'Spotify could not resolve that track link right now. Try again or search by the track and artist names.'
            : error?.code === 'COMMAND_TIMEOUT'
                ? 'Spotify audio search timed out. Please retry shortly.'
                : error?.code === 'YOUTUBE_AUDIO_SEARCH_NO_VALID_RESULTS' || error?.code === 'YOUTUBE_AUDIO_SEARCH_RESULTS_FAILED'
                    ? `No matching public audio could be downloaded. ${formatDownloaderError(error.cause || error)}`
                    : error?.message?.includes('Spotify') || error?.message?.includes('open.spotify.com')
                        ? error.message
                        : `❌ ${formatDownloaderError(error?.cause || error)}`;
        await sock.sendMessage(chatId, { text }, { quoted: message });
    }
}

module.exports = spotifyCommand;
module.exports.getSpotifyTrackUrl = getSpotifyTrackUrl;
module.exports.resolveSpotifySearchTerm = resolveSpotifySearchTerm;
