'use strict';

const sports = require('../sports');

module.exports = {
    command: 'eplmatches',
    async run(context) {
        return sports.run({ ...context, command: 'eplmatches' });
    }
};
