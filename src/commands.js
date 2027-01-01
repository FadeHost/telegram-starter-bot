
import { InlineKeyboard } from "grammy"
import { readFile, writeFile } from "node:fs/promises"

const OWNER_ID = 6671018354
const CHANNEL = "@vextormoneyhub"
const CHANNEL_LINK = "https://t.me/vextormoneyhub"
const DATA_FILE = "./vextor_release.json"

let release = null
const awaitingUpload = new Set()

async function loadRelease() {
  try {
    release = JSON.parse(await readFile(DATA_FILE, "utf8"))
  } catch {
    release = null
  }
}

async function saveRelease(data) {
  release = data
  await writeFile(DATA_FILE, JSON.stringify(data, null, 2))
}

async function isMember(ctx) {
  if (ctx.from?.id === OWNER_ID) return true

  try {
    const member = await ctx.api.getChatMember(CHANNEL, ctx.from.id)
    return ["creator", "administrator", "member"].includes(member.status) ||
      (member.status === "restricted" && member.is_member)
  } catch {
    return false
  }
}

export function registerCommands(bot) {
  loadRelease().catch(console.error)

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "Welcome to VEXTOR PRBOT Download Bot!\n\nJoin our official channel and use /download to get the latest release.",
      {
        reply_markup: new InlineKeyboard()
          .url("Join Official Channel", CHANNEL_LINK)
          .row()
          .text("Download Latest Release", "download")
      }
    )
  })

  bot.command("help", (ctx) =>
    ctx.reply(
      "VEXTOR PRBOT DOWNLOAD BOT\n\n" +
      "/start - Start the bot\n" +
      "/download - Get the latest release\n" +
      "/setapk - Admin upload command\n" +
      "/status - Check uploaded release\n" +
      "/help - Show help\n\n" +
      "The admin can upload APK files, ZIP files or download links."
    )
  )

  bot.command("setapk", async (ctx) => {
    if (ctx.from.id !== OWNER_ID) {
      return ctx.reply("This command is only available to the bot administrator.")
    }

    awaitingUpload.add(ctx.from.id)

    await ctx.reply(
      "UPLOAD NEW RELEASE\n\nPlease send the APK file, ZIP file, or paste a direct HTTPS download link.\n\nSend /cancel to cancel."
    )
  })

  bot.command("cancel", async (ctx) => {
    awaitingUpload.delete(ctx.from.id)
    await ctx.reply("Upload cancelled.")
  })

  bot.command("status", async (ctx) => {
    if (ctx.from.id !== OWNER_ID) {
      return ctx.reply("Admin only.")
    }

    await ctx.reply(
      release
        ? `Latest release available.\nType: ${release.type}\nName: ${release.name}`
        : "No release uploaded yet."
    )
  })

  bot.command("download", async (ctx) => {
    if (!(await isMember(ctx))) {
      return ctx.reply(
        "Please join our official Telegram channel before downloading.",
        {
          reply_markup: new InlineKeyboard()
            .url("Join Channel", CHANNEL_LINK)
        }
      )
    }

    if (!release) {
      return ctx.reply("No release uploaded yet. Please check back later.")
    }

    if (release.type === "link") {
      return ctx.reply(`Your VEXTOR PRBOT download:\n${release.url}`)
    }

    return ctx.replyWithDocument(release.file_id, {
      caption: `VEXTOR PRBOT download\n${release.name}`
    })
  })

  bot.callbackQuery("download", async (ctx) => {
    await ctx.answerCallbackQuery()
    await ctx.reply("Please use /download to get the latest release.")
  })

  bot.on("message:document", async (ctx) => {
    if (ctx.from.id !== OWNER_ID || !awaitingUpload.has(ctx.from.id)) {
      return
    }

    const doc = ctx.message.document
    const name = (doc.file_name || "").toLowerCase()

    if (!name.endsWith(".apk") && !name.endsWith(".zip")) {
      return ctx.reply("Unsupported file. Please send an APK or ZIP file.")
    }

    await saveRelease({
      type: name.endsWith(".apk") ? "APK" : "ZIP",
      name: doc.file_name || "VEXTOR release",
      file_id: doc.file_id
    })

    awaitingUpload.delete(ctx.from.id)

    await ctx.reply(`SUCCESS! Your ${name.endsWith(".apk") ? "APK" : "ZIP"} has been saved as the latest release.`)
  })

  bot.on("message:text", async (ctx) => {
    if (ctx.from.id !== OWNER_ID || !awaitingUpload.has(ctx.from.id)) {
      return
    }

    const url = ctx.message.text.trim()

    if (!/^https:\/\/\S+$/i.test(url)) {
      return ctx.reply("Please send a valid HTTPS download link, an APK, or a ZIP file.")
    }

    await saveRelease({
      type: "link",
      name: "External download link",
      url
    })

    awaitingUpload.delete(ctx.from.id)

    await ctx.reply("SUCCESS! Your download link has been saved as the latest release.")
  })
}
