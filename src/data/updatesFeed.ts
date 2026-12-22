import { UpdateAnnouncement } from '../types/shop';

/**
 * Programmer Guide:
 * Add Game News, Price Changes (price_up / price_down), or Promotions here.
 * They render automatically inside the Notification -> Update tab.
 */
export const UPDATE_ANNOUNCEMENTS: UpdateAnnouncement[] = [
  {
    id: 'upd-mlbb-promo',
    type: 'promotion',
    typeLabel: 'Promotion',
    title: 'MLBB Event Skin · Weekly Pass အထူးနှုန်းထား',
    body: 'Event လာတိုင်း နောက်မကျဖို့ MLBB Weekly Pass နှင့် 2x Diamond Package များကို ၂၄ နာရီ Self-Service စနစ်ဖြင့် အသင့်ဝယ်ယူနိုင်ပါပြီ။',
    dateLabel: 'Today',
  },
  {
    id: 'upd-pubg-discount',
    type: 'price_down',
    typeLabel: 'ဈေးလျှော့ခြင်း',
    title: 'PUBG Mobile UC & Royale Pass ဈေးနှုန်း လျှော့ချပေးထားပါသည်',
    body: '60 UC, 325 UC, 660 UC နှင့် Elite Pass Package များကို သက်သာသော နှုန်းထားသစ်ဖြင့် ဝယ်ယူရရှိနိုင်ပါပြီ။',
    dateLabel: '1 day ago',
  },
  {
    id: 'upd-rate-notice',
    type: 'price_up',
    typeLabel: 'ဈေးနှုန်းအသိပေးချက်',
    title: 'Roblox Robux & Arena Breakout Bonds နှုန်းထား အသစ်',
    body: 'Roblox Gift Code နှင့် Arena Breakout Bonds Package များကို ၂၄ နာရီ Self-Service စနစ်ဖြင့် တိုက်ရိုက်ဝယ်ယူနိုင်ပါပြီ။',
    dateLabel: '3 days ago',
  },
  {
    id: 'upd-platform-news',
    type: 'news',
    typeLabel: 'Game သတင်း',
    title: 'Android APK Direct Download · iOS Safari Add to Home ချိတ်ဆက်မှု အဆင့်မြှင့်တင်ခြင်း',
    body: 'Wallet ငွေဖြည့်သွင်းမှုများကို မနက် ၉ နာရီ မှ ည ၉ နာရီအတွင်း ၁၅ မိနစ်အတွင်း အမြန်ဆုံး စစ်ဆေးဆောင်ရွက်ပေးနေပါသည်။',
    dateLabel: '5 days ago',
  },
];
