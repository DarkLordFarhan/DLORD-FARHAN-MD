'use strict';

const fun = require('../fun');

module.exports = {
    command: 'hug2',
    async run(context) {
        return fun.run({ ...context, command: 'hug2' });
    }
};
