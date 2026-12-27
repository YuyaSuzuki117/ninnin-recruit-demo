// Tailwind を事前ビルドするための設定（以前は各ページの <script src="https://cdn.tailwindcss.com"> + インラインの tailwind.config で実行時に生成していた）
// 再生成: npm run build:css（クラスを足した・HTML を変えたら毎回）
module.exports = {
  content: ['./*.html', './js/*.js', './scripts/build-stores.mjs'],
  theme: {
    extend: {
      colors: {
        // pika.dark は文字・アイコン用（白/淡黄の背景でコントラスト 4.5:1 以上・2026-10-15 に #B8930A から変更）
        pika: { DEFAULT: '#FFCB05', dark: '#7A5F00', light: '#FFF7CC', '50': '#FFFDF0' },
        navy: { DEFAULT: '#2B2B2B', deep: '#1A1A1A', light: '#4A4A4A' },
        accent: '#D62839',
        gray: { 500: '#646B79' }, // 既定の #6B7280 はクリーム・薄いグレーの面で 4.5:1 に届かない（2026-12-27）
        body: '#1D1D1B',
        cream: '#FAF6EE',
        cool: '#F3F3EF',
      },
      fontFamily: {
        heading: ['Zen Kaku Gothic New', 'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Noto Sans CJK JP', 'Meiryo', 'sans-serif'],
        body: ['Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Noto Sans CJK JP', 'Meiryo', 'sans-serif'],
        num: ['Barlow Condensed', 'Arial Narrow', 'sans-serif'],
      },
    },
  },
}
