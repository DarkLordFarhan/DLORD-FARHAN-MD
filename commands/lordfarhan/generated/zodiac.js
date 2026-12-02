const SIGNS = [
    { name: 'Aquarius', start: 120, end: 218, element: 'Air', mode: 'Fixed', keywords: 'independent, curious, and community-minded' },
    { name: 'Pisces', start: 219, end: 320, element: 'Water', mode: 'Mutable', keywords: 'imaginative, empathetic, and adaptable' },
    { name: 'Aries', start: 321, end: 419, element: 'Fire', mode: 'Cardinal', keywords: 'bold, energetic, and direct' },
    { name: 'Taurus', start: 420, end: 520, element: 'Earth', mode: 'Fixed', keywords: 'steady, patient, and practical' },
    { name: 'Gemini', start: 521, end: 620, element: 'Air', mode: 'Mutable', keywords: 'curious, expressive, and versatile' },
    { name: 'Cancer', start: 621, end: 722, element: 'Water', mode: 'Cardinal', keywords: 'caring, intuitive, and protective' },
    { name: 'Leo', start: 723, end: 822, element: 'Fire', mode: 'Fixed', keywords: 'warm, confident, and creative' },
    { name: 'Virgo', start: 823, end: 922, element: 'Earth', mode: 'Mutable', keywords: 'thoughtful, observant, and methodical' },
    { name: 'Libra', start: 923, end: 1022, element: 'Air', mode: 'Cardinal', keywords: 'diplomatic, sociable, and harmony-seeking' },
    { name: 'Scorpio', start: 1023, end: 1121, element: 'Water', mode: 'Fixed', keywords: 'focused, perceptive, and determined' },
    { name: 'Sagittarius', start: 1122, end: 1221, element: 'Fire', mode: 'Mutable', keywords: 'optimistic, adventurous, and candid' },
    { name: 'Capricorn', start: 1222, end: 119, element: 'Earth', mode: 'Cardinal', keywords: 'disciplined, ambitious, and dependable' }
];

function parseBirthDate(input) {
    const value = input.trim();
    let year;
    let month;
    let day;
    let match;

    if ((match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) {
        year = Number(match[1]);
        month = Number(match[2]);
        day = Number(match[3]);
        if (year < 1 || year > 9999) return null;
    } else if ((match = value.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}))?$/))) {
        day = Number(match[1]);
        month = Number(match[2]);
        year = match[3] ? Number(match[3]) : 2000;
        if (match[3] && (year < 1 || year > 9999)) return null;
    } else {
        return null;
    }

    // Set the year explicitly (Date.UTC treats years 0–99 as 1900–1999),
    // then round-trip the fields to reject impossible dates such as 31/02.
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
    return { month, day };
}

function findSign(month, day) {
    const key = month * 100 + day;
    if (key >= 1222 || key <= 119) return SIGNS[SIGNS.length - 1];
    return SIGNS.find(sign => key >= sign.start && key <= sign.end) || null;
}

module.exports = {
    command: 'zodiac',
    async run(context) {
        const args = typeof context.args === 'string' ? context.args.trim() : '';
        const prefix = typeof context.prefix === 'string' && context.prefix ? context.prefix : '.';
        if (!args) {
            return `Usage: ${prefix}zodiac <birth date>\nExamples: ${prefix}zodiac 2001-04-15 or ${prefix}zodiac 15/04\nFinds your Western tropical sun sign from your birth month and day.`;
        }
        if (args.length > 32) return 'Please enter one birth date only (YYYY-MM-DD, DD/MM/YYYY, or DD/MM).';

        const birthDate = parseBirthDate(args);
        if (!birthDate) return 'That date is invalid. Use YYYY-MM-DD, DD/MM/YYYY, or DD/MM (day/month).';

        const sign = findSign(birthDate.month, birthDate.day);
        if (!sign) return 'I could not match that date to a sun sign.';
        const displayDate = `${String(birthDate.day).padStart(2, '0')}/${String(birthDate.month).padStart(2, '0')}`;
        return `♈ Western sun-sign lookup for ${displayDate}: *${sign.name}*\nElement: ${sign.element} · Mode: ${sign.mode}\nTraditional keywords: ${sign.keywords}.\n\nThis is an approximate tropical-zodiac date lookup, not a personalized reading or prediction.`;
    }
};
