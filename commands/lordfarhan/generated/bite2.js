'use strict';

const fun = require('../fun');

module.exports = {
    command: 'bite2',
    async run(context) {
        return fun.run({ ...context, command: 'bite2' });
    }
};
