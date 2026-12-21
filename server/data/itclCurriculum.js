/*
 * Copyright (C) 2026 Disheera Technologies Inc.
 * Licensed under the GNU Affero General Public License v3.0 or later.
 * See the LICENSE file for details.
 */
/**
 * data/itclCurriculum.js — Introduction to Coding Languages (ITCL)
 *
 * Defines:
 *  - Explicit coding-track slug allowlist (exempting non-coding/design/marketing tracks)
 *  - Exempt demo/evaluator accounts
 *  - 4-week curated bilingual (EN/HI) coding-basics syllabus (dedicated `itcl:` cache keys)
 *  - 10 conceptual, language-agnostic MCQ verification questions (70% pass threshold)
 */

const CODING_TRACK_SLUGS = new Set([
  'front-end-developer',
  'full-stack-developer',
  'backend-engineer',
  'mobile-app-developer',
  'qa-automation-engineer',
  'data-scientist',
  'ai-ml-engineer',
  'devops-cloud-engineer',
  'cybersecurity-analyst',
  'cloud-security-engineer',
  'game-developer',
  'blockchain-web3-developer',
  // Canonical aliases
  'ai-engineer',
  'devops-engineer',
  'frontend-developer',
  'fullstack-developer',
]);

const EXEMPT_ITCL_EMAILS = new Set([
  'tester@disheera.site',
  'demouser@gmail.com',
]);

const ITCL_PASS_PERCENT = 70;
const ITCL_COOLDOWN_HOURS = 24;
const ITCL_QUIZ_DURATION_MINUTES = 12;

function isCodingTrackSlug(slug) {
  if (!slug) return false;
  return CODING_TRACK_SLUGS.has(String(slug).toLowerCase().trim());
}

function isItclExemptUser(user) {
  if (!user) return false;
  const role = String(user.role || '').toLowerCase();
  if (role === 'admin' || user.isAdmin === true || role === 'recruiter' || role === 'tpo') return true;
  const email = String(user.email || '').toLowerCase().trim();
  return EXEMPT_ITCL_EMAILS.has(email);
}

