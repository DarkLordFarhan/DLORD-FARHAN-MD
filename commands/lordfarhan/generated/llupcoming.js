'use strict';

const sports = require('../sports');

module.exports = {
    command: 'llupcoming',
    async run(context) {
        return sports.run({ ...context, command: 'llupcoming' });
    }
};
