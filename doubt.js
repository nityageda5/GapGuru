async function handleDoubt(req, res) {
  if (req.method !== 'POST' || req.url !== '/api/doubt') {
    return false;
  }

  const sendJson = (status, data) => {
    res.writeHead(status, {
      'Content-Type': 'application/json'
    });
    res.end(JSON.stringify(data));
  };

  let body = '';

  req.on('data', chunk => {
    body += chunk;
  });

  req.on('end', async () => {
    try {
      const { topic, language, question } = JSON.parse(body);

      if (!question || !question.trim()) {
        return sendJson(400, {
          error: 'Please enter your question.'
        });
      }

      const apiKey = process.env.GEMINI_API_KEY;

      if (!apiKey) {
        return sendJson(500, {
          error: 'GEMINI_API_KEY is not configured.'
        });
      }

      const prompt = `
You are GapGuru, a friendly AI study tutor.

Subject/Topic: ${topic || 'General Studies'}
Student's Question: ${question}
Preferred Language: ${language || 'English'}

Instructions:
1. Explain the answer in simple language.
2. Start with a direct answer.
3. Break difficult concepts into small steps.
4. Include a relevant example.
5. Use bullet points wherever helpful.
6. Explain technical terms simply.
7. If the question is unclear, ask for clarification.
8. Do not invent facts.

Make the student understand the concept, not just memorize the answer.
`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }]
              }
            ]
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        return sendJson(502, {
          error: data.error?.message || 'AI service request failed.'
        });
      }

      const answer =
        data.candidates?.[0]?.content?.parts
          ?.map(part => part.text || '')
          .join('\n')
          .trim();

      if (!answer) {
        return sendJson(502, {
          error: 'AI could not generate an answer. Please try again.'
        });
      }

      sendJson(200, { answer });

    } catch (err) {
      sendJson(500, {
        error: 'Something went wrong: ' + err.message
      });
    }
  });

  return true;
}

module.exports = { handleDoubt };
