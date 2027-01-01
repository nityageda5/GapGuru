const http = require('http');
const fs = require('fs');
const path = require('path');
const { handleDoubt } = require('./doubt');

const PORT = process.env.PORT || 3002;

const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(line => {
    const index = line.indexOf('=');
    if (index > 0) {
      const key = line.slice(0, index).trim();
      const value = line.slice(index + 1).trim();
      if (key && value) process.env[key] = value;
    }
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 100000) {
        reject(new Error('Request too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY is not configured.');

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || 'Gemini API request failed.');
  }

  const result = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || '')
    .join('\n')
    .trim();

  if (!result) throw new Error('AI did not generate a response.');

  return result;
}

const server = http.createServer(async (req, res) => {
  try {
    if (await handleDoubt(req, res)) return;

    if (req.method === 'POST' && req.url === '/api/notes') {
      const { topic, language } = await readBody(req);

      if (!topic?.trim()) {
        return sendJson(res, 400, { error: 'Topic is required.' });
      }

      const prompt = `
You are GapGuru, an expert study tutor.
Create clear, structured study notes on: ${topic}
Language: ${language || 'English'}

Include:
1. Simple introduction
2. Important definitions
3. Key concepts explained step by step
4. Examples
5. Important formulas or facts, if applicable
6. Quick revision summary
7. Five key points to remember

Use simple language and headings.
`;

      const notes = await callGemini(prompt);
      return sendJson(res, 200, { notes });
    }

    if (req.method === 'POST' && req.url === '/api/quiz') {
      const { topic, difficulty } = await readBody(req);

      
const prompt = `
You are GapGuru, an expert educational quiz generator.

Generate exactly 5 multiple-choice questions ONLY about this topic:
${topic}

Difficulty level: ${difficulty}

IMPORTANT RULES:
- Every question must strictly relate to the requested topic.
- Do not generate general knowledge or unrelated questions.
- Do not change the requested topic.
- Questions must test different concepts within this topic.
- Use the requested difficulty level.
- Each question must have exactly 4 options.
- Only one option must be correct.
- correctAnswer must be a zero-based index (0 to 3).
- Include a clear, accurate explanation.

Return ONLY valid JSON in this format:
{
  "questions": [
    {
      "question": "Question text",
      "options": ["A", "B", "C", "D"],
      "correctAnswer": 0,
      "explanation": "Explanation",
      "concept": "Specific concept"
    }
  ]
}
`;

      const quizText = await callGemini(prompt);
      return sendJson(res, 200, { quiz: quizText });
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      const relativePath = pathname === '/' ? 'index.html' : pathname.slice(1);
      const filePath = path.resolve(__dirname, 'public', relativePath);

      if (!filePath.startsWith(path.resolve(__dirname, 'public') + path.sep)) {
        return sendJson(res, 403, { error: 'Forbidden' });
      }

      fs.readFile(filePath, (err, content) => {
        if (err) {
          return sendJson(res, 404, { error: 'File not found.' });
        }

        const type = MIME_TYPES[path.extname(filePath)] || 'application/octet-stream';
        res.writeHead(200, { 'Content-Type': type });
        res.end(req.method === 'HEAD' ? undefined : content);
      });
      return;
    }

    sendJson(res, 404, { error: 'Route not found.' });

  } catch (err) {
    console.error('Server error:', err.message);
    if (!res.headersSent) {
      sendJson(res, 500, { error: err.message });
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🌸 GapGuru is running at http://localhost:${PORT}`);
});
