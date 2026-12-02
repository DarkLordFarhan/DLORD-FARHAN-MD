'use strict';

const fun = require('../fun');

module.exports = {
    command: 'poke2',
    async run(context) {
        return fun.run({ ...context, command: 'poke2' });
    }
};
