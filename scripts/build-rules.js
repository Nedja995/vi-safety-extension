/**
 * @fileoverview Convert EasyList / EasyPrivacy to MV3 `declarativeNetRequest`
 * static rulesets (`src/rules/<name>.json`). Development time only:
 *   npm run rules:update
 * Licences: THIRD_PARTY_NOTICES.md. The output files are committed; the
 * extension build only copies them.
 */

import { createRequire } from 'module';
import { readFile, writeFile } from 'fs/promises';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { MAX_LIST_RULE_PRIORITY, NON_BLOCKING_RULE_ID_MIN } from '../src/shared/constants.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RULES_DIR = path.join(ROOT, 'src', 'rules');

/** Compiled lists, published by the EasyList authors on GitHub Pages. */
const LISTS = [
  {
    name: 'easylist',
    url: 'https://raw.githubusercontent.com/easylist/easylist/gh-pages/easylist.txt',
  },
  {
    name: 'easyprivacy',
    url: 'https://raw.githubusercontent.com/easylist/easylist/gh-pages/easyprivacy.txt',
  },
];

/** Chrome `GUARANTEED_MINIMUM_STATIC_RULES` — all enabled static rulesets together. */
const STATIC_RULE_BUDGET = 30_000;

/** Actions counted as blocked (B-09); every other action gets a non-blocking id. */
const BLOCKING_ACTIONS = new Set(['block', 'redirect']);

/** `||domain^` matches the domain and its subdomains — the same as `requestDomains`. */
const DOMAIN_FILTER = /^\|\|([a-z0-9.-]+)\^$/;

/**
 * Merge rules whose only URL condition is `||domain^` into one `requestDomains`
 * rule per identical priority, action and remaining condition.
 * @param {object[]} rules - converted rules without ids
 * @returns {object[]} rules without ids; unmerged rules keep their order, merged rules follow
 */
export function mergeDomainRules(rules) {
  const groups = new Map();
  const rest = [];
  for (const rule of rules) {
    const { urlFilter, ...condition } = rule.condition;
    const match = urlFilter !== undefined && DOMAIN_FILTER.exec(urlFilter);
    if (!match || condition.requestDomains || condition.isUrlFilterCaseSensitive) {
      rest.push(rule);
      continue;
    }
    const key = JSON.stringify([rule.priority, rule.action, condition]);
    if (!groups.has(key)) groups.set(key, { ...rule, condition, domains: new Set() });
    groups.get(key).domains.add(match[1]);
  }
  const merged = [...groups.values()].map(({ domains, condition, ...rule }) => ({
    ...rule,
    condition: { ...condition, requestDomains: [...domains].sort() },
  }));
  return [...rest, ...merged];
}

/**
 * Number the rules: blocking rules from 1, all others from `NON_BLOCKING_RULE_ID_MIN`.
 * @param {object[]} rules
 * @returns {object[]} rules with `id` first
 */
export function assignRuleIds(rules) {
  let nextBlocking = 1;
  let nextNonBlocking = NON_BLOCKING_RULE_ID_MIN;
  return rules.map((rule) => ({
    id: BLOCKING_ACTIONS.has(rule.action.type) ? nextBlocking++ : nextNonBlocking++,
    ...rule,
  }));
}

/**
 * The user's rules must win over every list rule (AD-05).
 * @param {object[]} rules
 * @throws {Error} when a rule priority exceeds `MAX_LIST_RULE_PRIORITY`
 */
export function assertListPriorities(rules) {
  const high = rules.find((rule) => (rule.priority ?? 1) > MAX_LIST_RULE_PRIORITY);
  if (high) {
    throw new Error(`List rule priority ${high.priority} exceeds ${MAX_LIST_RULE_PRIORITY}`);
  }
}

/**
 * Convert a filter list text to rules (no ids). Comments, element-hiding and
 * other non-network filters are dropped.
 * @param {string} text
 * @param {(filter: string) => Promise<object[] | Error>} convert
 * @returns {Promise<object[]>}
 */
async function convertList(text, convert) {
  const rules = [];
  for (const line of text.split(/\r?\n/)) {
    const filter = line.trim();
    if (!filter || filter.startsWith('!') || filter.startsWith('[')) continue;
    const result = await convert(filter);
    if (Array.isArray(result)) rules.push(...result);
  }
  return rules;
}

async function main() {
  const require = createRequire(import.meta.url);
  const {
    createConverter,
  } = require('@eyeo/webext-ad-filtering-solution/adblockpluscore/lib/dnr/index.js');
  // Regex filters need an RE2 check (a native module); without it they are dropped.
  const convert = createConverter({ isRegexSupported: () => false });

  const own = JSON.parse(await readFile(path.join(RULES_DIR, 'block_rules.json'), 'utf8'));
  let total = own.length;
  for (const { name, url } of LISTS) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status} for ${url}`);
    const text = await response.text();
    const version = /^! Version: (.+)$/m.exec(text)?.[1] ?? 'unknown';
    const converted = await convertList(text, convert);
    const rules = assignRuleIds(mergeDomainRules(converted));
    assertListPriorities(rules);
    total += rules.length;
    // One rule per line keeps list updates reviewable in git diffs.
    const json = `[\n${rules.map((rule) => JSON.stringify(rule)).join(',\n')}\n]\n`;
    await writeFile(path.join(RULES_DIR, `${name}.json`), json);
    console.info(`${name} ${version}: ${converted.length} converted → ${rules.length} rules`);
  }
  if (total > STATIC_RULE_BUDGET) {
    throw new Error(`${total} static rules exceed the guaranteed ${STATIC_RULE_BUDGET}`);
  }
  console.info(`Static rules total: ${total} / ${STATIC_RULE_BUDGET}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
