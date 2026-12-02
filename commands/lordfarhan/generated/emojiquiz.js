'use strict';

const fun = require('../fun');

module.exports = {
    command: 'emojiquiz',
    async run(context) {
        return fun.run({ ...context, command: 'emojiquiz' });
    }
};
