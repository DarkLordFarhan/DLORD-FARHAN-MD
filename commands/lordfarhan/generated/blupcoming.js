'use strict';

const sports = require('../sports');

module.exports = {
    command: 'blupcoming',
    async run(context) {
        return sports.run({ ...context, command: 'blupcoming' });
    }
};
