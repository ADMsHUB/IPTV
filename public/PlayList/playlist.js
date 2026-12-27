'use strict';

(function () {
  const LANG_KEY = 'admxtv_playlist_page_lang_v1';

  const PRIMARY_URL = 'https://axtv.xup.workers.dev/index.m3u';

  const MIRROR_LINKS = [
    {
      id: 'pages_m3u',
      format: 'M3U',
      tag: 'MIRROR',
      url: 'https://axtv.pages.dev/index.m3u',
      filename: 'ADMxTV-pages-index.m3u',
      title: { bn: 'Cloudflare Pages মিরর', en: 'Cloudflare Pages Mirror' },
      note: {
        bn: 'মূল লিংক ব্যস্ত থাকলে বা নেটওয়ার্ক সীমাবদ্ধতায় এই বিকল্প লিংকটি ব্যবহার করুন।',
        en: 'Fast backup mirror served from Cloudflare Pages when the primary edge route is busy.'
      }
    },
    {
      id: 'api_m3u',
      format: 'M3U',
      tag: 'DIRECT',
      url: 'https://ipxtv.xup.workers.dev/index.m3u',
      filename: 'ADMxTV-direct-index.m3u',
      title: { bn: 'ডাইরেক্ট API অরিজিন', en: 'Direct API Origin' },
      note: {
        bn: 'সরাসরি মূল API সার্ভার থেকে লাইভ M3U প্লেলিস্ট লোড করে।',
        en: 'Connects directly to the live playlist generator endpoint.'
      }
    },
    {
      id: 'iptv_alias_m3u',
      format: 'M3U',
      tag: 'ALIAS',
      url: 'https://axtv.xup.workers.dev/iptv/index.m3u',
      filename: 'ADMxTV-iptv-index.m3u',
      title: { bn: 'IPTV পাথ এলিয়াস (.m3u)', en: 'IPTV Path Alias (.m3u)' },
      note: {
        bn: 'যে প্লেয়ার বা সেটআপে /iptv/index.m3u ফরম্যাট প্রয়োজন তার জন্য।',
        en: 'Compatibility path alias for players expecting /iptv/index.m3u.'
      }
    },
    {
      id: 'edge_m3u8',
      format: 'M3U8',
      tag: 'HLS',
      url: 'https://axtv.xup.workers.dev/iptv/index.m3u8',
      filename: 'ADMxTV-index.m3u8',
      title: { bn: 'HLS প্লেলিস্ট (.m3u8)', en: 'HLS Format Feed (.m3u8)' },
      note: {
        bn: 'একই চ্যানেল তালিকা .m3u8 এক্সটেনশনে — স্মার্ট টিভি ও iOS অ্যাপের জন্য উপযোগী।',
        en: 'Same live channel lineup delivered with a .m3u8 extension for Smart TV and iOS apps.'
      }
    },
    {
      id: 'pages_m3u8',
      format: 'M3U8',
      tag: 'MIRROR',
      url: 'https://axtv.pages.dev/iptv/index.m3u8',
      filename: 'ADMxTV-pages-index.m3u8',
      title: { bn: 'Pages মিরর (.m3u8)', en: 'Pages Mirror (.m3u8)' },
      note: {
        bn: '.m3u8 ফরম্যাটের ব্যাকআপ লিংক — একই চ্যানেল, বিকল্প ডোমেইন।',
        en: 'Backup mirror for players configured specifically for .m3u8 URLs.'
      }
    }
  ];

  const I18N = {
    bn: {
      eyebrow: 'ADMxTV • অফিসিয়াল প্লেলিস্ট লিংক',
      hero_title_1: 'IPTV প্লেলিস্ট',
      hero_title_2: 'লিংক ও ব্যবহার',
      hero_sub: 'যেকোনো IPTV প্লেয়ারে সরাসরি ব্যবহারের জন্য ADMxTV-এর অফিসিয়াল M3U / M3U8 লিংক এবং ধাপে ধাপে সেটআপ নির্দেশিকা।',
      links_heading: 'প্লেলিস্ট লিংকসমূহ',
      links_sub: 'মূল লিংকটি কপি করে আপনার পছন্দের IPTV প্লেয়ারে বসান। একটি ব্যস্ত থাকলে মিরর লিংক ব্যবহার করুন।',
      legend_free: 'বিনামূল্যে • লগইন ছাড়াই',
      badge_recommended: 'প্রস্তাবিত • মূল লিংক',
      primary_label: 'ADMxTV Official Playlist (Primary Feed)',
      primary_desc: 'সর্বোচ্চ গতির মূল প্লেলিস্ট লিংক — সব লাইভ টিভি, স্পোর্টস ও আপডেটেড চ্যানেল স্বয়ংক্রিয়ভাবে সিঙ্ক হয়।',
      btn_copy: 'লিংক কপি করুন',
      btn_copied: 'কপি হয়েছে!',
      btn_download: 'M3U ডাউনলোড',
      btn_open: 'খুলুন',
      btn_copy_short: 'কপি',
      btn_copy_primary_short: 'মূল লিংক কপি',
      guide_heading: 'কীভাবে ব্যবহার করবেন',
      guide_sub: 'আপনার ডিভাইস নির্বাচন করুন এবং নিচের সহজ ধাপগুলো অনুসরণ করুন।',
      apps_label: 'জনপ্রিয় অ্যাপ:',
      tips_heading: 'দরকারি তথ্য ও সমাধান',
      tip1_title: '.m3u নাকি .m3u8?',
      tip1_desc: 'দুটি লিংকেই একই চ্যানেল তালিকা থাকে। বেশিরভাগ অ্যাপে .m3u ভালো কাজ করে। কোনো প্লেয়ার শুধু HLS ফরম্যাট চাইলে .m3u8 লিংক ব্যবহার করুন।',
      tip2_title: 'অটো-আপডেট সেটিংস',
      tip2_desc: 'প্লেয়ারে Auto-Update চালু রেখে সময়সীমা ৬ থেকে ১২ ঘণ্টা সেট করুন। এতে নতুন চ্যানেল ও ফিক্স করা স্ট্রিমগুলো নিজে থেকেই আপডেট হবে।',
      tip3_title: 'লিংক কাজ না করলে',
      tip3_desc: 'একটি লিংক লোড না হলে ওপরের Mirror বা Direct API লিংক চেষ্টা করুন, ইন্টারনেট/DNS যাচাই করুন এবং অ্যাপ থেকে ম্যানুয়ালি Refresh দিন।',
      toast_copied: 'প্লেলিস্ট লিংক কপি করা হয়েছে!',
      toast_fail: 'কপি করা যায়নি — লিংকটি সিলেক্ট করে ম্যানুয়ালি কপি করুন।'
    },
    en: {
      eyebrow: 'ADMxTV • Official Playlist Links',
      hero_title_1: 'IPTV Playlist',
      hero_title_2: 'Links & Setup Guide',
      hero_sub: 'Official ADMxTV M3U and M3U8 playlist URLs with clear step-by-step instructions for every IPTV player.',
      links_heading: 'Playlist URLs',
      links_sub: 'Copy the primary link into your preferred IPTV app. Use a mirror link if your network cannot reach the primary host.',
      legend_free: 'Free • No Sign-In Required',
      badge_recommended: 'Recommended • Primary',
      primary_label: 'ADMxTV Official Playlist (Primary Feed)',
      primary_desc: 'Fastest edge-cached playlist URL containing automatically synced Live TV, Sports, and updated streams.',
      btn_copy: 'Copy Link',
      btn_copied: 'Copied!',
      btn_download: 'Download M3U',
      btn_open: 'Open',
      btn_copy_short: 'Copy',
      btn_copy_primary_short: 'Copy Primary',
      guide_heading: 'How to Use',
      guide_sub: 'Pick your device below and follow the four quick steps.',
      apps_label: 'Recommended players:',
      tips_heading: 'Tips & Troubleshooting',
      tip1_title: '.m3u vs .m3u8',
      tip1_desc: 'Both extensions serve the exact same channel lineup. Use .m3u for most IPTV apps, or .m3u8 if your player specifically requires it.',
      tip2_title: 'Auto-Refresh Interval',
      tip2_desc: 'Enable playlist auto-update in your player and set it to every 6 to 12 hours so updated streams load automatically.',
      tip3_title: 'If a Link Fails to Load',
      tip3_desc: 'Switch to a Mirror or Direct API URL above, check your internet or DNS settings, and refresh the playlist inside your app.',
      toast_copied: 'Playlist link copied to clipboard!',
      toast_fail: 'Could not copy automatically — select the URL and copy manually.'
    }
  };

  const GUIDES = {
    android: {
      icon: 'fab fa-android',
      title: { bn: 'Android ফোন ও Android TV সেটআপ', en: 'Android Phone & Android TV Setup' },
      subtitle: {
        bn: 'Televizo, TiviMate বা OTT Navigator অ্যাপে ১ মিনিটেই সেটআপ করুন।',
        en: 'Add the playlist in under a minute with Televizo, TiviMate, or OTT Navigator.'
      },
      apps: ['Televizo', 'TiviMate', 'OTT Navigator', 'IPTV Smarters'],
      steps: [
        {
          t: { bn: 'লিংক কপি করুন', en: 'Copy the Playlist URL' },
          d: {
            bn: 'ওপরের মূল লিংক (https://axtv.xup.workers.dev/index.m3u) এর পাশে “লিংক কপি করুন” বাটনে ট্যাপ করুন।',
            en: 'Tap “Copy Link” on the primary URL (https://axtv.xup.workers.dev/index.m3u).'
          }
        },
        {
          t: { bn: 'প্লেয়ার অ্যাপ খুলুন', en: 'Open Your IPTV App' },
          d: {
            bn: 'Televizo বা TiviMate ওপেন করে Add Playlist → New M3U Playlist (অথবা Add URL) নির্বাচন করুন।',
            en: 'Open Televizo or TiviMate, then choose Add Playlist → New M3U Playlist (or Enter URL).'
          }
        },
        {
          t: { bn: 'লিংক ও নাম বসান', en: 'Paste URL & Name It' },
          d: {
            bn: 'Playlist Name ঘরে ADMxTV লিখুন এবং Link/URL ঘরে কপি করা লিংকটি পেস্ট করুন।',
            en: 'Type “ADMxTV” as the playlist name and paste the copied URL into the Playlist URL field.'
          }
        },
        {
          t: { bn: 'সেভ করে দেখা শুরু করুন', en: 'Save & Refresh' },
          d: {
            bn: 'Save/Next চাপুন। কয়েক সেকেন্ডেই সব চ্যানেল ও ক্যাটাগরি লোড হয়ে যাবে। Auto-Update ৬–১২ ঘণ্টা রাখুন।',
            en: 'Save the playlist and wait a few seconds for channels to load. Set auto-update to 6–12 hours.'
          }
        }
      ]
    },
    desktop: {
      icon: 'fas fa-laptop',
      title: { bn: 'Windows, macOS ও Linux সেটআপ', en: 'Windows, macOS & Linux Setup' },
      subtitle: {
        bn: 'VLC Media Player দিয়ে কোনো অ্যাকাউন্ট ছাড়াই সরাসরি চ্যানেল দেখুন।',
        en: 'Stream directly with VLC Media Player or Kodi — no login required.'
      },
      apps: ['VLC Media Player', 'Kodi (PVR IPTV Simple)', 'MPV', 'PotPlayer'],
      steps: [
        {
          t: { bn: 'VLC ওপেন করুন', en: 'Open VLC Media Player' },
          d: {
            bn: 'কম্পিউটারে VLC চালু করে উপরের মেনু থেকে Media → Open Network Stream (শর্টকাট: Ctrl + N / Cmd + N) ক্লিক করুন।',
            en: 'Launch VLC and click Media → Open Network Stream (shortcut: Ctrl + N on Windows/Linux, Cmd + N on Mac).'
          }
        },
        {
          t: { bn: 'লিংক পেস্ট করুন', en: 'Paste the M3U Link' },
          d: {
            bn: '“Please enter a network URL” ঘরে কপি করা ADMxTV লিংকটি পেস্ট করুন এবং Play বাটনে ক্লিক করুন।',
            en: 'Paste the ADMxTV M3U link into the Network URL input box and press Play.'
          }
        },
        {
          t: { bn: 'চ্যানেল তালিকা খুলুন', en: 'Show Playlist Drawer' },
          d: {
            bn: 'সব চ্যানেল একসাথে দেখতে View → Playlist (শর্টকাট: Ctrl + L) চাপুন।',
            en: 'Open View → Playlist (shortcut: Ctrl + L) to browse and switch between all live channels.'
          }
        },
        {
          t: { bn: 'অফলাইন ফাইল (ঐচ্ছিক)', en: 'Or Download the .M3U File' },
          d: {
            bn: 'চাইলে “M3U ডাউনলোড” বাটনে ক্লিক করে ফাইলটি সেভ করে ডাবল-ক্লিক করেও VLC-তে চালাতে পারবেন।',
            en: 'Alternatively click “Download M3U” above and double-click the saved file to open it directly in VLC.'
          }
        }
      ]
    },
    ios: {
      icon: 'fab fa-apple',
      title: { bn: 'iPhone ও iPad (iOS) সেটআপ', en: 'iPhone & iPad (iOS) Setup' },
      subtitle: {
        bn: 'UHF, GSE Smart IPTV অথবা VLC for Mobile-এ সহজেই চালান।',
        en: 'Use UHF, GSE Smart IPTV, or VLC for Mobile with either .m3u or .m3u8 links.'
      },
      apps: ['UHF', 'GSE Smart IPTV', 'VLC for Mobile', 'IPTVX'],
      steps: [
        {
          t: { bn: '.m3u বা .m3u8 কপি করুন', en: 'Copy .m3u or .m3u8 Link' },
          d: {
            bn: 'ওপরের মূল .m3u লিংক কপি করুন; কোনো অ্যাপ শুধু .m3u8 চাইলে HLS লিংকটি কপি করুন।',
            en: 'Copy the primary .m3u link — or grab the .m3u8 link if your iOS player prefers it.'
          }
        },
        {
          t: { bn: 'প্লেলিস্ট যোগ করুন', en: 'Tap Add Playlist' },
          d: {
            bn: 'অ্যাপ খুলে “+” বাটনে ট্যাপ করুন এবং Add M3U URL / Remote Playlist নির্বাচন করুন।',
            en: 'Open your iOS IPTV player, tap “+”, and select Add M3U URL or Remote Playlist.'
          }
        },
        {
          t: { bn: 'নাম ও URL সেভ করুন', en: 'Paste URL & Save' },
          d: {
            bn: 'নাম দিন ADMxTV, লিংকটি পেস্ট করুন এবং Add/Done ট্যাপ করুন।',
            en: 'Name it ADMxTV, paste the link into the URL box, and tap Save / Done.'
          }
        },
        {
          t: { bn: 'স্ট্রিম চালু করুন', en: 'Start Watching' },
          d: {
            bn: 'তালিকা লোড হলে যেকোনো চ্যানেলে ট্যাপ করুন। বাফারিং হলে অ্যাপে Hardware Decoding চালু করুন।',
            en: 'Tap any channel to stream. Enable hardware decoding in player settings for smoother playback.'
          }
        }
      ]
    },
    web: {
      icon: 'fas fa-globe',
      title: { bn: 'ওয়েব ব্রাউজার ও ADMxTV প্লেয়ার', en: 'Web Browser & ADMxTV Player' },
      subtitle: {
        bn: 'কোনো এক্সটার্নাল অ্যাপ ইনস্টল ছাড়াই সরাসরি ব্রাউজারে ব্যবহার করুন।',
        en: 'No external player install needed — load the M3U link right in the browser.'
      },
      apps: ['ADMxTV WEB Player', 'Chrome / Edge / Safari'],
      steps: [
        {
          t: { bn: 'লিংক কপি করুন', en: 'Copy the Playlist URL' },
          d: {
            bn: 'ওপরের “লিংক কপি করুন” বাটনে ক্লিক করে মূল M3U লিংকটি কপি করে রাখুন।',
            en: 'Click “Copy Link” on any ADMxTV M3U or M3U8 URL above.'
          }
        },
        {
          t: { bn: 'WEB Player খুলুন', en: 'Open ADMxTV WEB Player' },
          d: {
            bn: 'উপরের মেনু থেকে WEB Player ওপেন করুন এবং Add Playlist (+ আইকন) অপশনে যান।',
            en: 'Open WEB Player from the top navigation bar and choose Add Playlist.'
          }
        },
        {
          t: { bn: 'URL বসিয়ে Add করুন', en: 'Paste & Add Playlist' },
          d: {
            bn: 'নাম ঘরে ADMxTV ও URL ঘরে কপি করা লিংকটি বসিয়ে Add Playlist বাটনে ক্লিক করুন।',
            en: 'Enter a name and paste the copied M3U URL, then confirm Add Playlist.'
          }
        },
        {
          t: { bn: 'সরাসরি স্ট্রিম করুন', en: 'Play Instantly' },
          d: {
            bn: 'লোড হওয়া চ্যানেল তালিকা থেকে সার্চ বা ক্যাটাগরি ফিল্টার করে তাৎক্ষণিক দেখা শুরু করুন।',
            en: 'Filter by category or search channels to watch immediately inside your browser.'
          }
        }
      ]
    }
  };

  const FAQS = [
    {
      q: {
        bn: 'এই প্লেলিস্ট ব্যবহার করতে কি কোনো অ্যাকাউন্ট বা টাকা লাগে?',
        en: 'Do I need an account or payment to use these playlist links?'
      },
      a: {
        bn: 'না। ওপরের সব অফিসিয়াল প্লেলিস্ট লিংক সম্পূর্ণ বিনামূল্যে এবং কোনো লগইন ছাড়াই যেকোনো IPTV প্লেয়ারে ব্যবহার করা যায়।',
        en: 'No. All official playlist URLs on this page are free to use with no sign-in required.'
      }
    },
    {
      q: {
        bn: 'কোনো নির্দিষ্ট চ্যানেল না চললে কী করব?',
        en: 'What should I do if a specific channel does not play?'
      },
      a: {
        bn: 'প্রথমে আপনার প্লেয়ারে প্লেলিস্ট Refresh করুন। তারপরও না চললে অন্য একটি Mirror লিংক ব্যবহার করুন অথবা কিছুক্ষণ পর আবার চেষ্টা করুন।',
        en: 'Refresh the playlist inside your app first. If the whole feed fails to load, switch to one of the Mirror or Direct API URLs above.'
      }
    },
    {
      q: {
        bn: 'একটি আনলিস্টেড বা প্রাইভেট প্লেলিস্ট লিংক কীভাবে চালাব?',
        en: 'How do I use an unlisted playlist link with a ?token= parameter?'
      },
      a: {
        bn: 'অন্য প্লেয়ারে ঠিক একইভাবে সম্পূর্ণ লিংকটি (?token= অংশসহ) কপি করে M3U URL ঘরে বসিয়ে সেভ করুন।',
        en: 'Paste the full URL including the ?token= query parameter into your IPTV player just like a normal M3U link.'
      }
    },
    {
      q: {
        bn: 'EPG বা লোগো না দেখালে কী করতে হবে?',
        en: 'What if channel logos or categories look missing?'
      },
      a: {
        bn: 'প্লেলিস্টে আগে থেকেই group-title ও tvg-logo যুক্ত থাকে। প্লেয়ারের Settings → Playlist → Show Logos/Groups চালু আছে কিনা নিশ্চিত করুন।',
        en: 'Categories (group-title) and logos (tvg-logo) are included inside the playlist. Make sure logo and group display are enabled in your app settings.'
      }
    }
  ];

  let currentLang = 'bn';
  let currentDevice = 'android';

  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'bn') currentLang = saved;
  } catch (_) {}

  function t(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key;
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function notify(msg) {
    if (window.ADMxTVPortal && typeof window.ADMxTVPortal.showPortalToast === 'function') {
      window.ADMxTVPortal.showPortalToast(msg);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  async function copyUrl(url, triggerBtn) {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        ok = true;
      } else {
        ok = fallbackCopy(url);
      }
    } catch (_) {
      ok = fallbackCopy(url);
    }

    if (ok) {
      notify(t('toast_copied'));
      if (triggerBtn) {
        const span = triggerBtn.querySelector('span');
        const icon = triggerBtn.querySelector('i');
        const origText = span ? span.textContent : '';
        const origClass = icon ? icon.className : '';
        triggerBtn.classList.add('copied');
        if (span) span.textContent = t('btn_copied');
        if (icon) icon.className = 'fas fa-check';
        clearTimeout(triggerBtn._copyTimer);
        triggerBtn._copyTimer = setTimeout(() => {
          triggerBtn.classList.remove('copied');
          if (span) span.textContent = origText;
          if (icon) icon.className = origClass;
        }, 1800);
      }
    } else {
      notify(t('toast_fail'));
    }
  }

  function applyStaticI18n() {
    document.documentElement.lang = currentLang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && I18N[currentLang][key] != null) {
        el.textContent = I18N[currentLang][key];
      }
    });
    const bnBtn = document.getElementById('plgLangBn');
    const enBtn = document.getElementById('plgLangEn');
    if (bnBtn) {
      bnBtn.classList.toggle('active', currentLang === 'bn');
      bnBtn.setAttribute('aria-pressed', currentLang === 'bn' ? 'true' : 'false');
    }
    if (enBtn) {
      enBtn.classList.toggle('active', currentLang === 'en');
      enBtn.setAttribute('aria-pressed', currentLang === 'en' ? 'true' : 'false');
    }
  }

  function renderMirrors() {
    const grid = document.getElementById('plgMirrorsGrid');
    if (!grid) return;
    grid.innerHTML = MIRROR_LINKS.map((item) => {
      const badgeCls = item.format === 'M3U8' ? 'plg-badge format' : 'plg-badge';
      return `
        <article class="plg-link-card">
          <div class="plg-link-head">
            <div class="plg-link-title">${esc(item.title[currentLang])}</div>
            <div style="display:flex;gap:6px;align-items:center;">
              <span class="${badgeCls}">${esc(item.format)}</span>
              <span class="plg-badge">${esc(item.tag)}</span>
            </div>
          </div>
          <p class="plg-link-note">${esc(item.note[currentLang])}</p>
          <div class="plg-url-box"><code>${esc(item.url)}</code></div>
          <div class="plg-link-actions">
            <button type="button" class="plg-mini-btn copy" data-copy-url="${esc(item.url)}" aria-label="${esc(t('btn_copy'))}: ${esc(item.url)}">
              <i class="far fa-copy" aria-hidden="true"></i>
              <span>${esc(t('btn_copy_short'))}</span>
            </button>
            <a href="${esc(item.url)}" download="${esc(item.filename)}" class="plg-mini-btn" aria-label="${esc(t('btn_download'))}: ${esc(item.filename)}">
              <i class="fas fa-download" aria-hidden="true"></i>
            </a>
            <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" class="plg-mini-btn" aria-label="${esc(t('btn_open'))}: ${esc(item.url)}">
              <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i>
            </a>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderGuide() {
    const guide = GUIDES[currentDevice] || GUIDES.android;
    const metaEl = document.getElementById('plgGuideMeta');
    const stepsEl = document.getElementById('plgStepsGrid');
    const appsEl = document.getElementById('plgAppsBar');
    if (metaEl) {
      metaEl.innerHTML = `
        <div>
          <h3><i class="${esc(guide.icon)}" aria-hidden="true"></i> ${esc(guide.title[currentLang])}</h3>
          <p>${esc(guide.subtitle[currentLang])}</p>
        </div>
      `;
    }
    if (stepsEl) {
      stepsEl.innerHTML = guide.steps.map((s, idx) => `
        <div class="plg-step-card">
          <div class="plg-step-num">0${idx + 1}</div>
          <h4>${esc(s.t[currentLang])}</h4>
          <p>${esc(s.d[currentLang])}</p>
        </div>
      `).join('');
    }
    if (appsEl) {
      appsEl.innerHTML = `
        <span class="plg-apps-label">${esc(t('apps_label'))}</span>
        ${guide.apps.map((a) => `<span class="plg-app-chip">${esc(a)}</span>`).join('')}
      `;
    }
    document.querySelectorAll('.plg-tab').forEach((btn) => {
      const active = btn.getAttribute('data-device') === currentDevice;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function renderFaqs() {
    const el = document.getElementById('plgFaqList');
    if (!el) return;
    el.innerHTML = FAQS.map((f, idx) => `
      <details class="faq-item"${idx === 0 ? ' open' : ''}>
        <summary>
          <span>${esc(f.q[currentLang])}</span>
          <i class="fas fa-chevron-down" aria-hidden="true"></i>
        </summary>
        <div class="faq-answer">${esc(f.a[currentLang])}</div>
      </details>
    `).join('');
  }

  function renderAll() {
    applyStaticI18n();
    renderMirrors();
    renderGuide();
    renderFaqs();
  }

  function setLang(lang) {
    if (lang !== 'bn' && lang !== 'en') return;
    currentLang = lang;
    try { localStorage.setItem(LANG_KEY, lang); } catch (_) {}
    renderAll();
  }

  function bindEvents() {
    document.getElementById('plgLangBn')?.addEventListener('click', () => setLang('bn'));
    document.getElementById('plgLangEn')?.addEventListener('click', () => setLang('en'));

    document.querySelectorAll('.plg-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dev = btn.getAttribute('data-device');
        if (dev && GUIDES[dev]) {
          currentDevice = dev;
          renderGuide();
        }
      });
    });

    document.addEventListener('click', (e) => {
      const copyBtn = e.target && e.target.closest ? e.target.closest('[data-copy-url]') : null;
      if (!copyBtn) return;
      const url = copyBtn.getAttribute('data-copy-url') || PRIMARY_URL;
      copyUrl(url, copyBtn);
    });
  }

  bindEvents();
  renderAll();
})();
