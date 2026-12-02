'use strict';

const fun = require('../fun');

module.exports = {
    command: 'angry2',
    async run(context) {
        return fun.run({ ...context, command: 'angry2' });
    }
};
