import { parse } from './parse.js';
import { readMessage } from './read-message.js';

const { code, stdout, stderr } = await parse(process.argv.slice(2), readMessage);
if (stdout) console.log(stdout);
if (stderr) console.error(stderr);
process.exitCode = code;
