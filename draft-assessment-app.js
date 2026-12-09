(() => {
  "use strict";

  const SUPABASE_URL = "https://jgccqzblrlcucvbdayea.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_vy7hjPnaim4y8FQkQ52BsQ_TWWlwOlr";
  const ASSESSMENT_VERSION = 1;
  const SCORING_VERSION = 3;
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const categories = [
    { key: "strategy", title: "Strategy", questions: [0, 1, 2], next: "Clarify the growth constraint, priorities, and assumptions driving decisions." },
    { key: "acquisition", title: "Acquisition", questions: [3, 4, 5], next: "Understand channel economics, dependency, and demand." },
    { key: "conversion", title: "Conversion", questions: [6, 7, 8], next: "Map customer behaviour and identify which part of the journey is limiting action." },
    { key: "retention", title: "Retention", questions: [9, 10], next: "Understand what makes customers stay, return, or leave." },
    { key: "analytics", title: "Analytics", questions: [11, 12], next: "Validate the measures behind growth decisions and find where confidence breaks down." },
    { key: "experimentation", title: "Experimentation", questions: [13, 14], next: "Build a clearer loop from hypothesis to experiment, measurement, and learning." }
  ];
  const questions = [
    { category: "THE CONSTRAINT", prompt: "How clearly do you know what is currently limiting your growth?", answers: ["We know exactly what is limiting us", "We have a strong hypothesis", "We have several competing theories", "We're mostly making assumptions", "We don't really know"] },
    { category: "DIRECTION", prompt: "How clear is your company's growth strategy for the next 6–12 months?", answers: ["Very clear — priorities, targets, and direction are aligned", "Clear — but we have some competing priorities", "We have goals, but not a clear strategy", "We're mostly reacting to opportunities as they appear", "We're figuring it out as we go"] },
    { category: "PRIORITIES", prompt: "When several growth opportunities compete for attention, how does your team decide what to pursue?", answers: ["We use a consistent framework based on impact and effort", "We evaluate opportunities systematically most of the time", "We discuss them case by case", "Urgency or internal opinion often determines the priority", "We tend to try whatever seems promising"] },
    { category: "PREDICTABILITY", prompt: "How predictable is your ability to generate qualified new customers?", answers: ["Very predictable — we can reliably forecast acquisition", "Generally predictable, with some variation", "It varies significantly month to month", "Growth depends heavily on a few campaigns or channels", "We don't have a reliable acquisition engine yet"] },
    { category: "CHANNEL ECONOMICS", prompt: "How confidently can you explain the economics of your acquisition channels?", answers: ["We understand CAC, conversion, and contribution by channel", "We understand most of the important economics", "We track some channel metrics but have gaps", "We mostly rely on surface-level metrics", "We're not sure which channels are actually profitable"] },
    { category: "DEPENDENCY", prompt: "If your biggest acquisition channel stopped working tomorrow, what would happen?", answers: ["We'd have several viable alternatives", "We'd be affected, but could adapt", "We'd have a significant short-term problem", "It would seriously threaten our growth", "We don't know what would happen"] },
    { category: "FUNNEL VISIBILITY", prompt: "How well do you understand where potential customers drop out of your journey?", answers: ["Extremely well — we can identify the important drop-offs and why they happen", "We have a strong understanding of the major drop-offs", "We know where some drop-offs happen, but not always why", "We have data, but it's difficult to interpret", "We don't really know"] },
    { category: "VALUE PROPOSITION", prompt: "How confident are you that your target customers immediately understand why they should choose you?", answers: ["Extremely confident — this is consistently validated", "Very confident", "Somewhat confident", "We regularly encounter confusion or objections", "We're not sure"] },
    { category: "IMPROVEMENT", prompt: "When conversion is lower than expected, what usually happens?", answers: ["We investigate, form a hypothesis, test it, and measure the result", "We investigate and regularly run structured tests", "We make improvements occasionally, but inconsistently", "Changes are usually based on opinion or intuition", "We rarely investigate conversion"] },
    { category: "WHY CUSTOMERS STAY", prompt: "How well do you understand why customers stay, return, or leave?", answers: ["Extremely well — we actively measure and investigate these behaviours", "We have a strong understanding", "We have some useful indicators", "We mostly react when customers leave", "We don't really know"] },
    { category: "EXISTING CUSTOMERS", prompt: "How deliberately does your business increase the value of existing customers?", answers: ["We have a deliberate system for retention, repeat purchase, or expansion", "We have several initiatives working toward this", "We do some retention work, but it isn't systematic", "Most of our effort goes toward acquiring new customers", "We don't actively focus on increasing customer value"] },
    { category: "TRUST IN THE NUMBERS", prompt: "How confident are you in the data you use to make growth decisions?", answers: ["Extremely confident — our important metrics are reliable and understood", "Mostly confident", "Some metrics are reliable, others aren't", "We frequently question the numbers", "We don't have enough reliable data"] },
    { category: "WHEN SOMETHING CHANGES", prompt: "When an important growth metric suddenly changes, what does your team usually do first?", answers: ["Investigate the underlying cause before deciding what to do", "Investigate the cause, then act quickly", "Look for the most obvious explanation", "React by changing campaigns, tactics, or budgets", "We're often unsure what caused the change"] },
    { category: "TESTING", prompt: "How does your team typically test a new growth idea?", answers: ["Hypothesis → experiment → measurement → learning", "We run structured tests fairly regularly", "We test ideas, but inconsistently", "We usually launch ideas and judge the results afterward", "We rarely experiment"] },
    { category: "LEARNING LOOP", prompt: "How often does what your team learns directly influence its next growth decision?", answers: ["Almost always", "Often", "Sometimes", "Rarely", "Almost never"] }
  ];

  const POINTS_BY_LETTER = { A: 5, B: 4, C: 3, D: 2, E: 1 };
  const OPTION_SEED_KEY = "crescita.option.seed";
  const CONTEXT_KEY = "crescita.business.context";
  // Points belong to the option, not to the slot it happens to sit in.
  const pointsFor = letter => POINTS_BY_LETTER[String(letter || "").toUpperCase()] ?? NaN;
  function optionSeed() {
    let seed = sessionStorageAdapter.getItem(OPTION_SEED_KEY);
    if (!seed) {
      seed = String(Date.now()) + "-" + String(Math.floor(Math.random() * 1e9));
      sessionStorageAdapter.setItem(OPTION_SEED_KEY, seed);
    }
    return seed;
  }
  function seedHash(value) {
    let h = 2166136261;
    for (let i = 0; i < value.length; i += 1) { h ^= value.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // One fixed order per question for this visit, so going back never reshuffles.
  function optionOrder(questionIndex, count) {
    const order = Array.from({ length: count }, (_, i) => i);
    let state = seedHash(optionSeed() + ":" + questionIndex) || 1;
    const next = () => { state ^= state << 13; state >>>= 0; state ^= state >>> 17; state ^= state << 5; state >>>= 0; return state / 4294967296; };
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = Math.floor(next() * (i + 1));
      const swap = order[i]; order[i] = order[j]; order[j] = swap;
    }
    return order;
  }
  const backInline = document.querySelector("#back-inline");
  const startButton = document.querySelector("#start-assessment");
  const intro = document.querySelector("#assessment-intro");
  const workspace = document.querySelector("#assessment-workspace");
  const results = document.querySelector("#assessment-results");
  const categoryLabel = document.querySelector("#question-category");
  const questionTitle = document.querySelector("#question-title");
  const optionsNode = document.querySelector("#answer-options");
  const progressLabel = document.querySelector("#assessment-progress-label");
  const progressFill = document.querySelector("#assessment-progress-fill");
  const codeLabel = document.querySelector("#assessment-code-label");
  const previousButton = document.querySelector("#previous-question");
  const nextButton = document.querySelector("#next-question");
  const answerHint = document.querySelector("#answer-hint");
  const errorNode = document.querySelector("#assessment-error");
  const startErrorNode = document.querySelector("#assessment-start-error");
  let client = null;
  let currentAssessment = null;
  let answers = {};
  let questionIndex = 0;
  let selectedAnswer = null;
  let saving = false;
  let transitioning = false;
  let revisionQuestion = false;
  let interstitial = 0;
  const contextSection = document.querySelector("#assessment-context");
  const breaks = [5, 10];
  const interNode = document.createElement("section");
  interNode.className = "assessment-interstitial";
  interNode.id = "assessment-interstitial";
  interNode.hidden = true;
  (function () {
    const layoutNode = document.querySelector(".assessment-question-layout");
    layoutNode.parentNode.insertBefore(interNode, layoutNode.nextSibling);
  })();
  const stateWord = value => value >= 4.5 ? "Compounding" : value >= 3.5 ? "Building" : "Reactive";
  const answerValue = index => pointsFor(answers["Q" + (index + 1)]);
  const avg = category => {
    const values = category.questions.map(answerValue).filter(Number.isFinite);
    return values.reduce((a, b) => a + b, 0) / values.length;
  };
  const gapLines = [
    "Without a clear constraint, every channel and tactic competes for the same budget.",
    "A plan for the next 6 to 12 months is what lets a team say no to the wrong ideas.",
    "When priorities are decided ad hoc, the loudest idea tends to win over the best one.",
    "If new customers arrive unpredictably, forecasting spend and hiring gets hard.",
    "Not knowing which channels pay back makes it easy to keep funding the wrong ones.",
    "Leaning on one channel means a single algorithm or price change can stall growth.",
    "If you can't see where people drop out, fixes become guesses.",
    "If visitors don't get the offer quickly, more traffic only buys more bounces.",
    "When low conversion has no routine response, the same problems keep coming back.",
    "Without knowing why customers stay or leave, retention work is aimed blind.",
    "Existing customers are usually the cheapest growth, and not working them leaves that on the table."
  ];
  function buildInterstitial(round) {
    const pair = round === 1 ? [categories[0], categories[1]] : [categories[2], categories[3]];
    const [first, second] = pair;
    const a = avg(first), b = avg(second);
    const fa = first.title.toLowerCase(), fb = second.title.toLowerCase();
    let headline;
    if (Math.abs(a - b) < 0.5) headline = "Your " + fa + " and " + fb + " are moving at a similar pace.";
    else if (a > b) headline = first.title + " is ahead of " + fb + ".";
    else headline = second.title + " is ahead of " + fa + ".";
    const weaker = a <= b ? first : second;
    const range = pair.flatMap(category => category.questions);
    let low = range[0], high = range[0];
    range.forEach(index => {
      if (answerValue(index) < answerValue(low)) low = index;
      if (answerValue(index) > answerValue(high)) high = index;
    });
    const said = index => questions[index].answers[answers["Q" + (index + 1)].charCodeAt(0) - 65];
    const body = first.title + " averages " + a.toFixed(1) + " out of 5 (" + stateWord(a) + "), and " + second.title + " averages " + b.toFixed(1) + " (" + stateWord(b) + ").";
    const parts = [];
    if (answerValue(high) > answerValue(low)) {
      parts.push((answerValue(high) >= 4 ? "What's working" : "Your strongest answer") + ": asked “" + questions[high].prompt + "”, you said “" + said(high) + "”.");
      parts.push("Your lowest answer: asked “" + questions[low].prompt + "”, you said “" + said(low) + "”.");
    } else {
      parts.push("Every answer in this round sat at the same level. Asked “" + questions[low].prompt + "”, you said “" + said(low) + "”.");
    }
    const quote = parts.join(" ");
    const look = answerValue(low) <= 3
      ? "Why it matters: " + gapLines[low]
      : "Nothing in this round looks urgent. The weakest spot is still " + weaker.title.toLowerCase() + ": " + weaker.next.charAt(0).toLowerCase() + weaker.next.slice(1);
    const nextUp = round === 1
      ? "Next: conversion and retention. These show whether the demand you create turns into customers who stay."
      : "Last round: analytics and experimentation. These show how far you can trust your numbers and how fast your team learns.";
    return { headline, body, quote, look, nextUp };
  }
  function renderInterstitial(round) {
    const t = buildInterstitial(round);
    interNode.replaceChildren();
    const mk = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; el.textContent = text; return el; };
    const dots = mk("div", "assessment-inter-dots", "");
    [1, 2, 3].forEach(n => dots.append(mk("i", n <= round ? "is-done" : (n === round + 1 ? "is-next" : ""), "")));
    interNode.append(
      mk("div", "eyebrow", "ROUND " + round + " OF 3 COMPLETE"),
      dots,
      mk("h2", "serif assessment-inter-title", t.headline),
      mk("p", "assessment-inter-body", t.body),
      mk("p", "assessment-inter-quote", t.quote),
      mk("p", "assessment-inter-look", t.look),
      mk("p", "assessment-inter-next", t.nextUp)
    );
  }
  async function showInterstitial(round) {
    transitioning = true;
    updateQuestionControls();
    const layout = document.querySelector(".assessment-question-layout");
    layout.classList.add("is-leaving");
    layout.classList.remove("is-back");
    await new Promise(resolve => window.setTimeout(resolve, 320));
    layout.hidden = true;
    layout.classList.remove("is-leaving");
    renderInterstitial(round);
    interstitial = round;
    interNode.hidden = false;
    interNode.classList.add("is-entering");
    progressLabel.textContent = "ROUND " + round + " OF 3 COMPLETE";
    progressFill.style.width = (((questionIndex + 1) / questions.length) * 100) + "%";
    nextButton.innerHTML = "Continue <span>→</span>";
    answerHint.textContent = "A first read of your answers. Continue to round " + (round + 1) + ".";
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      interNode.classList.remove("is-entering");
      transitioning = false;
      updateQuestionControls();
    }));
    scrollToQuestion(false);
  }
  async function leaveInterstitial(toIndex) {
    transitioning = true;
    updateQuestionControls();
    const back = toIndex <= questionIndex;
    interNode.classList.add("is-leaving");
    interNode.classList.toggle("is-back", back);
    await new Promise(resolve => window.setTimeout(resolve, 320));
    interNode.hidden = true;
    interNode.classList.remove("is-leaving");
    interstitial = 0;
    const layout = document.querySelector(".assessment-question-layout");
    layout.hidden = false;
    layout.classList.add("is-entering");
    layout.classList.toggle("is-back", back);
    questionIndex = toIndex;
    renderQuestion();
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      layout.classList.remove("is-entering");
      transitioning = false;
      updateQuestionControls();
    }));
    questionTitle.focus({ preventScroll: true });
    scrollToQuestion(false);
  }
  let autoAdvanceTimer = null;

  const localKey = "crescita.assessment.code";
  const startFresh = new URLSearchParams(window.location.search).get("new") === "1";
  const memoryStorage = new Map();
  const sessionStorageAdapter = {
    getItem(key) {
      try { return window.localStorage.getItem(key); } catch { return memoryStorage.get(key) || null; }
    },
    setItem(key, value) {
      try { window.localStorage.setItem(key, value); } catch { memoryStorage.set(key, value); }
    },
    removeItem(key) {
      try { window.localStorage.removeItem(key); } catch { memoryStorage.delete(key); }
    }
  };

  function setError(message) {
    errorNode.textContent = message || "";
  }

  function setStartError(message) {
    startErrorNode.textContent = message || "";
  }

  function makeCode() {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, value => alphabet[value % alphabet.length]).join("");
  }

  async function getClient() {
    if (client) return client;
    if (!window.supabase || !window.supabase.createClient) {
      throw new Error("The assessment service did not load. Check your connection and try again.");
    }
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { storage: sessionStorageAdapter, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
    return client;
  }

  async function ensureSession() {
    const db = await getClient();
    const sessionResult = await db.auth.getSession();
    if (sessionResult.error) throw sessionResult.error;
    if (sessionResult.data.session) return sessionResult.data.session;
    const signInResult = await db.auth.signInAnonymously();
    if (signInResult.error) throw signInResult.error;
    return signInResult.data.session;
  }

  async function recordEvent(eventType, metadata) {
    if (!currentAssessment || !client) return;
    const result = await client.from("assessment_events").insert({
      assessment_id: currentAssessment.id,
      event_type: eventType,
      metadata: metadata || null
    });
    if (result.error) console.warn("Assessment event could not be saved.", result.error.message);
  }

  async function createAssessment() {
    const session = await ensureSession();
    let lastError = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const code = makeCode();
      const result = await client.from("assessments").insert({
        assessment_id: code,
        status: "in_progress",
        current_question: 1,
        assessment_version: ASSESSMENT_VERSION,
        scoring_version: SCORING_VERSION,
        user_id: session.user.id
      }).select("id,assessment_id,status,current_question,assessment_version,scoring_version").single();
      if (!result.error) {
        currentAssessment = result.data;
        sessionStorageAdapter.setItem(localKey, code);
        answers = {};
        await recordEvent("started", { assessment_version: ASSESSMENT_VERSION });
        return;
      }
      lastError = result.error;
      if (result.error.code !== "23505") break;
    }
    throw lastError || new Error("A new assessment could not be started.");
  }

  async function restoreAssessment() {
    const code = sessionStorageAdapter.getItem(localKey);
    if (!code) return false;
    const db = await getClient();
    const session = await ensureSession();
    const assessmentResult = await db.from("assessments")
      .select("id,assessment_id,status,current_question,assessment_version,scoring_version,user_id")
      .eq("assessment_id", code)
      .maybeSingle();
    if (assessmentResult.error || !assessmentResult.data) return false;
    if (assessmentResult.data.user_id && assessmentResult.data.user_id !== session.user.id) return false;
    currentAssessment = assessmentResult.data;
    const answerResult = await db.from("assessment_answers")
      .select("question_id,answer")
      .eq("assessment_id", currentAssessment.id);
    if (answerResult.error) throw answerResult.error;
    answers = Object.fromEntries((answerResult.data || []).map(row => [row.question_id, row.answer]));
    if (currentAssessment.status === "completed") {
      const resultResult = await db.from("assessment_results").select("*")
        .eq("assessment_id", currentAssessment.id).maybeSingle();
      if (resultResult.error) throw resultResult.error;
      if (resultResult.data) {
        showResults(resultResult.data);
        return true;
      }
      await finishAssessment();
      return true;
    }
    questionIndex = Math.max(0, Math.min(questions.length - 1, (currentAssessment.current_question || 1) - 1));
    if (Object.keys(answers).length) showQuestionnaire(); else showContext();
    return true;
  }

  function storedContext() {
    try { return JSON.parse(sessionStorageAdapter.getItem(CONTEXT_KEY) || "null"); } catch (_) { return null; }
  }
  function contextField(key) { return document.querySelector("#context-" + key); }
  const CONTEXT_LABELS = { type: "Business type", size: "Business size", channel: "Main way you get customers today" };
  let contextAttempted = false;
  function listSentence(items) {
    if (!items.length) return "";
    if (items.length === 1) return items[0];
    return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
  }
  function contextMissing() {
    return ["type", "size", "channel"].filter(key => { const field = contextField(key); return !field || !field.value; });
  }
  function markContextFields() {
    const missing = contextMissing();
    ["type", "size", "channel"].forEach(key => {
      const field = contextField(key);
      if (!field) return;
      const wrap = field.closest(".assessment-context-field");
      const empty = missing.indexOf(key) !== -1;
      if (wrap) wrap.classList.toggle("is-missing", empty && contextAttempted);
      if (empty && contextAttempted) field.setAttribute("aria-invalid", "true"); else field.removeAttribute("aria-invalid");
    });
    return missing;
  }
  function updateContextControls() {
    const button = document.querySelector("#context-continue");
    if (!button) return;
    // The button stays tappable in every state. A tap with gaps explains what is missing
    // instead of leaving the visitor pressing a dead control.
    button.disabled = false;
    const missing = markContextFields();
    const node = document.querySelector("#context-error");
    if (node && contextAttempted) {
      node.textContent = missing.length ? "Still needed: " + listSentence(missing.map(key => CONTEXT_LABELS[key])) + "." : "";
    }
  }
  function scrollToContext() {
    if (!contextSection) return;
    const header = document.querySelector(".site-header");
    const offset = (header ? header.offsetHeight : 0) + 12;
    const top = Math.max(0, contextSection.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top, behavior: "auto" });
  }
  function showContext() {
    if (!contextSection) { showQuestionnaire(); return; }
    intro.hidden = true;
    results.hidden = true;
    workspace.hidden = true;
    const saved = storedContext();
    if (saved) ["type", "size", "channel"].forEach(key => { const field = contextField(key); if (field && saved[key]) field.value = saved[key]; });
    const codeNode = document.querySelector("#context-code-label");
    if (codeNode) codeNode.textContent = currentAssessment ? "ID " + currentAssessment.assessment_id : "";
    contextSection.hidden = false;
    updateContextControls();
    const title = document.querySelector("#context-title");
    if (title) title.focus({ preventScroll: true });
    scrollToContext();
  }
  async function submitContext() {
    const button = document.querySelector("#context-continue");
    const errorNode = document.querySelector("#context-error");
    const missing = contextMissing();
    if (missing.length) {
      contextAttempted = true;
      updateContextControls();
      const first = contextField(missing[0]);
      if (first) first.focus({ preventScroll: true });
      return;
    }
    const context = {
      business_type: contextField("type").value,
      business_size: contextField("size").value,
      main_channel: contextField("channel").value
    };
    contextAttempted = false;
    button.disabled = true;
    errorNode.textContent = "";
    try {
      sessionStorageAdapter.setItem(CONTEXT_KEY, JSON.stringify(context));
      await recordEvent("context", context);
      contextSection.hidden = true;
      showQuestionnaire();
    } catch (error) {
      errorNode.textContent = "We couldn’t save that. Check your connection and try again.";
    } finally {
      button.disabled = false;
    }
  }
  function wireContext() {
    if (!contextSection) return;
    ["type", "size", "channel"].forEach(key => {
      const field = contextField(key);
      if (field) field.addEventListener("change", updateContextControls);
    });
    const button = document.querySelector("#context-continue");
    if (button) button.addEventListener("click", submitContext);
  }
  function scrollToQuestion(instant) {
    const header = document.querySelector(".site-header");
    const banner = document.querySelector(".draft-banner");
    const offset = (header ? header.offsetHeight : 0) + (banner ? banner.offsetHeight : 0) + 12;
    const top = Math.max(0, workspace.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top, behavior: instant ? "auto" : "smooth" });
  }

  function showQuestionnaire() {
    intro.hidden = true;
    results.hidden = true;
    workspace.hidden = false;
    renderQuestion();
    questionTitle.focus();
    scrollToQuestion(true);
  }

  function renderQuestion() {
    const question = questions[questionIndex];
    const questionId = "Q" + (questionIndex + 1);
    selectedAnswer = answers[questionId] || null;
    revisionQuestion = Boolean(answers[questionId]);
    categoryLabel.textContent = question.category;
    questionTitle.textContent = question.prompt;
    progressLabel.textContent = "QUESTION " + String(questionIndex + 1).padStart(2, "0") + " OF 15";
    progressFill.style.width = (((questionIndex + 1) / questions.length) * 100) + "%";
    codeLabel.textContent = currentAssessment ? "ID " + currentAssessment.assessment_id : "";
    updateQuestionControls();
    nextButton.innerHTML = questionIndex === questions.length - 1 ? "See my growth profile <span>→</span>" : "Continue <span>→</span>";
    answerHint.classList.remove("is-error");
    optionsNode.classList.remove("is-missing");
    answerHint.textContent = revisionQuestion
      ? "You’re revisiting this answer. Continue when you’re ready."
      : "Select one answer to continue.";
    optionsNode.replaceChildren();
    const displayOrder = optionOrder(questionIndex, question.answers.length);
    displayOrder.forEach((canonicalIndex, displayIndex) => {
      const answer = question.answers[canonicalIndex];
      // The letter is the option's identity, so its points travel with it when the order changes.
      const value = String.fromCharCode(65 + canonicalIndex);
      const shownLetter = String.fromCharCode(65 + displayIndex);
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.value = value;
      button.className = "assessment-option" + (selectedAnswer === value ? " is-selected" : "");
      button.setAttribute("aria-pressed", String(selectedAnswer === value));
      button.innerHTML = '<span class="assessment-option-letter"></span><span class="assessment-option-copy"></span><span class="assessment-option-arrow" aria-hidden="true">↗</span>';
      button.querySelector(".assessment-option-letter").textContent = shownLetter;

      button.querySelector(".assessment-option-copy").textContent = answer;
      button.addEventListener("click", () => {
        if (autoAdvanceTimer) window.clearTimeout(autoAdvanceTimer);
        selectedAnswer = value;
        document.querySelectorAll(".assessment-option").forEach(option => {
          const active = option === button;
          option.classList.toggle("is-selected", active);
          option.setAttribute("aria-pressed", String(active));
        });
        updateQuestionControls();
        answerHint.classList.remove("is-error");
        if (optionsNode) optionsNode.classList.remove("is-missing");
        answerHint.textContent = revisionQuestion
          ? (answers[questionId] === value ? "Answer selected. Continue when you’re ready." : "Answer changed. Continue when you’re ready.")
          : "Answer selected. Press Continue when you’re ready.";
      });
      optionsNode.append(button);
    });
  }

  function updateQuestionControls() {
    previousButton.disabled = (questionIndex === 0 && !interstitial) || saving || transitioning;
    if (backInline) { backInline.hidden = true; backInline.disabled = true; }
    // Continue stays tappable without an answer; tapping then names what is missing.
    nextButton.disabled = saving || transitioning;
  }

  async function transitionToQuestion(nextIndex) {
    if (transitioning) return;
    const layout = document.querySelector(".assessment-question-layout");
    transitioning = true;
    updateQuestionControls();
    if (layout) {
      layout.classList.add("is-leaving"); layout.classList.toggle("is-back", nextIndex < questionIndex);
      await new Promise(resolve => window.setTimeout(resolve, 320));
    }
    questionIndex = nextIndex;
    renderQuestion();
    if (layout) {
      layout.classList.remove("is-leaving");
      layout.classList.add("is-entering");
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        layout.classList.remove("is-entering");
        transitioning = false;
        updateQuestionControls();
      }));
    } else {
      transitioning = false;
      updateQuestionControls();
    }
    questionTitle.focus({ preventScroll: true });
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollToQuestion(reduceMotion);
  }

  let saveChain = Promise.resolve();
  let saveFailed = false;

  async function saveAnswerRow(number, value) {
    if (!value || !currentAssessment) return;
    const result = await client.from("assessment_answers").upsert({
      assessment_id: currentAssessment.id,
      question_id: "Q" + number,
      answer: value,
      answered_at: new Date().toISOString()
    }, { onConflict: "assessment_id,question_id" });
    if (result.error) throw result.error;
    const updateResult = await client.from("assessments")
      .update({ current_question: Math.min(15, number + 1) })
      .eq("id", currentAssessment.id);
    if (updateResult.error) throw updateResult.error;
  }

  // Save in the background so the next question appears straight away.
  function queueSave(number, value) {
    answers["Q" + number] = value;
    saveChain = saveChain.then(() => saveAnswerRow(number, value)).catch(() => { saveFailed = true; });
  }

  // Before finishing, wait for pending saves and write every answer once more so nothing is lost.
  async function saveAllAnswers() {
    await saveChain;
    const rows = Object.entries(answers).map(([questionId, letter]) => ({
      assessment_id: currentAssessment.id,
      question_id: questionId,
      answer: letter,
      answered_at: new Date().toISOString()
    }));
    const result = await client.from("assessment_answers").upsert(rows, { onConflict: "assessment_id,question_id" });
    if (result.error) throw result.error;
    saveFailed = false;
  }

  function scoresFromAnswers() {
    const scoreByQuestion = {};
    Object.entries(answers).forEach(([questionId, letter]) => {
      scoreByQuestion[questionId] = pointsFor(letter);
    });
    return categories.map(category => {
      // A pillar is the mean of its own questions, so a three-question pillar does not outweigh a two-question one.
      const values = category.questions.map(index => scoreByQuestion["Q" + (index + 1)]).filter(Number.isFinite);
      const score = values.length ? values.reduce((total, value) => total + value, 0) / values.length : NaN;
      return { ...category, score: Math.round(score * 1000) / 1000, state: score < 3.5 ? "Reactive" : (score < 4.5 ? "Building" : "Compounding"), confidence: "Directional" };
    });
  }

  function buildSignals(scores) {
    const minScore = Math.min(...scores.map(item => item.score));
    const spread = Math.max(...scores.map(item => item.score)) - minScore;
    const lowest = scores.filter(item => item.score === minScore);
    const average = scores.reduce((sum, item) => sum + item.score, 0) / scores.length;
    const profile = spread < 0.45
      ? (average >= 4.5 ? "Compounding across the system" : average >= 3.5 ? "Building across the system" : "Strengthen the foundations")
      : (lowest.length > 1 ? "Connected growth signals" : lowest[0].title + " is a relative signal");
    return { primary: lowest.map(item => item.key), secondary: [], profile, spread, average };
  }

  async function finishAssessment() {
    saving = true;
    nextButton.disabled = true;
    setError("");
    try {
      answers["Q" + (questionIndex + 1)] = selectedAnswer;
      await saveAllAnswers();
      const scores = scoresFromAnswers();
      if (scores.some(item => !Number.isFinite(item.score))) throw new Error("Some answers are missing. Please review the assessment and try again.");
      const signals = buildSignals(scores);
      const completedAt = new Date().toISOString();
      const statusResult = await client.from("assessments")
        .update({ status: "completed", current_question: 15, completed_at: completedAt, scoring_version: SCORING_VERSION })
        .eq("id", currentAssessment.id);
      if (statusResult.error) throw statusResult.error;

      const existingResult = await client.from("assessment_results").select("id")
        .eq("assessment_id", currentAssessment.id).maybeSingle();
      if (existingResult.error) throw existingResult.error;
      if (!existingResult.data) {
        const resultRow = {
          assessment_id: currentAssessment.id,
          strategy_score: scores.find(item => item.key === "strategy").score,
          acquisition_score: scores.find(item => item.key === "acquisition").score,
          conversion_score: scores.find(item => item.key === "conversion").score,
          retention_score: scores.find(item => item.key === "retention").score,
          analytics_score: scores.find(item => item.key === "analytics").score,
          experimentation_score: scores.find(item => item.key === "experimentation").score,
          strategy_state: scores.find(item => item.key === "strategy").state,
          acquisition_state: scores.find(item => item.key === "acquisition").state,
          conversion_state: scores.find(item => item.key === "conversion").state,
          retention_state: scores.find(item => item.key === "retention").state,
          analytics_state: scores.find(item => item.key === "analytics").state,
          experimentation_state: scores.find(item => item.key === "experimentation").state,
          strategy_confidence: scores.find(item => item.key === "strategy").confidence,
          acquisition_confidence: scores.find(item => item.key === "acquisition").confidence,
          conversion_confidence: scores.find(item => item.key === "conversion").confidence,
          retention_confidence: scores.find(item => item.key === "retention").confidence,
          analytics_confidence: scores.find(item => item.key === "analytics").confidence,
          experimentation_confidence: scores.find(item => item.key === "experimentation").confidence,
          primary_signals: signals.primary,
          secondary_signals: signals.secondary,
          profile_archetype: signals.profile,
          assessment_version: ASSESSMENT_VERSION,
          scoring_version: SCORING_VERSION
        };
        const insertResult = await client.from("assessment_results").insert(resultRow).select("*").single();
        if (insertResult.error) throw insertResult.error;
        currentAssessment.status = "completed";
        await recordEvent("completed", { assessment_version: ASSESSMENT_VERSION, scoring_version: SCORING_VERSION, context: storedContext() });
        showResults(insertResult.data);
      } else {
        const savedResult = await client.from("assessment_results").select("*")
          .eq("assessment_id", currentAssessment.id).single();
        if (savedResult.error) throw savedResult.error;
        currentAssessment.status = "completed";
        showResults(savedResult.data);
      }
    } catch (error) {
      setError(error.message || "We couldn’t save your assessment. Check your connection and try again.");
      nextButton.disabled = false;
    } finally {
      saving = false;
    }
  }

  function scoreState(score) {
    return score < 3.5 ? "Reactive" : (score < 4.5 ? "Building" : "Compounding");
  }

  // One object per pillar so the copy is easy to edit or cut without touching markup.
  const PILLAR_BLOCKS = {
    strategy: {
      headline: "Strategy is where you’re losing ground.",
      meaning: "You don’t have a clear picture of who you’re for and why they’d pick you, so everything downstream argues with itself.",
      fix: "Pick one audience and one reason to choose you, write it down, and make the next three months answer to it.",
      leak: "The leak shows in the message more than the channel. Your best customers should describe you the way you describe yourself, and mostly they don’t."
    },
    acquisition: {
      headline: "Acquisition is where you’re losing ground.",
      meaning: "Too few of the right people coming in, and more budget before that just buys the same problem at a higher price.",
      fix: "Prove one channel works before adding a second, and fix the message on it before you touch the spend.",
      leak: "The leak is between the ad and the first real conversation, not at the end."
    },
    conversion: {
      headline: "Conversion is where you’re losing ground.",
      meaning: "People arrive and leave without acting, so you’re paying for traffic that goes nowhere.",
      fix: "Fix the page they land on before you spend more sending people to it.",
      leak: "The leak is where they leave, not what they click. The drop between landing and starting is usually the offer, not the design."
    },
    retention: {
      headline: "Retention is where you’re losing ground.",
      meaning: "You’re working to replace customers you already had, which is the most expensive way to grow.",
      fix: "Find the moment people stop coming back and fix that moment before chasing new ones.",
      leak: "The leak is in the second purchase or the second month, not the first. The first is marketing, the second is the follow-up."
    },
    analytics: {
      headline: "Analytics is where you’re losing ground.",
      meaning: "You can’t tell which of your work is doing anything, so budget follows whatever is loudest.",
      fix: "Pick the one number that decides whether the month worked, and track it the same way every month.",
      leak: "The leak is rarely missing data. It’s two people counting the same thing differently. Make your numbers agree before adding more."
    },
    experimentation: {
      headline: "Experimentation is where you’re losing ground.",
      meaning: "You change things but can’t say which change caused what, so you can’t repeat a win.",
      fix: "One test at a time, with the call on what counts as a win decided before you start.",
      leak: "The leak is in the setup, not the idea. If no decision was attached in advance, it wasn’t a test."
    },
    fallback: {
      headline: "Nothing is broken enough to name, which usually means the constraint is in how the parts connect rather than in any one of them.",
      meaning: "",
      fix: "Pick the weakest link anyway and hold it for a month instead of spreading effort evenly.",
      leak: "Look at the handoffs, where one stage’s output becomes the next one’s input. That’s where the quiet losses sit."
    }
  };
  function pillarBlockFor(signals) {
    if (signals.spread < 0.45 || signals.primary.length !== 1) return PILLAR_BLOCKS.fallback;
    return PILLAR_BLOCKS[signals.primary[0]] || PILLAR_BLOCKS.fallback;
  }

  function recommendationsFor(resultsByCategory) {
    const values = categories.map(item => ({ ...item, score: Number(resultsByCategory[item.key + "_score"]) }));
    const minScore = Math.min(...values.map(item => item.score));
    const lowest = values.filter(item => item.score === minScore);
    const maxScore = Math.max(...values.map(item => item.score));
    if (maxScore - minScore < 0.45) {
      return {
        title: "Start with the signal that matters most to your next decision.",
        copy: "Your scores are close together, so there isn’t a strong relative low point. Choose the area most connected to the decision in front of you, then check it against customer and commercial evidence.",
        items: [...values].sort((a, b) => a.score - b.score).slice(0, 2)
      };
    }
    return {
      title: "Start with what the relative signal may be telling you.",
      copy: lowest.length === 1 ? lowest[0].title + " is your lowest relative score. Treat it as a question to investigate alongside customer behaviour and business context—not as proof of the constraint." : "Several categories share the lowest score. Look at how they connect in the customer journey before deciding which one to address first.",
      items: lowest.length > 1 ? lowest.slice(0, 2) : [lowest[0], ...values.filter(item => item.key !== lowest[0].key).sort((a, b) => a.score - b.score).slice(0, 1)]
    };
  }

  function showResults(result) {
    workspace.hidden = true;
    intro.hidden = true;
    results.hidden = false;
    document.querySelector("#result-code").textContent = currentAssessment.assessment_id;
    const scores = categories.map(item => ({ ...item, score: Number(result[item.key + "_score"]), state: result[item.key + "_state"] || scoreState(Number(result[item.key + "_score"])) }));
    const signals = buildSignals(scores);
    document.querySelector("#result-profile").textContent = signals.profile;
    const overallAverage = scores.reduce((sum, item) => sum + item.score, 0) / scores.length;
    const lowest = scores.filter(item => item.score === Math.min(...scores.map(score => score.score)));
    const highest = scores.filter(item => item.score === Math.max(...scores.map(score => score.score)));
    document.querySelector("#result-strongest-title").textContent = highest.length === 1 ? highest[0].title : "Several areas are similarly rated";
    document.querySelector("#result-strongest-copy").textContent = highest.length === 1
      ? "Your highest relative rating is " + highest[0].score.toFixed(1) + " out of 5. Consider how this area supports the rest of the customer and commercial system."
      : "Your highest scores are close together. Look at how these strengths reinforce one another in the customer journey.";
    document.querySelector("#result-signal-title").textContent = lowest.length === 1 ? lowest[0].title : "Several areas to explore";
    document.querySelector("#result-signal-copy").textContent = signals.spread < 0.45
      ? "Your scores are clustered. Use business context and the decision in front of you to choose where to look first."
      : lowest.length === 1
        ? "This is your lowest relative rating at " + lowest[0].score.toFixed(1) + " out of 5. Check it against customer conversations and operating evidence before treating it as a constraint."
        : "These categories share your lowest relative score. Look for a connection between them before choosing a specific intervention.";
    document.querySelector("#result-summary").textContent = signals.spread < 0.45
      ? "Your average self-rating is " + overallAverage.toFixed(1) + " out of 5, with scores clustered across the six areas. Use this as a broad reflection, then choose the area most relevant to your next decision."
      : "Your average self-rating is " + overallAverage.toFixed(1) + " out of 5. " + (lowest.length === 1 ? lowest[0].title + " sits lowest relative to your other areas; explore what may be behind that signal." : lowest.map(item => item.title).join(" and ") + " share the lowest relative score. Explore how those areas may connect.");
    const scoreGrid = document.querySelector("#assessment-scores");
    scoreGrid.replaceChildren();
    scores.forEach(item => {
      const card = document.createElement("article");
      card.className = "assessment-score-card";
      card.innerHTML = '<div class="assessment-score-card-top"><span class="assessment-score-state"></span></div><h3 class="serif"></h3><div class="assessment-score-number"></div><div class="assessment-score-rule" role="img"><i></i></div>';
      card.querySelector(".assessment-score-state").textContent = item.state;
      card.querySelector("h3").textContent = item.title;
      card.querySelector(".assessment-score-number").textContent = item.score.toFixed(1);
      card.querySelector(".assessment-score-rule").setAttribute("aria-label", item.title + " score: " + item.score.toFixed(1) + " out of 5");
      card.querySelector(".assessment-score-rule i").style.width = (item.score / 5 * 100) + "%";
      scoreGrid.append(card);
    });
    const next = recommendationsFor(Object.fromEntries(scores.map(item => [item.key + "_score", item.score])));
    const block = pillarBlockFor(signals);
    document.querySelector("#result-first-title").textContent = block.headline;
    const meaningNode = document.querySelector("#result-first-copy");
    meaningNode.textContent = block.meaning;
    meaningNode.hidden = !block.meaning;
    document.querySelector("#result-first-fix").textContent = block.fix;
    document.querySelector("#result-first-leak").textContent = block.leak;
    const investigations = document.querySelector("#result-investigations");
    investigations.replaceChildren();
    next.items.forEach((item, index) => {
      const article = document.createElement("article");
      article.className = "assessment-investigation-item";
      article.innerHTML = '<span class="assessment-investigation-num"></span><div><h3 class="serif"></h3><p></p></div>';
      article.querySelector(".assessment-investigation-num").textContent = "0" + (index + 1);
      article.querySelector("h3").textContent = item.title;
      article.querySelector("p").textContent = item.next;
      investigations.append(article);
    });
    leadContext = { scores: Object.fromEntries(scores.map(item => [item.key, item.score])), profile: signals.profile };
    setupLeadForm();
    document.querySelector("#copy-assessment-code")?.addEventListener("click", copyAssessmentCode, { once: true });
    sessionStorageAdapter.setItem(localKey, currentAssessment.assessment_id);
    recordEvent("result_viewed", { assessment_version: ASSESSMENT_VERSION });
    document.querySelector("#result-profile").focus();
    scrollToQuestion(true);
  }

  let leadContext = null;

  function checkEmail(email, form) {
    if (!/^[^\s@]+@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,24}$/i.test(email)) return "Please enter a valid email address.";
    const at = email.lastIndexOf("@");
    const domain = email.slice(at + 1).toLowerCase();
    const tld = domain.slice(domain.lastIndexOf(".") + 1);
    const tldFix = {con:"com",cmo:"com",ocm:"com",comm:"com",cim:"com",vom:"com",xom:"com",clm:"com",coom:"com",ner:"net",nett:"net",ogr:"org",orgg:"org"};
    if (tldFix[tld]) return "That ending looks like a typo. Did you mean ." + tldFix[tld] + "?";
    const typos = {"gmial.com":"gmail.com","gmai.com":"gmail.com","gamil.com":"gmail.com","gnail.com":"gmail.com","gmail.co":"gmail.com","gmaill.com":"gmail.com","gmail.cm":"gmail.com","gmali.com":"gmail.com","outlok.com":"outlook.com","outllok.com":"outlook.com","outlook.co":"outlook.com","outloook.com":"outlook.com","hotmial.com":"hotmail.com","hotmal.com":"hotmail.com","hotmail.co":"hotmail.com","homail.com":"hotmail.com","yaho.com":"yahoo.com","yahooo.com":"yahoo.com","yahoo.co":"yahoo.com","yhoo.com":"yahoo.com","iclod.com":"icloud.com","icloud.co":"icloud.com","icoud.com":"icloud.com"};
    if (typos[domain]) {
      const suggestion = email.slice(0, at + 1) + typos[domain];
      if (form.dataset.confirmedEmail !== email) {
        form.dataset.confirmedEmail = email;
        return "Did you mean " + suggestion + "? Fix it, or press send again if " + email + " is right.";
      }
    }
    return "";
  }

  function setupLeadForm() {
    const form = document.querySelector("#lead-form");
    if (!form || form.dataset.ready) return;
    form.dataset.ready = "1";
    const status = document.querySelector("#lead-status");
    const submit = form.querySelector("button[type=submit]");
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (form.website.value) return;
      const name = form.name.value.trim();
      const email = form.email.value.trim();
      const note = form.note.value.trim();
      if (!name) { status.textContent = "Please add your name."; form.name.focus(); return; }
      const emailProblem = checkEmail(email, form);
      if (emailProblem) { status.textContent = emailProblem; form.email.focus(); return; }
      status.textContent = "";
      submit.disabled = true;
      submit.firstChild.textContent = "Sending… ";
      try {
        const result = await client.from("assessment_events").insert({
          assessment_id: currentAssessment.id,
          event_type: "lead_submitted",
          metadata: { name, email, note: note || null, assessment_code: currentAssessment.assessment_id, profile: leadContext && leadContext.profile, scores: leadContext && leadContext.scores, context: storedContext() }
        });
        if (result.error) throw result.error;
        form.hidden = true;
        document.querySelector("#lead-thanks-name").textContent = name.split(" ")[0];
        document.querySelector("#lead-thanks").hidden = false;
      } catch (error) {
        status.textContent = "We couldn’t send that. Check your connection and try again, or email me directly.";
        submit.disabled = false;
        submit.firstChild.textContent = "Send my results ";
      }
    });
  }

  async function copyAssessmentCode() {
    const code = currentAssessment?.assessment_id || "";
    const status = document.querySelector("#copy-code-status");
    try {
      await navigator.clipboard.writeText(code);
      status.textContent = "Assessment ID copied.";
      const button = document.querySelector("#copy-assessment-code");
      button.textContent = "Copied";
      button.addEventListener("click", copyAssessmentCode, { once: true });
    } catch (_) {
      status.textContent = "Copy is unavailable. Select the assessment ID to copy it.";
    }
  }

  wireContext();

  startButton.addEventListener("click", async () => {
    startButton.disabled = true;
    setStartError("");
    try {
      const db = await getClient();
      await ensureSession();
      if (!startFresh) {
        const restored = await restoreAssessment();
        if (restored) return;
      }
      await createAssessment();
      questionIndex = 0;
      showContext();
    } catch (error) {
      setStartError(error.message || "We couldn’t start the assessment. Please try again.");
      startErrorNode.scrollIntoView({ behavior: "smooth", block: "center" });
    } finally {
      startButton.disabled = false;
    }
  });

  async function continueAssessment() {
    if (interstitial) {
      if (saving || transitioning) return;
      await leaveInterstitial(questionIndex + 1);
      return;
    }
    if (!selectedAnswer) {
      if (saving || transitioning) return;
      answerHint.textContent = "Pick one answer to continue.";
      answerHint.classList.add("is-error");
      if (optionsNode) optionsNode.classList.add("is-missing");
      const firstOption = optionsNode ? optionsNode.querySelector(".assessment-option") : null;
      if (firstOption) firstOption.focus({ preventScroll: true });
      return;
    }
    if (saving) return;
    if (autoAdvanceTimer) {
      window.clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
    saving = true;
    updateQuestionControls();
    setError("");
    try {
      if (questionIndex === questions.length - 1) {
        answerHint.textContent = "Building your profile…";
        const lay = document.querySelector(".assessment-question-layout");
        if (lay) lay.classList.add("is-finishing");
        await finishAssessment();
      } else {
        queueSave(questionIndex + 1, selectedAnswer);
        if (breaks.includes(questionIndex)) await showInterstitial(breaks.indexOf(questionIndex) + 1);
        else await transitionToQuestion(questionIndex + 1);
      }
    } catch (error) {
      setError(error.message || "We couldn’t save that answer. Check your connection and try again.");
    } finally {
      saving = false;
      if (!workspace.hidden) {
        updateQuestionControls();
      }
    }
  }

  nextButton.addEventListener("click", continueAssessment);

  if (backInline) backInline.addEventListener("click", () => previousButton.click());

  previousButton.addEventListener("click", async () => {
    if (interstitial) {
      if (saving || transitioning) return;
      await leaveInterstitial(questionIndex);
      return;
    }
    if (questionIndex === 0 || saving) return;
    if (autoAdvanceTimer) {
      window.clearTimeout(autoAdvanceTimer);
      autoAdvanceTimer = null;
    }
    setError("");
    await transitionToQuestion(questionIndex - 1);
  });

  const savedCode = sessionStorageAdapter.getItem(localKey);
  if (startFresh) {
    startButton.innerHTML = "Start a new assessment <span>→</span>";
  } else if (savedCode) {
    startButton.innerHTML = "Continue your assessment <span>→</span>";
  }
})();
