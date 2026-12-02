'use strict';

const sports = require('../sports');

module.exports = {
    command: 'upcoming',
    async run(context) {
        return sports.run({ ...context, command: 'upcoming' });
    }
};
