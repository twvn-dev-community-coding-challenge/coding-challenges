// npm run -s chat -- --date 2025-07-07
import { createInterface } from 'node:readline';
import { loadData } from '../src/data/load.js';
import { readArgs } from './args.js';
import { createChat } from './chat.js';
import { readMessage } from './read-message.js';

const USAGE = 'Usage: npm run -s chat -- --date YYYY-MM-DD [--data ../data]';

try {
  const { date, dataDir } = readArgs(process.argv.slice(2), USAGE);
  const chat = createChat(loadData(dataDir), date, readMessage);
  const input = createInterface({ input: process.stdin, output: process.stdout, prompt: '\nShop> ' });
  console.log(
    'Chào anh/chị! Gửi em địa chỉ lấy hàng, địa chỉ giao hàng và cân nặng ạ. (Gõ "exit" để thoát.)',
  );
  // Ctrl+D can close the input while Haiku is still answering; prompting after that throws.
  let open = true;
  input.on('close', () => (open = false));
  input.prompt();
  for await (const line of input) {
    const text = line.trim();
    if (text.toLowerCase() === 'exit') break;
    if (text !== '') console.log((await chat.say(text)).reply);
    if (open) input.prompt();
  }
  input.close();
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
