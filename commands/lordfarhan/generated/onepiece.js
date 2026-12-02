'use strict';

const fun = require('../fun');

module.exports = {
    command: 'onepiece',
    async run(context) {
        return fun.run({ ...context, command: 'onepiece' });
    }
};
