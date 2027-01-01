import { InlineKeyboard } from "grammy";

const circles = [];

export function registerCommands(bot) {
  const keyboard = new InlineKeyboard()
    .text("🎲 Случайный кружок", "random_circle");

  bot.command("start", async (ctx) => {
    await ctx.reply(
      "🎲 Добро пожаловать в Random Circles!\n\nЗдесь можно смотреть случайные кружки и делиться своими.\n\nОтправь мне кружок, чтобы добавить его в коллекцию!",
      { reply_markup: keyboard }
    );
  });

  bot.callbackQuery("random_circle", async (ctx) => {
    await ctx.answerCallbackQuery();

    if (circles.length === 0) {
      return ctx.reply("Пока кружков нет. Будь первым, кто отправит свой!");
    }

    const random = circles[
      Math.floor(Math.random() * circles.length)
    ];

    await ctx.replyWithVideoNote(random);
  });

  bot.on("message:video_note", async (ctx) => {
    const id = ctx.message.video_note.file_id;

    if (!circles.includes(id)) {
      circles.push(id);
    }

    await ctx.reply("✅ Кружок добавлен! Спасибо!");
  });

  bot.command("help", async (ctx) => {
    await ctx.reply("Отправь кружок или нажми 🎲 Случайный кружок.");
  });
}
