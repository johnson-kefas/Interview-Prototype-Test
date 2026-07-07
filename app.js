const STORAGE_KEY = "su_virtual_interview_state_v1";
const THEME_KEY = "su_virtual_interview_theme";
const DB_NAME = "su_virtual_interview_recordings_v1";
const DB_STORE = "recordings";

const mainQuestions = [
  {
    id: "finance",
    title: "Study financing plan",
    formArea: "Financial Status",
    prompt: "Please tell us how you plan to finance your studies and who will support that plan."
  },
  {
    id: "family-support",
    title: "Family and support system",
    formArea: "Family Background",
    prompt: "Tell us a little about your family or support system and anything you would like the University to understand."
  },
  {
    id: "accommodation",
    title: "Accommodation readiness",
    formArea: "Accommodation",
    prompt: "Where will you live during your studies, and how stable will that arrangement be for the full course?"
  },
  {
    id: "communication",
    title: "Communication and personal presentation",
    formArea: "Human Qualities",
    prompt: "How would your teachers, family, or friends describe your communication, manners, personal presentation, and attitude?"
  },
  {
    id: "maturity",
    title: "Maturity and teamwork",
    formArea: "Human Qualities",
    prompt: "Share one example of how you worked respectfully with others or handled a difficult situation maturely."
  },
  {
    id: "motivation",
    title: "Motivation and attendance",
    formArea: "Motivation",
    prompt: "What motivates you to attend lectures consistently and submit assignments on time?"
  },
  {
    id: "discipline",
    title: "Discipline and workload balance",
    formArea: "Motivation",
    prompt: "This programme can be demanding. How will you balance classwork, personal discipline, and other responsibilities?"
  },
  {
    id: "wellbeing",
    title: "Well-being and support needs",
    formArea: "Health",
    prompt: "Is there any health, personal, or logistical consideration that may affect your studies and that the University should be aware of for support?"
  },
  {
    id: "source",
    title: "How you heard about us",
    formArea: "How did s/he find out about the course?",
    prompt: "How did you first learn about this course and Strathmore University?"
  }
];

const trialQuestion = {
  id: "trial",
  title: "Practice question",
  prompt: "This is only a practice. Please say your name and one reason you are interested in the programme."
};

const evalGroups = [
  {
    title: "Financial Status",
    items: [
      ["financial_plan", "Can the applicant afford the cost or explain a clear payment plan?"]
    ]
  },
  {
    title: "Family Background",
    items: [
      ["family_support", "Is the applicant free from family issues likely to adversely affect academic performance?"]
    ]
  },
  {
    title: "Accommodation",
    items: [
      ["stable_accommodation", "Does the applicant have stable accommodation for the entire course?"]
    ]
  },
  {
    title: "Human Qualities",
    items: [
      ["verbal_expression", "Verbal expression acceptable"],
      ["manners", "Manners acceptable"],
      ["appearance", "Personal appearance acceptable"],
      ["attitude", "Attitude acceptable"],
      ["first_impression", "First impression suggests the applicant can be an asset to the University"],
      ["no_dress_code_objection", "No objection to the University dress code"]
    ]
  },
  {
    title: "Motivation",
    items: [
      ["lecture_attendance", "Ready to attend all course lectures"],
      ["ethics_attendance", "Ready to attend Professional Ethics and Theology if required"],
      ["assignments", "Ready to complete homework and continuous assessments"],
      ["class_school_balance", "Classwork or school responsibilities will not interfere with studies"],
      ["discipline_awareness", "Aware that the discipline standard is similar to a job situation"]
    ]
  },
  {
    title: "Health",
    items: [
      ["health_clear", "Free from health or personal problems likely to adversely affect academic performance"]
    ]
  }
];

const sourceOptions = [
  "Current Strathmore student",
  "Former Strathmore student",
  "Newspaper advertisement",
  "Relatives, adult",
  "Friends or relatives, minors",
  "Visit to previous school by Strathmore staff",
  "Former classmate",
  "Reputation of the University",
  "Website",
  "Other"
];

const app = document.getElementById("app");
const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const homeButton = document.getElementById("homeButton");
const adminJump = document.getElementById("adminJump");
const applicantJump = document.getElementById("applicantJump");

let currentBlobUrl = null;
let recordingController = null;
let interviewLock = false;

init();

function init() {
  applyInitialTheme();
  wireGlobalActions();
  renderByRoute();
}

