
import { InlineKeyboard } from "grammy";

const sessions = new Map();

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    await ctx.reply(
      `Привет, ${ctx.from?.first_name ?? "друг"}! 👋 Я ИИ-помощник. Задай мне любой вопрос.`,
      {
        reply_markup: new InlineKeyboard().text("Проверить бота", "ping")
      }
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply("Просто напиши мне сообщение, и я отвечу с помощью ИИ.");
  });

  bot.command("ping", async (ctx) => {
    await ctx.reply("Я работаю! 🤖");
  });

  bot.command("id", async (ctx) => {
    await ctx.reply(`Твой ID: ${ctx.from?.id}`);
  });

  bot.callbackQuery("ping", async (ctx) => {
    await ctx.answerCallbackQuery({ text: "Бот работает!" });
  });

  bot.on("message:text", async (ctx) => {
    const text = ctx.message.text;

    if (text.startsWith("/")) return;

    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      await ctx.reply("Ошибка: не найден OPENAI_API_KEY.");
      return;
    }

    await ctx.replyWithChatAction("typing");

    try {
      const chatId = ctx.chat.id;
      const previousId = sessions.get(chatId);

      const response = await fetch(
        "https://api.openai.com/v1/responses",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: "gpt-4.1-mini",
            instructions: "Ты дружелюбный ИИ-помощник. Отвечай понятно, естественно и на языке пользователя.",
            input: text,
            ...(previousId ? { previous_response_id: previousId } : {})
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error("OpenAI error:", data);
        await ctx.reply("Не удалось получить ответ от ИИ. Проверь API-ключ и баланс API.");
        return;
      }

      const answer = (data.output || [])
        .flatMap(item => item.content || [])
        .filter(item => item.type === "output_text")
        .map(item => item.text)
        .join("\n");

      if (!answer) {
        await ctx.reply("ИИ не вернул ответ. Попробуй ещё раз.");
        return;
      }

      if (data.id) sessions.set(chatId, data.id);

      for (let i = 0; i < answer.length; i += 4000) {
        await ctx.reply(answer.slice(i, i + 4000));
      }

    } catch (error) {
      console.error("Bot error:", error);
      await ctx.reply("Произошла ошибка. Попробуй ещё раз.");
    }
  });
}
