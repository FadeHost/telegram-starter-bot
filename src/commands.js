// BLACKMAMBA Discovery Bot — custom grammY commands
// Keep TELEGRAM_BOT_TOKEN in FadeHost environment variables, never in this file.
import { InlineKeyboard } from "grammy"
import { readFile, writeFile } from "node:fs/promises"

const STORE = new URL("../blackmamba-data.json", import.meta.url)
const ADMIN_ID = Number(process.env.ADMIN_ID || 0)
const GENRES = ["Hip-Hop", "R&B", "Afrobeats", "Reggae", "Dancehall", "Pop", "Rock", "Country", "EDM / House", "Latin", "Jazz", "Old School", "Gospel", "Lo-fi / Chill"]
const sessions = new Map()
let data = { rooms: [], communities: [], sharing: false }
let ready

const owner = (ctx) => ADMIN_ID > 0 && Number(ctx.from?.id) === ADMIN_ID
const menu = () => new InlineKeyboard()
  .text("🔎 Community search", "search").row()
  .text("📂 Destinations", "rooms").text("✍️ Compose", "compose").row()
  .text(`📣 Sharing ${data.sharing ? "ON" : "OFF"}`, "sharing")
  .text("📻 Radio genres", "radio").row()
  .text("ℹ️ Help", "help")

async function load() {
  try { data = { ...data, ...JSON.parse(await readFile(STORE, "utf8")) } } catch {}
}
async function save() {
  await writeFile(STORE, JSON.stringify(data, null, 2), "utf8")
}
function webUrl(value) {
  try {
    const u = new URL(value)
    return ["http:", "https:"].includes(u.protocol) ? u.href : null
  } catch { return null }
}

