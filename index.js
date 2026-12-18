import { Bot, InlineKeyboard } from "grammy";

const TOKEN =
  process.env.TELEGRAM_BOT_TOKEN ||
  process.env.BOT_TOKEN ||
  "8926719176:AAFlVNwE7Hr1Lj-9suEmegs2vcUqgC5ES_A";

const LESSON_URL = "https://youtu.be/YM9yU4sAwK0?si=ppFftLKOpbvzT1vk";

const LESSON_TEXT = [
  "⚡️ ДОСТУП К УРОКУ ТОЛЬКО 48 ЧАСОВ",
  "",
  "«Как с нуля выйти на монетизацию на зарубежном ютубе»",
  "",
  `👉 СМОТРЕТЬ УРОК (${LESSON_URL})`,
  "",
  "🤯 в этом уроке ты получишь концентрат опыта:",
  "",
  "—С чего начать на ютубе",
  "",
  "— Как выбрать нишу",
  "",
  "— как подключить монетизацию",
  "",
  "⚡️ этот урок — твоя точка входа в зарубежный ютуб",
  "",
  "но помни: урок открыт только на 48 часов, потом доступ закроется навсегда.",
  "",
  "изучай 👇",
].join("\n");

const bot = new Bot(TOKEN);

bot.command("start", async (ctx) => {
  const keyboard = new InlineKeyboard().url("👉 СМОТРЕТЬ УРОК", LESSON_URL);
  await ctx.reply(LESSON_TEXT, { reply_markup: keyboard });
});

bot.catch((err) => {
  console.error("Bot error:", err);
});

bot.start();

