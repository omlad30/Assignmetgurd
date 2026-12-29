const test = require('node:test');
const assert = require('node:assert/strict');

const { isCodeContent, normalizeCode } = require('../utils/codeTokenizer');
const { checkDuplicate } = require('../utils/duplicateCheck');
const { protect, teacherOnly, authorize } = require('../middleware/authMiddleware');

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
  return res;
}

// --- 1. codeTokenizer tests ---
test('codeTokenizer detects Python and JavaScript code', () => {
  const pyCode = 'def add(a, b):\n  return a + b\nimport os\nclass Calc:\n  pass';
  assert.equal(isCodeContent(pyCode, '', 'solution.py'), true);
  assert.equal(isCodeContent('Hello world this is a regular essay.', '', 'essay.txt'), false);
});

test('codeTokenizer normalizes renamed variables and strips comments', () => {
  const codeA = `
    // First version
    function sumNumbers(first, second) {
      return first + second;
    }
  `;
  const codeB = `
    /* Renamed variables version */
    function calculateTotal(numOne, numTwo) {
      return numOne + numTwo;
    }
  `;
  assert.equal(normalizeCode(codeA), normalizeCode(codeB));
});

// --- 2. duplicateCheck tests ---
test('duplicateCheck returns 0 similarity when there are no previous submissions', () => {
  const result = checkDuplicate('Original academic submission about databases.', []);
  assert.equal(result.isDuplicate, false);
  assert.equal(result.similarityScore, 0);
  assert.equal(result.matchedWith, null);
});

test('duplicateCheck flags identical peer submission (>= 65%)', () => {
  const text = 'Database transactions follow ACID properties including atomicity consistency isolation and durability for reliable storage.';
  const result = checkDuplicate(text, [{ _id: '1', studentId: 'studentA', extractedText: text }]);
  assert.equal(result.isDuplicate, true);
  assert.equal(result.similarityScore, 100);
  assert.equal(result.matchedWith, 'studentA');
});

test('duplicateCheck accepts clearly different submissions (< 65%)', () => {
  const textA = 'Photosynthesis converts sunlight carbon dioxide and water into glucose and oxygen inside plant chloroplasts.';
  const textB = 'QuickSort partitions an array around a pivot element and recursively sorts both left and right subarrays.';
  const result = checkDuplicate(textA, [{ _id: '1', studentId: 'studentA', extractedText: textB }]);
  assert.equal(result.isDuplicate, false);
  assert.ok(result.similarityScore < 65);
});

test('duplicateCheck catches copied source code with renamed variables', () => {
  const codeA = `
    def bubble_sort(arr):
      n = len(arr)
      for i in range(n):
        for j in range(0, n - i - 1):
          if arr[j] > arr[j + 1]:
            arr[j], arr[j + 1] = arr[j + 1], arr[j]
      return arr
  `;
  const codeB = `
    def sort_values(items):
      size = len(items)
      for x in range(size):
        for y in range(0, size - x - 1):
          if items[y] > items[y + 1]:
            items[y], items[y + 1] = items[y + 1], items[y]
      return items
  `;
  const result = checkDuplicate(codeB, [{ _id: '1', studentId: 'studentA', extractedText: codeA }]);
  assert.equal(result.isCode, true);
  assert.equal(result.isDuplicate, true);
  assert.ok(result.similarityScore >= 95);
});

// --- 3. authMiddleware tests ---
test('protect rejects requests with no Authorization token (401)', async () => {
  const req = { headers: {} };
  const res = createMockRes();
  let nextCalled = false;
  await protect(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test('teacherOnly allows teacher and blocks student (403)', () => {
  const res1 = createMockRes();
  let next1 = false;
  teacherOnly({ user: { role: 'teacher' } }, res1, () => { next1 = true; });
  assert.equal(next1, true);

  const res2 = createMockRes();
  let next2 = false;
  teacherOnly({ user: { role: 'student' } }, res2, () => { next2 = true; });
  assert.equal(next2, false);
  assert.equal(res2.statusCode, 403);
});

test('authorize allows listed roles and rejects others (403)', () => {
  const middleware = authorize('teacher', 'admin');
  const resAllowed = createMockRes();
  let nextAllowed = false;
  middleware({ user: { role: 'admin' } }, resAllowed, () => { nextAllowed = true; });
  assert.equal(nextAllowed, true);

  const resDenied = createMockRes();
  let nextDenied = false;
  middleware({ user: { role: 'student' } }, resDenied, () => { nextDenied = true; });
  assert.equal(nextDenied, false);
  assert.equal(resDenied.statusCode, 403);
});
