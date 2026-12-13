import { readFile } from 'node:fs/promises';

export async function readSql(filePath) {
  const text = await readFile(filePath, 'utf8');
  return text
    .split('\n')
    .filter((line) => !line.startsWith('\\'))
    .join('\n');
}