const ITCL_WEEKS = [
  {
    weekNumber: 1,
    title: 'Variables, Data Types & Control Flow',
    focus: 'Mental model of memory, primitive types, conditionals, and loops in any language.',
    topics: ['variables-types', 'conditionals', 'loops'],
    lessons: [
      {
        order: 1,
        topicTag: 'variables-types',
        title: 'How Variables, Memory & Data Types Work Across Languages',
        skillName: 'programming-basics',
        description: 'Understand integers, floats, strings, booleans, null/undefined, and static vs. dynamic typing.',
        searchQueryEn: 'variables and data types explained for beginners',
        searchQueryHi: 'variables and data types programming basics in hindi',
      },
      {
        order: 2,
        topicTag: 'conditionals',
        title: 'Boolean Logic, Truth Tables & Conditional Branching',
        skillName: 'programming-basics',
        description: 'Master AND/OR/NOT operators, short-circuit evaluation, and clean if/else/switch control paths.',
        searchQueryEn: 'if else boolean logic programming tutorial beginners',
        searchQueryHi: 'if else conditional statements logic in hindi',
      },
      {
        order: 3,
        topicTag: 'loops',
        title: 'Iteration Patterns: For, While & Loop Termination Safety',
        skillName: 'programming-basics',
        description: 'Learn counted loops, sentinel loops, break/continue, and avoiding infinite or off-by-one bugs.',
        searchQueryEn: 'for while loops programming explained beginners',
        searchQueryHi: 'loops for while programming basics in hindi',
      },
    ],
  },
  {
    weekNumber: 2,
    title: 'Functions, Scope & Modular Thinking',
    focus: 'Breaking problems into reusable functions with clear inputs, outputs, and variable scope.',
    topics: ['functions', 'scope', 'recursion-basics'],
    lessons: [
      {
        order: 1,
        topicTag: 'functions',
        title: 'Functions, Parameters, Return Values & Pure Logic',
        skillName: 'programming-basics',
        description: 'Contrast printing vs. returning values, default parameters, and single-responsibility functions.',
        searchQueryEn: 'functions parameters return values programming beginners',
        searchQueryHi: 'functions parameters return value programming in hindi',
      },
      {
        order: 2,
        topicTag: 'scope',
        title: 'Local vs. Global Scope, Call Stack & Lifetime',
        skillName: 'programming-basics',
        description: 'Trace how variables live inside blocks/functions and how nested calls sit on the stack.',
        searchQueryEn: 'variable scope call stack programming explained',
        searchQueryHi: 'variable scope local global call stack in hindi',
      },
      {
        order: 3,
        topicTag: 'recursion-basics',
        title: 'Base Cases, Recursion Mental Model & Decomposition',
        skillName: 'programming-basics',
        description: 'Understand when a problem shrinks into itself and why every recursive function needs a base case.',
        searchQueryEn: 'recursion explained simply with examples beginners',
        searchQueryHi: 'recursion basics explained simply in hindi',
      },
    ],
  },
  {
    weekNumber: 3,
    title: 'Core Data Structures & Complexity Intuition',
    focus: 'Choosing between arrays, hash maps, stacks, and queues using practical Big-O intuition.',
    topics: ['arrays-lists', 'hash-maps', 'complexity-basics'],
    lessons: [
      {
        order: 1,
        topicTag: 'arrays-lists',
        title: 'Arrays & Lists: Indexing, Traversal & Mutation',
        skillName: 'data-structures-basics',
        description: 'Why index lookup is instant while inserting at the front shifts elements.',
        searchQueryEn: 'arrays and lists data structures beginners explained',
        searchQueryHi: 'arrays data structure basics explained in hindi',
      },
      {
        order: 2,
        topicTag: 'hash-maps',
        title: 'Key-Value Dictionaries & Hash Maps for Fast Lookups',
        skillName: 'data-structures-basics',
        description: 'Replace slow nested scans with constant-time key lookups and frequency counting.',
        searchQueryEn: 'hash map dictionary explained for beginners',
        searchQueryHi: 'hash map dictionary key value tutorial in hindi',
      },
      {
        order: 3,
        topicTag: 'complexity-basics',
        title: 'Big-O Intuition: O(1), O(n), O(n²) Without Heavy Math',
        skillName: 'data-structures-basics',
        description: 'Spot slow loops early by reasoning about how work grows as input size doubles.',
        searchQueryEn: 'big o notation explained simply for beginners',
        searchQueryHi: 'time complexity big o notation beginners in hindi',
      },
    ],
  },
  {
    weekNumber: 4,
    title: 'Problem Solving, Debugging & Git Fundamentals',
    focus: 'Turning requirements into working logic, reading stack traces, and tracking code safely.',
    topics: ['debugging', 'error-handling', 'git-basics'],
    lessons: [
      {
        order: 1,
        topicTag: 'debugging',
        title: 'Reading Stack Traces, Dry Runs & Binary-Search Debugging',
        skillName: 'problem-solving',
        description: 'Isolate bugs systematically instead of guessing or making random edits.',
        searchQueryEn: 'how to debug code read stack traces beginners',
        searchQueryHi: 'how to debug code stack trace beginners in hindi',
      },
      {
        order: 2,
        topicTag: 'error-handling',
        title: 'Input Validation, Edge Cases & Defensive Thinking',
        skillName: 'problem-solving',
        description: 'Handle empty inputs, boundary values, division by zero, and unexpected types gracefully.',
        searchQueryEn: 'edge cases error handling try catch programming beginners',
        searchQueryHi: 'error handling try catch edge cases in hindi',
      },
      {
        order: 3,
        topicTag: 'git-basics',
        title: 'Git Mental Model: Commits, Branches & Reverting Safely',
        skillName: 'git-basics',
        description: 'Save checkpoints, experiment on branches, and understand working tree vs. staging vs. history.',
        searchQueryEn: 'git basics commits branches tutorial for beginners',
        searchQueryHi: 'git basics commit branch tutorial in hindi',
      },
    ],
  },
];

