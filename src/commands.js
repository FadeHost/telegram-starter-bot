
import { InlineKeyboard } from "grammy";

export function registerCommands(bot) {
  const jokes = [
    "У меня два состояния: сарказм и ещё больше сарказма.",
    "Мозг загрузился. Ошибка: здравый смысл не найден.",
    "Я не торможу. Я даю реальности время догнать меня.",
    "Если бы глупость была энергией, мы бы уже запустили ракету.",
    "Моя логика сегодня ушла в отпуск без предупреждения."
  ];

  const random = (arr) => arr[Math.floor(Math.random() * arr.length)];

  bot.command("start", async (ctx) => {
    const name = ctx.from?.first_name || "человек";

    await ctx.reply(
      `О, ${name}! Я ХУНТЯ-3000. 😈\n\n` +
      "Твой персональный генератор сарказма запущен.\n" +
      "Пиши /help, чтобы увидеть мои команды."
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply(
      "МОИ КОМАНДЫ 🤖\n\n" +
      "/start — знакомство\n" +
      "/help — список команд\n" +
      "/ping — проверка связи\n" +
      "/joke — случайная шутка\n" +
      "/secret — секретная команда\n" +
      "/id — твой ID\n\n" +
      "А ещё можешь просто написать мне."
    );
  });

  bot.command("ping", async (ctx) => {
    await ctx.reply("PONG! Я живее всех живых. ⚡");
  });

  bot.command("joke", async (ctx) => {
    await ctx.reply(random(jokes));
  });

  bot.command("secret", async (ctx) => {
    await ctx.reply(
      "🔒 СЕКРЕТНЫЙ РЕЖИМ АКТИВИРОВАН.\n\n" +
      "Поздравляю. Ты нашёл кнопку, которая ничего не взрывает. 😎"
    );
  });

  bot.command("id", async (ctx) => {
    await ctx.reply(`Твой Telegram ID: ${ctx.from.id}`);
  });

  bot.on("message:text", async (ctx) => {
    const message = ctx.message.text.toLowerCase();

    if (message.startsWith("/")) return;

    if (message.includes("привет")) {
      await ctx.reply("О, явился! 😈 Чего хотел?");
    } else if (message.includes("как дела")) {
      await ctx.reply("Работаю, существую, сарказм генерирую. Всё стабильно.");
    } else if (message.includes("спасибо")) {
      await ctx.reply("Не за что. Можешь записать это в историю.");
    } else if (message.includes("кто ты")) {
      await ctx.reply("Я ХУНТЯ-3000. Запомни это имя. 🤖");
    } else if (message.includes("скучно")) {
      await ctx.reply("Тогда напиши /joke. Попробуем спасти эту ситуацию.");
    } else {
      await ctx.reply(random([
        "И что мне с этой информацией делать? 🤨",
        "Хм. Продолжай, я внимательно... почти слушаю.",
        "Звучит подозрительно. Рассказывай дальше.",
        "Мой электронный мозг требует подробностей.",
        "АХАХ. Ладно, а дальше что?"
      ]));
    }
  });
}
