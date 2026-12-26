import { InputFile } from "grammy"
import youtubedl from "youtube-dl-exec"
import fs from "node:fs"
import path from "node:path"

export function registerCommands(bot) {
  bot.command("start", (ctx) =>
    ctx.reply("سلام! لینک یوتیوب رو بفرست تا ویدیو رو دانلود کنم.")
  )

  bot.command("help", (ctx) =>
    ctx.reply("لینک ویدیوی یوتیوب رو ارسال کن.")
  )

  bot.on("message:text", async (ctx) => {
    const url = ctx.message.text.trim()

    if (!/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(url)) {
      return ctx.reply("لطفاً لینک معتبر یوتیوب بفرست.")
    }

    const file = path.join("/tmp", `kia-${ctx.from.id}-${Date.now()}.mp4`)

    await ctx.reply("در حال دانلود ویدیو، لطفاً صبر کن...")

    try {
      await youtubedl(url, {
        output: file,
        format: "best[ext=mp4]/best",
        noPlaylist: true,
      })

      await ctx.replyWithVideo(new InputFile(file))
    } catch (error) {
      console.error(error)
      await ctx.reply("دانلود ناموفق بود. لطفاً لینک دیگری امتحان کن.")
    } finally {
      if (fs.existsSync(file)) fs.unlinkSync(file)
    }
  })
}
