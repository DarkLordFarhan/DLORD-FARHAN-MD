'use strict';

const crypto = require('node:crypto');

const MAX_SEED_LENGTH = 140;
const MAX_OUTPUT_LENGTH = 3500;
const CHARACTERS = ['Mara', 'Tavi', 'Nia', 'Rin', 'Sol', 'Ari'];
const PLACES = ['the harbor town of Bellwether', 'a quiet village beneath the hills', 'the last station before the northern sea', 'a city built around an old observatory'];

const STORY_FRAMES = [
    ({ name, place, seed }) => [
        `In ${place}, everyone had a different answer to what ${seed} meant. ${name}, the youngest keeper of the town’s little library, decided to find out instead of arguing about it.`,
        `They carried a notebook from the market to the docks, asking people to show—not explain—what the idea meant to them. A baker gave away the first warm loaf of the morning. A tired sailor repaired a neighbor’s gate. A child drew a map home for a stranger.`,
        `By dusk, rain swept the harbor and the library roof began to leak. The townspeople arrived one by one, bringing ladders, buckets, spare tiles, and stories. ${name} looked at the notebook: every page held a different answer, yet all of them had made the same small thing possible.`,
        `The roof was still crooked the next morning, but it no longer leaked. ${name} left the last page blank for whoever came next. The town never settled on one definition of ${seed}; it learned that some ideas become clearer when people put them into practice.`
    ].join('\n\n'),
    ({ name, place, seed }) => [
        `${name} found a brass key beneath a bench in ${place}. A paper tag tied to it held just two words: “${seed} waits.” Curious, ${name} followed the key’s tiny compass mark to a door hidden behind the old clocktower.`,
        `Beyond it was a room full of unfinished inventions: a lantern that could not stay lit, a music box missing its song, and a little wooden boat with no sail. On the wall, someone had written, “A good beginning is not a promise. It is an invitation.”`,
        `${name} chose the boat. The key fit a small lock in its hull, releasing a folded sail and a note from the town’s first builder: “Make something useful for someone you may never meet.” ${name} spent the afternoon mending the lantern too, then carried both gifts to the night watch.`,
        `The watchkeeper used the lantern to guide a lost traveler safely home. When ${name} returned, the hidden room had vanished—but the key remained. Its tag had changed. Now it read: “Your turn.”`
    ].join('\n\n'),
    ({ name, place, seed }) => [
        `Every year, ${place} held a lantern walk. This year, a fierce wind arrived just before sunset and snuffed out every flame. The crowd groaned; the parade seemed over before it began. ${name} remembered the theme they had chosen—${seed}—and wondered if it could mean something other than a perfect lantern.`,
        `${name} invited everyone to shelter in the station hall. People began telling the stories they had planned to write on their lanterns. A shy musician hummed a tune; soon the whole room was keeping time with hands and feet.`,
        `Outside, the wind softened. No one hurried to relight the lanterns. Instead, neighbors walked home together, carrying the tune from door to door. At each stop, another person joined in.`,
        `The next morning, the town found a trail of little paper lanterns left under the eaves, safe from the storm. ${name} added one more, with no candle inside—only a note thanking everyone who had shared a light when the lights went out.`
    ].join('\n\n'),
    ({ name, place, seed }) => [
        `On the edge of ${place}, ${name} discovered a garden where nothing grew in straight rows. Its caretaker said the garden was planted around one question: what could ${seed} become if it were given room to change?`,
        `${name} was skeptical, but took home a handful of odd seeds. One sprouted into a vine that leaned toward music; another opened only when someone told it a true story. ${name} brought the neighbors to see, and each person recognized a different kind of courage in the tangled beds.`,
        `Then a dry week came. The garden began to wilt. The neighbors built a chain from the well, passing pails hand to hand. The work was slow, and nobody could save every plant, but together they kept the roots alive until rain returned.`,
        `By spring, the garden had changed shape completely. ${name} understood that ${seed} was not a finished answer, but a thing people could tend together. They left a small patch unplanted for the next visitor’s idea.`
    ].join('\n\n')
];

function cleanSeed(value) {
    if (typeof value !== 'string') return '';
    return value
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/[^\p{L}\p{N}\s,.'!?-]/gu, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MAX_SEED_LENGTH);
}

module.exports = {
    command: 'story',

    async run(context) {
        const prefix = typeof context?.prefix === 'string' && context.prefix.length <= 8
            ? context.prefix
            : '.';
        const rawSeed = typeof context?.args === 'string' ? context.args.trim() : '';
        if (!rawSeed) return `Usage: ${prefix}story <theme or premise>\nExample: ${prefix}story a lighthouse that remembers every ship`;
        if (rawSeed.length > MAX_SEED_LENGTH || /[\u0000-\u001f\u007f]/.test(rawSeed)) {
            return `Please use a theme of at most ${MAX_SEED_LENGTH} characters without control characters.`;
        }

        const seed = cleanSeed(rawSeed);
        if (!seed) return 'Please provide a theme using letters or numbers.';

        const details = {
            name: CHARACTERS[crypto.randomInt(CHARACTERS.length)],
            place: PLACES[crypto.randomInt(PLACES.length)],
            seed
        };
        const story = STORY_FRAMES[crypto.randomInt(STORY_FRAMES.length)](details);
        const result = `📖 *A locally generated short story*\nTheme: ${seed}\n\n${story}`;
        return result.length <= MAX_OUTPUT_LENGTH
            ? result
            : result.slice(0, MAX_OUTPUT_LENGTH - 1).trimEnd() + '…';
    }
};