export function registerCommands(bot) {
  ready = load().catch((e) => console.error("[BLACKMAMBA] load:", e))

  bot.command("start", async (ctx) => {
    await ready
    await ctx.reply("🐍👑 BLACKMAMBA DISCOVERY\n\nSearch saved public community listings, manage destinations where this bot is authorized, prepare announcements, or browse music genres.", { reply_markup: menu() })
  })
  bot.command("help", (ctx) => ctx.reply(
    "/start — open menu\n/search keyword — search saved public listings\n/registerroom own|posting|channel — register this group/channel (run inside it)\n/rooms — list destinations\n/addcommunity keyword | title | https://t.me/link — add a listing (owner only)\n/compose — prepare an announcement (owner only)\n/cancel — cancel\n/id — show your Telegram user ID\n\nThis bot cannot search all Telegram globally or silently add people. It only posts to registered rooms where it has permission."
  ))
  bot.command("id", (ctx) => ctx.reply(`Your Telegram user ID: ${ctx.from?.id ?? "unknown"}\nChat ID: ${ctx.chat.id}`))

  bot.command("registerroom", async (ctx) => {
    await ready
    if (!["group", "supergroup", "channel"].includes(ctx.chat.type)) return ctx.reply("Run /registerroom inside the group or channel.")
    const category = ({ own: "Own group", posting: "Allows posting", channel: "Own channel" })[(ctx.match || "").trim().toLowerCase()]
    if (!category) return ctx.reply("Use /registerroom own, /registerroom posting, or /registerroom channel.")
    try {
      const me = await ctx.api.getMe()
      const [human, botMember] = await Promise.all([
        ctx.api.getChatMember(ctx.chat.id, ctx.from.id),
        ctx.api.getChatMember(ctx.chat.id, me.id),
      ])
      if (!["creator", "administrator"].includes(human.status)) return ctx.reply("Only a room administrator can register it.")
      if (!["creator", "administrator"].includes(botMember.status)) return ctx.reply("Make BLACKMAMBA an administrator with permission to post, then try again.")
      const room = { id: String(ctx.chat.id), title: ctx.chat.title || "Telegram channel", category }
      data.rooms = data.rooms.filter((r) => r.id !== room.id)
      data.rooms.push(room)
      await save()
      await ctx.reply(`✅ Registered ${room.title} — ${category}`)
    } catch (e) {
      console.error("[BLACKMAMBA] registration:", e)
      await ctx.reply("Couldn't verify permissions. Check bot administrator access and try again.")
    }
  })
  bot.command("rooms", async (ctx) => {
    await ready
    await ctx.reply(data.rooms.length ? data.rooms.map((r, i) => `${i + 1}. ${r.title} — ${r.category}`).join("\n") : "No destinations registered yet.")
  })
  bot.command("addcommunity", async (ctx) => {
    await ready
    if (!owner(ctx)) return ctx.reply("Owner only.")
    const p = (ctx.match || "").split("|").map((x) => x.trim())
    const url = p.length === 3 ? webUrl(p[2]) : null
    if (!p[0] || !p[1] || !url) return ctx.reply("Format: /addcommunity keyword | title | https://t.me/publiclink")
    data.communities.push({ keyword: p[0].toLowerCase(), title: p[1], url })
    await save()
    await ctx.reply("✅ Public listing saved.")
  })
  bot.command("search", async (ctx) => {
    await ready
    const q = (ctx.match || "").trim().toLowerCase()
    if (!q) return ctx.reply("Example: /search gaming")
    const found = data.communities.filter((c) => `${c.keyword} ${c.title}`.toLowerCase().includes(q)).slice(0, 10)
    await ctx.reply(found.length
      ? "🔎 Saved public listings:\n\n" + found.map((c, i) => `${i + 1}. ${c.title}\n${c.url}`).join("\n\n")
      : "No saved listing matched. Add public listings with /addcommunity. This is not a global Telegram directory.",
      { disable_web_page_preview: true })
  })
  bot.command("compose", async (ctx) => {
    await ready
    if (!owner(ctx)) return ctx.reply("Owner only. Set ADMIN_ID in FadeHost first.")
    if (!data.rooms.length) return ctx.reply("Register an authorized destination first.")
    sessions.set(ctx.from.id, { step: "message", selected: [] })
    await ctx.reply("Send the announcement text or link. Nothing will be posted until you preview and confirm.")
  })
  bot.command("cancel", (ctx) => {
    sessions.delete(ctx.from.id)
    return ctx.reply("Cancelled.")
  })

  bot.callbackQuery("search", async (ctx) => { await ctx.answerCallbackQuery(); await ctx.reply("Use /search keyword to search saved public listings.") })
  bot.callbackQuery("rooms", async (ctx) => {
    await ready; await ctx.answerCallbackQuery()
    await ctx.reply(data.rooms.length ? data.rooms.map((r) => `${r.title} — ${r.category}`).join("\n") : "No destinations yet. Register one inside an authorized group/channel.")
  })
  bot.callbackQuery("compose", async (ctx) => { await ctx.answerCallbackQuery(); await ctx.reply("Use /compose to prepare an announcement.") })
  bot.callbackQuery("sharing", async (ctx) => {
    await ctx.answerCallbackQuery()
    if (!owner(ctx)) return ctx.reply("Only the configured owner can change sharing.")
    await ready; data.sharing = !data.sharing; await save()
    await ctx.reply(`Sharing is now ${data.sharing ? "ON" : "OFF"}.`, { reply_markup: menu() })
  })
  bot.callbackQuery("radio", async (ctx) => {
    await ctx.answerCallbackQuery()
    const kb = new InlineKeyboard()
    for (const g of GENRES) kb.text(g, `genre:${g}`).row()
    await ctx.reply("Choose a genre. This opens a music search externally; Telegram bots cannot play continuous background audio inside a chat.", { reply_markup: kb })
  })
  bot.callbackQuery("help", async (ctx) => { await ctx.answerCallbackQuery(); await ctx.reply("Use /help for commands. Search uses saved public listings; publishing is limited to authorized destinations.") })
  bot.callbackQuery(/^genre:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery()
    const url = `https://music.youtube.com/search?q=${encodeURIComponent(ctx.match[1] + " music mix")}`
    await ctx.reply(`📻 ${ctx.match[1]}\n${url}`, { disable_web_page_preview: true })
  })

  bot.on("message:text", async (ctx) => {
    if (ctx.message.text.startsWith("/")) return
    await ready
    const s = sessions.get(ctx.from.id)
    if (!s || s.step !== "message" || !owner(ctx)) return
    s.text = ctx.message.text.slice(0, 3500); s.step = "select"
    const kb = new InlineKeyboard()
    for (const r of data.rooms) kb.text(`${r.title.slice(0, 18)} ☐`, `dest:${r.id}`).row()
    kb.text("Cancel", "postcancel")
    await ctx.reply("Select destinations, then press Preview:", { reply_markup: kb })
  })
  bot.callbackQuery(/^dest:(-?\d+)$/, async (ctx) => {
    await ctx.answerCallbackQuery()
    const s = sessions.get(ctx.from.id)
    if (!s || s.step !== "select" || !owner(ctx)) return
    const id = ctx.match[1]
    s.selected = s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id]
    const kb = new InlineKeyboard()
    for (const r of data.rooms) kb.text(`${r.title.slice(0, 18)} ${s.selected.includes(r.id) ? "☑" : "☐"}`, `dest:${r.id}`).row()
    kb.text("Preview", "postpreview").text("Cancel", "postcancel")
    await ctx.editMessageReplyMarkup({ reply_markup: kb })
  })
  bot.callbackQuery("postpreview", async (ctx) => {
    await ctx.answerCallbackQuery()
    const s = sessions.get(ctx.from.id)
    if (!s || s.step !== "select" || !owner(ctx)) return
    if (!s.selected.length) return ctx.reply("Select at least one destination.")
    s.step = "confirm"
    const names = data.rooms.filter((r) => s.selected.includes(r.id)).map((r) => r.title)
    await ctx.reply(`Preview:\n\n${s.text}\n\nDestinations: ${names.join(", ")}`, {
      reply_markup: new InlineKeyboard().text("Publish", "postpublish").text("Cancel", "postcancel")
    })
  })
  bot.callbackQuery("postpublish", async (ctx) => {
    await ctx.answerCallbackQuery()
    const s = sessions.get(ctx.from.id)
    if (!s || s.step !== "confirm" || !owner(ctx)) return
    await ready
    if (!data.sharing) return ctx.reply("Sharing is OFF. Turn it ON from the menu before publishing.")
    let sent = 0
    for (const r of data.rooms.filter((x) => s.selected.includes(x.id))) {
      try { await ctx.api.sendMessage(r.id, s.text); sent++ }
      catch (e) { console.error(`[BLACKMAMBA] post failed for ${r.id}:`, e) }
    }
    sessions.delete(ctx.from.id)
    await ctx.reply(`Published to ${sent} of ${s.selected.length} selected destinations.`)
  })
  bot.callbackQuery("postcancel", async (ctx) => {
    sessions.delete(ctx.from.id)
    await ctx.answerCallbackQuery({ text: "Cancelled" })
    await ctx.reply("Announcement cancelled.")
  })
}
