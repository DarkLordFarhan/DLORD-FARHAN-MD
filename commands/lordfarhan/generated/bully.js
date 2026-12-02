'use strict';

const fun = require('../fun');

module.exports = {
    command: 'bully',
    async run(context) {
        return fun.run({ ...context, command: 'bully' });
    }
};
