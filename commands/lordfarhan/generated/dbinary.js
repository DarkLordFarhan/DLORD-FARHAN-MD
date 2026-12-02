'use strict';

const fun = require('../fun');

module.exports = {
    command: 'dbinary',
    async run(context) {
        return fun.run({ ...context, command: 'dbinary' });
    }
};
