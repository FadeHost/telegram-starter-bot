
import { InlineKeyboard } from "grammy";

const users = new Map();

const ADMIN_ID = 7215686418;

function getUser(id) {
  if (!users.has(id)) {
    users.set(id, {
      balance: 0,
      daily: false,
      freeWithdraw: false,
      referrals: 0,
      vip: false,
    });
  }
  return users.get(id);
}

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    const user = getUser(ctx.from.id);

    const keyboard = new InlineKeyboard()
      .text("💰 محفظتي", "wallet")
      .text("🎁 مكافأة يومية", "daily")
      .row()
      .text("🎮 الألعاب", "games")
      .text("👥 دعوة الأصدقاء", "invite")
      .row()
      .text("💸 طلب سحب", "withdraw")
      .text("⭐ VIP", "vip");

    await ctx.reply(
      `أهلاً بيك في MaksabPro ❤️\nرصيدك: ${user.balance} نقطة`,
      { reply_markup: keyboard }
    );
  });

  bot.callbackQuery("wallet", async (ctx) => {
    const user = getUser(ctx.from.id);
    await ctx.answerCallbackQuery();
    await ctx.reply(`💰 محفظتك\nرصيدك: ${user.balance} نقطة`);
  });

  bot.callbackQuery("daily", async (ctx) => {
    const user = getUser(ctx.from.id);
    await ctx.answerCallbackQuery();

    if (user.daily) {
      return ctx.reply("استلمت مكافأة النهارده بالفعل ❤️");
    }

    user.balance += 10;
    user.daily = true;
    await ctx.reply("🎁 مبروك! كسبت 10 نقاط.");
  });

  bot.callbackQuery("games", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply("🎮 لعبة خمن الرقم!\nاختار رقم من 1 إلى 5:");

    const keyboard = new InlineKeyboard()
      .text("1", "guess_1")
      .text("2", "guess_2")
      .text("3", "guess_3")
      .row()
      .text("4", "guess_4")
      .text("5", "guess_5");

    await ctx.reply("اختار رقم:", { reply_markup: keyboard });
  });

  for (let i = 1; i <= 5; i++) {
    bot.callbackQuery(`guess_${i}`, async (ctx) => {
      const user = getUser(ctx.from.id);
      const answer = Math.floor(Math.random() * 5) + 1;
      await ctx.answerCallbackQuery();

      if (i === answer) {
        user.balance += 5;
        await ctx.reply("🎉 كسبت 5 نقاط!");
      } else {
        await ctx.reply(`حظ أوفر! الرقم الصحيح كان ${answer}`);
      }
    });
  }

  bot.callbackQuery("invite", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      `👥 رابط دعوتك:\nhttps://t.me/${ctx.me.username}?start=${ctx.from.id}`
    );
  });

  bot.callbackQuery("withdraw", async (ctx) => {
    await ctx.answerCallbackQuery();
    const user = getUser(ctx.from.id);

    if (user.balance < 200) {
      return ctx.reply("❌ تحتاج 200 نقطة على الأقل لطلب السحب.");
    }

    await ctx.reply(
      "اكتب المبلغ بالجنيه ورقم المحفظة الإلكترونية في رسالة واحدة."
    );
  });

  bot.callbackQuery("vip", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.reply(
      "⭐ عضوية VIP اختيارية\nالسعر: 200 جنيه\nللاستفسار تواصل مع الإدارة."
    );
  });

  bot.on("message:text", async (ctx) => {
    const user = getUser(ctx.from.id);
    if (ctx.message.text.startsWith("/")) return;
    await ctx.reply("استخدم أزرار القائمة الرئيسية ❤️");
  });

  bot.command("admin", async (ctx) => {
    if (ctx.from.id !== ADMIN_ID) return;
    await ctx.reply("لوحة تحكم الإدارة 👑");
  });
}
