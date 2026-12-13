// npm run -s web -- --date 2025-07-07
import { readFileSync } from 'node:fs';
import { loadData } from '../src/data/load.js';
import { readArgs } from './args.js';
import { readMessage } from './read-message.js';
import { createChatServer } from './server.js';

const USAGE = 'Usage: npm run -s web -- --date YYYY-MM-DD [--data ../data]   (PORT=3000 to change the port)';

try {
  const { date, dataDir } = readArgs(process.argv.slice(2), USAGE);
  const port = Number(process.env.PORT ?? 3000);
  // npm runs scripts from the package folder, so the page is read from there.
  const page = readFileSync('llm-address-parser/page.html', 'utf8');
  const server = createChatServer(loadData(dataDir), date, readMessage, page);
  server.on('error', (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
  // Only this computer can open the page.
  server.listen(port, '127.0.0.1', () => {
    console.log(`Open http://localhost:${port}   (Ctrl+C to stop)`);
    if (!process.env.ANTHROPIC_API_KEY) console.log('ANTHROPIC_API_KEY is not set in this terminal.');
  });
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
