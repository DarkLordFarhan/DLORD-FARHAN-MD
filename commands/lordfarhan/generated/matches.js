'use strict';

const sports = require('../sports');

module.exports = {
    command: 'matches',
    async run(context) {
        return sports.run({ ...context, command: 'matches' });
    }
};
