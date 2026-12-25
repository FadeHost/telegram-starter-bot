// Youconst conversations = new Map();

export function registerCommands(bot) {
  bot.command("start", (ctx) => {
    ctx.reply("مرحباً! أنا مساعدك الذكي 🤖 اسألني أي سؤال.");
  });

  bot.command("help", (ctx) => {
    ctx.reply("أرسل لي أي سؤال وسأحاول الإجابة عنه.");
  });

  bot.on("message:text", async (ctx) => {
    const message = ctx.message.text;

    if (message.startsWith("/")) return;

    await ctx.replyWithChatAction("typing");

    try {
      const id = ctx.from.id;
      const history = conversations.get(id) || [];

      history.push({
        role: "user",
        content: message
      });

      const response = await fetch(
        "https://api.openai.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              {
                role: "system",
                content: "أنت مساعد ذكي مثل ChatGPT. أجب باللغة التي يستخدمها المستخدم."
              },
              ...history.slice(-10)
            ]
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || "API error");
      }

      const answer = data.choices[0].message.content;

      history.push({
        role: "assistant",
        content: answer
      });

      conversations.set(id, history.slice(-10));

      await ctx.reply(answer);

    } catch (error) {
      console.error(error);
      await ctx.reply("حدث خطأ، حاول مرة أخرى لاحقاً.");
    }
  });
}r 