function wireGlobalActions() {
  themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    setTheme(next);
  });
  homeButton.addEventListener("click", () => navigate("home"));
  adminJump.addEventListener("click", () => navigate("admin"));
  applicantJump.addEventListener("click", () => navigate("applicant"));

  window.addEventListener("popstate", () => {
    if (interviewLock) {
      history.pushState(null, "", location.href);
      toast("Please finish the current interview question before leaving this page.");
      return;
    }
    renderByRoute();
  });

  window.addEventListener("beforeunload", (event) => {
    if (interviewLock) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
}

function applyInitialTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const system = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  setTheme(saved || system, false);
}

function setTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  themeIcon.textContent = theme === "dark" ? "☀" : "☾";
  if (persist) localStorage.setItem(THEME_KEY, theme);
}

function navigate(mode, params = {}) {
  if (interviewLock) {
    toast("Please finish the current interview question before leaving this page.");
    return;
  }
  const url = new URL(location.href);
  url.search = "";
  url.searchParams.set("mode", mode);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  history.pushState(null, "", url);
  renderByRoute();
}

function renderByRoute() {
  cleanupRecordingController();
  interviewLock = false;
  const params = new URLSearchParams(location.search);
  const mode = params.get("mode") || "home";
  if (mode === "admin") renderAdmin();
  else if (mode === "applicant") renderApplicant(params.get("session"));
  else renderHome();
}

function getState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { applicants: {} };
    const parsed = JSON.parse(raw);
    parsed.applicants ||= {};
    return parsed;
  } catch {
    return { applicants: {} };
  }
}

function setState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function updateApplicant(id, mutator) {
  const state = getState();
  const applicant = state.applicants[id];
  if (!applicant) return null;
  mutator(applicant);
  applicant.updatedAt = new Date().toISOString();
  setState(state);
  return applicant;
}

