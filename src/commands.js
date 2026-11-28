import { InlineKeyboard } from "grammy";

const animEmoji = (fallback, emojiId = "") => {
  if (emojiId) {
    return `<tg-emoji emoji-id="${emojiId}">${fallback}</tg-emoji>`;
  }
  return fallback;
};

const buildInfoMessage = (userName) => `
${animEmoji("✨")} <b>USER INFOR</b> ${animEmoji("✨")}
• ${animEmoji("🌟")} <b>Name:</b> ZeusS
• ${animEmoji("📌")} <b>Quê Quán:</b> HA NOI
• ${animEmoji("🏠")} <b>Địa Chỉ Cụ Thể:</b> Thành phố HÀ NỘI

${animEmoji("📢")} <b>HỆ THỐNG KÊNH CHÍNH THỨC</b> ${animEmoji("👇")}
<i>Chào <b>${userName}</b>! Bấm nút bên dưới để truy cập kênh:</i>

${animEmoji("⚡️")} <b>Admin:</b> @cskhzeuss9
`.trim();

const buildChannelKeyboard = () =>
  new InlineKeyboard()
    .url("🎁 Share Tool Free", "https://t.me/sharedofreejoyboy")
    .row()
    .url("💬 Kênh Chat", "https://t.me/hethongjoyboy36")
    .url("📣 Kênh Thông Báo", "https://t.me/kenhthongbao36");

export function registerCommands(bot) {
  bot.command(["start", "info"], async (ctx) => {
    const userName = ctx.from?.first_name ?? "there";

    await ctx.reply(buildInfoMessage(userName), {
      parse_mode: "HTML",
      reply_markup: buildChannelKeyboard(),
    });
  });

  bot.command("help", (ctx) =>
    ctx.reply(
      [
        "Commands:",
        "/start - Xem thông tin & hệ thống kênh",
        "/info - Xem lại bảng thông tin ZeusS",
        "/help - Danh sách lệnh",
        "/ping - Kiểm tra phản hồi bot",
        "/id - Xem Chat ID",
      ].join("\n")
    )
  );

  bot.command("ping", (ctx) => ctx.reply("pong 🏓"));

  bot.command("id", (ctx) => ctx.reply(`Chat id: ${ctx.chat.id}`));
}
