const BASICS   = "#9B8CFF";
const CONTROL  = "#E3A857";
const DATA     = "#5B8DEF";
const STRUCT   = "#43B4A8";
const SYSTEMS  = "#DE7BA4";
const CRAFT    = "#86C06C";

export const MODULES = [
  { n: 1, slug: "print-and-output", name: "Print & Output", accent: BASICS,
    blurb: "Print text and numbers with print(), and control spacing with sep, end and escape characters.",
    concepts: "print(), strings, numbers, multiple arguments, sep, end, escape characters",
    expedition: { name: "Print & Output", tagline: "Print text and numbers with print(), and control spacing with sep, end and escape characters." } },

  { n: 2, slug: "variables", name: "Variables", accent: BASICS,
    blurb: "Store values in named variables, then reassign and update them.",
    concepts: "assignment, reassignment, naming, storing and changing values",
    expedition: { name: "Variables", tagline: "Store values in named variables, then reassign and update them." } },

  { n: 3, slug: "numbers-and-operators", name: "Numbers & Operators", accent: BASICS,
    blurb: "Do arithmetic with + - * / // % **, and use abs(), round(), min(), max() and sum().",
    concepts: "+ - * / // % **, abs(), round(), pow(), min(), max(), sum()",
    expedition: { name: "Numbers & Operators", tagline: "Do arithmetic with + - * / // % **, and use abs(), round(), min(), max() and sum()." } },

  { n: 4, slug: "strings", name: "Strings", accent: BASICS,
    blurb: "Index, slice and join text, format it with f-strings, and use methods like split() and replace().",
    concepts: "indexing, slicing, concatenation, f-strings, .upper() .lower() .strip() .replace() .split() .join() .find() .count() .startswith() .endswith()",
    expedition: { name: "Strings", tagline: "Index, slice and join text, format it with f-strings, and use methods like split() and replace()." } },

  { n: 5, slug: "input-and-conversion", name: "Input & Type Conversion", accent: BASICS,
    blurb: "Read input with input() and convert it with int(), float(), str() and bool().",
    concepts: "input(), int(), float(), str(), bool()",
    expedition: { name: "Input & Type Conversion", tagline: "Read input with input() and convert it with int(), float(), str() and bool()." } },

  { n: 6, slug: "conditionals", name: "Conditionals", accent: CONTROL,
    blurb: "Choose which code runs with if, elif and else, using comparisons and and, or, not.",
    concepts: "if, elif, else, comparison operators, and, or, not",
    expedition: { name: "Conditionals", tagline: "Choose which code runs with if, elif and else, using comparisons and and, or, not." } },

  { n: 7, slug: "while-loops", name: "While Loops", accent: CONTROL,
    blurb: "Repeat code while a condition is true, and stop or skip with break and continue.",
    concepts: "while, loop conditions, break, continue",
    expedition: { name: "While Loops", tagline: "Repeat code while a condition is true, and stop or skip with break and continue." } },

  { n: 8, slug: "for-loops", name: "For Loops & Range", accent: CONTROL,
    blurb: "Loop over sequences and number ranges with for, range() and enumerate().",
    concepts: "for, range(), iteration, enumerate()",
    expedition: { name: "For Loops & Range", tagline: "Loop over sequences and number ranges with for, range() and enumerate()." } },

  { n: 9, slug: "lists", name: "Lists", accent: DATA,
    blurb: "Create, index and slice lists, and change them with append(), insert(), pop(), sort() and more.",
    concepts: "creation, indexing, slicing, append(), extend(), insert(), remove(), pop(), clear(), index(), count(), sort(), reverse(), copy()",
    expedition: { name: "Lists", tagline: "Create, index and slice lists, and change them with append(), insert(), pop(), sort() and more." } },

  { n: 10, slug: "lists-and-loops", name: "Lists + Loops", accent: DATA,
    blurb: "Loop over lists to change, search and filter their items.",
    concepts: "iterating, modifying, searching and filtering lists",
    expedition: { name: "Lists + Loops", tagline: "Loop over lists to change, search and filter their items." } },

  { n: 11, slug: "tuples", name: "Tuples", accent: DATA,
    blurb: "Create, index and unpack tuples: fixed groups of values that cannot be changed.",
    concepts: "creation, indexing, slicing, unpacking, tuple methods, immutability",
    expedition: { name: "Tuples", tagline: "Create, index and unpack tuples: fixed groups of values that cannot be changed." } },

  { n: 12, slug: "sets", name: "Sets", accent: DATA,
    blurb: "Store unique values in sets and combine them with union, intersection and difference.",
    concepts: "sets, add, discard, union, intersection, difference, symmetric difference, membership",
    expedition: { name: "Sets", tagline: "Store unique values in sets and combine them with union, intersection and difference." } },

  { n: 13, slug: "dictionaries", name: "Dictionaries", accent: DATA,
    blurb: "Store key-value pairs and read them with .get(), .keys(), .values() and .items().",
    concepts: "creation, keys, values, .get(), .keys(), .values(), .items(), .update(), .pop(), .setdefault()",
    expedition: { name: "Dictionaries", tagline: "Store key-value pairs and read them with .get(), .keys(), .values() and .items()." } },

  { n: 14, slug: "nested-data", name: "Nested Data", accent: DATA,
    blurb: "Read and update lists of dictionaries, dictionaries of lists and other nested data.",
    concepts: "lists of dicts, dicts of lists, nested dicts, mixed structures",
    expedition: { name: "Nested Data", tagline: "Read and update lists of dictionaries, dictionaries of lists and other nested data." } },

  { n: 15, slug: "comprehensions", name: "Comprehensions", accent: DATA,
    blurb: "Build lists, sets and dictionaries in one line with comprehensions, including conditions.",
    concepts: "list, set and dictionary comprehensions, conditions, nesting",
    expedition: { name: "Comprehensions", tagline: "Build lists, sets and dictionaries in one line with comprehensions, including conditions." } },

  { n: 16, slug: "functions", name: "Functions", accent: STRUCT,
    blurb: "Define functions with def, pass arguments, return values and work with scope.",
    concepts: "def, parameters, arguments, return, default values, scope",
    expedition: { name: "Functions", tagline: "Define functions with def, pass arguments, return values and work with scope." } },

  { n: 17, slug: "advanced-arguments", name: "Advanced Arguments", accent: STRUCT,
    blurb: "Use keyword arguments, *args, **kwargs and argument unpacking.",
    concepts: "positional and keyword arguments, *args, **kwargs, unpacking",
    expedition: { name: "Advanced Arguments", tagline: "Use keyword arguments, *args, **kwargs and argument unpacking." } },

  { n: 18, slug: "lambda-map-filter", name: "Lambda, Map & Filter", accent: STRUCT,
    blurb: "Write lambda functions and use them with map(), filter(), sorted(key=) and reduce().",
    concepts: "lambda, map(), filter(), sorted(key=), functools.reduce()",
    expedition: { name: "Lambda, Map & Filter", tagline: "Write lambda functions and use them with map(), filter(), sorted(key=) and reduce()." } },

  { n: 19, slug: "file-handling", name: "File Handling", accent: SYSTEMS,
    blurb: "Read and write files with open() and with, line by line or all at once.",
    concepts: "open(), read(), write(), readline(), readlines(), seek(), tell(), with",
    expedition: { name: "File Handling", tagline: "Read and write files with open() and with, line by line or all at once." } },

  { n: 20, slug: "json", name: "JSON", accent: SYSTEMS,
    blurb: "Convert between Python data and JSON text with json.loads(), json.dumps(), json.load() and json.dump().",
    concepts: "json.load(), json.loads(), json.dump(), json.dumps()",
    expedition: { name: "JSON", tagline: "Convert between Python data and JSON text with json.loads(), json.dumps(), json.load() and json.dump()." } },

  { n: 21, slug: "exceptions", name: "Exceptions", accent: SYSTEMS,
    blurb: "Handle errors with try, except, else and finally, and raise your own.",
    concepts: "try, except, else, finally, raise, exception types",
    expedition: { name: "Exceptions", tagline: "Handle errors with try, except, else and finally, and raise your own." } },

  { n: 22, slug: "modules-and-stdlib", name: "Modules & Standard Library", accent: SYSTEMS,
    blurb: "Import modules and use the standard library: math, random, datetime, os, collections and more.",
    concepts: "import, from ... import, aliases, random, math, datetime, os, pathlib, collections, itertools, statistics",
    expedition: { name: "Modules & Standard Library", tagline: "Import modules and use the standard library: math, random, datetime, os, collections and more." } },

  { n: 23, slug: "classes", name: "Classes & Objects", accent: CRAFT,
    blurb: "Define classes with __init__, attributes and methods, and create objects from them.",
    concepts: "class, objects, self, __init__, attributes, methods",
    expedition: { name: "Classes & Objects", tagline: "Define classes with __init__, attributes and methods, and create objects from them." } },

  { n: 24, slug: "inheritance", name: "Inheritance & Polymorphism", accent: CRAFT,
    blurb: "Extend classes with inheritance, override methods and call the parent with super().",
    concepts: "inheritance, overriding, super(), polymorphism, composition",
    expedition: { name: "Inheritance & Polymorphism", tagline: "Extend classes with inheritance, override methods and call the parent with super()." } },

  { n: 25, slug: "magic-methods", name: "Magic Methods", accent: CRAFT,
    blurb: "Give objects built-in behaviour with methods like __str__, __len__, __eq__ and __add__.",
    concepts: "__str__, __repr__, __len__, __getitem__, __setitem__, __iter__, __contains__, __eq__, __lt__, __add__, __call__",
    expedition: { name: "Magic Methods", tagline: "Give objects built-in behaviour with methods like __str__, __len__, __eq__ and __add__." } },

  { n: 26, slug: "iterators-generators", name: "Iterators & Generators", accent: CRAFT,
    blurb: "Produce values one at a time with iter(), next() and yield.",
    concepts: "iter(), next(), yield, yield from, laziness",
    expedition: { name: "Iterators & Generators", tagline: "Produce values one at a time with iter(), next() and yield." } },

  { n: 27, slug: "decorators", name: "Decorators", accent: CRAFT,
    blurb: "Add behaviour to functions with closures, @decorator syntax and functools.wraps.",
    concepts: "functions as objects, closures, wrappers, @decorator, functools.wraps",
    expedition: { name: "Decorators", tagline: "Add behaviour to functions with closures, @decorator syntax and functools.wraps." } },

  { n: 28, slug: "context-managers", name: "Context Managers", accent: CRAFT,
    blurb: "Run setup and cleanup code with with, __enter__, __exit__ and contextlib.",
    concepts: "with, __enter__, __exit__, contextlib.contextmanager",
    expedition: { name: "Context Managers", tagline: "Run setup and cleanup code with with, __enter__, __exit__ and contextlib." } },

  { n: 29, slug: "regex", name: "Regular Expressions", accent: CRAFT,
    blurb: "Search, match, split and replace text with the re module and regex patterns.",
    concepts: "re.search(), match(), fullmatch(), findall(), finditer(), sub(), split(), groups",
    expedition: { name: "Regular Expressions", tagline: "Search, match, split and replace text with the re module and regex patterns." } },

  { n: 30, slug: "databases", name: "Databases", accent: CRAFT,
    blurb: "Store and query data in SQLite with sqlite3: connections, cursors, SQL and transactions.",
    concepts: "sqlite3, connections, cursors, SQL, CRUD, transactions",
    expedition: { name: "Databases", tagline: "Store and query data in SQLite with sqlite3: connections, cursors, SQL and transactions." } },

  { n: 31, slug: "apis", name: "APIs", accent: CRAFT,
    blurb: "Call web APIs over HTTP: GET and POST requests, parameters, headers, JSON and status codes.",
    concepts: "HTTP, requests, GET, POST, parameters, headers, JSON, status codes",
    expedition: { name: "APIs", tagline: "Call web APIs over HTTP: GET and POST requests, parameters, headers, JSON and status codes." } },

  { n: 32, slug: "web", name: "Web Development", accent: CRAFT,
    blurb: "Build web endpoints with Flask: routes, request data, forms, JSON responses and status codes.",
    concepts: "Flask, routes, requests, responses, parameters, JSON, forms, status codes",
    expedition: { name: "Web Development", tagline: "Build web endpoints with Flask: routes, request data, forms, JSON responses and status codes." } },

  { n: 33, slug: "async", name: "Async Python", accent: CRAFT,
    blurb: "Run tasks concurrently with async, await and asyncio.",
    concepts: "async, await, asyncio, coroutines, tasks, gather, concurrency",
    expedition: { name: "Async Python", tagline: "Run tasks concurrently with async, await and asyncio." } },

  { n: 34, slug: "testing", name: "Testing", accent: CRAFT,
    blurb: "Test code with assert, unittest and pytest, including fixtures, mocks and edge cases.",
    concepts: "assert, unittest, pytest, fixtures, mocking, edge cases",
    expedition: { name: "Testing", tagline: "Test code with assert, unittest and pytest, including fixtures, mocks and edge cases." } },

  { n: 35, slug: "debugging", name: "Debugging & Logging", accent: CRAFT,
    blurb: "Read tracebacks, step through code with pdb and record what happens with logging.",
    concepts: "tracebacks, breakpoints, pdb, logging, log levels, handlers",
    expedition: { name: "Debugging & Logging", tagline: "Read tracebacks, step through code with pdb and record what happens with logging." } },

  { n: 36, slug: "type-hints", name: "Type Hints", accent: CRAFT,
    blurb: "Annotate variables and functions with types such as list[str], Optional and Callable.",
    concepts: "int, str, float, bool, list[str], dict[str, int], Optional, Union, Literal, Callable, TypedDict, Protocol",
    expedition: { name: "Type Hints", tagline: "Annotate variables and functions with types such as list[str], Optional and Callable." } },

  { n: 37, slug: "algorithms", name: "Algorithms & Data Structures", accent: CRAFT,
    blurb: "Searching, sorting, stacks, queues, trees, graphs and recursion, and their Big-O cost.",
    concepts: "searching, sorting, stacks, queues, linked lists, trees, graphs, hash tables, recursion, Big-O",
    expedition: { name: "Algorithms & Data Structures", tagline: "Searching, sorting, stacks, queues, trees, graphs and recursion, and their Big-O cost." } },

  { n: 38, slug: "automation", name: "Automation", accent: CRAFT,
    blurb: "Automate file and system tasks with pathlib, os, shutil and subprocess.",
    concepts: "pathlib, os, shutil, subprocess, file automation, scheduling",
    expedition: { name: "Automation", tagline: "Automate file and system tasks with pathlib, os, shutil and subprocess." } },

  { n: 39, slug: "packaging", name: "Packaging & CLI", accent: CRAFT,
    blurb: "Package a project with pyproject.toml and build command-line tools with argparse.",
    concepts: "pyproject.toml, packages, modules, argparse, entry points, project structure",
    expedition: { name: "Packaging & CLI", tagline: "Package a project with pyproject.toml and build command-line tools with argparse." } },

  { n: 40, slug: "final-project", name: "The Final Project", accent: CRAFT,
    blurb: "Combine everything from the course in one larger program.",
    concepts: "the entire curriculum",
    expedition: { name: "The Final Project", tagline: "Combine everything from the course in one larger program." } },
];

