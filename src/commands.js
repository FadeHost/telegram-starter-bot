
import { InlineKeyboard } from "grammy"

const ADMIN_ID = 5719128240

const sessions = new Map()
const adminReleaseSessions = new Map()

const plans = {
  drive_completo: "Drive Completo",
  drive_extensivos: "Drive Extensivos",
  drive_medgrupo: "Drive MedGrupo"
}

const menu = new InlineKeyboard()
  .text("🎁 Teste gratuito", "flow:test")
  .row()
  .text("🔑 Ativação", "flow:activation")

const productMenu = new InlineKeyboard()
  .text("📚 Drive Completo", "product:drive_completo")
  .row()
  .text("📖 Drive Extensivos", "product:drive_extensivos")
  .row()
  .text("🎓 Drive MedGrupo", "product:drive_medgrupo")

export function registerCommands(bot) {

  // MENU INICIAL
  bot.command("start", async (ctx) => {
    sessions.delete(ctx.from.id)

    if (ctx.from.id === ADMIN_ID) {
      adminReleaseSessions.delete(ADMIN_ID)
    }

    await ctx.reply(
      `Olá, ${ctx.from.first_name}! Seja bem-vindo(a) à Central Digital Acess.\n\nO que você deseja solicitar?`,
      { reply_markup: menu }
    )
  })

  bot.command("help", (ctx) =>
    ctx.reply(
      "Central Digital Acess\n\n/start - Iniciar atendimento\n/cancelar - Cancelar operação"
    )
  )

  // CANCELAR
  bot.command("cancelar", async (ctx) => {
    sessions.delete(ctx.from.id)

    if (ctx.from.id === ADMIN_ID) {
      adminReleaseSessions.delete(ADMIN_ID)
    }

    await ctx.reply(
      "Operação cancelada. Para começar novamente, envie /start."
    )
  })

  // TESTE GRATUITO
  bot.callbackQuery("flow:test", async (ctx) => {
    sessions.set(ctx.from.id, {
      type: "Teste gratuito",
      step: "email"
    })

    await ctx.answerCallbackQuery()

    await ctx.reply(
      "🎁 Você escolheu TESTE GRATUITO!\n\nInforme seu e-mail:"
    )
  })

  // ATIVAÇÃO
  bot.callbackQuery("flow:activation", async (ctx) => {
    sessions.set(ctx.from.id, {
      type: "Ativação",
      step: "email"
    })

    await ctx.answerCallbackQuery()

    await ctx.reply(
      "🔑 Você escolheu ATIVAÇÃO!\n\nInforme o e-mail utilizado na sua compra:"
    )
  })

  // RESPOSTA DO ADMINISTRADOR: RECEBER O LINK
  bot.callbackQuery(
    /^admin:release:\d+:(drive_completo|drive_extensivos|drive_medgrupo)$/,
    async (ctx) => {

      if (ctx.from.id !== ADMIN_ID) {
        return ctx.answerCallbackQuery({
          text: "Ação exclusiva do administrador."
        })
      }

      const parts = ctx.callbackQuery.data.split(":")
      const targetUserId = Number(parts[2])
      const plan = plans[parts[3]]

      adminReleaseSessions.set(ADMIN_ID, {
        targetUserId,
        plan
      })

      await ctx.answerCallbackQuery()

      await ctx.reply(
        `🔓 LIBERAÇÃO DE ACESSO\n\n` +
        `📦 Plano: ${plan}\n` +
        `🆔 Cliente: ${targetUserId}\n\n` +
        `Agora cole o LINK de acesso deste cliente.\n\n` +
        `O Digital Acess enviará automaticamente o link para o cliente.\n\n` +
        `Para cancelar, envie /cancelar.`
      )
    }
  )

  // MENSAGENS DE TEXTO
  bot.on("message:text", async (ctx) => {

    const userId = ctx.from.id
    const message = ctx.message.text.trim()

    // ADMINISTRADOR ENVIANDO O LINK
    if (
      userId === ADMIN_ID &&
      adminReleaseSessions.has(ADMIN_ID)
    ) {

      const { targetUserId, plan } =
        adminReleaseSessions.get(ADMIN_ID)

      let accessUrl

      try {
        accessUrl = new URL(message)

        if (
          accessUrl.protocol !== "https:" ||
          !accessUrl.hostname ||
          accessUrl.username ||
          accessUrl.password
        ) {
          throw new Error("Link inválido")
        }

      } catch {
        return ctx.reply(
          "❌ Link inválido.\n\nCole um endereço completo iniciado por https://"
        )
      }

      try {

        const clientMessage =
          `🎉 PARABÉNS! SEU ACESSO FOI LIBERADO!\n\n` +
          `Olá! Seu acesso ao ${plan} da Digital Acess está disponível.\n\n` +
          `🔓 Clique no botão abaixo para acessar seu Drive.\n\n` +
          `Obrigado por escolher a Digital Acess! ❤️`

        const accessButton = new InlineKeyboard()
          .url("🔓 ACESSAR MEU DRIVE", accessUrl.toString())

        await bot.api.sendMessage(
          targetUserId,
          clientMessage,
          { reply_markup: accessButton }
        )

        adminReleaseSessions.delete(ADMIN_ID)

        await ctx.reply(
          `✅ ACESSO LIBERADO COM SUCESSO!\n\n` +
          `📦 Plano: ${plan}\n` +
          `🆔 Cliente: ${targetUserId}\n\n` +
          `A mensagem com o link foi enviada pelo próprio Digital Acess.`
        )

      } catch (error) {

        console.error("Erro ao liberar acesso:", error)

        await ctx.reply(
          "❌ Não foi possível enviar o acesso.\n\n" +
          "A solicitação continua selecionada. Confira se o cliente iniciou o bot e tente novamente."
        )
      }

      return
    }

    // ATENDIMENTO DO CLIENTE
    const session = sessions.get(userId)

    if (!session) {
      return ctx.reply(
        "Para iniciar uma solicitação, envie /start."
      )
    }

    if (session.step === "email") {

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

      if (!emailRegex.test(message)) {
        return ctx.reply(
          "E-mail inválido. Por favor, informe um e-mail válido:"
        )
      }

      session.email = message
      session.step = "product"

      await ctx.reply(
        "📚 Qual plano você deseja solicitar?",
        { reply_markup: productMenu }
      )
    }
  })

  // SELEÇÃO DO PLANO E NOTIFICAÇÃO AO ADMINISTRADOR
  bot.callbackQuery(
    /^product:(drive_completo|drive_extensivos|drive_medgrupo)$/,
    async (ctx) => {

      const userId = ctx.from.id
      const session = sessions.get(userId)

      await ctx.answerCallbackQuery()

      if (!session || session.step !== "product") {
        return ctx.reply(
          "Sua sessão expirou. Envie /start para começar novamente."
        )
      }

      const planKey = ctx.callbackQuery.data.split(":")[1]
      const selectedPlan = plans[planKey]

      const username = ctx.from.username
        ? `@${ctx.from.username}`
        : "Não informado"

      const adminMessage =
        `📩 NOVA SOLICITAÇÃO - DIGITAL ACESS\n\n` +
        `📌 Tipo: ${session.type}\n` +
        `📦 Plano: ${selectedPlan}\n` +
        `📧 E-mail: ${session.email}\n\n` +
        `👤 Cliente: ${ctx.from.first_name}\n` +
        `🔹 Telegram: ${username}\n` +
        `🆔 ID: ${userId}\n\n` +
        `⏳ Status: Aguardando liberação`

      const adminKeyboard = new InlineKeyboard()
        .text(
          "🔓 Liberar acesso e enviar link",
          `admin:release:${userId}:${planKey}`
        )

      try {

        await bot.api.sendMessage(
          ADMIN_ID,
          adminMessage,
          { reply_markup: adminKeyboard }
        )

        sessions.delete(userId)

        await ctx.reply(
          "✅ Solicitação recebida com sucesso!\n\n" +
          `📦 Plano solicitado: ${selectedPlan}\n\n` +
          "Nossa equipe recebeu seus dados e dará continuidade ao atendimento.\n\n" +
          "Você receberá a confirmação de liberação diretamente por este bot.\n\n" +
          "Obrigado por escolher a Digital Acess! ❤️"
        )

      } catch (error) {

        console.error("Erro ao encaminhar solicitação:", error)

        await ctx.reply(
          "Houve uma falha no encaminhamento da solicitação. Tente novamente mais tarde."
        )
      }
    }
  )
}
