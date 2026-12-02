'use strict';

const sports = require('../sports');

module.exports = {
    command: 'blmatches',
    async run(context) {
        return sports.run({ ...context, command: 'blmatches' });
    }
};
