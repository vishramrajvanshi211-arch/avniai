/**
 * Telegram Bot API helpers for AdNex-style single-use invite links & real join tracking.
 */

const TG_API = 'https://api.telegram.org';

async function tgCall(botToken, method, body = null) {
  const url = `${TG_API}/bot${encodeURIComponent(botToken.trim())}/${method}`;
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.description || `Telegram API error on ${method}`);
  }
  return data.result;
}

export async function testBotAndChat(botToken, chatId) {
  const me = await tgCall(botToken, 'getMe');
  let chat = null;
  if (chatId && chatId.trim()) {
    chat = await tgCall(botToken, 'getChat', { chat_id: chatId.trim() });
  }
  return { bot: me, chat };
}

/**
 * Creates a single-use Telegram invite link tagged with a click/session name.
 * Requires the bot to be an Admin in the channel/group with "Invite Users via Link".
 */
export async function createSingleUseInviteLink({
  botToken,
  chatId,
  clickTag,
  expireSeconds = 900,
}) {
  const expireDate = Math.floor(Date.now() / 1000) + expireSeconds;
  const result = await tgCall(botToken, 'createChatInviteLink', {
    chat_id: chatId.trim(),
    name: `adx_${String(clickTag).slice(0, 26)}`,
    expire_date: expireDate,
    member_limit: 1,
  });
  return result.invite_link;
}

export async function registerTelegramWebhook({ botToken, webhookUrl, secretToken }) {
  return tgCall(botToken, 'setWebhook', {
    url: webhookUrl,
    secret_token: secretToken,
    allowed_updates: ['chat_member', 'chat_join_request'],
    drop_pending_updates: false,
  });
}
