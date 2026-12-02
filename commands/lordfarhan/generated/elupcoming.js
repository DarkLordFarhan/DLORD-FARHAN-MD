'use strict';

const sports = require('../sports');

module.exports = {
    command: 'elupcoming',
    async run(context) {
        return sports.run({ ...context, command: 'elupcoming' });
    }
};
