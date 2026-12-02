'use strict';

const sports = require('../sports');

module.exports = {
    command: 'wcupcoming',
    async run(context) {
        return sports.run({ ...context, command: 'wcupcoming' });
    }
};
