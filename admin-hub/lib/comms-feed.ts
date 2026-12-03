import { mergeFeed, type CommsItem } from '@/lib/comms';
import { latestEmails } from '@/lib/connectors/email';
import { listLedgerThreadsAsCommsItems } from '@/lib/email-ledger';
import { recentChats } from '@/lib/connectors/whatsapp';
import { recentMessages } from '@/lib/connectors/slack';
import { isFilming, demoComms } from '@/lib/demo-mode';
import { runtimeEnv } from '@/lib/creds';

function mergeEmailFeedItems(liveEmails: CommsItem[], ledgerEmails: CommsItem[]): CommsItem[] {
  if (ledgerEmails.length === 0) return liveEmails;
  if (liveEmails.length === 0) return ledgerEmails;

  const byThreadId = new Map<string, CommsItem>();
  const extra: CommsItem[] = [];

  for (const item of liveEmails) {
    if (item.threadId) {
      byThreadId.set(item.threadId, item);
    } else {
      extra.push(item);
    }
  }

  for (const ledgerItem of ledgerEmails) {
    if (ledgerItem.threadId && byThreadId.has(ledgerItem.threadId)) {
      const live = byThreadId.get(ledgerItem.threadId)!;
      const liveTs = Date.parse(live.ts);
      const ledgerTs = Date.parse(ledgerItem.ts);
      const newerTs =
        Number.isFinite(ledgerTs) && (!Number.isFinite(liveTs) || ledgerTs > liveTs)
          ? ledgerItem.ts
          : live.ts;
      byThreadId.set(ledgerItem.threadId, {
        ...live,
        ts: newerTs,
        unread: Math.max(live.unread ?? 0, ledgerItem.unread ?? 0),
        account: ledgerItem.account ?? live.account,
        lastDirection: ledgerItem.lastDirection ?? live.lastDirection,
        deliveryStatus: ledgerItem.deliveryStatus ?? live.deliveryStatus,
        leadTemperature: ledgerItem.leadTemperature ?? live.leadTemperature,
        replyIntent: ledgerItem.replyIntent ?? live.replyIntent,
        intentReason: ledgerItem.intentReason ?? live.intentReason,
        bookingLinkSent: ledgerItem.bookingLinkSent ?? live.bookingLinkSent,
        nextActionStatus: ledgerItem.nextActionStatus ?? live.nextActionStatus,
        lead: ledgerItem.lead ?? live.lead,
      });
    } else if (ledgerItem.threadId) {
      byThreadId.set(ledgerItem.threadId, ledgerItem);
    } else {
      extra.push(ledgerItem);
    }
  }

  return [...byThreadId.values(), ...extra];
}

/** Gather the unified comms feed from every source that is reachable. */
export async function gatherCommsFeed(limit = 40): Promise<CommsItem[]> {
  // Filming mode: scripted stand-in (lib/demo-mode.ts)
  if (isFilming()) return demoComms().slice(0, limit);
  // Each source is asked for as much as the caller wants. The old fixed 15/5/15
  // capped WhatsApp at the 15 newest chats however large the request, so unread
  // sitting in older chats never reached the feed at all.
  const per = Math.max(15, Math.min(limit, 200));
  const [whatsapp, email, ledgerEmail, slack] = await Promise.allSettled([
    recentChats(per),
    latestEmails(Math.min(per, 50)),
    listLedgerThreadsAsCommsItems(Math.min(per, 40)),
    runtimeEnv().SLACK_BOT_TOKEN
      ? recentMessages(per).then((messages) =>
          messages.map(
            (m): CommsItem => ({
              source: 'slack',
              title: `#${m.channel} — ${m.user}`,
              sender: m.user,
              replyTo: m.channel,
              preview: m.text.slice(0, 140),
              ts: new Date(Number(m.ts) * 1000).toISOString(),
            }),
          ),
        )
      : Promise.resolve([] as CommsItem[]),
  ]);
  const liveEmailItems = email.status === 'fulfilled' ? email.value : [];
  const ledgerEmailItems = ledgerEmail.status === 'fulfilled' ? ledgerEmail.value : [];
  const items: CommsItem[] = [
    ...(whatsapp.status === 'fulfilled' ? whatsapp.value : []),
    ...mergeEmailFeedItems(liveEmailItems, ledgerEmailItems),
    ...(slack.status === 'fulfilled' ? slack.value : []),
  ];
  return mergeFeed(items, limit);
}