export const TIERS = ["easy", "medium", "hard", "expert", "master"];

export const GROUPS = [
  {
    slug: "foundations",
    name: "Python Fundamentals",
    accent: "#9B8CFF",
    blurb: "Values, variables, operators and conditions: how a program stores data and decides what to do.",
    modules: [1, 2, 3, 4, 5, 6, 7],
    boss: {
      name: "Chimera",
      tagline: "The fire-breathing beast. Its flames will scorch Olympus to glass.",
      brief: "Every question has its own timer. Answer before the fire reaches you.",
    },
  },
  {
    slug: "collections",
    name: "Data Structures",
    accent: "#E3A857",
    blurb: "Lists, tuples, sets and dictionaries, and the loops that walk through them.",
    modules: [8, 9, 10, 11, 12, 13, 14],
    boss: {
      name: "Medusa",
      tagline: "One look from her and you never move again. Olympus is next.",
      brief: "Get one wrong and she turns your next question to stone for fifteen seconds.",
    },
  },
  {
    slug: "abstraction",
    name: "Functions & Data Processing",
    accent: "#5B8DEF",
    blurb: "Functions, comprehensions and lambdas, reading files and JSON, and handling errors.",
    modules: [15, 16, 17, 18, 19, 20, 21],
    boss: {
      name: "Cyclops",
      tagline: "The giant who forged the thunderbolt, now hurling it at Olympus.",
      brief: "Right answers in a row hit harder and harder.",
    },
  },
  {
    slug: "objects",
    name: "Object-Oriented Programming",
    accent: "#43B4A8",
    blurb: "Classes, inheritance and dunder methods, plus generators, decorators and context managers.",
    modules: [22, 23, 24, 25, 26, 27, 28],
    boss: {
      name: "Typhon",
      tagline: "The father of monsters, hurling mountains at Olympus.",
      brief: "Questions fall three at a time. Pick one and get it right to smash all three.",
    },
  },
  {
    slug: "systems",
    name: "Backend Development",
    accent: "#DE7BA4",
    blurb: "Regular expressions, databases, APIs, web servers, async code and tests.",
    modules: [29, 30, 31, 32, 33, 34],
    boss: {
      name: "Kronos",
      tagline: "The Titan who devoured his own children, back to take Olympus.",
      brief: "Every wrong answer takes thirty seconds off the clock.",
    },
  },
  {
    slug: "craft",
    name: "Software Engineering",
    accent: "#86C06C",
    blurb: "Debugging, type hints, algorithms, automation and packaging: code other people can rely on.",
    modules: [35, 36, 37, 38, 39, 40],
    boss: {
      name: "Hades",
      tagline: "Lord of the underworld, rising to drag Olympus down.",
      brief: "A race. You and Hades solve the same problem, and whoever finishes first wins.",
    },
  },
];

export function groupOf(n) {
  const found = GROUPS.find((g) => g.modules.includes(n));
  if (!found) throw new Error(`module ${n} belongs to no group`);
  return found;
}
