const APP_CONFIG = {
  appId: "fasting-log",
  projectLink: "",
  expiresAt: ""
};

const STORAGE_KEY = `pidas_micro_${APP_CONFIG.appId}_v1`;

const defaultState = () => ({
  targetHours: 16,
  fastingActive: false,
  fastStartIso: null,
  completedFasts: [],
  meals: [],
  waterMl: 0,
  supplementCount: 0
});

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function todayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatTime(isoOrDate) {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  return d.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function formatDuration(ms) {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(safe / 3600)).padStart(2, "0");
  const m = String(Math.floor((safe % 3600) / 60)).padStart(2, "0");
  const s = String(safe % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function currentElapsedMs() {
  if (!state.fastingActive || !state.fastStartIso) return 0;
  return Date.now() - new Date(state.fastStartIso).getTime();
}

function buildRefluxMarkdown() {
  const dateStr = todayKey();
  const elapsedMs = currentElapsedMs();
  const elapsedHours = (elapsedMs / 3600000).toFixed(1);
  const lines = [];

  if (APP_CONFIG.projectLink) {
    lines.push(APP_CONFIG.projectLink, "");
  }

  lines.push(`# 단식 및 식단 로그 (${dateStr})`, "");
  lines.push("## 단식 요약", "");
  lines.push(`- 목표 프로토콜: ${state.targetHours}시간`);
  lines.push(
    `- 현재 단식 상태: ${
      state.fastingActive
        ? `진행 중 (${formatTime(state.fastStartIso)} 시작 · ${elapsedHours}h 경과)`
        : "대기 중"
    }`
  );
  lines.push(`- 완료 단식 횟수: ${state.completedFasts.length}회`);
  lines.push(`- 수분 섭취: ${state.waterMl}ml / 영양제 체크: ${state.supplementCount}회`, "");

  lines.push("## 식단 및 섭취 로그", "");
  if (state.meals.length === 0) {
    lines.push("- 기록된 식단이 없습니다.");
  } else {
    lines.push("| 시각 | 구분 | 내용 | 단백질(g) | 칼로리(kcal) | 포만감 |");
    lines.push("| :--- | :--- | :--- | ---: | ---: | :---: |");
    for (const m of state.meals) {
      lines.push(
        `| ${m.time} | ${m.type} | ${m.menu.replace(/\|/g, "\\|")} | ${m.protein ?? "-"} | ${m.kcal ?? "-"} | ${m.fullness}/5 |`
      );
    }
  }

  return lines.join("\n");
}

function render() {
  const banner = document.getElementById("expiry-banner");
  if (APP_CONFIG.expiresAt && todayKey() > APP_CONFIG.expiresAt) {
    banner.textContent = `이 스포크 앱의 권장 운영 기간(${APP_CONFIG.expiresAt})이 지났습니다. 환류 후 정리를 권장합니다.`;
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }

  document.querySelectorAll("#preset-row .chip").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.hours) === state.targetHours);
  });

  const elapsed = currentElapsedMs();
  const targetMs = state.targetHours * 3600000;
  const pct = Math.min(100, Math.round((elapsed / targetMs) * 100));

  document.getElementById("fast-status").textContent = state.fastingActive ? "단식 진행 중" : "대기 중";
  document.getElementById("elapsed-clock").textContent = formatDuration(elapsed);
  document.getElementById("progress-meta").textContent = `목표 ${state.targetHours}시간 · ${pct}%`;
  document.getElementById("progress-bar").style.width = `${pct}%`;
  document.getElementById("btn-toggle-fast").textContent = state.fastingActive ? "단식 종료" : "단식 시작";
  document.getElementById("summary-stats").textContent =
    `수분 ${state.waterMl}ml · 영양제 ${state.supplementCount}회`;

  const listEl = document.getElementById("log-list");
  listEl.innerHTML = "";
  if (state.meals.length === 0) {
    const empty = document.createElement("li");
    empty.className = "log-item";
    empty.textContent = "아직 등록된 식단 항목이 없습니다.";
    listEl.appendChild(empty);
  } else {
    for (const item of state.meals) {
      const li = document.createElement("li");
      li.className = "log-item";
      const macros = [
        item.protein ? `단백질 ${item.protein}g` : null,
        item.kcal ? `${item.kcal}kcal` : null,
        `포만감 ${item.fullness}/5`
      ]
        .filter(Boolean)
        .join(" · ");
      li.innerHTML = `<div><strong>[${item.time}] ${item.type}</strong> — ${item.menu}<div class="meta">${macros}</div></div>`;
      listEl.appendChild(li);
    }
  }

  document.getElementById("md-preview").value = buildRefluxMarkdown();
}

async function exportMarkdown() {
  const md = buildRefluxMarkdown();
  const filename = `${todayKey()}_${APP_CONFIG.appId}.md`;
  const file = new File([md], filename, { type: "text/markdown;charset=utf-8" });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch {
      // 사용자 취소 또는 미지원 시 다운로드 폴백
    }
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

document.getElementById("preset-row").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-hours]");
  if (!btn) return;
  state.targetHours = Number(btn.dataset.hours);
  saveState();
});

document.getElementById("btn-toggle-fast").addEventListener("click", () => {
  if (!state.fastingActive) {
    state.fastingActive = true;
    state.fastStartIso = new Date().toISOString();
  } else {
    const endIso = new Date().toISOString();
    state.completedFasts.push({
      startIso: state.fastStartIso,
      endIso,
      targetHours: state.targetHours
    });
    state.fastingActive = false;
    state.fastStartIso = null;
  }
  saveState();
});

document.getElementById("btn-add-water").addEventListener("click", () => {
  state.waterMl += 250;
  saveState();
});

document.getElementById("btn-add-supp").addEventListener("click", () => {
  state.supplementCount += 1;
  saveState();
});

document.getElementById("meal-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const menuInput = document.getElementById("meal-menu");
  const menu = menuInput.value.trim();
  if (!menu) return;

  const proteinRaw = document.getElementById("meal-protein").value;
  const kcalRaw = document.getElementById("meal-kcal").value;

  state.meals.unshift({
    id: crypto.randomUUID(),
    time: formatTime(new Date()),
    type: document.getElementById("meal-type").value,
    menu,
    protein: proteinRaw ? Number(proteinRaw) : null,
    kcal: kcalRaw ? Number(kcalRaw) : null,
    fullness: Number(document.getElementById("meal-fullness").value)
  });

  menuInput.value = "";
  document.getElementById("meal-protein").value = "";
  document.getElementById("meal-kcal").value = "";
  saveState();
});

document.getElementById("btn-share-md").addEventListener("click", exportMarkdown);

document.getElementById("btn-copy-md").addEventListener("click", async () => {
  const md = buildRefluxMarkdown();
  await navigator.clipboard.writeText(md);
});

document.getElementById("btn-reset").addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  state = defaultState();
  render();
});

setInterval(() => {
  if (state.fastingActive) render();
}, 1000);

render();

if (
  "serviceWorker" in navigator &&
  (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // 로컬 file:// 또는 미지원 환경에서는 무시
    });
  });
}
