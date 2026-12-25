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
  'genai-engineer',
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
    moduleTag: 'Module I · Foundations of Computation',
    weekTheme: 'Memory Models, Type Systems & Loop Invariants',
    title: 'Variables, Data Types & Control Flow',
    focus: 'Formal mental model of memory binding, static vs. dynamic typing, Boolean algebra, and provably terminating loops.',
    learningObjective: 'Trace variable binding and expression evaluation on paper, prove basic loop termination, and eliminate off-by-one/branch bugs across any language.',
    estimatedHours: 10,
    topics: ['variables-types', 'conditionals', 'loops'],
    lessons: [
      {
        order: 1,
        format: 'Lecture',
        topicTag: 'variables-types',
        title: 'Lecture: Memory Binding, Primitive Types & Static vs. Dynamic Type Systems',
        skillName: 'programming-basics',
        estimatedHours: 3,
        description: 'Understand value vs. reference binding, integers/IEEE-754 floats, strings, booleans, nullability, implicit coercion traps, and strong vs. weak typing.',
        deliverable: 'Draw a stack-frame memory trace table for 5 type-conversion and aliasing expressions.',
        docRef: {
          title: 'MDN: Data Structures & Type Coercion Model',
          url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Data_structures',
          source: 'MDN Web Docs',
        },
        searchQueryEn: 'variables and data types explained for beginners',
        searchQueryHi: 'variables and data types programming basics in hindi',
      },
      {
        order: 2,
        format: 'Lab',
        topicTag: 'conditionals',
        title: 'Lab: Boolean Algebra, De Morgan Laws & Short-Circuit Control Paths',
        skillName: 'programming-basics',
        estimatedHours: 3,
        description: 'Construct truth tables, simplify nested conditions using De Morgan laws, and guard null/bounds dereferences with short-circuit evaluation.',
        deliverable: 'Refactor 3 deeply nested if-else blocks into flat guard clauses with 100% branch coverage.',
        docRef: {
          title: 'Python Docs: Compound Conditions & Control Flow',
          url: 'https://docs.python.org/3/tutorial/controlflow.html',
          source: 'Python Official Docs',
        },
        searchQueryEn: 'if else boolean logic programming tutorial beginners',
        searchQueryHi: 'if else conditional statements logic in hindi',
      },
      {
        order: 3,
        format: 'Lab',
        topicTag: 'loops',
        title: 'Lab: Loop Invariants, Variant Functions & Termination Proofs',
        skillName: 'programming-basics',
        estimatedHours: 4,
        description: 'Design counted and sentinel loops with explicit invariants, strictly decreasing variants, and boundary verification for empty/single-element inputs.',
        deliverable: 'Implement 3 iterative algorithms (prefix max, digit reversal, binary-range halving) with written loop invariants.',
        docRef: {
          title: 'Harvard CS50 / Intro CS: Loops & Invariants',
          url: 'https://cs50.harvard.edu/',
          source: 'CS50 Reference',
        },
        searchQueryEn: 'for while loops programming explained beginners',
        searchQueryHi: 'loops for while programming basics in hindi',
      },
    ],
    assignment: {
      code: 'PS-01',
      title: 'Problem Set 1: Type Safety, Truth Tables & Loop Invariants',
      marks: 10,
      partA: '4.0 Marks · Written Trace & Proof: Simplify two Boolean expressions using De Morgan laws, construct their truth tables, and state the loop invariant + termination variant for an integer GCD/Euclid loop.',
      partB: '6.0 Marks · Implementation Lab: Build a console input-classifier & statistics engine handling empty input, negative numbers, floating-point precision checks, and invalid tokens with zero uncaught errors.',
      rubric: [
        'Correctness & invariant rigor (4 pts)',
        'Boundary & invalid-input handling (3 pts)',
        'Code clarity & variable naming (2 pts)',
        'Written dry-run trace table (1 pt)',
      ],
      vivaPrompt: 'Why can `0.1 + 0.2 == 0.3` evaluate to false in IEEE-754 floating-point arithmetic, and how do you compare floats safely?',
    },
  },
  {
    weekNumber: 2,
    moduleTag: 'Module II · Abstraction & Recursion',
    weekTheme: 'Functional Decomposition, Call-Stack Frames & Induction',
    title: 'Functions, Scope & Modular Thinking',
    focus: 'Designing pure, composable functions, tracing activation records on the call stack, and reasoning inductively about recursion.',
    learningObjective: 'Decompose a multi-step problem into pure helper functions, trace recursive stack frames accurately, and prevent stack-overflow or aliasing side effects.',
    estimatedHours: 11,
    topics: ['functions', 'scope', 'recursion-basics'],
    lessons: [
      {
        order: 1,
        format: 'Lecture',
        topicTag: 'functions',
        title: 'Lecture: Pure Functions, Pre/Post-Conditions & Parameter Passing',
        skillName: 'programming-basics',
        estimatedHours: 3,
        description: 'Contrast side-effecting I/O (print) vs. value-returning pure functions, pass-by-value vs. reference semantics, and single-responsibility contracts.',
        deliverable: 'Write function signatures with explicit pre-conditions, post-conditions, and 3 unit assertions each.',
        docRef: {
          title: 'Python Docs: Defining Functions & Contracts',
          url: 'https://docs.python.org/3/tutorial/controlflow.html#defining-functions',
          source: 'Python Official Docs',
        },
        searchQueryEn: 'functions parameters return values programming beginners',
        searchQueryHi: 'functions parameters return value programming in hindi',
      },
      {
        order: 2,
        format: 'Lab',
        topicTag: 'scope',
        title: 'Lab: Lexical Scope, Shadowing & Call-Stack Activation Records',
        skillName: 'programming-basics',
        estimatedHours: 4,
        description: 'Trace local/global/block scope chains, variable shadowing hazards, and how each nested call pushes and pops an activation record on the stack.',
        deliverable: 'Produce an accurate frame-by-frame call-stack diagram for a 4-deep nested call trace.',
        docRef: {
          title: 'MDN: Call Stack Execution Model',
          url: 'https://developer.mozilla.org/en-US/docs/Glossary/Call_stack',
          source: 'MDN Web Docs',
        },
        searchQueryEn: 'variable scope call stack programming explained',
        searchQueryHi: 'variable scope local global call stack in hindi',
      },
      {
        order: 3,
        format: 'Lab',
        topicTag: 'recursion-basics',
        title: 'Lab: Structural Recursion, Base Cases & Mathematical Induction',
        skillName: 'programming-basics',
        estimatedHours: 4,
        description: 'Formulate recurrence relations, verify base cases against decreasing input measures, and compare recursive clarity vs. iterative stack space.',
        deliverable: 'Implement recursive + iterative versions of factorial, power-by-squaring, and palindrome check.',
        docRef: {
          title: 'MIT OCW 6.0001: Recursion & Decomposition',
          url: 'https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/',
          source: 'MIT OpenCourseWare',
        },
        searchQueryEn: 'recursion explained simply with examples beginners',
        searchQueryHi: 'recursion basics explained simply in hindi',
      },
    ],
    assignment: {
      code: 'PS-02',
      title: 'Problem Set 2: Modular Decomposition & Recursive Call-Stack Analysis',
      marks: 10,
      partA: '4.0 Marks · Written Analysis: Draw the complete call-stack tree for `fastPow(2, 10)`, write its recurrence relation, and explain the exact condition that triggers a stack overflow.',
      partB: '6.0 Marks · Implementation Lab: Build a pure-function text & number toolkit (gcd, fastPow, flatten/sum digits, recursive palindrome) with zero global mutable state and automated assertions.',
      rubric: [
        'Pure function boundaries & zero hidden globals (3 pts)',
        'Accurate recursion base case & complexity note (3 pts)',
        'Call-stack diagram accuracy (2 pts)',
        'Edge-case assertions (n=0, negative, empty) (2 pts)',
      ],
      vivaPrompt: 'In terms of stack frames, what is the exact difference between an iterative loop and a non-tail-recursive function computing the same sum from 1 to n?',
    },
  },
  {
    weekNumber: 3,
    moduleTag: 'Module III · Data Structures & Asymptotics',
    weekTheme: 'Contiguous Memory, Hashing & Big-O Growth Bounds',
    title: 'Core Data Structures & Complexity Intuition',
    focus: 'Selecting arrays, hash maps, stacks, and queues using formal time/space trade-offs and Big-O asymptotic reasoning.',
    learningObjective: 'Analyze nested loops and lookup operations using Big-O/Space notation, and refactor O(n²) brute-force code into O(n) hash-map solutions.',
    estimatedHours: 12,
    topics: ['arrays-lists', 'hash-maps', 'complexity-basics'],
    lessons: [
      {
        order: 1,
        format: 'Lecture',
        topicTag: 'arrays-lists',
        title: 'Lecture: Contiguous Arrays, Dynamic Resizing & Cache Locality',
        skillName: 'data-structures-basics',
        estimatedHours: 4,
        description: 'Derive why random access is O(1), front-insertion is O(n), and amortized append in dynamic arrays remains O(1).',
        deliverable: 'Annotate time/space cost of insert, delete, search, and slice operations on a fixed vs. dynamic array.',
        docRef: {
          title: 'cppreference / CS Notes: Contiguous Sequence Complexity',
          url: 'https://en.wikipedia.org/wiki/Dynamic_array',
          source: 'CS Reference',
        },
        searchQueryEn: 'arrays and lists data structures beginners explained',
        searchQueryHi: 'arrays data structure basics explained in hindi',
      },
      {
        order: 2,
        format: 'Lab',
        topicTag: 'hash-maps',
        title: 'Lab: Hash Tables, Collision Intuition & O(1) Frequency Indexing',
        skillName: 'data-structures-basics',
        estimatedHours: 4,
        description: 'Replace linear scans with key-value hashing to solve Two-Sum, frequency counts, and duplicate detection in single-pass O(n) time.',
        deliverable: 'Benchmark an O(n²) nested-loop solution vs. an O(n) hash-map refactor on 10,000+ inputs.',
        docRef: {
          title: 'MDN: Map / Hash Table Lookup Semantics',
          url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map',
          source: 'MDN Web Docs',
        },
        searchQueryEn: 'hash map dictionary explained for beginners',
        searchQueryHi: 'hash map dictionary key value tutorial in hindi',
      },
      {
        order: 3,
        format: 'Lab',
        topicTag: 'complexity-basics',
        title: 'Lab: Asymptotic Analysis — O(1), O(log n), O(n), O(n log n), O(n²)',
        skillName: 'data-structures-basics',
        estimatedHours: 4,
        description: 'Count dominant operations step-by-step, drop lower-order terms rigorously, and reason about auxiliary space vs. input size.',
        deliverable: 'Complete a 6-snippet complexity proof sheet with exact step-count bounds and space usage.',
        docRef: {
          title: 'Big-O Cheat Sheet: Time & Space Complexity',
          url: 'https://www.bigocheatsheet.com/',
          source: 'Big-O Reference',
        },
        searchQueryEn: 'big o notation explained simply for beginners',
        searchQueryHi: 'time complexity big o notation beginners in hindi',
      },
    ],
    assignment: {
      code: 'PS-03',
      title: 'Problem Set 3: Asymptotic Proofs & O(n²) → O(n) Hash Refactor',
      marks: 10,
      partA: '4.0 Marks · Complexity Proof: Derive Big-O time and auxiliary space for 4 provided code snippets (single pass, triangular nested loop, binary halving, hash-map pass) showing step counts.',
      partB: '6.0 Marks · Implementation Lab: Solve Two-Sum (indices), Top-K Frequent Words, and Anagram Grouping using hash maps — document measured runtime vs. brute force for N = 5,000 and N = 20,000.',
      rubric: [
        'Tight Big-O time & space derivations (4 pts)',
        'Correct O(n) hash-map implementations (4 pts)',
        'Empirical timing comparison table (2 pts)',
      ],
      vivaPrompt: 'A hash map gives O(1) average lookup. Under what exact condition does lookup degrade to O(n), and how do production libraries mitigate it?',
    },
  },
  {
    weekNumber: 4,
    moduleTag: 'Module IV · Verification, Debugging & SCM',
    weekTheme: 'Systematic Fault Isolation, Defensive Contracts & Git DAG',
    title: 'Problem Solving, Debugging & Git Fundamentals',
    focus: 'Moving from ad-hoc guessing to reproducible minimal cases, defensive error handling, and clean version-control history.',
    learningObjective: 'Diagnose runtime failures from stack traces, harden code with explicit input validation, and manage work cleanly using Git branches and atomic commits.',
    estimatedHours: 10,
    topics: ['debugging', 'error-handling', 'git-basics'],
    lessons: [
      {
        order: 1,
        format: 'Lecture',
        topicTag: 'debugging',
        title: 'Lecture: Stack-Trace Reading, Minimal Reproducers & Binary-Search Debugging',
        skillName: 'problem-solving',
        estimatedHours: 3,
        description: 'Apply scientific hypothesis testing: isolate the smallest failing input, trace frame-by-frame, and bisect logic faults systematically.',
        deliverable: 'Write a 3-bug post-mortem log: symptom, minimal reproducer, root cause, and regression assertion.',
        docRef: {
          title: 'MIT Missing Semester: Debugging & Profiling',
          url: 'https://missing.csail.mit.edu/2020/debugging-profiling/',
          source: 'MIT CSAIL',
        },
        searchQueryEn: 'how to debug code read stack traces beginners',
        searchQueryHi: 'how to debug code stack trace beginners in hindi',
      },
      {
        order: 2,
        format: 'Lab',
        topicTag: 'error-handling',
        title: 'Lab: Defensive Contracts, Exceptions & Boundary Test Design',
        skillName: 'problem-solving',
        estimatedHours: 3,
        description: 'Fail loudly with actionable error messages on invalid preconditions rather than swallowing exceptions or returning silent wrong answers.',
        deliverable: 'Write a boundary test matrix (empty, null, max-int, divide-by-zero, malformed string) with passing assertions.',
        docRef: {
          title: 'Python Docs: Errors and Exceptions',
          url: 'https://docs.python.org/3/tutorial/errors.html',
          source: 'Python Official Docs',
        },
        searchQueryEn: 'edge cases error handling try catch programming beginners',
        searchQueryHi: 'error handling try catch edge cases in hindi',
      },
      {
        order: 3,
        format: 'Lab',
        topicTag: 'git-basics',
        title: 'Lab: Git Directed Acyclic Graph (DAG), Atomic Commits & Safe Reverts',
        skillName: 'git-basics',
        estimatedHours: 4,
        description: 'Understand working tree, staging index, commit hashes, feature branches, non-destructive reverts, and clean diff hygiene.',
        deliverable: 'Create a mini repo with 1 feature branch, 3 atomic conventional commits, a clean merge, and a reverted commit.',
        docRef: {
          title: 'Pro Git Book: Branching & Commit Internals',
          url: 'https://git-scm.com/book/en/v2',
          source: 'Git Official Book',
        },
        searchQueryEn: 'git basics commits branches tutorial for beginners',
        searchQueryHi: 'git basics commit branch tutorial in hindi',
      },
    ],
    assignment: {
      code: 'PS-04',
      title: 'Problem Set 4: Fault Post-Mortem, Defensive Testing & Git Capstone',
      marks: 10,
      partA: '4.0 Marks · Debugging & Contract Audit: Analyze two buggy stack traces, identify the exact line/root cause, and list 6 adversarial edge-case inputs that break naive implementations.',
      partB: '6.0 Marks · Capstone Mini-Project: Package your Week 1–3 utilities into one clean Git repository with input validation, automated test script, clear README, and at least 4 atomic commits on a branch.',
      rubric: [
        'Root-cause accuracy in post-mortem (3 pts)',
        'Defensive validation & zero swallowed errors (3 pts)',
        'Automated test pass & edge-case coverage (2 pts)',
        'Git DAG hygiene (atomic commits + branch) (2 pts)',
      ],
      vivaPrompt: 'Why is `git revert` preferred over `git reset --hard` on a shared branch, and what happens to the commit graph in each case?',
    },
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

const ITCL_LANGUAGES = [
  {
    id: 'python',
    name: 'Python',
    tagline: 'Clean syntax, fastest path to logic & AI/Data.',
    icon: 'bi-filetype-py',
    bestFor: 'Beginners, Data Science, AI/ML, Backend',
    searchTerm: 'Python',
  },
  {
    id: 'javascript',
    name: 'JavaScript',
    tagline: 'Runs in every browser and on Node.js servers.',
    icon: 'bi-filetype-js',
    bestFor: 'Front-End, Full-Stack, Web Apps',
    searchTerm: 'JavaScript',
  },
  {
    id: 'typescript',
    name: 'TypeScript',
    tagline: 'Typed JavaScript standard for scalable web & APIs.',
    icon: 'bi-filetype-tsx',
    bestFor: 'Full-Stack, React/Next.js, Enterprise Web',
    searchTerm: 'TypeScript',
  },
  {
    id: 'java',
    name: 'Java',
    tagline: 'Strong typing, OOP foundations & enterprise scale.',
    icon: 'bi-cup-hot',
    bestFor: 'Backend, Android, Placement DSA',
    searchTerm: 'Java',
  },
  {
    id: 'cpp',
    name: 'C++',
    tagline: 'Memory control, speed & competitive programming.',
    icon: 'bi-braces',
    bestFor: 'DSA, Systems, Game Dev, Embedded',
    searchTerm: 'C++',
  },
  {
    id: 'go',
    name: 'Go',
    tagline: 'Fast, simple concurrency built for cloud-native systems.',
    icon: 'bi-cloud-arrow-up',
    bestFor: 'Cloud, DevOps, Microservices, APIs',
    searchTerm: 'Golang',
  },
  {
    id: 'rust',
    name: 'Rust',
    tagline: 'Memory safety without a garbage collector.',
    icon: 'bi-gear-wide-connected',
    bestFor: 'Systems, Security, WebAssembly, Infra',
    searchTerm: 'Rust',
  },
  {
    id: 'kotlin',
    name: 'Kotlin',
    tagline: 'Concise, null-safe modern JVM & Android standard.',
    icon: 'bi-phone',
    bestFor: 'Android, Mobile Apps, JVM Backend',
    searchTerm: 'Kotlin',
  },
];

function normalizeItclLanguage(lang) {
  const clean = String(lang || '').toLowerCase().trim();
  return ITCL_LANGUAGES.find((l) => l.id === clean) || null;
}

function buildItclWeeksForLanguage(langId) {
  const lang = normalizeItclLanguage(langId);
  if (!lang) return ITCL_WEEKS;
  return ITCL_WEEKS.map((wk) => ({
    ...wk,
    title: `${lang.name}: ${wk.title}`,
    assignment: wk.assignment
      ? {
          ...wk.assignment,
          title: `${wk.assignment.title} (${lang.name})`,
          partB: wk.assignment.partB,
        }
      : null,
    lessons: wk.lessons.map((l) => ({
      ...l,
      title: `${l.title} (${lang.name})`,
      description: l.description,
      searchQueryEn: `${lang.searchTerm} ${l.searchQueryEn}`,
      searchQueryHi: `${lang.searchTerm} ${l.searchQueryHi}`,
    })),
  }));
}

function slugPart(str = '', maxLen = 48) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen) || 'lesson';
}

function buildItclCacheKey(language, weekNumber, title, codingLang = '') {
  const lang = String(language || 'en').toLowerCase() === 'hi' ? 'hi' : 'en';
  const cLang = normalizeItclLanguage(codingLang);
  const prefix = cLang ? `itcl:${cLang.id}:${lang}` : `itcl:${lang}`;
  return `${prefix}:w${Number(weekNumber) || 1}:${slugPart(title)}`;
}

module.exports = {
  CODING_TRACK_SLUGS,
  EXEMPT_ITCL_EMAILS,
  ITCL_PASS_PERCENT,
  ITCL_COOLDOWN_HOURS,
  ITCL_QUIZ_DURATION_MINUTES,
  ITCL_LANGUAGES,
  ITCL_WEEKS,
  ITCL_QUESTION_BANK,
  isCodingTrackSlug,
  isItclExemptUser,
  normalizeItclLanguage,
  buildItclWeeksForLanguage,
  buildItclCacheKey,
};
