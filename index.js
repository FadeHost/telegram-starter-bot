
const { Telegraf } = require('telegraf');

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

const MSK_OFFSET = 3 * 60 * 60 * 1000;
const NEW_YEAR = Date.UTC(2027, 0, 1) - MSK_OFFSET;

const jobs = new Map();

function getCountdown() {
  const remaining = Math.max(0, NEW_YEAR - Date.now());

  const days = Math.floor(remaining / 86400000);
  const hours = Math.floor((remaining % 86400000) / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);

  if (remaining === 0) {
    return '🎄 С НОВЫМ 2027 ГОДОМ! 🎉\n\n✨ Счастливого Нового года! ✨';
  }

  return `🎄 ДО НОВОГО 2027 ГОДА 🎄

📅 Дней: ${days}
🕒 Часов: ${String(hours).padStart(2, '0')}
⏳ Минут: ${String(minutes).padStart(2, '0')}
⏱ Секунд: ${String(seconds).padStart(2, '0')}

✨ СКОРО ПРАЗДНИК! ✨
🇷🇺 Московское время (МСК)`;
}

bot.start(async (ctx) => {
  const chatId = ctx.chat.id;

  if (jobs.has(chatId)) {
    clearInterval(jobs.get(chatId).timer);
  }

  const message = await ctx.reply('🎄 Запускаю обратный отсчёт...');

  const timer = setInterval(async () => {
    try {
      await ctx.telegram.editMessageText(
        chatId,
        message.message_id,
        undefined,
        getCountdown()
      );
    } catch (error) {
      if (!String(error).includes('message is not modified')) {
        console.error(error);
      }
    }
  }, 1000);

  jobs.set(chatId, { timer, messageId: message.message_id });

  await ctx.telegram.editMessageText(
    chatId,
    message.message_id,
    undefined,
    getCountdown()
  );
});

bot.command('stop', async (ctx) => {
  const job = jobs.get(ctx.chat.id);

  if (job) {
    clearInterval(job.timer);
    jobs.delete(ctx.chat.id);
  }

  await ctx.reply('⏹ Отсчёт остановлен.');
});

bot.launch();
console.log('Новогодний таймер запущен!');
