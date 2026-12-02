'use strict';

const fun = require('../fun');

module.exports = {
    command: 'nokia',
    async run(context) {
        return fun.run({ ...context, command: 'nokia' });
    }
};
