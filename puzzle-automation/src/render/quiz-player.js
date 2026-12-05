(() => {
  const byId = id => document.getElementById(id);
  const frame = byId("frame");
  const introPanel = byId("intro-panel");
  const quizShell = byId("quiz-shell");
  const timerCard = byId("timer-card");
  const answerPanel = byId("answer-panel");
  const choiceLabels = ["ক", "খ", "গ", "ঘ"];
  const DURATION = 25;
  const INTRO_END = 2.5;
  const TIMER_START = 5;
  const ANSWER_AT = 15;
  const OUTRO_AT = 22.5;
  const CIRCUMFERENCE = 2 * Math.PI * 78;
  let episode = null;

  const bn = value => String(value).replace(/[0-9]/g, digit => "০১২৩৪৫৬৭৮৯"[Number(digit)]);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const easeOut = value => 1 - Math.pow(1 - clamp(value, 0, 1), 3);

  function buildQuestion() {
    byId("episode-label").textContent = `পর্ব ${bn(episode.sequence || 1).padStart(2, "০")}`;
    byId("category").textContent = episode.category || "বাংলা IQ চ্যালেঞ্জ";
    byId("prompt").textContent = episode.prompt || "প্রশ্নটির সঠিক উত্তর কী?";
    byId("visual").textContent = episode.visual || "";
    const grid = byId("visual-grid");
    grid.replaceChildren();
    if (Array.isArray(episode.visualGrid) && episode.visualGrid.length) {
      grid.classList.remove("hidden");
      for (const symbol of episode.visualGrid) {
        const cell = document.createElement("div");
        cell.className = "grid-cell";
        cell.textContent = symbol;
        grid.appendChild(cell);
      }
    } else {
      grid.classList.add("hidden");
    }
    const options = byId("options");
    options.replaceChildren();
    for (const [index, choice] of (episode.choices || []).entries()) {
      const option = document.createElement("div");
      option.className = "option";
      option.dataset.choice = String(choice);
      const letter = document.createElement("span");
      letter.className = "option-letter";
      letter.textContent = choiceLabels[index] || bn(index + 1);
      const text = document.createElement("span");
      text.className = "option-text";
      text.textContent = String(choice);
      option.append(letter, text);
      options.appendChild(option);
    }
    byId("answer-value").textContent = `${choiceLabels[episode.choices.indexOf(episode.answer)] || "✓"}. ${episode.answer}`;
    byId("explanation-text").textContent = episode.explanation || "এই উত্তরটি প্রশ্নের নিয়ম অনুযায়ী সঠিক।";
    frame.dataset.theme = episode.theme || "aurora";
  }

  function renderAt(time) {
    if (!episode) throw new Error("startEpisode must be called before renderAt.");
    const t = clamp(Number(time) || 0, 0, DURATION);
    const introProgress = easeOut(t / INTRO_END);
    const quizProgress = easeOut((t - 1.8) / 1.4);
    const answerProgress = easeOut((t - ANSWER_AT) / 1.2);
    const showIntro = t < INTRO_END;
    const showQuiz = t >= 2.1;
    const showTimer = t >= TIMER_START && t < ANSWER_AT;
    const showAnswer = t >= ANSWER_AT;

    frame.style.setProperty("--intro-progress", introProgress.toFixed(4));
    frame.style.setProperty("--intro-y", `${(1 - introProgress) * 24}px`);
    frame.style.setProperty("--intro-scale", String(0.94 + introProgress * 0.06));
    frame.style.setProperty("--intro-opacity", showIntro ? "1" : "0");
    frame.style.setProperty("--quiz-progress", quizProgress.toFixed(4));
    frame.style.setProperty("--quiz-y", `${(1 - quizProgress) * 35}px`);
    frame.style.setProperty("--quiz-scale", String(0.97 + quizProgress * 0.03));
    frame.style.setProperty("--quiz-opacity", showQuiz ? "1" : "0");
    frame.style.setProperty("--answer-progress", answerProgress.toFixed(4));
    frame.style.setProperty("--answer-y", `${(1 - answerProgress) * 24}px`);
    frame.style.setProperty("--answer-opacity", showAnswer ? "1" : "0");
    frame.style.setProperty("--timer-opacity", showTimer ? "1" : "0");

    quizShell.classList.toggle("hidden", !showQuiz);
    timerCard.classList.toggle("hidden", !showTimer);
    answerPanel.classList.toggle("hidden", !showAnswer);

    if (showTimer) {
      const remaining = clamp(Math.ceil(ANSWER_AT - t), 1, 10);
      const progress = clamp((t - TIMER_START) / (ANSWER_AT - TIMER_START), 0, 1);
      byId("timer-number").textContent = bn(remaining);
      byId("timer-progress").style.strokeDashoffset = String(CIRCUMFERENCE * progress);
      byId("timer-hint").textContent = remaining <= 3 ? "শেষ কয়েক সেকেন্ড!" : "সময় শেষ হওয়ার আগে উত্তর দিন";
    }

    if (showAnswer) {
      for (const option of byId("options").children) {
        const correct = option.dataset.choice === String(episode.answer);
        option.classList.toggle("correct", correct);
        option.classList.toggle("incorrect", !correct);
      }
    }

    const progress = clamp(t / DURATION, 0, 1);
    byId("footer-progress").style.width = `${progress * 100}%`;
    byId("footer-message").textContent = t < INTRO_END
      ? "মনোযোগ দিন — আপনার পরীক্ষা শুরু হচ্ছে"
      : t < ANSWER_AT
        ? "আপনি কি ১০ সেকেন্ডে উত্তর খুঁজে পাবেন?"
        : t < OUTRO_AT
          ? "সঠিক উত্তর ও ব্যাখ্যা দেখে নিন"
          : "বন্ধুকে চ্যালেঞ্জ দিন — আপনার উত্তর কমেন্ট করুন!";
    byId("footer-time").textContent = `IQ • ${bn(episode.sequence || 1)} / ০৪`;

    const drift = t * 18;
    byId("frame").style.setProperty("--orb-drift-a", `${Math.sin(t * 0.42) * 22}px`);
    byId("frame").style.setProperty("--orb-drift-b", `${Math.cos(t * 0.31) * 18}px`);
    byId("frame").style.setProperty("--orb-drift-y-b", `${Math.sin(t * 0.28) * 8}px`);
    byId("frame").style.setProperty("--ambient-drift", `${drift}px`);
  }

  window.startEpisode = value => {
    episode = value;
    if (!episode || !Array.isArray(episode.choices) || episode.choices.length !== 4) {
      throw new Error("Each Bengali IQ episode must contain exactly four choices.");
    }
    if (!episode.choices.includes(episode.answer)) throw new Error("The correct answer must match one of the four choices.");
    buildQuestion();
    renderAt(0);
  };
  window.renderAt = renderAt;
})();
