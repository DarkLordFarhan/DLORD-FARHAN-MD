'use strict';

const fun = require('../fun');

module.exports = {
    command: 'coffee',
    async run(context) {
        return fun.run({ ...context, command: 'coffee' });
    }
};
