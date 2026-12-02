'use strict';

const fun = require('../fun');

module.exports = {
    command: 'ad',
    async run(context) {
        return fun.run({ ...context, command: 'ad' });
    }
};
