import { q, one } from './db';
import { sendMessage } from './integrations';

export async function notify(userId: number, n: { title: string; body?: string; link?: string; kind?: string; channels?: ('sms' | 'whatsapp' | 'email')[] }) {
  await q('INSERT INTO notifications(user_id,title,body,link,kind) VALUES ($1,$2,$3,$4,$5)', [userId, n.title, n.body ?? null, n.link ?? null, n.kind ?? 'info']);
  if (n.channels?.length) {
    const u = await one<{ phone: string; email: string; notify_channels: string }>('SELECT phone,email,notify_channels FROM users WHERE id=$1', [userId]);
    if (!u) return;
    const allowed = new Set(u.notify_channels.split(','));
    for (const ch of n.channels) {
      if (!allowed.has(ch)) continue;
      await sendMessage(ch, userId, ch === 'email' ? u.email : u.phone, `Hashtag AI: ${n.title}${n.body ? ' — ' + n.body : ''}`);
    }
  }
}