function createId(prefix = "SU") {
  const random = crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${new Date().getFullYear()}-${random.toUpperCase()}`;
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(value) {
  if (!value) return "Not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function getStatus(applicant) {
  if (applicant.status === "completed") return ["Complete", "complete"];
  if ((applicant.responses || []).length > 0) return ["In progress", ""];
  return ["Pending", "pending"];
}

function renderHome() {
  const state = getState();
  const applicants = Object.values(state.applicants);
  const completed = applicants.filter((a) => a.status === "completed").length;
  app.innerHTML = `
    <section class="hero">
      <div class="card">
        <div class="card-inner">
          <p class="kicker">Vercel-ready admission interview prototype</p>
          <h1>Oral interviews without the queues.</h1>
          <p class="lead">A simple virtual interview flow where admissions staff create an applicant session, applicants answer friendly questions one by one, and reviewers listen later before making a decision.</p>
          <div class="actions">
            <button class="primary" id="createSessionHome">Create applicant session</button>
            <button id="joinSessionHome">Open applicant area</button>
          </div>
        </div>
      </div>
      <div class="panel-stack">
        <div class="metric">
          <strong>${applicants.length}</strong>
          <span>Total sessions in this browser prototype</span>
        </div>
        <div class="metric">
          <strong>${completed}</strong>
          <span>Completed interview submissions</span>
        </div>
        <div class="card form-card">
          <h3>Built into this prototype</h3>
          <p class="muted">Admin details capture, practice question, locked question flow, video recording, reviewer scoring, comments, final decision, and light or dark mode.</p>
        </div>
      </div>
    </section>
  `;
  document.getElementById("createSessionHome").addEventListener("click", () => navigate("admin"));
  document.getElementById("joinSessionHome").addEventListener("click", () => navigate("applicant"));
}

function renderAdmin() {
  const state = getState();
  const applicants = Object.values(state.applicants).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  app.innerHTML = `
    <section class="grid-2">
      <div class="card form-card">
        <p class="kicker">Administrator setup</p>
        <h2>Create applicant session</h2>
        <p class="muted">Enter the details that normally appear on the interview sheet before the applicant starts. The applicant only confirms the details and cannot change them.</p>
        <form id="sessionForm" class="form-grid">
          <div class="field">
            <label for="fullName">Applicant full name</label>
            <input id="fullName" name="fullName" required autocomplete="name" placeholder="Johnson Kefas Monchere" />
          </div>
          <div class="field">
            <label for="course">Course or programme</label>
            <input id="course" name="course" required placeholder="MSc Data Science and Analytics" />
          </div>
          <div class="field">
            <label for="date">Interview date</label>
            <input id="date" name="date" type="date" required />
          </div>
          <div class="field">
            <label for="initials">Interviewer's initials</label>
            <input id="initials" name="initials" maxlength="12" placeholder="JK" />
          </div>
          <div class="field">
            <label for="email">Applicant email</label>
            <input id="email" name="email" type="email" autocomplete="email" placeholder="applicant@example.com" />
          </div>
          <div class="field">
            <label for="phone">Applicant phone</label>
            <input id="phone" name="phone" autocomplete="tel" placeholder="+254..." />
          </div>
          <div class="field">
            <label for="childrenCount">Number of children in family</label>
            <input id="childrenCount" name="childrenCount" inputmode="numeric" placeholder="4" />
          </div>
          <div class="field">
            <label for="familyPosition">Applicant position in family</label>
            <input id="familyPosition" name="familyPosition" placeholder="1st born" />
          </div>
          <div class="field">
            <label for="englishScore">Entrance exam, English</label>
            <input id="englishScore" name="englishScore" placeholder="Above average" />
          </div>
          <div class="field">
            <label for="mathScore">Entrance exam, Maths</label>
            <input id="mathScore" name="mathScore" placeholder="Average" />
          </div>
          <div class="field full">
            <label for="adminNotes">Internal notes before interview</label>
            <textarea id="adminNotes" name="adminNotes" placeholder="Optional. These notes are not shown as a question to the applicant."></textarea>
          </div>
          <div class="actions field full">
            <button class="primary" type="submit">Create session</button>
            <button type="reset">Clear form</button>
          </div>
        </form>
      </div>
      <div class="card form-card">
        <p class="kicker">How it works</p>
        <h2>One applicant, one locked flow.</h2>
        <div class="panel-stack">
          <div class="metric"><strong>1</strong><span>Administrator enters applicant details and sends the generated link.</span></div>
          <div class="metric"><strong>2</strong><span>Applicant tests camera with an unsaved practice question.</span></div>
          <div class="metric"><strong>3</strong><span>Main questions open one by one. Previous questions are locked.</span></div>
          <div class="metric"><strong>4</strong><span>Reviewer listens and records the final decision.</span></div>
        </div>
      </div>
    </section>
    <section class="card form-card" style="margin-top: 22px;">
      <div class="section-head">
        <div>
          <p class="kicker">Review dashboard</p>
          <h2>Applicant sessions</h2>
        </div>
        <div class="actions" style="margin: 0;">
          <button id="exportAll">Export metadata</button>
          <button id="wipeDemo" class="ghost">Reset demo data</button>
        </div>
      </div>
      ${renderApplicantTable(applicants)}
    </section>
  `;

  const dateField = document.getElementById("date");
  dateField.valueAsDate = new Date();

  document.getElementById("sessionForm").addEventListener("submit", handleCreateSession);
  document.getElementById("exportAll").addEventListener("click", exportAllMetadata);
  document.getElementById("wipeDemo").addEventListener("click", resetDemoData);

  app.querySelectorAll("[data-copy-link]").forEach((button) => button.addEventListener("click", copyApplicantLink));
  app.querySelectorAll("[data-review]").forEach((button) => button.addEventListener("click", () => renderReview(button.dataset.review)));
  app.querySelectorAll("[data-open-applicant]").forEach((button) => button.addEventListener("click", () => navigate("applicant", { session: button.dataset.openApplicant })));
}

function renderApplicantTable(applicants) {
  if (!applicants.length) {
    return `<div class="empty-state">No applicant sessions yet. Create the first one above.</div>`;
  }
  const rows = applicants.map((candidate) => {
    const [label, cls] = getStatus(candidate);
    const link = buildApplicantLink(candidate.id);
    return `
      <tr>
        <td><strong>${escapeHtml(candidate.details.fullName)}</strong><br><span class="muted small">${escapeHtml(candidate.id)}</span></td>
        <td>${escapeHtml(candidate.details.course || "Not set")}</td>
        <td><span class="status ${cls}">${label}</span></td>
        <td>${candidate.responses?.length || 0}/${mainQuestions.length}</td>
        <td><span class="small muted">${formatDate(candidate.createdAt)}</span></td>
        <td>
          <div class="actions" style="margin: 0; gap: 6px;">
            <button data-copy-link="${escapeHtml(link)}">Copy link</button>
            <button data-open-applicant="${escapeHtml(candidate.id)}">Open</button>
            <button class="primary" data-review="${escapeHtml(candidate.id)}">Review</button>
          </div>
        </td>
      </tr>`;
  }).join("");

  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Applicant</th>
            <th>Course</th>
            <th>Status</th>
            <th>Responses</th>
            <th>Created</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function handleCreateSession(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const id = createId();
  const applicant = {
    id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "created",
    currentQuestion: 0,
    responses: [],
    details: Object.fromEntries(form.entries()),
    evaluation: defaultEvaluation()
  };
  const state = getState();
  state.applicants[id] = applicant;
  setState(state);
  toast("Applicant session created. Copy and share the interview link.");
  renderAdmin();
}

function defaultEvaluation() {
  return {
    grade: "",
    decision: "",
    scholarship: "",
    source: "",
    otherSource: "",
    comments: "",
    items: {},
    updatedAt: ""
  };
}

function buildApplicantLink(id) {
  const url = new URL(location.href);
  url.search = "";
  url.searchParams.set("mode", "applicant");
  url.searchParams.set("session", id);
  return url.toString();
}

async function copyApplicantLink(event) {
  const link = event.currentTarget.dataset.copyLink;
  try {
    await navigator.clipboard.writeText(link);
    toast("Interview link copied.");
  } catch {
    toast(link);
  }
}

function exportAllMetadata() {
  const state = getState();
  downloadJson(`strathmore-interview-metadata-${Date.now()}.json`, state);
}

async function resetDemoData() {
  const confirmed = confirm("This will remove prototype applicant metadata and local recordings stored in this browser. Continue?");
  if (!confirmed) return;
  localStorage.removeItem(STORAGE_KEY);
  try {
    await deleteDatabase();
  } catch {
    // Ignored because some browsers block deletion while tabs are open.
  }
  toast("Demo data reset.");
  renderAdmin();
}

function renderApplicant(sessionId = "") {
  const state = getState();
  const applicant = sessionId ? state.applicants[sessionId] : null;
  if (!applicant) {
    app.innerHTML = `
      <section class="card form-card">
        <p class="kicker">Applicant access</p>
        <h2>Enter your interview access code</h2>
        <p class="muted">Use the access code or link provided by admissions. For the prototype, the code looks like SU-2026-ABCDEFGH.</p>
        <form id="accessForm" class="form-grid">
          <div class="field full">
            <label for="accessCode">Access code</label>
            <input id="accessCode" required placeholder="SU-2026-ABCDEFGH" />
          </div>
          <div class="actions field full">
            <button class="primary" type="submit">Continue</button>
            <button type="button" id="backHome">Go home</button>
          </div>
        </form>
      </section>`;
    document.getElementById("accessForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const code = document.getElementById("accessCode").value.trim().toUpperCase();
      navigate("applicant", { session: code });
    });
    document.getElementById("backHome").addEventListener("click", () => navigate("home"));
    return;
  }

  if (applicant.status === "completed") {
    renderApplicantComplete(applicant);
    return;
  }

  if (applicant.status === "created") {
    renderApplicantWelcome(applicant);
    return;
  }

  renderQuestion(applicant);
}

function renderApplicantWelcome(applicant) {
  app.innerHTML = `
    <section class="grid-2">
      <div class="card form-card">
        <p class="kicker">Before you begin</p>
        <h2>Confirm your interview details</h2>
        <p class="muted">Please confirm that the admissions team entered your details correctly. You will get one practice question that is not saved, then the actual interview will begin.</p>
        <div class="hr"></div>
        ${renderDetailsList(applicant.details)}
        <div class="actions">
          <button class="primary" id="startPractice">Start practice question</button>
          <button id="reportIssue">Report an error</button>
        </div>
      </div>
      <div class="card form-card">
        <p class="kicker">Interview rules</p>
        <h2>Simple and fair.</h2>
        <div class="panel-stack">
          <div class="metric"><strong>Practice</strong><span>The practice recording is not stored.</span></div>
          <div class="metric"><strong>No back</strong><span>Once a real answer is saved, the next question opens and the previous question stays locked.</span></div>
          <div class="metric"><strong>Quiet space</strong><span>Use a stable connection, a quiet room, and clear audio.</span></div>
        </div>
      </div>
    </section>`;
  document.getElementById("startPractice").addEventListener("click", () => renderPractice(applicant));
  document.getElementById("reportIssue").addEventListener("click", () => toast("For production, this button can notify admissions. In this prototype, please contact the administrator directly."));
}

function renderDetailsList(details) {
  const items = [
    ["Full name", details.fullName],
    ["Course", details.course],
    ["Interview date", details.date],
    ["Email", details.email],
    ["Phone", details.phone],
    ["Children in family", details.childrenCount],
    ["Position in family", details.familyPosition]
  ];
  return `<div class="panel-stack">${items.map(([label, value]) => `
    <div class="check-row">
      <div><strong>${escapeHtml(label)}</strong><br><span class="muted small">${escapeHtml(value || "Not provided")}</span></div>
    </div>`).join("")}</div>`;
}

function renderPractice(applicant) {
  app.innerHTML = `
    <section class="card form-card question-card">
      <p class="kicker">Unsaved practice</p>
      <h2>${escapeHtml(trialQuestion.title)}</h2>
      <p class="question-text">${escapeHtml(trialQuestion.prompt)}</p>
      ${renderRecorderMarkup("trial")}
      <div class="actions">
        <button class="primary" id="startRealInterview">Start real interview</button>
        <button id="retryPractice">Try practice again</button>
      </div>
    </section>`;
  setupRecorder({ mode: "trial", maxSeconds: 45 });
  document.getElementById("startRealInterview").addEventListener("click", () => {
    updateApplicant(applicant.id, (current) => {
      current.status = "in_progress";
      current.currentQuestion = current.responses?.length || 0;
    });
    navigate("applicant", { session: applicant.id });
  });
  document.getElementById("retryPractice").addEventListener("click", () => renderPractice(applicant));
}

function renderQuestion(applicant) {
  const index = Math.min(applicant.currentQuestion || 0, mainQuestions.length);
  if (index >= mainQuestions.length) {
    updateApplicant(applicant.id, (current) => {
      current.status = "completed";
      current.currentQuestion = mainQuestions.length;
      current.completedAt = new Date().toISOString();
    });
    renderApplicant(applicant.id);
    return;
  }
  const question = mainQuestions[index];
  const percent = Math.round((index / mainQuestions.length) * 100);
  interviewLock = true;
  history.pushState(null, "", location.href);
  app.innerHTML = `
    <section class="card form-card question-card">
      <p class="kicker">Real interview, question ${index + 1} of ${mainQuestions.length}</p>
      <h2>${escapeHtml(question.title)}</h2>
      <div class="progress">
        <div class="progress-top"><span>Progress</span><span>${index}/${mainQuestions.length} answered</span></div>
        <div class="progress-track"><div class="progress-fill" style="width: ${percent}%;"></div></div>
      </div>
      <p class="question-text">${escapeHtml(question.prompt)}</p>
      <p class="muted">Linked review area: ${escapeHtml(question.formArea)}. Record your answer clearly, then save and continue. You cannot return to this question after saving.</p>
      ${renderRecorderMarkup("real")}
      <div class="actions">
        <button class="primary" id="saveAnswer" disabled>Save answer and continue</button>
        <button id="recordAgain" disabled>Record this answer again</button>
      </div>
    </section>`;
  const controller = setupRecorder({ mode: "real", maxSeconds: 120, onReady: () => {
    document.getElementById("saveAnswer").disabled = false;
    document.getElementById("recordAgain").disabled = false;
  }});
  document.getElementById("recordAgain").addEventListener("click", () => {
    controller.reset();
    document.getElementById("saveAnswer").disabled = true;
    document.getElementById("recordAgain").disabled = true;
  });
  document.getElementById("saveAnswer").addEventListener("click", async () => {
    const blob = controller.getBlob();
    if (!blob) {
      toast("Please record an answer first.");
      return;
    }
    const blobKey = `${applicant.id}_${question.id}_${Date.now()}`;
    await putRecording(blobKey, blob);
    updateApplicant(applicant.id, (current) => {
      current.responses ||= [];
      current.responses.push({
        questionId: question.id,
        title: question.title,
        prompt: question.prompt,
        formArea: question.formArea,
        blobKey,
        mimeType: blob.type || "video/webm",
        size: blob.size,
        durationSeconds: controller.getElapsedSeconds(),
        savedAt: new Date().toISOString()
      });
      current.currentQuestion = current.responses.length;
      current.status = current.currentQuestion >= mainQuestions.length ? "completed" : "in_progress";
      if (current.status === "completed") current.completedAt = new Date().toISOString();
    });
    interviewLock = false;
    toast("Answer saved.");
    renderApplicant(applicant.id);
  });
}

function renderApplicantComplete(applicant) {
  app.innerHTML = `
    <section class="card form-card">
      <p class="kicker">Submission complete</p>
      <h2>Thank you, ${escapeHtml(applicant.details.fullName)}.</h2>
      <p class="lead">Your interview has been completed in this prototype. Admissions staff can review your recorded answers from the administrator dashboard on this same browser.</p>
      <div class="grid-3" style="margin-top: 24px;">
        <div class="metric"><strong>${applicant.responses?.length || 0}</strong><span>Answers saved</span></div>
        <div class="metric"><strong>${mainQuestions.length}</strong><span>Total questions</span></div>
        <div class="metric"><strong>Done</strong><span>Status</span></div>
      </div>
      <div class="actions">
        <button class="primary" id="backHomeComplete">Finish</button>
      </div>
    </section>`;
  document.getElementById("backHomeComplete").addEventListener("click", () => navigate("home"));
}

function renderRecorderMarkup(mode) {
  return `
    <div class="recorder-grid" data-recorder="${mode}">
      <div class="video-frame">
        <video id="videoPreview" playsinline muted></video>
        <div class="video-placeholder" id="videoPlaceholder">
          <div>
            <h3>Camera preview</h3>
            <p>Click start recording. Your browser will ask for camera and microphone permission.</p>
          </div>
        </div>
      </div>
      <div class="recorder-panel">
        <div>
          <span class="record-dot" id="recordStatus">Ready</span>
          <div class="timer" id="recordTimer">00:00</div>
          <p class="muted small" id="recordHelper">Use a quiet room and keep your face visible. You may stop when done.</p>
        </div>
        <div class="actions">
          <button class="primary" id="startRecording">Start recording</button>
          <button id="stopRecording" disabled>Stop</button>
        </div>
      </div>
    </div>`;
}

function setupRecorder({ mode, maxSeconds = 120, onReady = () => {} }) {
  cleanupRecordingController();
  recordingController = createRecorderController({ maxSeconds, onReady });
  const startButton = document.getElementById("startRecording");
  const stopButton = document.getElementById("stopRecording");
  startButton.addEventListener("click", () => recordingController.start());
  stopButton.addEventListener("click", () => recordingController.stop());
  return recordingController;
}

function createRecorderController({ maxSeconds, onReady }) {
  const video = document.getElementById("videoPreview");
  const placeholder = document.getElementById("videoPlaceholder");
  const status = document.getElementById("recordStatus");
  const timer = document.getElementById("recordTimer");
  const helper = document.getElementById("recordHelper");
  const startButton = document.getElementById("startRecording");
  const stopButton = document.getElementById("stopRecording");

  let mediaRecorder = null;
  let stream = null;
  let chunks = [];
  let blob = null;
  let startedAt = 0;
  let interval = null;
  let elapsed = 0;

  function updateTimer() {
    elapsed = Math.round((Date.now() - startedAt) / 1000);
    timer.textContent = formatSeconds(elapsed);
    if (elapsed >= maxSeconds) stop();
  }

  async function start() {
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      toast("Your browser does not support video recording. Use a recent Chrome, Edge, Safari, or Firefox browser.");
      return;
    }
    try {
      reset(false);
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      placeholder.classList.add("hidden");
      const preferred = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ? "video/webm;codecs=vp9,opus" : "video/webm";
      mediaRecorder = new MediaRecorder(stream, { mimeType: preferred });
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      mediaRecorder.onstop = handleStop;
      chunks = [];
      mediaRecorder.start(250);
      startedAt = Date.now();
      interval = setInterval(updateTimer, 250);
      updateTimer();
      status.textContent = "Recording";
      status.classList.add("live");
      helper.textContent = `Maximum response time is ${Math.round(maxSeconds / 60)} minute(s).`;
      startButton.disabled = true;
      stopButton.disabled = false;
    } catch (error) {
      console.error(error);
      toast("Could not start camera or microphone. Check browser permissions and try again.");
    }
  }

  function stop() {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
  }

  function handleStop() {
    clearInterval(interval);
    interval = null;
    stopTracks();
    blob = new Blob(chunks, { type: chunks[0]?.type || "video/webm" });
    if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
    currentBlobUrl = URL.createObjectURL(blob);
    video.srcObject = null;
    video.src = currentBlobUrl;
    video.controls = true;
    video.muted = false;
    placeholder.classList.add("hidden");
    status.textContent = "Preview ready";
    status.classList.remove("live");
    helper.textContent = "Play your preview. If this is a real interview question, save it to continue.";
    startButton.disabled = false;
    stopButton.disabled = true;
    onReady(blob);
  }

  function stopTracks() {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      stream = null;
    }
  }

  function reset(clearPreview = true) {
    clearInterval(interval);
    interval = null;
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      mediaRecorder.stop();
    }
    stopTracks();
    chunks = [];
    blob = null;
    elapsed = 0;
    timer.textContent = "00:00";
    status.textContent = "Ready";
    status.classList.remove("live");
    helper.textContent = "Use a quiet room and keep your face visible. You may stop when done.";
    startButton.disabled = false;
    stopButton.disabled = true;
    if (clearPreview) {
      if (currentBlobUrl) URL.revokeObjectURL(currentBlobUrl);
      currentBlobUrl = null;
      video.pause();
      video.removeAttribute("src");
      video.srcObject = null;
      video.controls = false;
      placeholder.classList.remove("hidden");
    }
  }

  return {
    start,
    stop,
    reset,
    cleanup: reset,
    getBlob: () => blob,
    getElapsedSeconds: () => elapsed
  };
}

function cleanupRecordingController() {
  if (recordingController) {
    recordingController.cleanup();
    recordingController = null;
  }
  if (currentBlobUrl) {
    URL.revokeObjectURL(currentBlobUrl);
    currentBlobUrl = null;
  }
}

function formatSeconds(total) {
  const minutes = Math.floor(total / 60).toString().padStart(2, "0");
  const seconds = (total % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

async function renderReview(id) {
  cleanupRecordingController();
  interviewLock = false;
  const state = getState();
  const applicant = state.applicants[id];
  if (!applicant) {
    toast("Applicant not found.");
    renderAdmin();
    return;
  }
  app.innerHTML = `
    <section class="card form-card">
      <div class="section-head">
        <div>
          <p class="kicker">Reviewer panel</p>
          <h2>${escapeHtml(applicant.details.fullName)}</h2>
          <p class="muted">${escapeHtml(applicant.details.course || "Course not set")} • ${escapeHtml(applicant.id)}</p>
        </div>
        <div class="actions" style="margin: 0;">
          <button id="backToAdmin">Back to dashboard</button>
          <button class="primary" id="exportApplicant">Export applicant metadata</button>
        </div>
      </div>
      <div class="grid-3">
        <div class="metric"><strong>${applicant.responses?.length || 0}</strong><span>Recorded answers</span></div>
        <div class="metric"><strong>${applicant.evaluation?.grade || "-"}</strong><span>Overall grade</span></div>
        <div class="metric"><strong>${applicant.evaluation?.decision || "Pending"}</strong><span>Decision</span></div>
      </div>
    </section>
    <section class="grid-2" style="margin-top: 22px; align-items: start;">
      <div class="card form-card">
        <p class="kicker">Recorded answers</p>
        <h2>Listen and assess</h2>
        <div id="responses" class="recording-list"></div>
      </div>
      <div class="card form-card">
        <p class="kicker">Interview sheet scoring</p>
        <h2>Reviewer decision</h2>
        ${renderEvaluationForm(applicant)}
      </div>
    </section>`;
  document.getElementById("backToAdmin").addEventListener("click", () => renderAdmin());
  document.getElementById("exportApplicant").addEventListener("click", () => downloadJson(`applicant-${applicant.id}.json`, applicant));
  document.getElementById("evaluationForm").addEventListener("submit", (event) => handleEvaluationSubmit(event, applicant.id));
  await hydrateResponses(applicant);
}

async function hydrateResponses(applicant) {
  const container = document.getElementById("responses");
  if (!applicant.responses?.length) {
    container.innerHTML = `<div class="empty-state">No recordings have been submitted yet.</div>`;
    return;
  }
  container.innerHTML = applicant.responses.map((response, index) => `
    <article class="response-item" id="response-${escapeHtml(response.blobKey)}">
      <span class="status complete">Question ${index + 1}</span>
      <h3>${escapeHtml(response.title)}</h3>
      <p class="muted">${escapeHtml(response.prompt)}</p>
      <p class="small muted">Area: ${escapeHtml(response.formArea)} • Saved: ${formatDate(response.savedAt)} • Duration: ${formatSeconds(response.durationSeconds || 0)}</p>
      <div class="empty-state small">Loading recording...</div>
    </article>`).join("");

  for (const response of applicant.responses) {
    const target = document.getElementById(`response-${response.blobKey}`);
    try {
      const blob = await getRecording(response.blobKey);
      if (!blob) {
        target.querySelector(".empty-state").textContent = "Recording blob was not found in this browser.";
        continue;
      }
      const url = URL.createObjectURL(blob);
      target.querySelector(".empty-state").outerHTML = `
        <video controls src="${url}"></video>
        <div class="actions">
          <a class="button" href="${url}" download="${escapeHtml(applicant.id)}-${escapeHtml(response.questionId)}.webm">Download response</a>
        </div>`;
    } catch (error) {
      console.error(error);
      target.querySelector(".empty-state").textContent = "Could not load this recording.";
    }
  }
}

function renderEvaluationForm(applicant) {
  const evaluation = applicant.evaluation || defaultEvaluation();
  const itemValues = evaluation.items || {};
  const yesNo = (name, current) => `
    <div class="radio-row">
      <label class="radio-pill"><input type="radio" name="item_${name}" value="yes" ${current === "yes" ? "checked" : ""}> Yes</label>
      <label class="radio-pill"><input type="radio" name="item_${name}" value="no" ${current === "no" ? "checked" : ""}> No</label>
      <label class="radio-pill"><input type="radio" name="item_${name}" value="na" ${current === "na" ? "checked" : ""}> N/A</label>
    </div>`;

  return `
    <form id="evaluationForm" class="evaluation-grid">
      <div class="field">
        <label for="grade">Overall grade</label>
        <select id="grade" name="grade">
          ${["", "A, Very Good", "B, Good", "C, Average", "D, Reject"].map((option) => `<option ${evaluation.grade === option ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}
        </select>
      </div>
      ${evalGroups.map((group) => `
        <div>
          <h3>${escapeHtml(group.title)}</h3>
          <div class="evaluation-grid">
            ${group.items.map(([key, text]) => `
              <div class="check-row">
                <div><strong>${escapeHtml(text)}</strong></div>
                ${yesNo(key, itemValues[key])}
              </div>`).join("")}
          </div>
        </div>`).join("")}
      <div class="field">
        <label for="source">How applicant found out about the course</label>
        <select id="source" name="source">
          <option value="">Select source</option>
          ${sourceOptions.map((option) => `<option value="${escapeHtml(option)}" ${evaluation.source === option ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="otherSource">Other source details</label>
        <input id="otherSource" name="otherSource" value="${escapeHtml(evaluation.otherSource || "")}" />
      </div>
      <div class="field">
        <label for="decision">Provisional decision</label>
        <select id="decision" name="decision">
          ${["", "Admit if average entrance exam marks", "Admit if above average entrance exam marks", "Admit only if above average entrance exam marks", "Reject"].map((option) => `<option ${evaluation.decision === option ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="scholarship">For scholarship applicants</label>
        <select id="scholarship" name="scholarship">
          ${["", "Consider for full scholarship", "Consider for partial scholarship", "Do not consider for scholarship"].map((option) => `<option ${evaluation.scholarship === option ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label for="comments">Any other comments</label>
        <textarea id="comments" name="comments">${escapeHtml(evaluation.comments || "")}</textarea>
      </div>
      <div class="actions">
        <button class="primary" type="submit">Save review</button>
      </div>
    </form>`;
}

function handleEvaluationSubmit(event, applicantId) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const items = {};
  for (const [key, value] of form.entries()) {
    if (key.startsWith("item_")) items[key.replace("item_", "")] = value;
  }
  updateApplicant(applicantId, (applicant) => {
    applicant.evaluation = {
      grade: form.get("grade") || "",
      decision: form.get("decision") || "",
      scholarship: form.get("scholarship") || "",
      source: form.get("source") || "",
      otherSource: form.get("otherSource") || "",
      comments: form.get("comments") || "",
      items,
      updatedAt: new Date().toISOString()
    };
  });
  toast("Review saved.");
  renderReview(applicantId);
}

function downloadJson(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function toast(message) {
  const region = document.getElementById("toastRegion");
  const template = document.getElementById("toastTemplate");
  const node = template.content.firstElementChild.cloneNode(true);
  node.textContent = message;
  region.appendChild(node);
  setTimeout(() => {
    node.style.opacity = "0";
    node.style.transform = "translateY(8px)";
    setTimeout(() => node.remove(), 220);
  }, 3600);
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function putRecording(key, blob) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readwrite");
    tx.objectStore(DB_STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getRecording(key) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, "readonly");
    const request = tx.objectStore(DB_STORE).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function deleteDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}
