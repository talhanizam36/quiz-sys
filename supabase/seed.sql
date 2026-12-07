-- Seed sample quizzes and questions for local/initial testing
INSERT INTO public.quizzes (id, title, description, category, difficulty, duration_minutes, passing_percentage, status, randomize_questions, randomize_options)
VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    'Modern HTML5 & CSS3 Mastery',
    'Test your knowledge of semantic HTML, Flexbox, CSS Grid, and responsive design principles.',
    'HTML & CSS',
    'Beginner',
    25,
    60,
    'published',
    false,
    true
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'JavaScript & DOM Fundamentals',
    'Assessments covering ES6+ syntax, closures, async/await, and practical DOM manipulation.',
    'JavaScript',
    'Intermediate',
    35,
    65,
    'published',
    false,
    false
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.questions (quiz_id, question_type, title, description, options, correct_answer, starter_code, programming_language, marks, difficulty, evaluation_config, explanation, display_order)
VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    'mcq_single',
    'Which HTML5 element is most appropriate for the primary navigation links of a document?',
    'Select the semantic tag designed specifically for major navigation blocks.',
    '["<nav>", "<header>", "<section>", "<aside>"]'::jsonb,
    '"<nav>"'::jsonb,
    '',
    'html',
    2,
    'Beginner',
    '{}'::jsonb,
    'The <nav> element represents a section of a page whose purpose is to provide navigation links.',
    1
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'mcq_multi',
    'Which CSS properties are used to create a Flexbox container and align items horizontally?',
    'Select all that apply.',
    '["display: flex", "justify-content", "grid-template-columns", "flex-direction"]'::jsonb,
    '["display: flex", "justify-content", "flex-direction"]'::jsonb,
    '',
    'css',
    3,
    'Beginner',
    '{}'::jsonb,
    'display: flex, justify-content, and flex-direction are Flexbox properties; grid-template-columns belongs to CSS Grid.',
    2
  ),
  (
    '11111111-1111-1111-1111-111111111111',
    'practical',
    'Build a Responsive Profile Card',
    'Create a centered profile card with a dark background (#1e293b), rounded corners, a heading for the name, and a button.',
    '[]'::jsonb,
    'null'::jsonb,
    '<div class="card">\n  <h2>Alex Rivera</h2>\n  <p>Frontend Developer</p>\n  <button>Follow</button>\n</div>\n\n<style>\n  body { font-family: sans-serif; background: #0f172a; color: white; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; }\n  .card { background: #1e293b; padding: 24px; border-radius: 12px; text-align: center; }\n</style>',
    'html',
    10,
    'Beginner',
    '{"criteria": ["Uses semantic structure", "Card has dark background and rounded corners", "Includes name, role, and action button"]}'::jsonb,
    'Check visual layout, contrast, and clean CSS.',
    3
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'mcq_single',
    'What is the output of typeof null in JavaScript?',
    'Consider historical JavaScript behavior.',
    '["object", "null", "undefined", "boolean"]'::jsonb,
    '"object"'::jsonb,
    '',
    'javascript',
    2,
    'Intermediate',
    '{}'::jsonb,
    'typeof null returns "object" due to a legacy bug in the original JavaScript implementation.',
    1
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'code',
    'Write a function sumEven(numbers)',
    'Write a JavaScript function named `sumEven` that takes an array of numbers and returns the sum of all even numbers.',
    '[]'::jsonb,
    'null'::jsonb,
    'function sumEven(numbers) {\n  // Your code here\n  return 0;\n}',
    'javascript',
    5,
    'Intermediate',
    '{"publicTests": [{"input": "[1, 2, 3, 4]", "expected": "6"}], "hiddenTests": [{"input": "[10, 15, 20]", "expected": "30"}, {"input": "[1, 3, 5]", "expected": "0"}]}'::jsonb,
    'Filter even numbers (n % 2 === 0) and reduce to their sum.',
    2
  )
ON CONFLICT DO NOTHING;
