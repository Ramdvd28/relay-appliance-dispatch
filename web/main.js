const $ = (s) => document.querySelector(s);
const safe = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const hour = (h) => String(h).padStart(2, "0") + ":00";
let board,
  id = 1,
  tab = -1,
  busy = false,
  retry = null;
const tone = (v) =>
  v.human
    ? "warn"
    : ["Confirmed", "Filled", "Rescheduled"].includes(v.status)
      ? "ok"
      : "";
const tag = (v) => `<span class="tag ${tone(v)}">${safe(v.status)}</span>`;
const tech = (v) => board.technicians.find((t) => t.id === v.technician);
const active = (v) => (v.id === id ? "active" : "");
const selected = () => board.visits.find((v) => v.id === id);
let crew = 1;
const narrow = matchMedia("(max-width:730px)");
$("#crew").onchange = (e) => {
  crew = Number(e.target.value);
  id = board.visits.find((v) => v.technician === crew)?.id || id;
  draw();
};
narrow.onchange = () => {
  if (board) draw();
};

const paths = {
  search: "M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0",
  refresh: "M20 9a8 8 0 1 0 0 6 M20 4v5h-5",
  pin: "M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0 M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0",
  Washer: "M4 2h16v20H4zM4 7h16M7 4.5h2 M16 14.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  Fridge: "M5 2h14v19H5zM5 10h14M8 6v1m0 6v3",
  "Air conditioner": "M2 4h20v10H2zM5 11h14M6 17l-1 3m7-3v4m6-4 1 3",
  Microwave: "M2 5h20v14H2z M5 8h10v8H5z M18.5 9v1m0 3v1",
  Dishwasher: "M4 2h16v20H4zM4 8h16M7 5h1m3 0h1M7 12l2 6m2-6 2 6m2-6 2 6",
  call: "M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q-1 3-7 1Q3 17 2 6q0-3 2-3z",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  schedule: "M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2",
  visits: "M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1",
  wait: "M9 3h6M12 3v3M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 10v4l3-2M18 8l2-2",
  inbox: "M2 13l4-9h12l4 9v7H2zM2 13h6l1 3h6l1-3h6",
  history: "M3 5v5h5M3 10a9 9 0 1 1 1 7M12 7v5l3 2",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  back: "M20 12H4m6-6-6 6 6 6",
};
const icon = (k) =>
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const portrait = (
  n,
) => `<svg class="portrait" viewBox="0 0 40 40" aria-hidden="true">
<rect width="40" height="40" fill="${["", "#f2c48e", "#b6c8fd", "#aad7be"][n]}"/>
<path d="M8 40q-1-13 11-13t14 13" fill="${["", "#22564a", "#96402e", "#2c4453"][n]}"/>
<path fill="#282924" d="${n === 2 ? "M9 30Q6 5 19 5T31 30Z" : "M11 19Q7 4 19 5Q31 4 29 19Z"}"/>
<path fill="${n === 3 ? "#b67146" : "#df9866"}" d="M12 14q9-1 12-5l4 5v6q0 6-5 7v3l-3 3-4-3v-4q-5-2-4-12"/>
<path fill="#272b24" d="M15 17h2v2h-2zm8 0h2v2h-2z${n === 1 ? "M12 20q8 9 16 0-1 8-8 8t-8-8" : ""}"/>
<path stroke="#4b2921" fill="none" d="M18 22q2 2 4 0${n === 3 ? "M13 16h6v4h-6zm6 1h2m0-1h6v4h-6z" : ""}"/>
</svg>`;
$("#find").innerHTML = icon("search") + "<kbd>/</kbd>";
$("#refresh").innerHTML = icon("refresh");
const pages = ["Schedule", "Visits", "Waiting list", "Human review"];
const groups = () => [
  board.visits.filter((v) => !v.priority),
  board.visits.filter((v) => v.priority),
  board.visits.filter((v) => v.human),
];
function draw() {
  const scheduled = board.visits.filter((v) => v.day === board.day);
  $("main").hidden = false;
  const day = new Date(board.day + "T12:00");
  $("#date").innerHTML = icon("pin") + "Bengaluru <i></i> Tomorrow";
  $("h1").textContent =
    tab < 0
      ? day.toLocaleDateString("en-GB", {
          weekday: "long",
          day: "numeric",
          month: "long",
        })
      : pages[tab + 1];
  $("#mode").textContent = "Simulation";
  $("#mode").title = board.model;
  $("#capacity").innerHTML =
    tab < 0
      ? `<b>${scheduled.length} visits</b> · ${12 - scheduled.length} open slots<div class="meter">${Array.from({ length: 12 }, (_, i) => '<i class="' + (i < scheduled.length ? "used" : "") + '"></i>').join("")}</div>`
      : "";
  $("nav").innerHTML = pages
    .map(
      (n, i) =>
        `<button data-tab="${i - 1}" aria-pressed="${tab === i - 1}">${icon(["schedule", "visits", "wait", "inbox"][i])}${n}${i ? "<span>" + groups()[i - 1].length + "</span>" : ""}</button>`,
    )
    .join("");
  $("#calendar").hidden = tab !== -1;
  $("#list").hidden = tab === -1;
  $("#crew").innerHTML = board.technicians
    .map(
      (t) =>
        `<option value="${t.id}" ${crew === t.id ? "selected" : ""}>${safe(t.name)}</option>`,
    )
    .join("");
  const visible = board.technicians.filter(
    (t) => !narrow.matches || t.id === crew,
  );
  let grid = '<div class="time">IST</div>';
  for (const t of visible)
    grid += `<div class="tech">${portrait(t.id)}${safe(t.name)}<small>${scheduled.filter((v) => v.technician === t.id).length}/4</small></div>`;
  for (const h of [9, 11, 14, 16]) {
    if (h === 14)
      grid += '<div class="break">13:00 – 14:00 &nbsp; / &nbsp; Break</div>';
    grid += `<div class="time">${hour(h)}<small>${hour(h + 2)}</small></div>`;
    for (const t of visible) {
      const v = scheduled.find((v) => v.slot === h && v.technician === t.id);
      grid +=
        '<div class="cell">' +
        (v
          ? `<button data-id="${v.id}" class="job tech${t.id} ${tone(v)} ${active(v)}" aria-pressed="${id === v.id}"><span class="row">${icon(v.appliance)}${safe(v.appliance)}</span><b>${safe(v.name)}</b><small>${safe(v.area)}</small>${tag(v)}</button>`
          : '<div class="empty">Available</div>') +
        "</div>";
    }
  }
  $("#grid").innerHTML = grid;
  if (tab >= 0) queue();
  panel();
}
function queue() {
  const q = $("#search").value.toLowerCase().trim();
  $("#queue").innerHTML =
    groups()
      [tab].filter((v) =>
        [v.name, v.area, v.appliance, v.status, tech(v)?.name]
          .join(" ")
          .toLowerCase()
          .includes(q),
      )
      .map(
        (v) =>
          `<button class="entry ${active(v)}" data-id="${v.id}">${icon(v.appliance)}<span>${safe(v.name)}<small>${safe(v.appliance)} · ${safe(v.area)}</small></span><small>${safe(tab === 2 ? v.reason : v.slot ? hour(v.slot) + " · " + tech(v).name : v.priority ? "Standby #" + v.priority : v.status)}</small>${v.priority ? (v.authorized ? "Preapproved" : "Needs approval") : tag(v)}</button>`,
      )
      .join("") ||
    '<p class="empty">' +
      (q ? "No matching visits" : "Queue is clear") +
      "</p>";
}
$("#search").oninput = queue;
function changeTab(n) {
  tab = n;
  $("#search").value = "";
  document.body.classList.remove("inspecting");
  draw();
}
function find() {
  changeTab(0);
  $("#search").focus();
}
document.addEventListener("keydown", (e) => {
  if (!board || busy || e.target.matches("textarea,input,select")) return;
  if (e.key === "/") {
    e.preventDefault();
    find();
  }
  if (e.key === "Escape") document.body.classList.remove("inspecting");
});
function panel() {
  const v = selected(),
    history = board.calls.filter((c) => c.request.visit === id);
  const eligible = v.day === board.day && !v.human && !v.opted_out;
  $("#panel").innerHTML =
    `<button id="back">${icon("back")} Back to ${pages[tab + 1]}</button><div class="art"></div><div class="block intro"><div class="row"><span class="label">Visit #${String(id).padStart(3, "0")}</span><span class="grow"></span>${tag(v)}</div>
 <h2>${safe(v.name)}</h2><p>${safe(v.appliance)} · ${safe(v.area)}</p>
 ${v.slot ? hour(v.slot) + " – " + hour(v.slot + 2) + "  /  " + safe(tech(v).name) : ""}
 ${!eligible || v.version ? "<p>" + safe(v.reason) + "</p>" : ""}
 ${v.human && v.slot ? '<b class="warn">Window held · Do not dispatch</b>' : ""}
 ${v.opted_out ? "<p>Calls suppressed</p>" : ""}
 ${history[0]?.status === "No answer" ? "<p>Original window retained. No new confirmation.</p>" : ""}</div>
 ${
   eligible
     ? `<form class="block"><h3>${icon("call")} Call simulator</h3><p>Press 1 to confirm tomorrow’s visit, 2 to cancel, 3 to reschedule.</p>
 <div class="keys">${["Confirm", "Cancel", "Reschedule"].map((s, i) => `<button type="button" data-key="${i + 1}"><b>${i + 1}</b>${s}</button>`).join("")}</div>
 <div id="extra" class="row"><input id="key" maxlength="1" aria-label="DTMF key" value="1" required><small>DTMF key</small><span class="grow"></span><button type="button" data-key="none">No answer</button></div>
 <div id="reply"><label for="text">Customer reply · English / हिन्दी</label>
 <p>What’s wrong? Which landmark is nearby? What time works?</p>
 <textarea id="text" maxlength="800" placeholder="Washer leaks, Metro gate, 09:00"></textarea>
 <small>${board.model === "offline" ? "Use problem, landmark, time or ask a question." : "Synthetic examples only."}</small></div>
 <button class="primary">Run simulation</button></form>`
     : ""
 }
 <div class="block" id="history"><h3>${icon("history")} Call history · ${history.length}</h3>
 ${
   history
     .map(
       (
         c,
         i,
       ) => `<details ${i ? "" : "open"}><summary>${tag(c)} · Key ${safe(c.request.key)}</summary>
 <p>${safe(c.path.join(" → "))} · ${safe(c.source || "rules")}</p>${safe(c.request.text)}
 ${c.transcript ? "<details><summary>Transcript</summary>" + c.transcript.map((line) => "<p>" + safe(line) + "</p>").join("") + "</details>" : ""}
 <p>${safe(c.reason)}</p>${safe(c.answer || "")} ${c.citation ? "[" + safe(c.citation) + "]" : ""}
 ${c.details ? "<pre>" + safe(JSON.stringify(c.details, null, 2)) + "</pre>" : ""}</details>`,
     )
     .join("") || "<p>No simulated responses yet.</p>"
 }</div>`;
  $("#panel").insertAdjacentHTML(
    "beforeend",
    "<footer>Simulation only · " + safe(board.model) + "</footer>",
  );
  if (eligible) {
    $("#key").oninput = () => choose($("#key").value);
    choose("1");
    $("form").onsubmit = submit;
  }
}
function choose(k) {
  $("#key").value = k;
  $("#key").maxLength = k === "none" ? 4 : 1;
  for (const b of document.querySelectorAll("[data-key]"))
    b.setAttribute("aria-pressed", b.dataset.key === k);
  $("#reply").hidden = !["1", "2", "3"].includes(k);
  $("#reply p").textContent =
    k === "2"
      ? "Leave blank to cancel. Any extra reply holds the window for review."
      : "What’s wrong? Which landmark is nearby? What time works?";
  $("#text").placeholder =
    k === "2" ? "Optional clarification" : "Washer leaks, Metro gate, 09:00";
  $(".primary").innerHTML =
    (k === "none" ? "Record no answer" : "Run simulation") + icon("arrow");
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || busy) return;
  const d = b.dataset;
  if (d.id) {
    id = Number(d.id);
    crew = selected().technician || crew;
    draw();
    document.body.classList.add("inspecting");
    $("#panel").scrollTop = 0;
    $("#panel").focus({ preventScroll: true });
  }
  if (d.tab) {
    changeTab(Number(d.tab));
    $('[data-tab="' + tab + '"]').focus();
  }
  if (d.key) choose(d.key);
  if (b.id === "refresh") load();
  if (b.id === "find") find();
  if (b.id === "back") {
    document.body.classList.remove("inspecting");
    document
      .querySelector(".active[data-id]:not([hidden])")
      ?.focus({ preventScroll: true });
  }
});
async function submit(e) {
  e.preventDefault();
  if (busy) return;
  const data = {
    visit: id,
    version: selected().version,
    key: $("#key").value,
    text: $("#reply").hidden ? "" : $("#text").value,
  };
  const signature = JSON.stringify(data);
  if (retry?.signature !== signature)
    retry = { signature, event: crypto.randomUUID() };
  await load({ ...data, event: retry.event });
}
async function load(data) {
  busy = true;
  $("main").inert = true;
  $("#note").textContent = data ? "Saving response…" : "Refreshing…";
  try {
    if (data) {
      const res = await fetch("/api/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw Error();
    }
    const res = await fetch("/api/board");
    if (!res.ok) throw Error();
    board = await res.json();
    retry = null;
    draw();
    $("#note").textContent = !board.synced
      ? "MongoDB sync pending. Refresh to retry."
      : board.visits.some((v) => v.day && v.day !== board.day)
        ? "Seed date expired. Reset the demo."
        : "";
    if (data) $("#history").scrollIntoView({ block: "nearest" });
  } catch {
    $("#note").textContent =
      "Unable to verify the board. Refresh before continuing.";
  } finally {
    busy = false;
    $("main").inert = false;
  }
}
load();
