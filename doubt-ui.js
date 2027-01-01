
(() => {
  const q = document.getElementById('doubt-question');
  const lang = document.getElementById('doubt-language');
  const btn = document.getElementById('doubt-btn');
  const out = document.getElementById('doubt-output');
  const clearBtn = document.getElementById('doubt-clear-btn');

  if (!q || !lang || !btn || !out) return;

  let isLoading = false;

  async function askDoubt() {
    const question = q.value.trim();

    if (!question || isLoading) {
      if (!question) {
        out.className = 'output error';
        out.textContent = 'Please type your question.';
      }
      return;
    }

    isLoading = true;
    btn.disabled = true;
    btn.textContent = 'Thinking...';

    out.className = 'output loading';
    out.textContent = '✦ GapGuru is preparing your explanation...';

    try {
      const res = await fetch('/api/doubt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          question,
          language: lang.value,
          topic: 'General Studies'
        })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Request failed.');
      }

      if (!data.answer) {
        throw new Error('No answer received.');
      }

      out.className = 'output answer';
      out.textContent = data.answer;

    } catch (error) {
      out.className = 'output error';
      out.textContent = error.message || 'Could not get an answer. Please try again.';

    } finally {
      isLoading = false;
      btn.disabled = false;
      btn.textContent = 'Ask AI →';
    }
  }

  btn.addEventListener('click', askDoubt);
  clearBtn.addEventListener('click', () => {
  if (isLoading) return;

  q.value = '';
  out.textContent = '';
  out.className = 'output';
});

  q.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      askDoubt();
    }
  });
})();
