
import http from "node:http"
import { Bot, webhookCallback } from "grammy"
import { registerCommands } from "./src/commands.js"

const token = process.env.TELEGRAM_BOT_TOKEN

if (!token) {
  console.error("TELEGRAM_BOT_TOKEN não configurado.")
  process.exit(1)
}

const bot = new Bot(token)
const mode = (process.env.TELEGRAM_MODE || "polling").trim().toLowerCase()
const port = Number(process.env.PORT || 8080)

registerCommands(bot)

bot.catch((err) => {
  console.error("[bot] Erro:", err.error ?? err)
})

const handleTelegram = mode === "webhook"
  ? webhookCallback(bot, "http", {
      secretToken: process.env.WEBHOOK_SECRET || undefined
    })
  : null

const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname

  if (req.method === "GET" && (path === "/" || path === "/health")) {
    res.writeHead(200, { "content-type": "application/json" })
    return res.end(JSON.stringify({
      status: "running",
      service: "Digital Acess - Drive"
    }))
  }

  if (req.method === "POST" && path === "/telegram" && handleTelegram) {
    return handleTelegram(req, res)
  }

  if (req.method === "GET" && path === "/oauth2callback") {
    res.writeHead(503, { "content-type": "text/plain" })
    return res.end("Integração Google em preparação.")
  }

  if (req.method === "POST" && path === "/webhooks/infinitepay") {
    res.writeHead(503, { "content-type": "text/plain" })
    return res.end("Integração de pagamentos em preparação.")
  }

  res.writeHead(404)
  res.end("Not found")
})

async function main() {
  const me = await bot.api.getMe()

  server.listen(port, async () => {
    console.log(`[server] HTTP ativo na porta ${port}`)
    console.log(`[bot] conectado como @${me.username}`)
  })

  if (mode === "webhook") {
    const url = (process.env.WEBHOOK_URL || "").trim().replace(/\/$/, "")

    if (!url.startsWith("https://")) {
      throw new Error("WEBHOOK_URL precisa ser HTTPS.")
    }

    await bot.api.setWebhook(`${url}/telegram`, {
      secret_token: process.env.WEBHOOK_SECRET || undefined
    })

    console.log("[bot] webhook configurado")
    return
  }

  await bot.api.deleteWebhook().catch(() => {})

  console.log("[bot] iniciando polling")

  await bot.start()
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    console.log(`[bot] encerrando: ${signal}`)
    await bot.stop()
    server.close(() => process.exit(0))
  })
}

main().catch((error) => {
  console.error("[startup] Falha ao iniciar:", error)
  process.exit(1)
})
