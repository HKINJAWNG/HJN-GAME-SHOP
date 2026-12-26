export { GAME_PRODUCTS, GAME_ONLY_PRODUCTS, SOCIAL_APP_PRODUCTS, pkg, srv } from './gamesCatalog';
export { UPDATE_ANNOUNCEMENTS } from './updatesFeed';

export const BRAND_LOGO_PATH = '/assets/aistudio/HJN_GAME_SHOP_-_LOGO__F8BBD5D__23836bfb.png';
export const HERO_IMAGE_PATH = '/assets/aistudio/Picsart_26-12-12_08-20-04-698_ecc2eb68.jpg';
export const SECONDARY_HERO_IMAGE_PATH = '/assets/hero_gaming_armory.jpg';
export const INTRO_VIDEO_PATH = '/assets/intro_web.mp4';
export const INTRO_VIDEO_FALLBACK_PATH = '/assets/intro_web.mp4';
export const DEFAULT_WELCOME_IMAGE_PATH =
  '/assets/aistudio/IMG_20261220_135845_961_bfe59c5d.jpg';
export const ADMIN_CHAT_AVATAR_PATH =
  '/assets/aistudio/HJN_BOT_LOGO_DESIGN__2A2B1D1__a7e0757b.png';

export const HERO_BANNERS = [
  {
    id: 'self-service',
    kicker: 'SELF TOP-UP · RESELLER PRICE',
    title: 'Self Top-Up နှင့် Reseller ဈေးနှုန်းဖြင့် ၂၄ နာရီ ဝယ်ယူပါ',
    subtitle: 'ကိုယ်တိုင်ဖြည့်သွင်းလိုသူများသာမက ပြန်လည်ရောင်းချမည့် Reseller များအတွက်ပါ အထူးသင့်တော်ပါသည်။',
    ctaLabel: 'Top Up',
  },
  {
    id: 'fast-wallet',
    kicker: '≤ 15 MIN WALLET',
    title: 'Wallet ငွေဖြည့်သွင်းမှုကို ၁၅ မိနစ်အတွင်း ဆောင်ရွက်ပေးပါသည်',
    subtitle: 'KBZ Pay, Wave Pay, AYA PAY, UAB PAY တို့ဖြင့် ငွေလွှဲပြေစာတင်ပြီး ငွေဖြည့်ပါ။',
    ctaLabel: 'Wallet ဖြည့်ရန်',
  },
  {
    id: 'multi-platform',
    kicker: 'ANDROID APK · iOS & WEB',
    title: 'Android APK နှင့် iOS Browser (www.hjngameshop.ai.studio) မှ သုံးနိုင်သည်',
    subtitle: 'Android တွင် APK တိုက်ရိုက် Install လုပ်ပြီး iOS တွင် Safari Add to Home ဖြင့် ဝယ်ယူပါ။',
    ctaLabel: 'Install App',
  },
] as const;

export const PAYMENT_PROVIDERS = [
  {
    id: 'kpay',
    name: 'KBZ Pay',
    shortCode: 'KBZ',
    logoUrl: '/assets/aistudio/4799618c3f1316be22f97bd769bd8ca3_0c854900.jpg',
    accountName: 'Hpakawn Htoi',
    accountNumber: '09 766 854 791',
    etaText: 'မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်း ၁၅ မိနစ်အတွင်း ရောက်ရှိမည်',
  },
  {
    id: 'wave',
    name: 'Wave Pay',
    shortCode: 'WAVE',
    logoUrl: '/assets/aistudio/790695bbe15f45106ca4b5985f57a76d_18d74855.jpg',
    accountName: 'Phaw Chi Jar Pan',
    accountNumber: '09 766 854 791',
    etaText: 'မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်း ၁၅ မိနစ်အတွင်း ရောက်ရှိမည်',
  },
  {
    id: 'ayapay',
    name: 'AYA PAY',
    shortCode: 'AYA',
    logoUrl: '/assets/aistudio/32c869493c68ebbc60f5477cdc6a4796_dfdc4650.jpg',
    accountName: 'Phaw Chi Jar Pan',
    accountNumber: '09 766 854 791',
    etaText: 'မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်း ၁၅ မိနစ်အတွင်း ရောက်ရှိမည်',
  },
  {
    id: 'uabpay',
    name: 'UAB PAY',
    shortCode: 'UAB',
    logoUrl: '/assets/aistudio/download_e8d592a7.jpeg',
    accountName: 'Hpauhkyi Ja Pan',
    accountNumber: '09 766 854 791',
    etaText: 'မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်း ၁၅ မိနစ်အတွင်း ရောက်ရှိမည်',
  },
] as const;

export const PLATFORM_CHANNELS = [
  {
    id: 'android',
    platform: 'Android APK',
    title: 'Android Direct APK Install',
    badgeText: 'Android Devices',
    description:
      'Android ဖုန်းအသုံးပြုသူများအနေဖြင့် Play Store သွားစရာမလိုဘဲ Browser မှ APK ဖိုင်ကို တိုက်ရိုက် Download လုပ်၍ ဖုန်းထဲတွင် Install ပြုလုပ်အသုံးပြုနိုင်ပါသည်။',
    actionLabel: 'APK Download လုပ်မည်',
    highlight: 'Direct Browser APK Download',
  },
  {
    id: 'ios-web',
    platform: 'iOS & Web',
    title: 'iOS Safari · Add to Home Screen',
    badgeText: 'iPhone · iPad · PC',
    description:
      'iOS အသုံးပြုသူများအနေဖြင့် Safari Browser တွင် "www.hjngameshop.ai.studio" ဟု ရိုက်ရှာပြီး Share → Add to Home Screen လုပ်၍ App ကဲ့သို့ အသုံးပြုနိုင်ပါသည်။',
    actionLabel: 'Domain Copy ယူမည်',
    highlight: 'www.hjngameshop.ai.studio',
  },
] as const;

