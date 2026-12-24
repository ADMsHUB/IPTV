/**
 * Complete Topic Threads catalog for IPSTV CORE Multi-Supergroup routing.
 * Keeps the 7 legacy Archive Core topics plus all 44 recommended topics
 * across 5 structured groups (51 total).
 */

export const TOPIC_GROUPS = [
  {
    id: 'archive_core',
    title: 'Archive Core (Legacy Vault)',
    defaultOpen: true,
    items: [
      { cat: 'configs', defaultName: '⚙️ Configs & Keys', desc: 'কনফিগারেশন ও কী ব্যাকআপ', placeholder: 'e.g. 2' },
      { cat: 'logs', defaultName: '📜 Logs & Audit', desc: 'সিস্টেম লগ আর্কাইভ', placeholder: 'e.g. 4' },
      { cat: 'status', defaultName: '📡 Status Snapshots', desc: 'লাইভ স্ট্যাটাস স্ন্যাপশট', placeholder: 'e.g. 6' },
      { cat: 'firestore', defaultName: '🗄️ Firestore Backups', desc: 'ফায়ারস্টোর ডাটাবেস ব্যাকআপ', placeholder: 'e.g. 8' },
      { cat: 'users_rewards', defaultName: '🎁 Users & Rewards', desc: 'ইউজার ও রিওয়ার্ড স্ন্যাপশট', placeholder: 'e.g. 10' },
      { cat: 'custom_files', defaultName: '📦 Custom Files', desc: 'বড় ফাইল ও কাস্টম আর্কাইভ', placeholder: 'e.g. 12' },
      { cat: 'manifests', defaultName: '🧾 Vault Manifests', desc: 'এনক্রিপ্টেড ম্যানিফেস্ট ইনডেক্স', placeholder: 'e.g. 14' }
    ]
  },
  {
    id: 'core_system',
    title: '1. Core System — অত্যাবশ্যক',
    defaultOpen: false,
    items: [
      { cat: 'general', defaultName: '💬 General', desc: 'সাধারণ আলোচনা', placeholder: 'e.g. 32' },
      { cat: 'announcements', defaultName: '📢 Announcements', desc: 'গুরুত্বপূর্ণ ঘোষণা', placeholder: 'e.g. 33' },
      { cat: 'notifications', defaultName: '🔔 Notifications', desc: 'স্বয়ংক্রিয় নোটিফিকেশন', placeholder: 'e.g. 34' },
      { cat: 'system_events', defaultName: '⚡ System Events', desc: 'সিস্টেমের ইভেন্ট', placeholder: 'e.g. 35' },
      { cat: 'system_errors', defaultName: '🚨 System Errors', desc: 'সিস্টেমের ত্রুটি', placeholder: 'e.g. 36' },
      { cat: 'maintenance', defaultName: '🛠️ Maintenance', desc: 'মেইনটেন্যান্স আপডেট', placeholder: 'e.g. 37' },
      { cat: 'incidents', defaultName: '🔥 Incidents', desc: 'সার্ভার বা সার্ভিস সমস্যা', placeholder: 'e.g. 38' },
      { cat: 'health_checks', defaultName: '💓 Health Checks', desc: 'সার্ভিস হেলথ চেক', placeholder: 'e.g. 39' }
    ]
  },
  {
    id: 'users_support',
    title: '2. Users & Support',
    defaultOpen: false,
    items: [
      { cat: 'users', defaultName: '👥 Users', desc: 'ব্যবহারকারীর তথ্যসংক্রান্ত ইভেন্ট', placeholder: 'e.g. 40' },
      { cat: 'user_activity', defaultName: '📊 User Activity', desc: 'ব্যবহারকারীর কার্যক্রম', placeholder: 'e.g. 41' },
      { cat: 'user_reports', defaultName: '🚩 User Reports', desc: 'ব্যবহারকারীর রিপোর্ট', placeholder: 'e.g. 42' },
      { cat: 'support', defaultName: '🎧 Support', desc: 'কাস্টমার সাপোর্ট', placeholder: 'e.g. 43' },
      { cat: 'bug_reports', defaultName: '🐛 Bug Reports', desc: 'বাগ রিপোর্ট', placeholder: 'e.g. 44' },
      { cat: 'feature_requests', defaultName: '💡 Feature Requests', desc: 'নতুন ফিচারের অনুরোধ', placeholder: 'e.g. 45' },
      { cat: 'feedback', defaultName: '📝 Feedback', desc: 'ব্যবহারকারীর মতামত', placeholder: 'e.g. 46' },
      { cat: 'faq', defaultName: '❓ FAQ', desc: 'সাধারণ প্রশ্ন ও উত্তর', placeholder: 'e.g. 47' }
    ]
  },
  {
    id: 'vault_quota',
    title: '3. Vault & Quota',
    defaultOpen: false,
    items: [
      { cat: 'vault', defaultName: '🏦 Vault', desc: 'Vault সংক্রান্ত কার্যক্রম', placeholder: 'e.g. 48' },
      { cat: 'vault_security', defaultName: '🛡️ Vault Security', desc: 'Vault নিরাপত্তা', placeholder: 'e.g. 49' },
      { cat: 'vault_backup', defaultName: '💾 Vault Backup', desc: 'ব্যাকআপ কার্যক্রম', placeholder: 'e.g. 50' },
      { cat: 'quota', defaultName: '📏 Quota', desc: 'Quota ব্যবস্থাপনা', placeholder: 'e.g. 51' },
      { cat: 'storage', defaultName: '💽 Storage', desc: 'স্টোরেজ ব্যবস্থাপনা', placeholder: 'e.g. 52' },
      { cat: 'file_uploads', defaultName: '⬆️ File Uploads', desc: 'ফাইল আপলোড', placeholder: 'e.g. 53' },
      { cat: 'file_downloads', defaultName: '⬇️ File Downloads', desc: 'ফাইল ডাউনলোড', placeholder: 'e.g. 54' },
      { cat: 'file_sharing', defaultName: '🔗 File Sharing', desc: 'ফাইল শেয়ারিং', placeholder: 'e.g. 55' },
      { cat: 'file_integrity', defaultName: '✅ File Integrity', desc: 'ফাইল যাচাই', placeholder: 'e.g. 56' },
      { cat: 'encryption', defaultName: '🔐 Encryption', desc: 'এনক্রিপশন ইভেন্ট', placeholder: 'e.g. 57' }
    ]
  },
  {
    id: 'bot_infra',
    title: '4. Bot & Infrastructure',
    defaultOpen: false,
    items: [
      { cat: 'bot_activity', defaultName: '🤖 Bot Activity', desc: 'বটের কার্যক্রম', placeholder: 'e.g. 58' },
      { cat: 'bot_errors', defaultName: '⚠️ Bot Errors', desc: 'বটের ত্রুটি', placeholder: 'e.g. 59' },
      { cat: 'bot_commands', defaultName: '⌨️ Bot Commands', desc: 'কমান্ড কার্যক্রম', placeholder: 'e.g. 60' },
      { cat: 'bot_sync', defaultName: '🔄 Bot Sync', desc: 'বট সিঙ্ক', placeholder: 'e.g. 61' },
      { cat: 'api_requests', defaultName: '🌐 API Requests', desc: 'API কার্যক্রম', placeholder: 'e.g. 62' },
      { cat: 'webhooks', defaultName: '🪝 Webhooks', desc: 'Webhook ইভেন্ট', placeholder: 'e.g. 63' },
      { cat: 'database', defaultName: '🗃️ Database', desc: 'ডেটাবেস কার্যক্রম', placeholder: 'e.g. 64' },
      { cat: 'cloudflare', defaultName: '☁️ Cloudflare', desc: 'Cloudflare কার্যক্রম', placeholder: 'e.g. 65' },
      { cat: 'integrations', defaultName: '🧩 Integrations', desc: 'External integrations', placeholder: 'e.g. 66' },
      { cat: 'authentication', defaultName: '🔑 Authentication', desc: 'লগইন ও Authentication', placeholder: 'e.g. 67' }
    ]
  },
  {
    id: 'admin_security',
    title: '5. Administration & Security',
    defaultOpen: false,
    items: [
      { cat: 'admin_activity', defaultName: '🧑‍💼 Admin Activity', desc: 'অ্যাডমিন কার্যক্রম', placeholder: 'e.g. 68' },
      { cat: 'audit_logs', defaultName: '📋 Audit Logs', desc: 'কার্যক্রমের অডিট রেকর্ড', placeholder: 'e.g. 69' },
      { cat: 'security_alerts', defaultName: '🚨 Security Alerts', desc: 'নিরাপত্তা সতর্কতা', placeholder: 'e.g. 70' },
      { cat: 'access_control', defaultName: '🛂 Access Control', desc: 'Access Permission', placeholder: 'e.g. 71' },
      { cat: 'rate_limits', defaultName: '⏱️ Rate Limits', desc: 'API Rate Limit', placeholder: 'e.g. 72' },
      { cat: 'abuse_reports', defaultName: '⛔ Abuse Reports', desc: 'অপব্যবহারের রিপোর্ট', placeholder: 'e.g. 73' },
      { cat: 'moderation', defaultName: '⚖️ Moderation', desc: 'মডারেশন', placeholder: 'e.g. 74' },
      { cat: 'recovery', defaultName: '🛟 Recovery', desc: 'Recovery কার্যক্রম', placeholder: 'e.g. 75' }
    ]
  }
];

function toDomSuffix(cat) {
  return String(cat || '')
    .split('_')
    .map((p) => (p ? p[0].toUpperCase() + p.slice(1) : ''))
    .join('');
}

export const ALL_TOPIC_FIELDS = TOPIC_GROUPS.flatMap((group) =>
  group.items.map((item) => ({
    ...item,
    groupId: group.id,
    groupTitle: group.title,
    label: item.cat,
    inputId: `mTh${toDomSuffix(item.cat)}`,
    nameId: `mTn${toDomSuffix(item.cat)}`
  }))
);

export const ALL_TOPIC_KEYS = ALL_TOPIC_FIELDS.map((f) => f.cat);