const ITCL_QUESTION_BANK = [
  {
    id: 'itcl-q1',
    topicTag: 'variables-types',
    question: 'What happens if you add the string "5" and the integer 3 in a strongly typed language (without explicit conversion)?',
    options: [
      'It raises a type error because text and numbers are different types',
      'It always returns the integer 8',
      'It always deletes the variable from memory',
      'It automatically converts 3 into a boolean',
    ],
    correctIndex: 0,
  },
  {
    id: 'itcl-q2',
    topicTag: 'conditionals',
    question: 'With short-circuit evaluation in `(A && B)`, when is expression `B` skipped?',
    options: [
      'When A is false',
      'When A is true',
      'When B is a number',
      'Expression B is never skipped',
    ],
    correctIndex: 0,
  },
  {
    id: 'itcl-q3',
    topicTag: 'loops',
    question: 'What is the main cause of an infinite `while` loop?',
    options: [
      'The loop condition never becomes false because the state controlling it stops changing or moves away from the exit condition',
      'Using an integer counter starting at 0 instead of 1',
      'Placing an `if` statement inside the loop body',
      'Returning a value from a function before the loop starts',
    ],
    correctIndex: 0,
  },
  {
    id: 'itcl-q4',
    topicTag: 'functions',
    question: 'What is the difference between `print(x)` and `return x` inside a function?',
    options: [
      '`print` displays output to the screen/console, while `return` hands the value back to the caller for further computation',
      '`return` prints twice while `print` stores the value in the database',
      'They do the exact same thing in all programming languages',
      '`print` ends the program immediately, while `return` pauses it for 1 second',
    ],
    correctIndex: 0,
  },
  {
    id: 'itcl-q5',
    topicTag: 'scope',
    question: 'A variable declared inside a function body (local scope) can normally be accessed where?',
    options: [
      'Only inside that function (and nested blocks within it)',
      'From any other file in the project automatically',
      'Only after the program terminates',
      'Only inside comments',
    ],
    correctIndex: 0,
  },
  {
    id: 'itcl-q6',
    topicTag: 'recursion-basics',
    question: 'What happens if a recursive function does NOT have a valid base case?',
    options: [
      'It calls itself repeatedly until the call stack overflows (stack overflow error)',
      'It runs exactly once and returns 0',
      'It automatically converts into a hash map',
      'The compiler ignores the function completely',
    ],
    correctIndex: 0,
  },
  {
    id: 'itcl-q7',
    topicTag: 'arrays-lists',
    question: 'In a 0-indexed array of length `n`, what is the index of the LAST element?',
    options: [
      'n - 1',
      'n',
      'n + 1',
      '0',
    ],
    correctIndex: 0,
  },
  {
    id: 'itcl-q8',
    topicTag: 'hash-maps',
    question: 'Why is a Hash Map / Dictionary preferred over an unsorted Array when counting word frequencies in 100,000 words?',
    options: [
      'Key lookups and updates take O(1) average time instead of scanning the array linearly each time',
      'Arrays cannot store strings in memory',
      'Hash maps automatically sort words alphabetically on every write',
      'Hash maps never use RAM',
    ],
    correctIndex: 0,
  },
  {
    id: 'itcl-q9',
    topicTag: 'complexity-basics',
    question: 'A loop iterates over `n` items, and inside it another loop iterates over the same `n` items. What is its time complexity?',
    options: [
      'O(n²)',
      'O(1)',
      'O(log n)',
      'O(n)',
    ],
    correctIndex: 0,
  },
  {
    id: 'itcl-q10',
    topicTag: 'debugging',
    question: 'When a program fails with an unexpected output, what is the MOST effective first debugging step?',
    options: [
      'Reproduce with the smallest failing input, read the error/stack trace, and inspect intermediate values step-by-step',
      'Delete the entire file and rewrite it from scratch immediately',
      'Randomly swap variable names until the error disappears',
      'Disable all error messages in production',
    ],
    correctIndex: 0,
  },
];

function slugPart(str = '', maxLen = 48) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen) || 'lesson';
}

function buildItclCacheKey(language, weekNumber, title) {
  const lang = String(language || 'en').toLowerCase() === 'hi' ? 'hi' : 'en';
  return `itcl:${lang}:w${Number(weekNumber) || 1}:${slugPart(title)}`;
}

module.exports = {
  CODING_TRACK_SLUGS,
  EXEMPT_ITCL_EMAILS,
  ITCL_PASS_PERCENT,
  ITCL_COOLDOWN_HOURS,
  ITCL_QUIZ_DURATION_MINUTES,
  ITCL_WEEKS,
  ITCL_QUESTION_BANK,
  isCodingTrackSlug,
  isItclExemptUser,
  buildItclCacheKey,
};
