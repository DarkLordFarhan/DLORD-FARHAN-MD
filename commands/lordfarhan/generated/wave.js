'use strict';

const fun = require('../fun');

module.exports = {
    command: 'wave',
    async run(context) {
        return fun.run({ ...context, command: 'wave' });
    }
};