export const USER_GUIDE_STEPS = [
  {
    step: '01',
    title: 'Account ဖွင့်နည်း',
    summary: 'ဖုန်းနံပါတ် သို့မဟုတ် Telegram Handle ဖြင့် HJN GAME SHOP Account တစ်ခုကို စက္ကန့်ပိုင်းအတွင်း ဖွင့်လှစ်ပါ။',
    bullets: [
      'Register စာမျက်နှာ သို့မဟုတ် Account မှနေ၍ အမည်၊ ဖုန်းနံပါတ်နှင့် Email ထည့်ပြီး Account ဖွင့်ပါ။',
      'Wallet အသုံးပြုရန်အတွက် Account ဖွင့်ထားရန် မဖြစ်မနေ လိုအပ်ပါသည်။',
      'Account တစ်ခုတည်းဖြင့် Android APK App နှင့် Browser (www.hjngameshop.ai.studio) တို့တွင် ချိတ်ဆက်သုံးနိုင်ပါသည်။',
    ],
  },
  {
    step: '02',
    title: 'Wallet ထဲ ငွေဖြည့်နည်း',
    summary: 'KBZ Pay, Wave Pay, AYA PAY, UAB PAY တို့ဖြင့် ငွေလွှဲပြီး ငွေလွှဲပြေစာ Screenshot ထည့်ကာ ၁၅ မိနစ်အတွင်း ငွေဖြည့်ပါ။',
    bullets: [
      'Top Up (Wallet) စာမျက်နှာမှ နှစ်သက်ရာ ငွေလွှဲမည့်ဘဏ် (KBZ Pay / Wave Pay / AYA PAY / UAB PAY) ကို ရွေးချယ်ပါ။',
      'လွှဲမည့် ပမာဏကို ရွေးချယ်ပြီး ငွေလွှဲပြေစာ Screenshot ဓာတ်ပုံကို ထည့်သွင်းပါ။',
      'မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်း ၁၅ မိနစ်အတွင်း စစ်ဆေးအတည်ပြုပြီး Wallet ထဲသို့ ငွေရောက်ရှိပါမည်။',
    ],
  },
  {
    step: '03',
    title: 'Game Item ဝယ်ယူနည်း',
    summary: 'Wallet ထဲ ငွေရှိရုံဖြင့် ၂၄ နာရီ အချိန်မရွေး ကိုယ်တိုင်ရွေးချယ်ဝယ်ယူနိုင်ပါသည်။',
    bullets: [
      'Home မှ မိမိကစားနေသော Game Card ရှိ Top Up ခလုတ်ကို နှိပ်ပါ။',
      'Server ရွေးချယ်ပြီး ဝယ်ယူလိုသော Item (Diamond / UC / Pass) ကို နှိပ်၍ ID & Server ထည့်ပါ။',
      'အချက်အလက်မှန်ကန်ကြောင်း အမှန်ခြစ်ပြီး "ဝယ်မည်" ကို နှိပ်လိုက်သည်နှင့် ချက်ချင်းရရှိပါမည်။',
    ],
  },
] as const;

export const SUPPORT_CHANNELS = [
  {
    id: 'telegram-channel',
    name: 'TELEGRAM CHANNEL',
    handle: 'https://t.me/hjn_game_shop_channel',
    url: 'https://t.me/hjn_game_shop_channel',
    availability: 'Official Store Updates',
    actionText: 'Copy',
  },
  {
    id: 'telegram-contact',
    name: 'TELEGRAM CONTACT',
    handle: 'https://t.me/hjngameshop',
    url: 'https://t.me/hjngameshop',
    availability: '24/7 Direct Admin Chat',
    actionText: 'Copy',
  },
  {
    id: 'viber',
    name: 'VIBER',
    handle: '09 766 854 791',
    url: 'viber://chat?number=%2B959766854791',
    availability: 'ဒီ ဖုန်းနံပါတ် တစ်ခုဘဲသုံးပါတယ်',
    actionText: 'Copy',
  },
  {
    id: 'phone',
    name: 'PHONE',
    handle: '09 766 854 791',
    url: 'tel:+959766854791',
    availability: '24/7 Direct Call Support',
    actionText: 'Copy',
  },
] as const;

export const HJN_SERVICES_SUMMARY = [
  'ကိုယ်တိုင်ဝယ်ယူသူ (Self Top-Up) နှင့် ပြန်လည်ရောင်းချမည့် Reseller များအတွက် Reseller ဈေးနှုန်းဖြင့် ၂၄ နာရီ ဝယ်ယူနိုင်ခြင်း',
  'Android APK Direct Install နှင့် Browser (www.hjngameshop.ai.studio) မှ အချိန်မရွေး ဝင်ရောက်အသုံးပြုနိုင်ခြင်း',
  'Wallet ငွေဖြည့်သွင်းမှုများကို မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်း ၁၅ မိနစ်အတွင်း ဆောင်ရွက်ပေးခြင်း',
  'Game Item မရောက်သေးပါက ၂၄ နာရီ Customer Support Team မှ တိုက်ရိုက်ဖြေရှင်းပေးခြင်း',
] as const;
