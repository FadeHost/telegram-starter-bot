
export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    await ctx.reply(
      `Assalomu alaykum! 🎬 KinoMax botiga xush kelibsiz!\n\nKino kodini yuboring.\nMasalan: 101`
    );
  });

  bot.command("help", async (ctx) => {
    await ctx.reply("🎬 Kino kodini yuboring. Yordam uchun adminga murojaat qiling.");
  });

  bot.on("message:text", async (ctx) => {
    const kod = ctx.message.text.trim();

    if (kod === "101") {
      await ctx.reply("🎬 101 kodi topildi! Hozircha kino ulanmagan.");
    } else {
      await ctx.reply("❌ Bunday kod topilmadi. Kodni tekshirib qayta yuboring.");
    }
  });
}
