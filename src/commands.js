
import { InlineKeyboard } from "grammy"

const ADMIN_ID = 5719128240
const sessions = new Map()

const menu = new InlineKeyboard()
  .text("🎁 Teste gratuito", "flow:test")
  .row()
  .text("🔑 Ativação", "flow:activation")

const productMenu = new InlineKeyboard()
  .text("Drive Médico", "product:drive_medico")

export function registerCommands(bot) {
  bot.command("start", async (ctx) => {
    sessions.delete(ctx.from.id)

    await ctx.reply(
      `Olá, ${ctx.from.first_name}! Seja bem-vindo(a) à Central Digital Acess.\n\nO que você deseja solicitar?`,
      { reply_markup: menu }
    )
  })

  bot.command("help", (ctx) =>
    ctx.reply(
      "Central Digital Acess\n\n/start - Iniciar atendimento\n/cancelar - Cancelar solicitação"
    )
  )

  bot.command("cancelar", async (ctx) => {
    sessions.delete(ctx.from.id)
    await ctx.reply("Solicitação cancelada. Para começar novamente, envie /start.")
  })

  bot.callbackQuery("flow:test", async (ctx) => {
    sessions.set(ctx.from.id, { type: "Teste gratuito", step: "email" })

    await ctx.answerCallbackQuery()
    await ctx.reply(
      "🎁 Você escolheu TESTE GRATUITO!\n\nInforme seu e-mail para continuarmos:"
    )
  })

  bot.callbackQuery("flow:activation", async (ctx) => {
    sessions.set(ctx.from.id, { type: "Ativação", step: "email" })

    await ctx.answerCallbackQuery()
    await ctx.reply(
      "🔑 Você escolheu ATIVAÇÃO!\n\nInforme o e-mail utilizado na sua compra:"
    )
  })

  bot.on("message:text", async (ctx) => {
    const userId = ctx.from.id
    const session = sessions.get(userId)
    const message = ctx.message.text.trim()

    if (!session) {
      return ctx.reply("Para iniciar uma solicitação, envie /start.")
    }

    if (session.step === "email") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

      if (!emailRegex.test(message)) {
        return ctx.reply("E-mail inválido. Por favor, informe um e-mail válido:")
      }

      session.email = message
      session.step = "product"

      await ctx.reply(
        "Qual produto deseja solicitar?",
        { reply_markup: productMenu }
      )
    }
  })

  bot.callbackQuery("product:drive_medico", async (ctx) => {
    const userId = ctx.from.id
    const session = sessions.get(userId)

    await ctx.answerCallbackQuery()

    if (!session || session.step !== "product") {
      return ctx.reply("Sua sessão expirou. Envie /start para começar novamente.")
    }

    session.product = "Drive Médico"

    const username = ctx.from.username
      ? `@${ctx.from.username}`
      : "Não informado"

    const adminMessage =
      `📩 NOVA SOLICITAÇÃO - DIGITAL ACESS\n\n` +
      `📌 Tipo: ${session.type}\n` +
      `📦 Produto: ${session.product}\n` +
      `📧 E-mail: ${session.email}\n\n` +
      `👤 Cliente: ${ctx.from.first_name}\n` +
      `🔹 Telegram: ${username}\n` +
      `🆔 ID: ${userId}\n\n` +
      `⏳ Status: Aguardando atendimento`

    try {
      await bot.api.sendMessage(ADMIN_ID, adminMessage)

      sessions.delete(userId)

      await ctx.reply(
        "✅ Solicitação recebida com sucesso!\n\n" +
        "Seus dados foram enviados para nossa equipe.\n\n" +
        "Aguarde, em breve um atendente dará continuidade ao seu atendimento.\n\n" +
        "Obrigado por escolher a Digital Acess!"
      )
    } catch (error) {
      console.error("Erro ao enviar solicitação:", error)

      await ctx.reply(
        "Recebemos seus dados, mas houve uma falha no encaminhamento.\n" +
        "Por favor, tente novamente mais tarde."
      )
    }
  })
}
