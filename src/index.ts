import { TeamSpeak } from "ts3-nodejs-library";
import { TeamSpeakClient } from "ts3-nodejs-library/src/node/Client";
import { ClientType } from "ts3-nodejs-library/src/types/enum";

// ─── Configuration ───────────────────────────────────────────────────────────
const CONFIG = {
  host: "IP_DO_SERVIDOR",
  queryport: 10011,
  serverport: 9987,
  username: "serveradmin",
  password: "SENHA_QUERY",

  // ID do canal para onde mover clientes com apelido inválido.
  // Deixe como "" para expulsar do servidor em vez de mover.
  quarantineChannelId: "",

  // Intervalo (ms) para verificar apelidos de todos os clientes online.
  // Detecta alterações de apelido pois o TS3 não emite evento para isso.
  checkIntervalMs: 60_000,

  // Idioma padrão quando o país do cliente não é detectado.
  // Opções: "PT", "BR", "EN", "ES", "KR", "ZH"
  defaultLang: "PT",
};

// ─── Nickname validation ─────────────────────────────────────────────────────
// Aceita: "Nome - nick" | "Nome Sobrenome - nick1 - nick2" | etc.
// O nome DEVE começar com maiúscula (evita inversão nick - Nome).
// O nome deve terminar com letra e pode ter espaços e letras internamente.
// Os nicks aceitam qualquer caractere não-espaço.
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

// Maps ISO 3166-1 alpha-2 country codes to a language key
const COUNTRY_TO_LANG: Record<string, string> = {
  BR: "BR", PT: "PT",
  US: "EN", GB: "EN", AU: "EN", CA: "EN", NZ: "EN", IE: "EN", ZA: "EN",
  ES: "ES", MX: "ES", AR: "ES", CO: "ES", PE: "ES", VE: "ES", CL: "ES",
  UY: "ES", EC: "ES", BO: "ES", PY: "ES",
  KR: "KR",
  CN: "ZH", SG: "ZH",
};

function getMessages(country: string): Messages {
  const lang = COUNTRY_TO_LANG[country.toUpperCase()] ?? CONFIG.defaultLang;
  return LANG[lang] ?? LANG[CONFIG.defaultLang] ?? LANG["EN"];
}

// ─── Bot logic ───────────────────────────────────────────────────────────────
const teamspeak = new TeamSpeak({
  host: CONFIG.host,
  queryport: CONFIG.queryport,
  serverport: CONFIG.serverport,
  username: CONFIG.username,
  password: CONFIG.password,
});

async function enforceNickname(client: TeamSpeakClient): Promise<void> {
  const msgs = getMessages(client.country ?? "");

  try {
    await client.poke(msgs.poke);
  } catch {
    // poke can fail if client disconnected or has it disabled
  }

  try {
    await client.message(msgs.detail);
  } catch {
    // private message can fail for the same reasons
  }

  if (CONFIG.quarantineChannelId) {
    if (String(client.cid) !== String(CONFIG.quarantineChannelId)) {
      await client.move(CONFIG.quarantineChannelId);
    }
    console.log(`[QUARANTINE] ${client.nickname} (${client.country ?? "?"})`);
  } else {
    await client.kickFromServer(msgs.kickReason);
    console.log(`[KICKED] ${client.nickname} (${client.country ?? "?"})`);
  }
}

teamspeak.on("ready", async () => {
  console.log("Bot connected to TeamSpeak");

  const channels = await teamspeak.channelList();
  console.log("\n=== Canais disponíveis ===");
  for (const ch of channels) {
    console.log(`ID: ${ch.cid.padEnd(6)} | ${ch.name}`);
  }
  console.log("=========================\n");

  setInterval(async () => {
    try {
      const clients = await teamspeak.clientList();
      const regular = clients.filter(c => c.type === ClientType.Regular);
      for (const client of regular) {
        if (!isValidNickname(client.nickname)) {
          await enforceNickname(client).catch(err =>
            console.error(`[CHECK] Error enforcing ${client.nickname}:`, err.message)
          );
        }
      }
    } catch (err: any) {
      console.error("[CHECK] clientList error:", err.message);
    }
  }, CONFIG.checkIntervalMs);
});

teamspeak.on("clientconnect", async ({ client }) => {
  console.log(`[CONNECT] ${client.nickname} (${client.country ?? "?"})`);
  if (!isValidNickname(client.nickname)) {
    await enforceNickname(client).catch(err =>
      console.error(`[CONNECT] Error enforcing ${client.nickname}:`, err.message)
    );
  }
});

teamspeak.on("error", err => {
  console.error("[ERROR]", err.message);
});
