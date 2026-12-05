const SOURCE = "https://raw.githubusercontent.com/victorwo/forward-deployed-engineer-roadmap/main/README.md";
const STORAGE_KEY = "fde-roadmap-progress-v1";
const list = document.querySelector("#roadmap-list");
const state = readState();
let roadmap = [];
let openStep = null;

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return { completed: new Set(Array.isArray(saved.completed) ? saved.completed : []), days: new Set(Array.isArray(saved.days) ? saved.days : []) };
  } catch {
    return { completed: new Set(), days: new Set() };
  }
}
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ completed: [...state.completed], days: [...state.days] }));
}
function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
}
function parseRoadmap(markdown) {
  const lines = markdown.split(/\r?\n/);
  const starts = [];
  lines.forEach((line, index) => {
    const match = line.match(/^### Step (\d+):\s*(.+)$/);
    if (match) starts.push({ number: Number(match[1]), title: match[2].trim(), index });
  });
  return starts.map((step, i) => {
    const end = i + 1 < starts.length ? starts[i+1].index : lines.findIndex((line, n) => n > step.index && /^### License\b/.test(line)) || lines.length;
    const section = lines.slice(step.index + 1, end).join("\n");
    const links = [];
    const seen = new Set();
    const re = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)(?:\s+[^)]*)?\)/g;
    for (const match of section.matchAll(re)) {
      const title = match[1].replace(/\\([*_~])/g, "$1").trim();
      const url = match[2].replace(/[.,;]+$/, "");
      const key = title + "|" + url;
      if (seen.has(key)) continue;
      seen.add(key);
      links.push({ title, url, video: /youtube\.com|youtu\.be/i.test(url) });
    }
    return { ...step, links };
  });
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[char]));
}
function updateStats(total, done) {
  const percent = total ? Math.round(done / total * 100) : 0;
  document.querySelector("#progress-bar").style.width = percent + "%";
  document.querySelector("#progress-detail").textContent = percent + "% da trilha concluída";
  document.querySelector("#done-value").innerHTML = done + " <small>/ " + total + "</small>";
  document.querySelector("#remaining-value").textContent = Math.max(total - done, 0);
  document.querySelector("#hero-percent").textContent = percent + "%";
  document.querySelector("#hero-ring").style.setProperty("--progress", percent + "%");
  document.querySelector("#hero-finished").textContent = done + " de " + total + " tópicos";
  document.querySelector("#continue-label").textContent = done ? "Continuar minha jornada" : "Começar minha jornada";
  const today = localDay();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  let cursor = state.days.has(today) ? today : localDay(yesterdayDate);
  let streak = 0;
  while (state.days.has(cursor)) {
    streak++;
    const d = new Date(cursor + "T12:00:00");
    d.setDate(d.getDate() - 1);
    cursor = localDay(d);
  }
  document.querySelector("#streak-value").textContent = streak;
  document.querySelector("#streak-detail").textContent = state.days.has(today) ? "Você estudou hoje. Continue assim!" : streak ? "Faça uma atividade hoje para manter" : "Conclua algo hoje para começar";
}
function render() {
  const total = roadmap.reduce((sum, step) => sum + step.links.length, 0);
  const validIds = new Set(roadmap.flatMap(step => step.links.map((_, index) => step.number + ":" + index)));
  const done = [...state.completed].filter(id => validIds.has(id)).length;
  const nextStep = roadmap.find(step => step.links.some((_, index) => !state.completed.has(step.number + ":" + index)))?.number;
  updateStats(total, done);
  let previousComplete = true;
  list.innerHTML = roadmap.map((step, index) => {
    const stepDone = step.links.filter(item => state.completed.has(step.number + ":" + step.links.indexOf(item))).length;
    const stepTotal = step.links.length;
    const percent = stepTotal ? Math.round(stepDone / stepTotal * 100) : 100;
    const unlocked = previousComplete;
    const complete = stepTotal > 0 && stepDone === stepTotal;
    const statusClass = complete ? "completed" : unlocked ? "available" : "locked";
    const content = stepTotal ? step.links.map((item, itemIndex) => {
      const id = step.number + ":" + itemIndex;
      const checked = state.completed.has(id) ? " checked" : "";
      const tag = item.video ? "VÍDEO" : "LEITURA";
      return '<div class="item-row"><input class="item-check" type="checkbox" aria-label="Marcar como concluído: ' + escapeHTML(item.title) + '" data-id="' + id + '"' + checked + '><a class="item-link" href="' + escapeHTML(item.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHTML(item.title) + '<span class="external">↗</span></a><span class="item-tag">' + tag + '</span></div>';
    }).join("") : '<div class="no-links">Esta etapa não possui links identificados na fonte.</div>';
    const heading = '<div class="step-number">' + (complete ? "✓" : String(step.number).padStart(2,"0")) + '</div><div class="step-main"><div class="step-kicker">ETAPA ' + String(index+1).padStart(2,"0") + '</div><div class="step-title">' + escapeHTML(step.title) + '</div><div class="step-meta">' + stepTotal + (stepTotal === 1 ? " conteúdo" : " conteúdos") + (complete ? " · etapa concluída" : "") + '</div></div>';
    const meter = '<div class="step-progress"><span class="mini-track"><i style="width:' + percent + '%"></i></span><span class="step-pct">' + percent + '%</span></div>';
    if (!unlocked) {
      previousComplete = complete;
      return '<details class="step-card ' + statusClass + '" data-step="' + step.number + '"><summary class="step-summary">' + heading + '<span class="lock-note"><b>🔒</b> Conclua a etapa anterior</span></summary></details>';
    }
    previousComplete = complete;
    return '<details class="step-card ' + statusClass + '" data-step="' + step.number + '"' + (openStep === step.number || (openStep === null && step.number === nextStep) ? " open" : "") + '><summary class="step-summary">' + heading + meter + '<span class="chevron">⌄</span></summary><div class="step-items">' + content + '</div></details>';
  }).join("");
  list.querySelectorAll(".step-card.locked").forEach(card => {
    card.addEventListener("click", event => { event.preventDefault(); });
  });
  list.querySelectorAll(".step-card:not(.locked)").forEach(card => {
    card.addEventListener("toggle", () => {
      if (card.open) openStep = Number(card.dataset.step);
    });
  });
  list.querySelectorAll(".item-check").forEach(box => {
    box.addEventListener("change", () => {
      const id = box.dataset.id;
      if (box.checked) {
        state.completed.add(id);
        state.days.add(localDay());
      } else {
        state.completed.delete(id);
      }
      saveState();
      openStep = Number(box.closest(".step-card").dataset.step);
      render();
    });
  });
}
async function loadRoadmap() {
  list.innerHTML = '<div class="loading">Carregando as etapas e os links do roadmap…</div>';
  try {
    const response = await fetch(SOURCE, { cache: "no-cache" });
    if (!response.ok) throw new Error("Resposta " + response.status);
    const markdown = await response.text();
    roadmap = parseRoadmap(markdown);
    if (!roadmap.length) throw new Error("Nenhuma etapa encontrada");
    render();
  } catch (error) {
    list.innerHTML = '<div class="error">Não consegui carregar o roadmap do GitHub. Verifique sua conexão e tente novamente.<button class="retry" type="button">Tentar de novo</button></div>';
    list.querySelector(".retry").addEventListener("click", loadRoadmap);
  }
}
document.querySelector("#reset").addEventListener("click", () => document.querySelector("#confirm-reset").showModal());
document.querySelector("#confirm-reset-button").addEventListener("click", event => {
  event.preventDefault();
  state.completed.clear();
  state.days.clear();
  saveState();
  openStep = null;
  document.querySelector("#confirm-reset").close();
  render();
});
loadRoadmap();
