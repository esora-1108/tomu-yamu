"use strict";
const D = window.TOMU_DATA;
const $ = (id) => document.getElementById(id);
const clamp = (v) => Math.max(0, Math.min(100, v));
const SAVE_KEY = "tomu-yamu-save-v1";
const loadJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let S = null; // {month, phase:0=event,1=weekend, stats, order:[eventIdx], wi}
const freshState = () => ({
  month: 0, phase: 0,
  stats: { m: 40, p: 50, h: 70, t: 50 },
  order: shuffle(D.events.map((_, i) => i)).slice(0, 12),
  wi: Math.floor(Math.random() * D.weekends.length),
});

function show(id) {
  for (const s of ["screen-title", "screen-game", "screen-end"]) $(s).hidden = s !== id;
  $("hud").hidden = id !== "screen-game";
}
function statRows(stats) {
  return D.stats.map((s) => `<div class="stat">${s.name}<b>${stats[s.key]}</b>
    <div class="bar"><i style="width:${stats[s.key]}%;background:${s.color}"></i></div></div>`).join("");
}
function renderHud() {
  $("monthLabel").innerHTML = `${D.months[S.month]}<small>${S.month + 1} / 12ヶ月目${S.phase ? "・週末" : ""}</small>`;
  $("stats").innerHTML = statRows(S.stats);
  $("heroImg").src = S.stats.h <= 35 ? "assets/images/hero-tired.webp" : "assets/images/hero.webp";
}
function currentEvent() {
  return S.phase === 0 ? D.events[S.order[S.month]] : D.weekends[(S.wi + S.month) % D.weekends.length];
}
function renderEvent() {
  renderHud();
  const ev = currentEvent();
  $("who").textContent = ev.who;
  $("evTitle").textContent = ev.title;
  $("evText").textContent = ev.text;
  $("result").hidden = true;
  $("choices").innerHTML = "";
  ev.choices.forEach((ch, i) => {
    const b = document.createElement("button");
    b.className = "choice";
    b.innerHTML = `${ch.label}<small>${ch.hint}</small>`;
    b.onclick = () => choose(i);
    $("choices").appendChild(b);
  });
  window.scrollTo(0, 0);
}
function choose(i) {
  const ch = currentEvent().choices[i];
  const chips = [];
  for (const s of D.stats) {
    const d = ch.fx[s.key] || 0;
    if (!d) continue;
    S.stats[s.key] = clamp(S.stats[s.key] + d);
    chips.push(`<span class="chip ${d > 0 ? "up" : "down"}">${s.name} ${d > 0 ? "+" : ""}${d}</span>`);
  }
  $("choices").innerHTML = "";
  $("resultText").textContent = ch.result;
  $("delta").innerHTML = chips.join("") || `<span class="chip">変化なし</span>`;
  $("result").hidden = false;
  renderHud();
  saveJSON(SAVE_KEY, S);
  window.scrollTo(0, document.body.scrollHeight);
}
function next() {
  if (S.stats.h <= 0 || S.stats.t <= 0 || S.stats.p <= 0) return finish(true);
  if (S.phase === 0) { S.phase = 1; }
  else { S.phase = 0; S.month++; if (S.month >= 12) return finish(false); }
  saveJSON(SAVE_KEY, S);
  renderEvent();
}
function pickEnding(early) {
  const { m, p, h, t } = S.stats;
  const byId = (id) => D.endings.find((e) => e.id === id);
  if (h <= 15) return byId("yamu");
  if (early && t <= 0) return byId("kodoku");
  if (m >= 85 && p >= 75 && t < 45) return byId("kodoku");
  if (m >= 85) return byId("fugo");
  if (t >= 85 && h >= 45) return byId("riso");
  if (p >= 82 && t >= 60) return byId("eiyu");
  if (h >= 72 && t >= 58) return byId("enman");
  return byId("normal");
}
function titleOf(stats) {
  const top = D.stats.reduce((a, s) => (stats[s.key] > stats[a.key] ? s : a), D.stats[0]);
  return { m: "富む君", p: "出世街道の君", h: "健康第一の君", t: "慕われる君" }[top.key];
}
let lastShareText = "";
function finish(early) {
  localStorage.removeItem(SAVE_KEY);
  const end = pickEnding(early);
  show("screen-end");
  $("endImg").src = end.id === "yamu" || S.stats.h <= 35 ? "assets/images/hero-tired.webp" : "assets/images/hero.webp";
  $("endTitle").textContent = end.title;
  $("endText").textContent = end.text;
  $("endStats").innerHTML = `<p style="margin:0 0 10px">称号：<b>${titleOf(S.stats)}</b>（${Math.min(S.month + 1, 12)}ヶ月目で決着）</p>` + statRows(S.stats);
  lastShareText = `『社畜中間管理職 富む病む君』診断結果：${end.title}／称号「${titleOf(S.stats)}」 資産${S.stats.m} 評価${S.stats.p} 健康${S.stats.h} 信頼${S.stats.t}`;
  window.scrollTo(0, 0);
}
async function share() {
  if (navigator.share) { try { await navigator.share({ title: "富む病む君", text: lastShareText }); return; } catch {} }
  try { await navigator.clipboard.writeText(lastShareText); $("btn-share").textContent = "コピーしました！"; }
  catch { $("btn-share").textContent = lastShareText; }
}
function start(state) {
  S = state;
  saveJSON(SAVE_KEY, S);
  show("screen-game");
  renderEvent();
}
$("btn-start").onclick = () => start(freshState());
$("btn-retry").onclick = () => start(freshState());
$("btn-next").onclick = next;
$("btn-share").onclick = share;
const saved = loadJSON(SAVE_KEY);
if (saved && saved.stats && saved.month < 12) {
  $("btn-continue").hidden = false;
  $("btn-continue").onclick = () => start(saved);
}
show("screen-title");
