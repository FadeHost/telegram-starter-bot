import { InlineKeyboard } from "grammy";
import crypto from "node:crypto";

const sessions = new Map();

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    const token = crypto.randomBytes(24).toString("hex");
    sessions.set(token, ctx.from.id);

    const site = process.env.SITE_URL;

    if (!site) {
      return ctx.reply("إعداد رابط الموقع SITE_URL غير موجود.");
    }

    const link = `${site}/camera/${token}`;

    await ctx.reply(
      "رابطك الخاص جاهز:\n\n" +
      link +
      "\n\nلن تُلتقط أو تُرسل أي صورة إلا بعد موافقة صاحب الكاميرا."
    );
  });

  bot.command("help", (ctx) =>
    ctx.reply("أرسل /start لإنشاء رابطك الخاص.")
  );
}

export { sessions };
