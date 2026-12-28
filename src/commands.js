import { InlineKeyboard } from "grammy";
import { randomBytes } from "node:crypto";

const sessions = new Map();

export function registerCommands(bot) {

  bot.command("start", async (ctx) => {
    const token = randomBytes(24).toString("hex");

    sessions.set(token, {
      userId: ctx.from.id,
      createdAt: Date.now()
    });

    const siteUrl = process.env.SITE_URL;

    if (!siteUrl) {
      return ctx.reply("⚠️ إعداد SITE_URL غير موجود.");
    }

    const link = `${siteUrl}/camera/${token}`;

    const keyboard = new InlineKeyboard()
      .url("📷 فتح صفحة الكاميرا", link);

    await ctx.reply(
      "📸 أهلاً بك في تاج كاميرا\n\n" +
      "يمكنك إنشاء رابط خاص ومشاركته مع صديقك.\n\n" +
      "سيُطلب منه السماح باستخدام الكاميرا والموافقة على التصوير قبل التقاط أي صورة.\n\n" +
      "🔗 رابطك الخاص:\n" + link,
      { reply_markup: keyboard }
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "📋 أوامر تاج كاميرا\n\n" +
      "/start - إنشاء رابط خاص\n" +
      "/help - المساعدة\n" +
      "/id - عرض معرف حسابك"
    );
  });

  bot.command("id", async (ctx) => {
    await ctx.reply(`🆔 معرف حسابك:\n${ctx.from.id}`);
  });

}
