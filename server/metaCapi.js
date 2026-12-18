import { sha256Lower } from './security.js';

/**
 * Send server-side conversion event to Meta Conversions API (Graph API v21.0)
 * Supports event_id deduplication with browser Meta Pixel & Test Event Code.
 */
export async function sendMetaCapiEvent({
  pixelId,
  accessToken,
  testEventCode = '',
  eventName = 'Subscribe',
  eventId,
  eventSourceUrl,
  clientIp,
  clientUserAgent,
  fbp,
  fbc,
  fbclid,
  externalId,
  customData = {},
}) {
  if (!pixelId || !accessToken) {
    return { sent: false, skipped: true, reason: 'Meta Pixel ID or CAPI Token not configured' };
  }

  // Construct _fbc from fbclid if _fbc cookie wasn't captured yet
  let resolvedFbc = fbc || undefined;
  if (!resolvedFbc && fbclid) {
    resolvedFbc = `fb.1.${Date.now()}.${fbclid}`;
  }

  const userData = {
    client_ip_address: clientIp || undefined,
    client_user_agent: clientUserAgent || undefined,
    fbp: fbp || undefined,
    fbc: resolvedFbc,
    external_id: externalId ? [sha256Lower(externalId)] : undefined,
  };

  // Strip undefined fields cleanly
  for (const key of Object.keys(userData)) {
    if (userData[key] === undefined) delete userData[key];
  }

  const payload = {
    data: [
      {
        event_name: eventName || 'Subscribe',
        event_time: Math.floor(Date.now() / 1000),
        event_id: eventId,
        action_source: 'website',
        event_source_url: eventSourceUrl || undefined,
        user_data: userData,
        custom_data: {
          content_category: 'telegram_channel',
          ...customData,
        },
      },
    ],
  };

  if (testEventCode && testEventCode.trim()) {
    payload.test_event_code = testEventCode.trim();
  }

  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId.trim())}/events?access_token=${encodeURIComponent(accessToken.trim())}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        sent: false,
        skipped: false,
        status: `ERROR_${res.status}`,
        reason: data?.error?.message || JSON.stringify(data),
      };
    }
    return {
      sent: true,
      skipped: false,
      status: `OK_EVENTS_RECEIVED_${data.events_received ?? 1}`,
      raw: data,
    };
  } catch (err) {
    return {
      sent: false,
      skipped: false,
      status: 'NETWORK_ERROR',
      reason: err.message,
    };
  }
}
