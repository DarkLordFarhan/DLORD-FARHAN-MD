'use strict';

const fun = require('../fun');

module.exports = {
    command: 'moviequote',
    async run(context) {
        return fun.run({ ...context, command: 'moviequote' });
    }
};
