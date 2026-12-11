import fs from 'node:fs';

// Accept the UTF-8 BOM written by some editors and Windows tooling.
export const readJsonFile = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
