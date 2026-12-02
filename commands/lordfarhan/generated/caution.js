'use strict';

const fun = require('../fun');

module.exports = {
    command: 'caution',
    async run(context) {
        return fun.run({ ...context, command: 'caution' });
    }
};
