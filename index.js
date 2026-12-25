const TOKEN = process.env.BOT_TOKEN || "ВСТАВТЕ_ТОКЕН"; 
const OWNER_ID = 0; // сюди число з команди /myid 
const SLOTS = ["09:00", "11:00", "13:00", "15:00", "17:00"]; 
const DAYS_AHEAD = 30; 
const FILE = "bookings.json"; 
const SERVICES = { 
"1": ["Манікюр без покриття", 300], 
"2": ["Манікюр на свої нігті з укріпленням", 550], 
"3": ["Корекція", 650], 
"4": ["Нарощення до третьої довжини", 750], 
}; 
const API = "https://api.telegram.org/bot" + TOKEN + "/"; 
let fs; 
async function api(method, p) { 
try { 
const r = await fetch(API + method, { 
method: "POST", 
headers: { "Content-Type": "application/json" }, 
body: JSON.stringify(p), 
}); 
return await r.json(); 
} catch (e) { 
console.log("error", e.message); 
return {}; 
} 
} 
function load() { 
try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) { 
return []; } 
} 
function save(d) { fs.writeFileSync(FILE, JSON.stringify(d)); } 
function now() { 
return new Date(new Date().toLocaleString("en-US", { timeZone: 
1 / 5
"Europe/Kyiv" })); 
} 
function pad(n) { return String(n).padStart(2, "0"); } 
function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" 
+ pad(d.getDate()); } 
function freeSlots(date) { 
const busy = load().filter(b => b.date === date).map(b => b.time); 
return SLOTS.filter(s => !busy.includes(s) && new Date(date + "T" + s + 
":00") > now()); 
} 
function send(chat, text, buttons) { 
const p = { chat_id: chat, text }; 
if (buttons) p.reply_markup = { inline_keyboard: buttons }; 
return api("sendMessage", p); 
} 
function edit(chat, mid, text, buttons) { 
const p = { chat_id: chat, message_id: mid, text }; 
if (buttons) p.reply_markup = { inline_keyboard: buttons }; 
return api("editMessageText", p); 
} 
function servicesMenu() { 
return Object.entries(SERVICES).map(([k, [name, price]]) => 
[{ text: name + ", " + price + " грн", callback_data: "s:" + k }]); 
} 
function datesMenu(sid, page) { 
const days = []; 
for (let i = 0; i < DAYS_AHEAD; i++) { 
const d = now(); 
d.setDate(d.getDate() + i); 
days.push(d); 
} 
const chunk = days.slice(page * 8, page * 8 + 8); 
const rows = []; 
let row = []; 
for (const d of chunk) { 
row.push({ text: pad(d.getDate()) + "." + pad(d.getMonth() + 1), 
callback_data: "d:" + sid + ":" + iso(d) }); 
if (row.length === 4) { rows.push(row); row = []; } 
} 
if (row.length) rows.push(row); 
const nav = []; 
if (page > 0) nav.push({ text: "← раніше", callback_data: "p:" + sid + ":" 
2 / 5
+ (page - 1) }); 
if ((page + 1) * 8 < days.length) nav.push({ text: "пізніше →", 
callback_data: "p:" + sid + ":" + (page + 1) }); 
if (nav.length) rows.push(nav); 
rows.push([{ text: "Назад до послуг", callback_data: "home" }]); 
return rows; 
} 
async function onMessage(m) { 
const chat = m.chat.id; 
const text = m.text || ""; 
if (text.startsWith("/myid")) { 
await send(chat, "Ваш номер: " + chat); 
} else if (text.startsWith("/list") && chat === OWNER_ID) { 
const today = iso(now()); 
const items = load().filter(b => b.date >= today) 
.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); 
if (!items.length) await send(chat, "Записів поки немає."); 
for (const b of items) { 
await send(chat, b.date + " " + b.time + ", " + b.name + ", " + 
b.service, 
[[{ text: "Скасувати", callback_data: "x:" + b.id }]]); 
} 
} else { 
await send(chat, "Вітаю! Оберіть послугу:", servicesMenu()); 
} 
} 
async function onButton(q) { 
const chat = q.message.chat.id; 
const mid = q.message.message_id; 
await api("answerCallbackQuery", { callback_query_id: q.id }); 
const parts = q.data.split(":"); 
const kind = parts[0]; 
if (kind === "home") { 
await edit(chat, mid, "Оберіть послугу:", servicesMenu()); 
} else if (kind === "s") { 
await edit(chat, mid, "Оберіть дату:", datesMenu(parts[1], 0)); 
} else if (kind === "p") { 
await edit(chat, mid, "Оберіть дату:", datesMenu(parts[1], 
Number(parts[2]))); 
} else if (kind === "d") { 
const sid = parts[1], date = parts[2]; 
const slots = freeSlots(date); 
if (!slots.length) { 
await edit(chat, mid, "На цей день вільних місць немає. Оберіть іншу 
3 / 5
дату:", datesMenu(sid, 0)); 
return; 
} 
const rows = slots.map(s => [{ text: s, callback_data: "t:" + sid + ":" + 
date + ":" + s.replace(":", "") }]); 
rows.push([{ text: "Назад", callback_data: "s:" + sid }]); 
await edit(chat, mid, "Вільний час на " + date + ":", rows); 
} else if (kind === "t") { 
const sid = parts[1], date = parts[2], t = parts[3]; 
const slot = t.slice(0, 2) + ":" + t.slice(2); 
if (!freeSlots(date).includes(slot)) { 
await edit(chat, mid, "Цей час щойно зайняли. Оберіть інший:", 
datesMenu(sid, 0)); 
return; 
} 
const [name, price] = SERVICES[sid]; 
const u = q.from; 
let full = ((u.first_name || "") + " " + (u.last_name || "")).trim(); 
if (u.username) full += " @" + u.username; 
const all = load(); 
const bid = Date.now(); 
all.push({ id: bid, user: chat, name: full, service: name, date, time: 
slot }); 
save(all); 
await edit(chat, mid, "Ви записані: " + name + ", " + date + " о " + slot 
+ ". До зустрічі!"); 
if (OWNER_ID) { 
await send(OWNER_ID, 
"Новий запис: " + full + "\n" + name + ", " + price + " грн\n" + date 
+ " о " + slot, 
[[{ text: "Скасувати", callback_data: "x:" + bid }]]); 
} 
} else if (kind === "x" && chat === OWNER_ID) { 
const all = load(); 
const found = all.find(b => String(b.id) === parts[1]); 
save(all.filter(b => String(b.id) !== parts[1])); 
await edit(chat, mid, "Запис скасовано."); 
if (found) { 
await send(found.user, "Ваш запис на " + found.date + " о " + 
found.time + 
" скасовано. Напишіть /start, щоб обрати інший час."); 
} 
} 
} 
4 / 5
const reminded = new Set(); 
async function reminders() { 
for (const b of load()) { 
const left = new Date(b.date + "T" + b.time + ":00") - now(); 
if (left > 0 && left <= 24 * 3600 * 1000 && !reminded.has(b.id)) { 
reminded.add(b.id); 
await send(b.user, "Нагадування: завтра о " + b.time + " у вас запис (" 
+ b.service + ")."); 
} 
} 
} 
async function main() { 
fs = (await import("node:fs")).default; 
let offset = 0; 
console.log("bot started"); 
while (true) { 
const r = await api("getUpdates", { offset, timeout: 50 }); 
for (const u of r.result || []) { 
offset = u.update_id + 1; 
try { 
if (u.message) await onMessage(u.message); 
else if (u.callback_query) await onButton(u.callback_query); 
} catch (e) { console.log("error", e.message); } 
} 
await reminders(); 
if (!r.ok) await new Promise(res => setTimeout(res, 3000)); 
} 
} 
main();
