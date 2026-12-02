'use strict';

const fun = require('../fun');

module.exports = {
    command: 'pat2',
    async run(context) {
        return fun.run({ ...context, command: 'pat2' });
    }
};
