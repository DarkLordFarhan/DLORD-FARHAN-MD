'use strict';

const fun = require('../fun');

module.exports = {
    command: 'facepalm2',
    async run(context) {
        return fun.run({ ...context, command: 'facepalm2' });
    }
};
