'use strict';

const sports = require('../sports');

module.exports = {
    command: 'elmatches',
    async run(context) {
        return sports.run({ ...context, command: 'elmatches' });
    }
};
