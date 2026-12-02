'use strict';

const sports = require('../sports');

module.exports = {
    command: 'wcmatches',
    async run(context) {
        return sports.run({ ...context, command: 'wcmatches' });
    }
};
