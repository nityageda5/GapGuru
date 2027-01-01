
function switchTab(evt, tabName) {
  document.querySelectorAll('.tab-content').forEach(tab => {
    tab.classList.remove('active');
  });

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.remove('active');
  });

  document.getElementById(tabName).classList.add('active');
  evt.currentTarget.classList.add('active');

  if (tabName === 'progress-tab') updateProgressDisplay();
}

// AI NOTES
document.getElementById('get-notes-btn').addEventListener('click', async () => {
  const topic = document.getElementById('topic-input').value.trim();
  const language = document.getElementById('language-select').value;
  const output = document.getElementById('notes-output');
  const btn = document.getElementById('get-notes-btn');

  if (!topic) {
    output.textContent = 'Please enter a topic first.';
    return;
  }

  btn.disabled = true;
  output.textContent = 'Generating your notes...';

  try {
    const res = await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, language })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to generate notes');

    output.style.whiteSpace = 'pre-wrap';
    output.textContent = data.notes || 'No notes generated.';
  } catch (err) {
    output.textContent = 'Unable to generate notes: ' + err.message;
  } finally {
    btn.disabled = false;
  }
});

// QUIZ
let currentQuiz = [];
let currentQuestion = 0;
let userAnswers = [];
let quizTopic = '';
let quizDifficulty = '';

