import { TeamSpeak, TeamSpeakClient } from "ts3-nodejs-library";
import { ClientType } from "ts3-nodejs-library/lib/types/enum";
import express from "express";

// ─── Configuration (via env vars injetadas pelo docker-compose) ───────────────
const CONFIG = {
  host: process.env.TS_HOST ?? "localhost",
  queryport: parseInt(process.env.TS_QUERY_PORT ?? "10011", 10),
  serverport: parseInt(process.env.TS_SERVER_PORT ?? "9987", 10),
  username: process.env.TS_USER ?? "serveradmin",
  password: process.env.TS_PASSWORD ?? "",
  quarantineChannelId: process.env.TS_QUARANTINE_CHANNEL_ID ?? "",
  checkIntervalMs: parseInt(process.env.TS_CHECK_INTERVAL_MS ?? "60000", 10),
  defaultLang: process.env.TS_DEFAULT_LANG ?? "EN",
  apiKey: process.env.API_KEY ?? "",
  apiPort: parseInt(process.env.API_PORT ?? "3000", 10),
};

// ─── Nickname validation ─────────────────────────────────────────────────────
// Formato aceito: "Nome - nick" | "Nome Sobrenome - nick1 - nick2" etc.
// O nome DEVE começar com maiúscula (evita inversão nick - Nome).
const NICKNAME_REGEX =
  /^[A-ZÀ-ÖØ-Ý](?:[A-Za-zÀ-ÿ\s]*[A-Za-zÀ-ÿ])? - \S+( - \S+)*$/;

function isValidNickname(nickname: string): boolean {
  return NICKNAME_REGEX.test(nickname);
}

// ─── Multilingual messages ───────────────────────────────────────────────────
interface Messages {
  poke: string;
  detail: string;
  kickReason: string;
}

const LANG: Record<string, Messages> = {
  PT: {
    poke: "⚠ Apelido inválido! Formato obrigatório: Nome - nick",
    detail:
      "O teu apelido não está no formato correcto.\n" +
      "Formato: Nome - nick (podes ter vários nicks)\n" +
      "Exemplos válidos:\n" +
      "  João Silva - js\n" +
      "  Ana Costa - Ana - AnaTS\n" +
      "  Pedro - pedro - Pedro123",
    kickReason: "Apelido inválido. Use: Nome - nick",
  },
  BR: {
    poke: "⚠ Apelido inválido! Formato obrigatório: Nome - nick",
    detail:
      "O seu apelido não está no formato correto.\n" +
      "Formato: Nome - nick (pode ter vários nicks)\n" +
      "Exemplos válidos:\n" +
      "  João Silva - js\n" +
      "  Ana Costa - Ana - AnaTS\n" +
      "  Pedro - pedro - Pedro123",
    kickReason: "Apelido inválido. Use: Nome - nick",
  },
  EN: {
    poke: "⚠ Invalid nickname! Required format: Name - nick",
    detail:
      "Your nickname is not in the correct format.\n" +
      "Format: Name - nick (multiple nicks allowed)\n" +
      "Valid examples:\n" +
      "  John Smith - js\n" +
      "  Ana Costa - Ana - AnaTS\n" +
      "  Pedro - pedro - Pedro123",
    kickReason: "Invalid nickname. Use: Name - nick",
  },
  ES: {
    poke: "⚠ Apodo inválido! Formato requerido: Nombre - nick",
    detail:
      "Tu apodo no tiene el formato correcto.\n" +
      "Formato: Nombre - nick (puedes tener varios nicks)\n" +
      "Ejemplos válidos:\n" +
      "  Juan García - jg\n" +
      "  Ana Costa - Ana - AnaTS\n" +
      "  Pedro - pedro - Pedro123",
    kickReason: "Apodo inválido. Usa: Nombre - nick",
  },
  KR: {
    poke: "⚠ 닉네임이 올바르지 않습니다! 형식: 이름 - 닉네임",
    detail:
      "닉네임 형식이 올바르지 않습니다.\n" +
      "형식: 이름 - 닉네임 (여러 닉네임 사용 가능)\n" +
      "올바른 예시:\n" +
      "  Kim Cheolsu - cs\n" +
      "  Park Jiyeon - Jiyeon - ParkJY\n" +
      "  Lee Minho - lmh - Minho99",
    kickReason: "올바르지 않은 닉네임. 형식: 이름 - 닉네임",
  },
  ZH: {
    poke: "⚠ 昵称无效！必填格式：姓名 - 昵称",
    detail:
      "您的昵称格式不正确。\n" +
      "格式：姓名 - 昵称（可有多个昵称）\n" +
      "有效示例：\n" +
      "  Zhang Wei - zw\n" +
      "  Li Mei - Mei - LiMei99\n" +
      "  Wang Fang - wf - WangF",
    kickReason: "昵称无效。请使用：姓名 - 昵称",
  },
};

