'use strict';

const fun = require('../fun');

module.exports = {
    command: 'avengers',
    async run(context) {
        return fun.run({ ...context, command: 'avengers' });
    }
};