document.getElementById('start-quiz-btn').addEventListener('click', async () => {
  
quizTopic = document.getElementById('quiz-topic-input').value.trim() || 'General Studies';

  quizDifficulty = document.getElementById('difficulty-select').value;

  const output = document.getElementById('quiz-area');
  const btn = document.getElementById('start-quiz-btn');

  btn.disabled = true;
  output.textContent = 'Generating quiz...';

  try {
    const res = await fetch('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic: quizTopic,
        difficulty: quizDifficulty
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Quiz generation failed');

    let quizData = data.quiz;
    if (typeof quizData === 'string') {
  quizData = quizData.replace(/```json|```/g, '').trim();
  quizData = JSON.parse(quizData);
}

if (!Array.isArray(quizData)) {
  quizData = quizData.questions;
}


    if (!Array.isArray(quizData) || quizData.length === 0) {
      throw new Error('No questions received.');
    }

    quizData.forEach(q => {
      if (!q.question || !Array.isArray(q.options) || q.options.length < 2) {
        throw new Error('A question has invalid data.');
      }
    });

    currentQuiz = quizData;
    currentQuestion = 0;
    userAnswers = [];

    showQuestion();

  } catch (err) {
    output.textContent = 'Unable to start quiz: ' + err.message;
  } finally {
    btn.disabled = false;
  }
});

function getCorrectIndex(q) {
  if (typeof q.correctAnswer === 'number') {
    return q.correctAnswer;
  }

  if (typeof q.correctAnswer === 'string') {
    const value = q.correctAnswer.trim();

    if (/^[0-3]$/.test(value)) return Number(value);

    return q.options.findIndex(option =>
      option.trim().toLowerCase() === value.toLowerCase()
    );
  }

  return -1;
}


function showQuestion() {
  const output = document.getElementById('quiz-area');
  const q = currentQuiz[currentQuestion];

  output.innerHTML = '';

  const heading = document.createElement('h3');
  heading.textContent = `Question ${currentQuestion + 1} of ${currentQuiz.length}`;
  output.appendChild(heading);

  const question = document.createElement('p');
  question.textContent = q.question;
  output.appendChild(question);

  q.options.forEach((option, index) => {
    const label = document.createElement('label');
    label.style.display = 'block';
    label.style.margin = '12px 0';

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'quiz-answer';
    radio.value = index;
    radio.checked = userAnswers[currentQuestion] === index;

    label.appendChild(radio);
    label.appendChild(document.createTextNode(' ' + option));
    output.appendChild(label);
  });

  const previous = document.createElement('button');
  previous.className = 'primary-btn';
  previous.textContent = 'Previous Question';
  previous.disabled = currentQuestion === 0;

  previous.addEventListener('click', () => {
    currentQuestion--;
    showQuestion();
  });

  output.appendChild(previous);

  const next = document.createElement('button');
  next.className = 'primary-btn';
  next.textContent = currentQuestion === currentQuiz.length - 1
    ? 'Submit Quiz'
    : 'Next Question';

  next.addEventListener('click', () => {
    const selected = document.querySelector('input[name="quiz-answer"]:checked');

    if (!selected) {
      alert('Please select an answer.');
      return;
    }

    userAnswers[currentQuestion] = Number(selected.value);

    if (currentQuestion < currentQuiz.length - 1) {
      currentQuestion++;
      showQuestion();
    } else {
      showQuizResult();
    }
  });

  output.appendChild(next);
}
  
function showQuizResult() {
  const output = document.getElementById('quiz-area');

  let score = 0;
  const wrongQuestions = [];

  currentQuiz.forEach((q, index) => {
    const correctIndex = getCorrectIndex(q);
    const isCorrect = userAnswers[index] === correctIndex;

    if (isCorrect) {
      score++;
    } else {
      wrongQuestions.push({
        question: q.question,
        concept: q.concept || q.topic || q.category || q.question,
        selectedAnswer: q.options[userAnswers[index]],
        correctAnswer: correctIndex >= 0
          ? q.options[correctIndex]
          : 'Answer unavailable'
      });
    }
  });

  const total = currentQuiz.length;
  const percentage = Math.round((score / total) * 100);
  const incorrect = total - score;

  const result = {
    topic: quizTopic,
    difficulty: quizDifficulty,
    score,
    total,
    percentage,
    wrongQuestions,
    date: new Date().toLocaleDateString()
  };

  let results = [];

  try {
    results = JSON.parse(localStorage.getItem('quiz_results') || '[]');
    if (!Array.isArray(results)) results = [];
  } catch {
    results = [];
  }

  results.unshift(result);
  localStorage.setItem('quiz_results', JSON.stringify(results));

  output.innerHTML = '';
  output.className = 'quiz-result';

  const heading = document.createElement('h2');
  heading.textContent = 'Quiz Completed!';
  output.appendChild(heading);

  const subtitle = document.createElement('p');
  subtitle.textContent = `Great effort! Here is your performance in ${quizTopic}.`;
  output.appendChild(subtitle);

  const stats = document.createElement('div');
  stats.className = 'result-stats';

  const cards = [
    { value: `${score}/${total}`, label: 'Your Score' },
    { value: `${percentage}%`, label: 'Accuracy' },
    { value: incorrect, label: 'Incorrect Answers' }
  ];

  cards.forEach(card => {
    const item = document.createElement('div');
    item.className = 'result-card';

    const value = document.createElement('h3');
    value.textContent = card.value;

    const label = document.createElement('p');
    label.textContent = card.label;

    item.append(value, label);
    stats.appendChild(item);
  });

  output.appendChild(stats);

  const message = document.createElement('p');
  message.textContent = percentage >= 80
    ? 'Excellent work! Keep learning.'
    : percentage >= 50
      ? 'Good effort! A little more practice will help.'
      : 'Keep practicing. You can improve with every attempt.';

  output.appendChild(message);

  const reviewHeading = document.createElement('h3');
  reviewHeading.className = 'answer-analysis';
  reviewHeading.textContent = 'Answer Analysis';
  output.appendChild(reviewHeading);

  currentQuiz.forEach((q, index) => {
    const correctIndex = getCorrectIndex(q);
    const isCorrect = userAnswers[index] === correctIndex;

    const item = document.createElement('div');
    item.className = `answer-item ${isCorrect ? 'correct-answer' : 'wrong-answer'}`;

    const question = document.createElement('h4');
    question.textContent = `Q${index + 1}. ${q.question}`;

    const status = document.createElement('p');
    status.textContent = isCorrect ? '✓ Correct' : '✗ Incorrect';

    const yourAnswer = document.createElement('p');
    yourAnswer.textContent =
      `Your answer: ${q.options[userAnswers[index]] ?? 'Not answered'}`;

    const correctAnswer = document.createElement('p');
    correctAnswer.textContent =
      `Correct answer: ${correctIndex >= 0 ? q.options[correctIndex] : 'Not available'}`;

    const explanation = document.createElement('p');
    explanation.textContent =
      `Explanation: ${q.explanation || 'No explanation available.'}`;

    item.append(question, status, yourAnswer, correctAnswer, explanation);
    output.appendChild(item);
  });

  if (wrongQuestions.length > 0) {
    const weakSection = document.createElement('div');
    weakSection.className = 'weak-concepts';

    const weakHeading = document.createElement('h3');
    weakHeading.textContent = 'Areas to Revise';

    weakSection.appendChild(weakHeading);

    wrongQuestions.forEach(item => {
      const concept = document.createElement('p');
      concept.textContent = `• ${item.concept}`;
      weakSection.appendChild(concept);
    });

    output.appendChild(weakSection);
  }

  const progressBtn = document.createElement('button');
  progressBtn.className = 'primary-btn';
  progressBtn.textContent = 'View Progress';

  progressBtn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn')[3].click();
  });

  output.appendChild(progressBtn);

  updateProgressDisplay();
}

