const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ChannelType,
  PermissionFlagsBits,
} = require("discord.js");

const TOKEN = process.env.DISCORD_TOKEN;
const TOTAL_LINKS = 200000;
const STEP = 10000;
const UPDATE_DELAY = 500;

if (!TOKEN) {
  throw new Error("Set the DISCORD_TOKEN environment variable before starting the bot.");
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const activeChannels = new Set();
const webhookCache = new Map();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function makeEmbed(current) {
  const percent = Math.floor((current / TOTAL_LINKS) * 100);

  return new EmbedBuilder()
    .setTitle("Nitro & Visa Link Scanner")
    .setDescription(
      "عرض محاكاة لعداد التقدم فقط. لم يتم فتح أو فحص أي روابط حقيقية، ولا يتم جمع بيانات بطاقات الدفع."
    )
    .setColor(0x5865f2)
    .addFields(
      { name: "التصنيفات", value: "Discord Nitro • Visa (Demo)", inline: false },
      { name: "التقدم", value: `${current.toLocaleString("en-US")} / ${TOTAL_LINKS.toLocaleString("en-US")}`, inline: false },
      { name: "النسبة", value: `${percent}%`, inline: true }
    )
    .setFooter({ text: "SIMULATION ONLY • No real links are checked" });
}

async function getWebhook(channel) {
  const cached = webhookCache.get(channel.id);
  if (cached) return cached;

  const hooks = await channel.fetchWebhooks();
  let webhook = hooks.find((hook) => hook.owner?.id === client.user.id);

  if (!webhook) {
    webhook = await channel.createWebhook({ name: "Nitro & Visa Demo" });
  }

  webhookCache.set(channel.id, webhook);
  return webhook;
}

client.once("ready", () => {
  console.log(`Logged in as ${client.user.tag} — demo bot is ready.`);
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || message.content.trim() !== "ابدا") return;
  if (!message.guild || message.channel.type !== ChannelType.GuildText) return;

  const channelId = message.channel.id;
  if (activeChannels.has(channelId)) {
    await message.reply("يوجد عرض تجريبي قيد التشغيل في هذه القناة بالفعل.");
    return;
  }

  activeChannels.add(channelId);

  try {
    const webhook = await getWebhook(message.channel);
    const sent = await webhook.send({ embeds: [makeEmbed(0)] });

    for (let current = STEP; current <= TOTAL_LINKS; current += STEP) {
      await webhook.editMessage(sent.id, { embeds: [makeEmbed(current)] });
      await sleep(UPDATE_DELAY);
    }

    const done = new EmbedBuilder()
      .setTitle("اكتملت المحاكاة")
      .setDescription("وصل عدّاد العرض إلى 200,000. هذه ليست نتيجة فحص حقيقي.")
      .setColor(0x57f287)
      .addFields(
        { name: "الروابط المفحوصة فعلياً", value: "0", inline: true },
        { name: "الحالة", value: "Demo completed", inline: true }
      )
      .setFooter({ text: "SIMULATION ONLY" });

    await webhook.editMessage(sent.id, { embeds: [done] });
  } catch (error) {
    console.error("Scanner demo error:", error);

    if (error.code === 50013 || error.code === 50001) {
      await message.reply("يحتاج البوت إلى صلاحية Manage Webhooks.");
    } else {
      await message.reply("تعذر إرسال أو تحديث رسالة الويبهوك. تحقق من صلاحيات البوت ثم أعد المحاولة.");
    }
  } finally {
    activeChannels.delete(channelId);
  }
});

client.login(TOKEN);
