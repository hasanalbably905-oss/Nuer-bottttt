const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ChannelType,
  PermissionFlagsBits,
} = require("discord.js");

// -----------------------------------------------------------------------------
// Configuration
// -----------------------------------------------------------------------------

const config = {
  token: process.env.DISCORD_TOKEN,
  totalLinks: 200_000,
  step: 1_000,
  updateDelay: 72 * 1_000, // 200 updates × 72 seconds = 4 hours
  webhookName: "Nitro & Visa Demo",
  command: "ابدا",
  colors: {
    primary: 0x5865f2,
    success: 0x57f287,
    warning: 0xfee75c,
    error: 0xed4245,
  },
};

if (!config.token) {
  throw new Error(
    "Missing DISCORD_TOKEN. Add it to your hosting environment variables."
  );
}

if (config.totalLinks % config.step !== 0) {
  throw new Error("totalLinks must be divisible by step.");
}

// -----------------------------------------------------------------------------
// Discord client and runtime state
// -----------------------------------------------------------------------------

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const activeChannels = new Set();
const webhookCache = new Map();

const wait = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

function formatNumber(value) {
  return value.toLocaleString("en-US");
}

function getProgress(current, total) {
  const percentage = Math.min(100, Math.floor((current / total) * 100));
  const filledBlocks = Math.floor(percentage / 5);
  const progressBar =
    "█".repeat(filledBlocks) + "░".repeat(20 - filledBlocks);

  return { percentage, progressBar };
}

// -----------------------------------------------------------------------------
// Embed builders
// -----------------------------------------------------------------------------

function createProgressEmbed(current) {
  const { percentage, progressBar } = getProgress(
    current,
    config.totalLinks
  );

  return new EmbedBuilder()
    .setTitle("Nitro & Visa Link Scanner")
    .setDescription(
      [
        "Meow",
        "",
        "هذه واجهة عرض لمحاكاة عدّاد التقدم فقط؛ لا يتم فتح الروابط أو التحقق منها.",
      ].join("\n")
    )
    .setColor(config.colors.primary)
    .addFields(
      {
        name: "التصنيفات",
        value: "Discord Nitro • Visa (meow)",
        inline: false,
      },
      {
        name: "التقدم",
        value: `${formatNumber(current)} / ${formatNumber(config.totalLinks)}`,
        inline: true,
      },
      {
        name: "النسبة",
        value: `${percentage}%`,
        inline: true,
      },
      {
        name: "شريط التقدم",
        value: `\`\`\`\n${progressBar}\n\`\`\``,
        inline: false,
      },
      {
        name: "نوع العملية",
        value: "محاكاة عدّاد — لا يوجد فحص فعلي",
        inline: false,
      }
    )
    .setFooter({ text: "meow ONLY • sasa mudtafa" })
    .setTimestamp();
}

function createFinishedEmbed() {
  return new EmbedBuilder()
    .setTitle("اكتملت المحاكاة")
    .setDescription("وصل عدّاد العرض إلى 200,000..")
    .setColor(config.colors.success)
    .addFields(
      { name: "العدد المعروض", value: formatNumber(config.totalLinks), inline: true },
      { name: "الروابط المفحوصة فعلياً", value: "0", inline: true },
      { name: "الحالة", value: "اكتمل", inline: true }
    )
    .setFooter({ text: "meow • Simulation only" })
    .setTimestamp();
}

// -----------------------------------------------------------------------------
// Webhook helpers
// -----------------------------------------------------------------------------

async function getChannelWebhook(channel) {
  const cachedWebhook = webhookCache.get(channel.id);

  if (cachedWebhook) {
    try {
      await cachedWebhook.fetch();
      return cachedWebhook;
    } catch {
      webhookCache.delete(channel.id);
    }
  }

  const webhooks = await channel.fetchWebhooks();

  let webhook = webhooks.find(
    (item) => item.owner?.id === client.user.id
  );

  if (!webhook) {
    webhook = await channel.createWebhook({
      name: config.webhookName,
      reason: "Create the bot's progress display webhook",
    });
  }

  webhookCache.set(channel.id, webhook);
  return webhook;
}

function canManageWebhooks(channel) {
  const permissions = channel.permissionsFor(client.user);

  return Boolean(
    permissions?.has(PermissionFlagsBits.ManageWebhooks)
  );
}

// -----------------------------------------------------------------------------
// Simulation runner
// -----------------------------------------------------------------------------

async function runProgressDisplay(message) {
  const channel = message.channel;
  const webhook = await getChannelWebhook(channel);

  const progressMessage = await webhook.send({
    embeds: [createProgressEmbed(0)],
  });

  console.log(
    `Started progress display in #${channel.name} (${channel.id}).`
  );

  for (
    let current = config.step;
    current <= config.totalLinks;
    current += config.step
  ) {
    await wait(config.updateDelay);

    await webhook.editMessage(progressMessage.id, {
      embeds: [createProgressEmbed(current)],
    });

    console.log(
      `Progress: ${formatNumber(current)} / ${formatNumber(config.totalLinks)}`
    );
  }

  await webhook.editMessage(progressMessage.id, {
    embeds: [createFinishedEmbed()],
  });

  console.log(`Finished progress display in channel ${channel.id}.`);
}

// -----------------------------------------------------------------------------
// Command handling
// -----------------------------------------------------------------------------

function isValidCommand(message) {
  return (
    !message.author.bot &&
    message.content.trim() === config.command &&
    message.guild !== null &&
    message.channel.type === ChannelType.GuildText
  );
}

async function handleStartCommand(message) {
  const channelId = message.channel.id;

  if (activeChannels.has(channelId)) {
    await message.reply("يوجد فحص في هذا القناه بلفعل ");
    return;
  }

  if (!canManageWebhooks(message.channel)) {
    await message.reply("يحتاج البوت إلى صلاحية Manage Webhooks.");
    return;
  }

  activeChannels.add(channelId);

  try {
    await runProgressDisplay(message);
  } catch (error) {
    console.error("Progress display failed:", error);

    if (error.code === 50013 || error.code === 50001) {
      await message.reply(
        "ما عندي الصلاحيات الكافية لإكمال العملية. تحقق من صلاحيات الويبهوك."
      ).catch(() => null);
    } else {
      await message.reply(
        "تعذر إرسال أو تحديث رسالة الويبهوك. تحقق من صلاحيات البوت ثم أعد المحاولة."
      ).catch(() => null);
    }
  } finally {
    activeChannels.delete(channelId);
  }
}

// -----------------------------------------------------------------------------
// Client events
// -----------------------------------------------------------------------------

client.once("ready", () => {
  console.log("----------------------------------------");
  console.log(`Bot online: ${client.user.tag}`);
  console.log("Mode: progress simulation only");
  console.log(`Target counter: ${formatNumber(config.totalLinks)}`);
  console.log(`Update interval: ${config.updateDelay / 1000} seconds`);
  console.log("----------------------------------------");
});

client.on("messageCreate", async (message) => {
  if (!isValidCommand(message)) return;

  await handleStartCommand(message);
});

client.on("webhooksUpdate", (channel) => {
  webhookCache.delete(channel.id);
});

client.on("error", (error) => {
  console.error("Discord client error:", error);
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

process.on("SIGINT", () => {
  console.log("Shutdown signal received.");
  client.destroy();
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("Termination signal received.");
  client.destroy();
  process.exit(0);
});

// -----------------------------------------------------------------------------
// Start the bot
// -----------------------------------------------------------------------------

client.login(config.token).catch((error) => {
  console.error("Failed to log in to Discord:", error);
  process.exit(1);
});
