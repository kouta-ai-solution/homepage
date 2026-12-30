/* マスターデータ：営業設定・メニュー・スタッフの唯一の参照元 */
window.LUEUR = window.LUEUR || {};

LUEUR.data = {
  hours: {
    open: '10:00',
    close: '19:00',
    slotMinutes: 30,
    closedWeekdays: [2], // 0=日 … 6=土（2=火曜日）
    bookFromDays: 1,     // 翌日から
    bookToDays: 30       // 30日後まで
  },

  menus: [
    { id: 'care', name: 'ハンドケア', description: '爪の形を整え、甘皮まわりをケア', minutes: 60, price: 4000 },
    { id: 'onecolor', name: 'ワンカラージェル', description: '好みの一色で仕上げるシンプルなデザイン', minutes: 90, price: 6500 },
    { id: 'gradation', name: 'グラデーションジェル', description: '指先に自然な濃淡をつけるデザイン', minutes: 90, price: 7000 },
    { id: 'art', name: 'シンプルアート', description: 'ワンカラーをベースにした控えめなアート', minutes: 120, price: 8500 }
  ],

  // photo に画像パス（例 'images/staff-a.jpg'）を入れると、図形の代わりに写真を表示します。
  // 指名なしの場合の自動割り当ては、この配列の順に行います。
  staff: [
    {
      id: 'staff-a', name: '白石 凛', kana: 'しらいし りん', initial: 'R', title: 'ネイリスト',
      bio: '透明感のある色使いと、日常になじむデザインが好きです。',
      photo: 'images/staff-a.jpg', photoAlt: 'ベージュのエプロンを着けて微笑むネイリスト、白石 凛'
    },
    {
      id: 'staff-b', name: '水野 澪', kana: 'みずの みお', initial: 'M', title: 'ネイリスト',
      bio: 'やわらかなニュアンスアートと、丁寧なケアを大切にしています。',
      photo: 'images/staff-b.jpg', photoAlt: '白いエプロンを着けて微笑むネイリスト、水野 澪'
    }
  ]
};
