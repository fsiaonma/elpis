#!/usr/bin/env node
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { PREPARE, requireLab } from './lib/lab.mjs';
import { doctor } from './lib/doctor.mjs';
import { cleanSession, loadSession } from './lib/session.mjs';
import { displayReview } from './lib/review.mjs';
import { evaluateSession, inspectSession, prepareSession, reviewSession } from './lib/pipeline.mjs';

const argv = process.argv.slice(2);
const command = argv[0];

function fail(message, code = 1) {
  console.error(message);
  process.exitCode = code;
}

function flag(name) {
  return argv.includes(name);
}

function option(name) {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

async function askDecision(label) {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    const answer = (await rl.question(`${label} approve/reject: `)).trim();
    if (answer !== 'approve' && answer !== 'reject') throw new Error('explicit decision required');
    return answer;
  } finally {
    rl.close();
  }
}

async function main() {
  if (!process.env.HARNESS_LAB) {
    fail(PREPARE);
    return;
  }
  requireLab();
  if (command === 'doctor') {
    const result = await doctor();
    console.log(JSON.stringify({
      command: 'doctor',
      ok: result.ok,
      node: result.node,
      git: result.git,
      lab: result.lab,
      missing: result.missing,
      modules: result.modules,
      probedServices: result.probedServices,
    }));
    if (!result.ok) fail(result.missing.length ? `missing copies: ${result.missing.join(', ')}` : 'doctor failed');
    return;
  }
  if (command === 'prepare') {
    const prepared = await prepareSession();
    console.log(JSON.stringify({
      command: 'prepare',
      sessionId: prepared.session.id,
      status: 'pending-review',
      observe: prepared.index.observe.status,
      review: prepared.index.review.status,
      warnings: {
        before: prepared.review.items.before.warnings,
        after: prepared.review.items.after.warnings,
      },
    }));
    return;
  }
  if (command === 'review') {
    const sessionId = argv[1];
    const session = loadSession(sessionId);
    const shown = displayReview(session);
    console.log(JSON.stringify({ command: 'review', sessionId, items: shown.items }));
    let decisions;
    let options;
    if (flag('--synthetic-test')) {
      decisions = { before: option('--before'), after: option('--after') };
      options = { identity: 'synthetic-test', syntheticTest: true };
    } else {
      if (!stdin.isTTY) {
        fail('human confirmation required');
        return;
      }
      decisions = {
        before: await askDecision('before'),
        after: await askDecision('after'),
      };
      options = { identity: 'human' };
    }
    const review = await reviewSession(sessionId, decisions, options);
    console.log(JSON.stringify({
      command: 'review',
      sessionId,
      identity: review.identity,
      before: review.before.decision,
      after: review.after.decision,
    }));
    return;
  }
  if (command === 'evaluate') {
    const evaluated = await evaluateSession(argv[1]);
    console.log(JSON.stringify({
      command: 'evaluate',
      sessionId: argv[1],
      eval: evaluated.index.eval,
    }));
    return;
  }
  if (command === 'inspect') {
    const inspected = await inspectSession(argv[1]);
    console.log(JSON.stringify({ command: 'inspect', ...inspected }));
    return;
  }
  if (command === 'clean') {
    await cleanSession(argv[1]);
    console.log(JSON.stringify({ command: 'clean', sessionId: argv[1], cleaned: true }));
    return;
  }
  fail('Usage: cli.mjs doctor|prepare|review <session>|evaluate <session>|inspect <session>|clean <session>');
}

main().catch(error => {
  if (error?.code === 'NO_LAB') fail(PREPARE);
  else if (['invalid session', 'unknown session', 'session busy'].includes(error?.message)) fail(error.message);
  else fail('command failed');
});