const COUNTRY_TO_LANG: Record<string, string> = {
  BR: "BR", PT: "PT",
  US: "EN", GB: "EN", AU: "EN", CA: "EN", NZ: "EN", IE: "EN", ZA: "EN",
  ES: "ES", MX: "ES", AR: "ES", CO: "ES", PE: "ES", VE: "ES", CL: "ES",
  UY: "ES", EC: "ES", BO: "ES", PY: "ES",
  KR: "KR",
  CN: "ZH", SG: "ZH",
};

function getMessages(country: string): Messages {
  const lang = COUNTRY_TO_LANG[country?.toUpperCase()] ?? CONFIG.defaultLang;
  return LANG[lang] ?? LANG[CONFIG.defaultLang] ?? LANG["EN"];
}

// ─── Bot logic ───────────────────────────────────────────────────────────────
const teamspeak = new TeamSpeak({
  host: CONFIG.host,
  queryport: CONFIG.queryport,
  serverport: CONFIG.serverport,
  username: CONFIG.username,
  password: CONFIG.password,
  keepAlive: true,
});

async function enforceNickname(client: TeamSpeakClient): Promise<void> {
  const msgs = getMessages(client.country ?? "");

  try {
    await client.poke(msgs.poke);
  } catch {
    // poke pode falhar se o cliente desconectou ou está com DMs bloqueadas
  }

  try {
    await client.message(msgs.detail);
  } catch {
    // mensagem privada pode falhar pelos mesmos motivos
  }

  if (CONFIG.quarantineChannelId) {
    if (client.cid !== CONFIG.quarantineChannelId) {
      await client.move(CONFIG.quarantineChannelId);
    }
    console.log(`[QUARANTINE] ${client.nickname} (${client.country ?? "?"})`);
  } else {
    await client.kickFromServer(msgs.kickReason);
    console.log(`[KICKED] ${client.nickname} (${client.country ?? "?"})`);
  }
}

let checkInterval: ReturnType<typeof setInterval> | null = null;

teamspeak.on("ready", async () => {
  console.log("Bot conectado ao TeamSpeak");
  console.log(`  host: ${CONFIG.host}:${CONFIG.queryport}`);
  console.log(`  quarentena: ${CONFIG.quarantineChannelId || "desativada (kick)"}`);
  console.log(`  intervalo de verificação: ${CONFIG.checkIntervalMs}ms`);

  const channels = await teamspeak.channelList();
  console.log("\n=== Canais disponíveis ===");
  for (const ch of channels) {
    console.log(`ID: ${ch.cid.padEnd(6)} | ${ch.name}`);
  }
  console.log("=========================\n");

  if (!checkInterval) {
    checkInterval = setInterval(async () => {
      try {
        const clients = await teamspeak.clientList();
        const regular = clients.filter(c => c.type === ClientType.Regular);
        for (const client of regular) {
          if (!isValidNickname(client.nickname)) {
            await enforceNickname(client).catch(err =>
              console.error(`[CHECK] Erro ao enforçar ${client.nickname}:`, err.message)
            );
          }
        }
      } catch (err: any) {
        console.error("[CHECK] Erro ao listar clientes:", err.message);
      }
    }, CONFIG.checkIntervalMs);
  }
});

teamspeak.on("close", async () => {
  console.log("[RECONNECT] Conexão encerrada, tentando reconectar...");
  checkInterval = null;
  await teamspeak.reconnect(-1, 5000);
});

teamspeak.on("clientconnect", async ({ client }) => {
  console.log(`[CONNECT] ${client.nickname} | country=${JSON.stringify(client.country)} | ip=${JSON.stringify((client as any).clientIp ?? (client as any).connectionClientIp ?? "n/a")}`);
  if (!isValidNickname(client.nickname)) {
    await enforceNickname(client).catch(err =>
      console.error(`[CONNECT] Erro ao enforçar ${client.nickname}:`, err.message)
    );
  }
});

teamspeak.on("error", err => {
  console.error("[ERROR]", err.message);
});

// ─── HTTP API ────────────────────────────────────────────────────────────────
const app = express();

app.use((req, res, next) => {
  if (req.headers["x-api-key"] !== CONFIG.apiKey || !CONFIG.apiKey) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }
  next();
});

app.get("/clients", async (_req, res) => {
  try {
    const [clients, channels] = await Promise.all([
      teamspeak.clientList({ clientType: 0 }),
      teamspeak.channelList(),
    ]);

    const channelMap = Object.fromEntries(channels.map(ch => [ch.cid, ch.name]));

    const result = clients.map(c => ({
      nick: c.nickname,
      channel: channelMap[c.cid] ?? "",
    }));

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(CONFIG.apiPort, () => {
  console.log(`API HTTP escutando na porta ${CONFIG.apiPort}`);
});
