// 文言（日・英）
window.TAG = '#高速餅つき遊戯'
window.SITE = 'https://tom3games.com/play/nara-mochitsuki/'
window.RANKS = [
  { min: 0, ja: '見習い職人', en: 'Apprentice' },
  { min: 5000, ja: '一人前の職人', en: 'Journeyman' },
  { min: 10000, ja: '奈良の名人', en: 'Master of Nara' },
  { min: 17000, ja: '高速餅つきの神', en: 'God of Speed Pounding' },
  { min: 26000, ja: '奈良の伝説', en: 'Legend of Nara' },
]
window.TXT = {
  ja: {
    title: '奈良高速餅つき選手権', sub: '相方の手だけは、つくな', start: 'はじめる', how: '遊び方', again: 'もう一回',
    left: '残り', orders: '本日の注文', sales: '売上', wait: '待ち', ppl: '人', combo: 'コンボ',
    guideTouch: 'タップで杵を振る　手が臼にある時は振らない', guidePC: 'クリックかスペースで振る　手が臼にある時は振らない',
    howT: '遊び方',
    how1: '杵を振る', how1s: '画面のどこでもタップ（PC はクリックかスペース）。一回で一つき',
    how2: '手が臼にある時は振らない', how2s: '相方は桶の水に手をつけて、前かがみになってから臼に手を入れる。手が引っこんだら振る',
    how3: '注文をさばく', how3s: '五回ほどつくと一個できあがる。待たせたお客は帰る。手が抜けた直後のギリギリで振ると、ひとつきが重くて高く売れる',
    howNote: '後半ほどお客が増え、相方も速くなる。鹿が来ると相方はよそ見をする',
    howCredit: 'Audio: rubberduck / AntumDeluge / bart / PWL / Kenney / Kistol / StarNinjas / crueltyinc / eXpl0it3r / Scott Harding (CC0), Work With Sounds / Torsten Nilsson (CC BY 4.0)　Models: Kenney, Quaternius (CC0)',
    close: 'もどる', end: 'そこまで',
    ev: { group: ['団体のお客様', '個'], vip: ['VIP 至急', '個'], bus: ['観光バス到着', '個'], rush: ['注文ラッシュ', ''], deer: ['鹿が来た', ''], new: ['新規注文', '個'] },
    resT: '本日の売上', made: '完成', pieces: '個', yen: '円', maxCombo: '最高コンボ', fails: '失敗', slaps: 'うち手を叩いた', lost: '帰ったお客', times: '回',
    best: '自己ベスト', newBest: '自己ベスト更新',
    say: (h, l) => h >= 4 ? '相方「明日から別の人とつく」' : h >= 2 ? '相方「…次はないで」' : h === 1 ? '相方「一回は許す」' : l >= 10 ? '相方「手は無事。お客は帰った」' : '相方「今日は手が無事や」',
    shareText: (r, n, y, h) => `奈良高速餅つき選手権で「${r}」\n${n}個・${y}円・相方の手を${h}回叩いた`,
    muteOn: '音を出す', muteOff: '音を消す', lang: 'EN', ready: '臼をあたため中',
  },
  en: {
    title: 'Nara Speed Mochi Pounding', sub: 'Never hit your partner\'s hand', start: 'Start', how: 'How to play', again: 'Again',
    left: 'Time', orders: 'Orders', sales: 'Sales', wait: 'Line', ppl: '', combo: 'combo',
    guideTouch: 'Tap to swing. Not while the hand is in the mortar', guidePC: 'Click or Space to swing. Not while the hand is in',
    howT: 'How to play',
    how1: 'Swing the mallet', how1s: 'Tap anywhere (Click or Space on PC). One tap, one pound',
    how2: 'Wait for the hand', how2s: 'Your partner wets his hand in the bucket and leans in before reaching into the mortar. Swing once the hand is out',
    how3: 'Fill the orders', how3s: 'About five pounds make one mochi. Customers who wait too long leave. A close call right after the hand leaves sells higher',
    howNote: 'More customers come later and your partner speeds up. When a deer shows up, he gets distracted',
    howCredit: 'Audio: rubberduck / AntumDeluge / bart / PWL / Kenney / Kistol / StarNinjas / crueltyinc / eXpl0it3r / Scott Harding (CC0), Work With Sounds / Torsten Nilsson (CC BY 4.0)  Models: Kenney, Quaternius (CC0)',
    close: 'Back', end: 'Time!',
    ev: { group: ['Group', ''], vip: ['VIP rush', ''], bus: ['Tour bus', ''], rush: ['Order rush', ''], deer: ['A deer!', ''], new: ['New order', ''] },
    resT: 'Today\'s sales', made: 'Made', pieces: '', yen: ' yen', maxCombo: 'Best combo', fails: 'Fails', slaps: 'hands hit', lost: 'Left angry', times: '',
    best: 'Best', newBest: 'New best',
    say: (h, l) => h >= 4 ? 'Partner: "I\'m finding a new partner."' : h >= 2 ? 'Partner: "Next time, I quit."' : h === 1 ? 'Partner: "Once. I forgive you once."' : l >= 10 ? 'Partner: "My hand is fine. The customers left."' : 'Partner: "My hand survived today."',
    shareText: (r, n, y, h) => `Nara Speed Mochi Pounding: "${r}"\n${n} mochi, ${y} yen, hit my partner's hand ${h} times`,
    muteOn: 'Sound on', muteOff: 'Sound off', lang: '日本語', ready: 'Warming the mortar',
  },
}