// PROGRESS
function updateProgressDisplay() {
  const content = document.getElementById('progress-content');
  let results = [];

  try {
    results = JSON.parse(localStorage.getItem('quiz_results') || '[]');
    if (!Array.isArray(results)) results = [];
  } catch {
    results = [];
  }

  content.innerHTML = '';

  if (!results.length) {
    content.textContent = 'Your progress will appear here after your first quiz.';
    return;
  }

  const average = results.reduce(
    (sum, r) => sum + Number(r.percentage || 0), 0
  ) / results.length;

  const summary = document.createElement('h3');
  summary.textContent = `Total Quizzes: ${results.length}`;
  content.appendChild(summary);

  const averageText = document.createElement('p');
  averageText.textContent = `Average Accuracy: ${average.toFixed(1)}%`;
  content.appendChild(averageText);

  const weakTopics = {};

  results.forEach(result => {
    (result.wrongQuestions || []).forEach(q => {
      const concept = q.concept || q.question;
      weakTopics[concept] = (weakTopics[concept] || 0) + 1;
    });
  });

  if (Object.keys(weakTopics).length) {
    const weakHeading = document.createElement('h3');
    weakHeading.textContent = 'Frequently Missed Concepts';
    content.appendChild(weakHeading);

    Object.entries(weakTopics)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .forEach(([concept, count]) => {
        const item = document.createElement('p');
        item.textContent = `${concept} — missed ${count} time(s)`;
        content.appendChild(item);
      });
  }

  const historyHeading = document.createElement('h3');
  historyHeading.textContent = 'Quiz History';
  content.appendChild(historyHeading);

  results.forEach(r => {
    const item = document.createElement('p');
    item.textContent =
      `${r.date} | ${r.topic} | ${r.difficulty} | ${r.score}/${r.total} (${r.percentage}%)`;
    content.appendChild(item);
  });

  const clearProgressBtn = document.createElement('button');
  clearProgressBtn.className = 'primary-btn';
  clearProgressBtn.textContent = 'Clear Progress';

  clearProgressBtn.addEventListener('click', () => {
    if (!confirm('Are you sure you want to clear all quiz history?')) return;
    localStorage.removeItem('quiz_results');
    updateProgressDisplay();
  });

  content.appendChild(clearProgressBtn);
}

// CLEAR NOTES
document.getElementById('clear-notes-btn').addEventListener('click', () => {
  const topic = document.getElementById('topic-input');
  const output = document.getElementById('notes-output');
  const btn = document.getElementById('get-notes-btn');

  if (btn.disabled) return;

  topic.value = '';
  output.textContent = '';
  output.className = 'output';
  output.style.whiteSpace = '';
});

updateProgressDisplay();
