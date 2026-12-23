import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export function labRoot() {
  const root = process.env.HARNESS_LAB;
  assert(root && existsSync(join(root, 'versions.json')), 'HARNESS_LAB required');
  assert.equal(root, process.env.HARNESS_LAB);
  return root;
}

export const VECTOR_RULE =
  'One integer latency in ms per line. Over budget means strictly > 200 ms. Exactly 200 ms is within budget.';
