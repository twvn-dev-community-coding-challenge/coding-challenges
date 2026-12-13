// npm run -s measure: sends messages.json to Haiku and prints a score for four versions of the parser.
// Without ANTHROPIC_API_KEY it scores only the version that needs no LLM.
import { readFileSync, writeFileSync } from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { loadData } from '../../src/data/load.js';
import { placeNames } from '../check-address.js';
import { countGrades, gradeOf, GRADES, type Grade, type LabelledMessage } from './measure.js';
import { readMessage } from '../read-message.js';
import { readWithRules } from './rules-reader.js';
import { toOrder, type ReadMessage } from '../to-order.js';

const data = loadData('../data');
const messages = JSON.parse(
  readFileSync('llm-address-parser/eval/messages.json', 'utf8'),
) as LabelledMessage[];
const AT_ONCE = 5; // Messages sent to Haiku at the same time.
const DOLLARS = { input: 0.1 / 1e6, output: 0.5 / 1e6 }; // Haiku 5.5, per token.

interface Version {
  name: string;
  read: (message: LabelledMessage, client: Anthropic) => Promise<ReadMessage>;
}
const RULES: Version = {
  name: 'A. No AI',
  read: ({ text }) => Promise.resolve(readWithRules(text, data)),
};
const WITH_HAIKU: Version[] = [
  { name: 'B. Haiku', read: ({ text }, client) => readMessage(text, [], client, false) },
  {
    name: 'C. Haiku + places',
    read: ({ text, date }, client) => readMessage(text, placeNames(date, data), client, false),
  },
  {
    name: 'D. Haiku + places + tips',
    read: ({ text, date }, client) => readMessage(text, placeNames(date, data), client),
  },
];

interface Row {
  version: string;
  id: string;
  grade: Grade;
  read?: ReadMessage;
  error?: string;
}

async function run(version: Version): Promise<{ rows: Row[]; input: number; output: number }> {
  const used = { input: 0, output: 0 };
  // Counts the tokens of every answer on its way through.
  const counting = {
    messages: {
      create: async (request: Anthropic.MessageCreateParamsNonStreaming) => {
        const reply = await new Anthropic().messages.create(request);
        used.input += reply.usage.input_tokens;
        used.output += reply.usage.output_tokens;
        return reply;
      },
    },
  } as unknown as Anthropic;

  const one = async (message: LabelledMessage): Promise<Row> => {
    const row = { version: version.name, id: message.id };
    try {
      const read = await version.read(message, counting);
      const result = toOrder(read, message.id, message.date, data);
      return { ...row, grade: gradeOf(message, result, data), read };
    } catch (error) {
      return { ...row, grade: 'failed', error: (error as Error).message };
    }
  };
  const rows: Row[] = [];
  for (let i = 0; i < messages.length; i += AT_ONCE) {
    rows.push(...(await Promise.all(messages.slice(i, i + AT_ONCE).map(one))));
  }
  return { rows, ...used };
}

const line = (cells: unknown[]) => `| ${cells.join(' | ')} |`;
const hasKey = Boolean(process.env.ANTHROPIC_API_KEY);
const all: Row[] = [];
const summary = [line(['Version', 'Messages', ...GRADES]), line(['---', '---', ...GRADES.map(() => '---:')])];
const costs: string[] = [];
for (const version of hasKey ? [RULES, ...WITH_HAIKU] : [RULES]) {
  console.error(`${version.name}...`);
  const { rows, input, output } = await run(version);
  all.push(...rows);
  for (const set of ['first', 'messy'] as const) {
    const grades = rows.filter((_, i) => messages[i]!.set === set).map((row) => row.grade);
    summary.push(line([version.name, `${set} (${grades.length})`, ...Object.values(countGrades(grades))]));
  }
  if (input > 0) {
    const dollars = input * DOLLARS.input + output * DOLLARS.output;
    costs.push(`${version.name}: ${input} tokens in, ${output} out, about $${dollars.toFixed(4)}`);
  }
}
console.log(summary.join('\n'));
if (costs.length > 0) console.log(`\n${costs.join('\n')}`);

const last = all.at(-1)!.version;
console.log(`\nNot right in "${last}":`);
for (const row of all) {
  if (row.version !== last || row.grade === 'right' || row.grade === 'suggested') continue;
  const { text } = messages.find((message) => message.id === row.id)!;
  console.log(`- ${row.grade}: ${row.id} "${text}"${row.error ? ` (${row.error})` : ''}`);
}

const answered = all.some((row) => row.version !== RULES.name && row.grade !== 'failed');
if (answered) {
  // Every answer is kept, so the score can be checked and shown again without calling Haiku.
  writeFileSync(
    'llm-address-parser/eval/results.jsonl',
    all.map((row) => JSON.stringify(row)).join('\n') + '\n',
  );
  console.log('\nSaved every answer in llm-address-parser/eval/results.jsonl');
} else if (!hasKey) {
  console.log('\nANTHROPIC_API_KEY is not set, so the three versions with Haiku were not measured.');
}
