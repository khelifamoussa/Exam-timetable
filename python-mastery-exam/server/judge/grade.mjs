import { runPython } from './python.mjs';

function matches(stdout, expected) {
  const actualLines = stdout.trim().split(/\r?\n/);
  const expectedLines = expected.trim().split(/\r?\n/);
  return actualLines.length === expectedLines.length && expectedLines.every((line, i) => {
    const actual = actualLines[i].trim();
    if (actual === line) return true;
    return /^-?\d+(?:\.\d+)?$/.test(line) && /^-?\d+(?:\.\d+)?$/.test(actual) &&
      Math.abs(Number(actual) - Number(line)) < 0.00001;
  });
}

export async function grade(job, execute = runPython) {
  const items = [];
  for (const [index, question] of job.questions.entries()) {
    const answer = job.answers[index] ?? '';
    const criteria = [];
    for (const test of question.tests) {
      const result = answer.trim() ? await execute(answer, test.input) : { status: 'blank' };
      const passed = result.status === 'ok' && matches(result.stdout, test.expected);
      // Only staff can inspect full case data. Student results get a separate SQL projection.
      criteria.push({
        label: test.label, earned: passed ? test.points : 0, max: test.points,
        verdict: passed ? 'passed' : result.status === 'ok' ? 'wrong_output' : result.status,
        line: result.line ?? null, input: test.input, expected: test.expected,
        actual: result.stdout?.slice(0, 1000), error: result.stderr?.slice(0, 1000),
        elapsedMs: result.elapsedMs,
      });
    }
    const score = criteria.reduce((total, item) => total + Math.round(item.earned * 100), 0) / 100;
    items.push({ number: index+1, max: question.p, score, criteria });
  }
  const score = items.reduce((total, item) => total + Math.round(item.score * 100), 0) / 100;
  return { score, max: 20, method: 'python', reviewed: false, items };
}
