// 店舗別求人ページ生成: data/stores.json → store-<slug>.html
// ヘッダー・フッター・フローティング CTA・head の共通部分・募集条件テーブル・JobPosting の雛形は jobs.html から切り出す（4 ページ統一を保つ）
// 使い方: node scripts/build-stores.mjs   （repo 直下で実行。sitemap.xml の店舗 URL も更新する）
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (f) => readFileSync(join(ROOT, f), 'utf8')
const stores = JSON.parse(read('data/stores.json'))
const jobs = read('jobs.html')

const slice = (src, from, to, { inclusiveEnd = true } = {}) => {
  const a = src.indexOf(from); const b = src.indexOf(to, a + from.length)
  if (a < 0 || b < 0) throw new Error(`marker not found: ${from} .. ${to}`)
  return src.slice(a, inclusiveEnd ? b + to.length : b)
}
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

// --- jobs.html から共通部分を切り出す ---
const headCommon = slice(jobs, '  <!-- Googleフォント -->', '  <!-- End X conversion tracking base code -->')
const bodyTop = slice(jobs, '<body class="font-body text-body">', '  </header>')
const bodyBottom = slice(jobs, '  <footer class="site-footer">', '</html>')
// jobs.html（NINJA の店とトレレンを並べて載せるページ）だけの注記は、店が決まっているページには写さない
const dropJobsOnly = (t) => t.replace(/\s*<p class="[^"]*\bjobs-only\b[^"]*">[\s\S]*?<\/p>/g, '')
const tableFull = dropJobsOnly(slice(slice(jobs, '<section id="full-time"', '</section>'), '<table class="job-table">', '</table>'))
// 店舗・求人票ページはその店の時給だけを出す → jobs.html の「※○○店のみ時給…」の注記（pay-note-store）は外す
const tablePart = dropJobsOnly(slice(slice(jobs, '<section id="part-time"', '</section>'), '<table class="job-table">', '</table>'))
  .replace(/\s*<br><span class="[^"]*pay-note-store[^"]*">[\s\S]*?<\/span>/g, '')
  .replace(/<span class="days-note-store">[^<]*<\/span>/g, '')
// JobPosting のひな形（給与・勤務時間・説明文）。Google は「1 ページ 1 求人」のページにしか JobPosting を認めないので、
// 2 求人を並べる jobs.html と店舗ページには付けず、求人票ページ job-<slug>-<part|full>.html にだけ出す（下の jobPage）
const { full: jobFull, part: jobPart } = JSON.parse(read('data/job-postings.json'))
const SITE = 'https://yuyasuzuki117.github.io/ninnin-recruit-demo/' // deploy-recruit.mjs が本番 URL に置換する
const GUIDE = 'cardshop-job-guide.html' // 「カードショップ バイト きつい／内容／知識」型の検索に答えるお仕事ガイド（このスクリプトの末尾で生成）
const GUIDE_FULL = 'cardshop-seishain-guide.html' // 「カードショップ 正社員 きつい／給料／年収」
const OSAKA = 'cardshop-osaka-jobs.html' // 「カードショップ 求人 大阪」: 大阪の店をまとめて比べるページ
const GUIDE_INTERVIEW = 'cardshop-mensetsu-guide.html' // 「カードショップ 面接 聞かれること／志望動機」
// 「募集中（○月○日 更新）」に出す日付 = 生成した日（JST）。AI の回答や求職者が「古い求人か」を判断する材料
const jst = new Date(Date.now() + 9 * 3600e3)
const updated = `${jst.getUTCFullYear()}年${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日`
// 採用ダイヤル（2026-12-23 NINJA 指定の割り振り）。店が決まっているページはその地域の番号だけ、共通ページは 3 地域の一覧を出す
const TEL = '03-4363-7710' // 秋葉原・中野・横浜
const telOf = (s) => s.pref === '大阪府' ? '06-6647-3383' : ['ikebukuro', 'omiya'].includes(s.slug) ? '03-6907-2134' : TEL
const TEL_AREAS = [['秋葉原・中野', TEL], ['池袋・大宮', '03-6907-2134'], ['大阪', '06-6647-3383']]
const telInline = TEL_AREAS.map(([a, t]) => `${a} <a href="tel:${t}" class="font-num whitespace-nowrap">${t}</a>`).join('／')
const telList = `<div id="tel"><ul class="tel-areas">${TEL_AREAS.map(([a, t]) => `<li><span>${a}</span><a href="tel:${t}" class="font-num">${t}</a></li>`).join('')}</ul></div>`
// jobs.html から写した共通部分（#tel への導線・一覧）を、その店の番号に置き換える
const telFix = (html, no) => html
  .replaceAll(telInline, `<a href="tel:${TEL}" class="font-num">${TEL}</a>`)
  .replaceAll('href="#tel"', `href="tel:${TEL}"`).replaceAll('地域別の電話番号', TEL)
  .replaceAll(TEL, no)
// 複数の地域を扱うガイドは一覧にする
const telGuide = (html) => html
  .replaceAll(`<a href="tel:${TEL}" class="font-num">${TEL}</a>`, telInline)
  .replaceAll(`<a href="tel:${TEL}" class="cta-phone font-num">${TEL}</a>`, telList)
const typeParam = { part: 'entry.html?type=%E3%82%A2%E3%83%AB%E3%83%90%E3%82%A4%E3%83%88', full: 'entry.html?type=%E6%AD%A3%E7%A4%BE%E5%93%A1' }

// 地図リンク: 店の Google ビジネスプロフィール（営業時間・クチコミ・経路）を直接開く。店名＋住所の検索だと 12 店中 5 店でプロフィールが開かなかった（2026-12-16 実測）
// mapCid の調べ方: Google マップで店を開いた URL の 0x…:0x<16進> の後ろ側を 10 進にした値
const mapLink = (s) => `https://www.google.com/maps?cid=${s.mapCid}`

const place = (s) => ({
  '@type': 'Place',
  name: `ニンニン ${s.name}`,
  address: {
    '@type': 'PostalAddress',
    ...(s.street ? { streetAddress: s.street } : {}),
    ...(s.postal ? { postalCode: s.postal } : {}),
    ...(s.city ? { addressLocality: s.city } : {}),
    addressRegion: s.pref,
    addressCountry: 'JP',
  },
})
const posting = (base, s, file) => ({
  ...base,
  title: base.title,
  // 本採用の基本時給と試用期間の条件を区別する。
  ...(base === jobPart && s.partPay ? {
    baseSalary: { ...base.baseSalary, value: { ...base.baseSalary.value, value: s.partPay[1] } },
  } : {}),
  ...(s.posted ? { datePosted: s.posted } : {}), // 求人サイトにその店の求人を載せた日（ひな形の日付より後に増えた店）
  identifier: { ...base.identifier, ...(s.employer ? { name: s.employer } : {}), value: `${base.identifier.value}-${s.slug}` },
  // 雇用主が株式会社NINJA でない店（stores.json の employer・トレレン秋葉原店 = 合同会社ザデイマインド）は採用企業をその会社にする（NINJA のロゴ・URL は付けない）
  ...(s.employer ? { hiringOrganization: { '@type': 'Organization', name: s.employer } } : {}),
  jobLocation: place(s),
  url: `${SITE}${file}`,
  applicationContact: { ...base.applicationContact, url: `${SITE}entry.html` },
  description: `${base.description}<p>勤務地はニンニン ${s.name}（${s.access}）です。${s.note || ''}</p>${s.employer ? `<p>${s.name}はニンニンのグループ店で、運営・雇用主は${s.employer}です（採用後の雇用契約は${s.employer}と結びます）。</p>` : ''}`,
})
// 雇用主の行（店舗ページ・求人票ページの店舗情報）
const employerRow = (s) => s.employer ? `<dt>雇用主</dt><dd>${s.employer}<br><span class="text-sm text-gray-500">${s.name}はニンニンのグループ店で、${s.employer}が運営しています。採用後の雇用契約は${s.employer}と結びます。</span></dd>` : ''
// 見出しはスマホだと語の途中で折り返す（「ア／ルバイト」）→ まとまりごとに折り返す。文字は変えない
const phrased = (...parts) => parts.filter(Boolean).map((p) => `<span class="inline-block">${p}</span>`).join('')
// アルバイトの待遇（応募カードの一覧）。昇給・髪型は株式会社NINJA の募集原稿にある条件なので、雇用主が違う店には出さない
const partPerks = (s) => ['研修制度', '制服貸与', ...(s.employer ? [] : ['髪型・髪色自由', '昇給あり']), '副業・WワークOK', '正社員登用あり', '交通費一部支給（上限あり）']
// 正社員の待遇（応募カードの一覧）。昇給・賞与は株式会社NINJA の募集要項の条件
const fullPerks = (s) => ['社会保険完備', ...(s.employer ? [] : ['賞与年2回', '昇給年1回']), '研修制度']
// 店名で検索して来たお客様向けの出口（求人サイトの店舗ページは買い物・買取の案内をしない）
const shopNote = '<br><span class="text-sm text-gray-500">お買い物・買取のご案内は<a href="https://nin-nin-pokeka.jp/#shop" target="_blank" rel="noopener noreferrer" class="store-dl__map">公式サイトの店舗一覧</a>へ</span>'

// 店舗の並びは stores.json の順（公式サイトの店舗一覧と同じエリア順）。group が変わる所にエリア名を 1 つ入れる
const byArea = (row, list = stores) => list.map((s, i) => `${i === 0 || list[i - 1].group !== s.group ? `<li class="store-nav__area">${s.group}</li>\n          ` : ''}${row(s)}`).join('\n          ')
const storeLinks = (current) => byArea((s) => (s.slug === current
  ? `<li><span class="store-nav__current" aria-current="page">${s.name}</span></li>`
  : `<li><a href="store-${s.slug}.html">${s.name}${s.comingSoon ? '（OPEN予定）' : s.paused ? '（募集停止中）' : 'の求人'}</a></li>`))

const faq = [
  ['勤務地は選べますか？', 'はい、面接時にご希望の勤務地をお伺いします。自宅から通いやすい店舗への配属を基本としています。複数の希望店舗をお伝えいただけると選考がスムーズです。'],
  ['ポケモンカードの知識がなくても応募できますか？', 'もちろん応募いただけます。入社後の研修でカードの種類・レアリティ・相場観などを丁寧にお教えします。現在活躍中のスタッフの中にも、入社時はポケカ初心者だった方が多数います。「興味がある」という気持ちがあれば十分です。'],
  ['学生でも応募できますか？', '大学生・専門学校生は応相談です（高校生はご応募いただけません）。勤務は週3日以上のため、長く安定して働ける方を優先しています。'],
]
// 雇用主が違う店（トレレン秋葉原店）: 配属・研修・活躍中のスタッフの話は株式会社NINJA の店舗のものなので、その店で言えることだけにする
const faqEmployer = (s) => [
  ['雇用主はどこですか？', `${s.employer}です。${s.name}はニンニンのグループ店で、採用後の雇用契約は${s.employer}と結びます。`],
  ['カードの知識がなくても応募できますか？', '応募いただけます。カードの相場などの専門知識がなくても始められます。仕事に必要なことは、入社後に先輩スタッフが教えます。'],
  faq[2],
]
const faqHtml = (list) => list.map(([q, a]) => `        <div class="faq-item">
          <div class="faq-item-header" role="button" tabindex="0" aria-expanded="false">
            <span>${q}</span>
            <svg class="faq-chevron" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 9l-7 7-7-7"/></svg>
          </div>
          <div class="faq-item-content"><p>${a}</p></div>
        </div>`).join('\n')

// 募集を止めている店（stores.json の paused: true）: 店舗ページは「募集していません」を出し、求人票は JobPosting を外して店舗ページへ転送する
// （Google は募集していない求人の JobPosting を残すことを認めていない）。再開するときは paused を消し、jobs/index/entry の手書きの行も戻す
const page = (s) => {
  const full = `ニンニン${s.name}`
  const addr = s.street ? `${s.pref}${s.city}${s.street}` : ''
  const title = s.comingSoon
    ? `${full}（OPEN予定）のオープニングスタッフ求人｜ポケカ専門店ニンニン採用`
    : s.paused ? `${full}の求人｜現在は募集していません｜ポケカ専門店ニンニン採用`
    : `${full}${s.opening ? 'のオープニングスタッフ求人' : 'のアルバイト・正社員求人'}｜時給1,500円〜｜ポケカ・トレカのカードショップ｜${s.access.split('・')[0]}` // 駅が 2 つある店は title には最寄りだけ
  // 求職者の検索語（「カードショップ バイト」「トレカ 求人」）も入れる
  const desc = s.comingSoon
    ? `ポケモンカード専門のカードショップ「ニンニン」の${s.name}はオープン予定。オープニングスタッフ（アルバイト・正社員）の募集を予定しています。未経験歓迎、ポケカの知識は入社後に学べます。`
    : s.paused ? `${full}（${s.access}）は現在、アルバイト・正社員とも募集していません。東京・大宮・大阪の店舗ではポケモンカード専門カードショップの販売・買取スタッフを募集中です。`
    // スマホの検索結果は先頭 70 字前後で切れる → 給与と応募のしやすさを先に、住所は後ろに
    : `${s.opening ? `${s.opening}・オープニングスタッフ募集。` : ''}${full}の求人。アルバイト本採用時給1,500円〜（試用期間は時給1,400円）、正社員月給25万円〜50万円。未経験歓迎、履歴書は面接時でOK。${s.access}のポケモンカード専門カードショップで、トレカの販売・買取スタッフを募集中（${addr}）。`
  const url = `${SITE}store-${s.slug}.html`
  // X の投稿にリンクを貼ったときのカード画像: 店舗ごとの絵（tmp/ninnin-yokohama/ogp-store-render.mjs で描く）が無ければ共通の ogp.png
  const ogImage = existsSync(join(ROOT, `img/ogp/store-${s.slug}.jpg`)) ? `${SITE}img/ogp/store-${s.slug}.jpg?v=20261227a` : `${SITE}img/ogp.png?v=20261227a`
  const loc = `&location=${encodeURIComponent(s.formValue)}`
  const breadcrumb = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${SITE}` },
    { '@type': 'ListItem', position: 2, name: '店舗一覧', item: `${SITE}#stores` },
    { '@type': 'ListItem', position: 3, name: full, item: url },
  ] }
  // 店の情報: Google ビジネスプロフィール（hasMap）と店の公式 X をこのページに結びつける。営業時間と電話は GBP が正なので書かない。開店前の店には付けない
  const shop = {
    '@context': 'https://schema.org', '@type': 'Store', name: full, image: `${SITE}${s.photo}`, address: place(s).address, hasMap: mapLink(s),
    ...(s.x ? { sameAs: `https://x.com/${s.x}` } : {}),
    ...(s.employer ? {} : { url: 'https://nin-nin-pokeka.jp/', parentOrganization: { '@type': 'Organization', name: '株式会社NINJA', url: 'https://nin-nin-pokeka.jp/' } }),
  }
  const ldBlocks = [breadcrumb, ...(addr && !s.opening ? [shop] : [])]
    .map((j) => `  <script type="application/ld+json">\n${JSON.stringify(j, null, 2)}\n  </script>`).join('\n')
  const mapUrl = addr ? mapLink(s) : ''

  const pick = s.comingSoon ? `
      <div class="store-coming-box">
        <p class="store-coming-box__lead">オープニングスタッフ募集予定</p>
        <p class="jp-text">${s.note}募集条件は他店舗と同じ基準を予定しています。応募フォームの希望勤務地で「心斎橋店」を選んでご応募ください。</p>
        <div class="job-pick__actions">
          <a class="btn-primary job-pick__btn" data-cta="store-coming" href="entry.html?location=${encodeURIComponent(s.formValue)}">応募フォームへ</a>
          <a class="job-pick__more" href="jobs.html">募集要項を見る →</a>
        </div>
      </div>` : s.paused ? `
      <div class="store-coming-box">
        <p class="store-coming-box__lead">現在、${s.name}の募集は行っていません</p>
        <p class="jp-text">東京・大宮・大阪の店舗では、アルバイト・正社員を募集しています。</p>
        <div class="job-pick__actions">
          <a class="btn-primary job-pick__btn" data-cta="store-paused" href="jobs.html">募集中の求人を見る</a>
        </div>
      </div>` : `
      <div class="job-pick-grid">
        <div class="job-pick job-pick--main">
          <div class="job-pick__head">
            <span class="job-pick__tag job-pick__tag--pika">PART-TIME</span>
            <span class="job-pick__role">店舗スタッフ（アルバイト）</span>
          </div>
          <p class="job-pick__pay font-num">時給1,500円〜<span class="pay-label">本採用</span></p>
          <p class="job-pick__step">試用期間（3ヶ月〜）は時給1,400円</p>
          <p class="job-pick__cond">平日 12:45〜20:15／土日祝 10:45〜20:15</p>
          <p class="job-pick__cond">週3日以上（シフト制）<span class="job-pick__note">未経験OK・学生は応相談・店舗により時短応相談（高校生不可）</span></p>
          <div class="job-pick__actions">
            <a class="btn-primary job-pick__btn" data-cta="store-parttime" href="${typeParam.part}${loc}"><span>${s.name}</span><span>に応募する</span></a>
            <a class="job-pick__more" href="#part-time">詳細を見る ↓</a>
          </div>
          <ul class="job-pick__perks" aria-label="待遇">${partPerks(s).map((p) => `<li>${p}</li>`).join('')}</ul>
          <p class="job-pick__assure">履歴書は面接時にご持参（応募時は不要）・3営業日以内にご連絡</p>
        </div>
        <div class="job-pick">
          <div class="job-pick__head">
            <span class="job-pick__tag job-pick__tag--navy">FULL-TIME</span>
            <span class="job-pick__role">店舗スタッフ（正社員）</span>
          </div>
          <p class="job-pick__pay font-num">月給25万円〜50万円</p>
          <p class="job-pick__cond">10:00〜20:00（実働8時間）</p>
          <p class="job-pick__cond">週休2日制（シフト制）<span class="job-pick__note">未経験者歓迎・ポケカの知識は入社後の研修で</span></p>
          <div class="job-pick__actions">
            <a class="btn-primary job-pick__btn" data-cta="store-fulltime" href="${typeParam.full}${loc}"><span>${s.name}</span><span>に応募する</span></a>
            <a class="job-pick__more" href="#full-time">詳細を見る ↓</a>
          </div>
          <ul class="job-pick__perks" aria-label="待遇">${fullPerks(s).map((p) => `<li>${p}</li>`).join('')}</ul>
          <p class="job-pick__assure">履歴書は面接時にご持参（応募時は不要）・3営業日以内にご連絡</p>
        </div>
      </div>`

  // 同じ都府県の他店舗（面接で複数の希望店舗を伝えられるので、近くの店舗にも回遊させる）
  const siblings = stores.filter((o) => o.pref === s.pref && o.slug !== s.slug)
    .map((o) => `<a href="store-${o.slug}.html" class="store-dl__map">${o.name}${o.comingSoon ? '（OPEN予定）' : o.paused ? '（募集停止中）' : ''}</a>`).join('・')
  const town = s.area.split('・').pop()
  const lead = s.comingSoon
    ? `${s.area}でポケカ・トレカのカードショップのアルバイトや正社員を探している方へ。${full}はオープン予定のポケモンカード専門店です。カードの販売・買取・査定、オリパの企画、対戦スペースの運営など、お客様の「好き」を支える仕事をお任せします。`
    : s.paused ? `${full}は、${s.access}にあるポケモンカード専門のカードショップです。`
    : `${full}は、${s.access}にある${s.kind || 'ポケモンカード専門のカードショップ'}です。${s.note || ''}${town}でトレカショップ・カードショップのアルバイトや正社員を探している方に向けて、この店舗で応募できる条件をまとめました。カードの販売・買取・査定、オリパの企画、対戦スペースの運営など、お客様の「好き」を支える仕事をお任せします。ポケカの知識は入社後の研修で身につきます。`
  const quote = s.quote ? `
          <blockquote class="store-quote"><p>「${s.quote}」</p><cite>${s.quoteBy}（<a href="${s.interview}">インタビューを読む</a>）</cite></blockquote>` : ''
  const storeInfo = `
  <section class="py-12 lg:py-16 bg-cream" aria-labelledby="store-info-title">
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6">
      <div class="grid lg:grid-cols-2 gap-8 lg:gap-12 items-start">
        <div>
          <p class="sec-label">STORE</p>
          <h2 id="store-info-title" class="font-heading font-bold text-2xl lg:text-3xl text-gray-900 mb-4">${phrased(`${s.area}の`, 'カードショップ', '「ニンニン', `${s.name}」`)}</h2>
          <p class="jp-text text-gray-700 leading-relaxed mb-5">${lead}</p>${quote}
          <dl class="store-dl">
            <dt>店舗名</dt><dd>${full}</dd>${employerRow(s)}
            ${addr ? `<dt>住所</dt><dd>${addr}${mapUrl ? `<br><a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="store-dl__map">Googleマップで見る</a>` : ''}${s.opening ? '' : shopNote}</dd>` : ''}
            <dt>アクセス</dt><dd>${s.access}</dd>
            ${s.stations ? `<dt>周辺の駅</dt><dd>${s.stations}${s.stations.includes('徒歩') ? '<br><span class="text-xs text-gray-500">※徒歩時間はGoogleマップの徒歩ルートによる目安</span>' : ''}</dd>` : ''}
            ${s.titles ? `<dt>取扱タイトル</dt><dd>${s.titles}</dd>` : ''}
            ${s.x ? `<dt>店舗の公式X</dt><dd><a href="https://x.com/${s.x}" target="_blank" rel="noopener noreferrer" class="store-dl__map">@${s.x}</a>（店内の様子・入荷情報）</dd>` : ''}
            ${s.paused ? '' : `<dt>募集職種</dt><dd>${s.comingSoon ? 'オープニングスタッフ（アルバイト・正社員）募集予定' : s.opening ? 'オープニングスタッフ（アルバイト・正社員）' : '店舗スタッフ（アルバイト・正社員）'}</dd>`}
            <dt>募集状況</dt><dd>${s.comingSoon ? '募集予定' : s.paused ? `現在は募集していません（${updated} 更新）` : `募集中（${updated} 更新）`}</dd>
            ${siblings ? `<dt>近くの店舗</dt><dd>${siblings}${s.employer ? '' : '<br><span class="text-xs text-gray-500">面接で複数の店舗を希望として伝えられます</span>'}${s.pref === '大阪府' ? `<br><a href="${OSAKA}" class="store-dl__map">大阪の求人をまとめて比べる</a>` : ''}</dd>` : ''}
            ${s.paused ? '' : '<dt>採用ダイヤル</dt><dd><a href="tel:03-4363-7710" class="font-num">03-4363-7710</a>（年中無休 13:00〜20:00）</dd>'}
          </dl>
        </div>
        <div class="store-card store-card--page">
          <div class="store-img${s.photo ? '' : ' store-img--coming'}">
            ${s.badge ? `<span class="store-badge${/NEW|OPEN/.test(s.badge) ? ' store-badge--new' : ''}">${s.badge}</span>` : ''}
            ${s.photo ? `<img src="${s.photo}" alt="${full}の店内" decoding="async" loading="lazy">` : '<span class="store-coming-text font-num" aria-hidden="true">COMING SOON</span>'}
          </div>
        </div>
      </div>
    </div>
  </section>`

  const tables = s.comingSoon || s.paused ? '' : `
  <section id="part-time" class="py-12 lg:py-16 bg-white" aria-labelledby="part-time-title">
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6">
      <p class="sec-label">PART-TIME</p>
      <h2 id="part-time-title" class="font-heading font-bold text-2xl lg:text-3xl text-gray-900 mb-6">${phrased(`${s.name}の`, 'アルバイト募集条件')}</h2>
      <div class="table-scroll-wrapper">
        ${tablePart}
      </div>
      <p class="mt-5"><a class="btn-primary" data-cta="store-parttime-bottom" href="${typeParam.part}${loc}">アルバイトに応募する</a></p>
      <p class="mt-4 text-sm"><a href="job-${s.slug}-part.html" class="store-dl__map">${s.name}のアルバイト求人票（仕事内容・応募の流れまで1ページ）→</a></p>
    </div>
  </section>
  <section id="full-time" class="py-12 lg:py-16 bg-cream" aria-labelledby="full-time-title">
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6">
      <p class="sec-label">FULL-TIME</p>
      <h2 id="full-time-title" class="font-heading font-bold text-2xl lg:text-3xl text-gray-900 mb-6">${phrased(`${s.name}の`, '正社員募集条件')}</h2>
      <div class="table-scroll-wrapper">
        ${tableFull}
      </div>
      <p class="mt-5"><a class="btn-primary" data-cta="store-fulltime-bottom" href="${typeParam.full}${loc}">正社員に応募する</a></p>
      <p class="mt-4 text-sm"><a href="job-${s.slug}-full.html" class="store-dl__map">${s.name}の正社員求人票（仕事内容・応募の流れまで1ページ）→</a></p>
    </div>
  </section>`

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="robots" content="${s.comingSoon ? 'noindex, follow' : 'index, follow'}">
  <meta name="format-detection" content="telephone=no">
  <meta name="theme-color" content="#FFCB05">
  <link rel="canonical" href="https://nin-nin-pokeka.jp/recruit/store-${s.slug}.html">
  <link rel="icon" href="img/favicon.png">

  <!-- OGPメタタグ -->
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:site_name" content="ニンニン採用情報">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${ogImage}">

${headCommon}

${ldBlocks}
</head>
${bodyTop}

  <main id="main-content">

  <!-- パンくずリスト -->
  <div class="pt-16 lg:pt-[112px] bg-cream border-b border-gray-200">
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6 py-2 lg:py-3">
      <nav class="breadcrumb" aria-label="パンくずリスト">
        <ol class="flex items-center flex-wrap text-sm">
          <li><a href="index.html">ホーム</a></li>
          <li><span class="mx-2" aria-hidden="true">&gt;</span></li>
          <li><a href="index.html#stores">店舗一覧</a></li>
          <li><span class="mx-2" aria-hidden="true">&gt;</span></li>
          <li aria-current="page"><span>${s.name}</span></li>
        </ol>
      </nav>
    </div>
  </div>

  <!-- ページヘッダー -->
  <div class="subpage-hero subpage-hero--lp">
    <div class="particle-container" aria-hidden="true"></div>
    <span class="sec-bg-num sec-bg-num--right" aria-hidden="true">STORE</span>
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6 subpage-hero__content">
      <div class="flex items-center gap-4">
        <div class="w-1 h-10 bg-pika flex-shrink-0"></div>
        <div>
          <h1 class="font-heading font-black text-2xl lg:text-3xl text-white tracking-wide">${phrased('ニンニン', `${s.name}の`, s.comingSoon || s.opening ? 'オープニングスタッフ求人' : s.paused ? '求人' : 'アルバイト・正社員求人')}</h1>
          <p class="subpage-hero__lead">${s.paused ? '' : '<span class="whitespace-nowrap">大好きなポケモンカードに囲まれて働ける｜</span>'}<span class="whitespace-nowrap">${s.access}</span></p>
        </div>
      </div>
    </div>
  </div>

  <!-- 応募の入口 -->
  <section class="bg-white py-5 lg:py-10 job-pick-sec" aria-label="職種を選んで応募">
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6">${pick}
    </div>
  </section>
${storeInfo}
${tables}
${s.paused ? '' : `
  <!-- よくある質問（店舗共通） -->
  <section class="py-12 lg:py-16 bg-white" aria-labelledby="store-faq-title">
    <div class="max-w-[800px] mx-auto px-4 lg:px-6">
      <p class="sec-label">FAQ</p>
      <h2 id="store-faq-title" class="font-heading font-bold text-2xl lg:text-3xl text-gray-900 mb-6">よくある質問</h2>
      <div class="faq-list">
${faqHtml(s.employer ? faqEmployer(s) : faq)}
      </div>
      <p class="mt-4 text-sm"><a href="jobs.html#faq" class="store-dl__map">すべての質問を見る →</a></p>
      <p class="mt-2 text-sm"><a href="${GUIDE}" class="store-dl__map">カードショップのバイトってどんな仕事？（仕事内容・大変なところ・面接）→</a></p>
      <p class="mt-2 text-sm"><a href="${GUIDE_INTERVIEW}" class="store-dl__map">面接では何を聞かれる？（志望動機・服装・持ち物）→</a>　<a href="${GUIDE_FULL}" class="store-dl__map">正社員の仕事・給料・休日 →</a></p>
    </div>
  </section>
`}
  <!-- 他の店舗 -->
  <section class="py-10 lg:py-14 bg-cream" aria-labelledby="store-nav-title">
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6">
      <h2 id="store-nav-title" class="font-heading font-bold text-lg text-gray-900 mb-4">店舗別の求人を見る</h2>
      <nav aria-label="店舗別求人">
        <ul class="store-nav">
          ${storeLinks(s.slug)}
        </ul>
      </nav>
    </div>
  </section>

${s.employer ? '' : `  <!-- 先輩の声への回遊リンク -->
  <div class="job-voice-link">
    <a href="${s.interview || 'interview.html'}">${s.interviewLabel || '先輩の声を読む'} <span aria-hidden="true">→</span></a>
  </div>
`}
  <!-- CTA -->
  <section class="sec-cta">
    <div class="sec-cta-bg" aria-hidden="true"></div>
    <div class="max-w-[800px] mx-auto px-5 text-center relative z-10">
      <h2 class="text-2xl lg:text-4xl font-heading font-black text-white mb-4 tracking-wide"><span class="inline-block">${s.paused ? 'ニンニン' : s.name}で、</span><span class="inline-block">あなたの「好き」を</span><br>仕事にしよう。</h2>
${s.paused ? `      <p class="text-gray-400 text-xs mb-8">${phrased(`東京・大宮・大阪の${stores.filter((o) => !o.comingSoon && !o.paused).length}店舗で、`, 'アルバイト・正社員を募集しています。')}</p>
      <a href="jobs.html" class="btn-cta-large magnetic-btn cta-shimmer" data-cta="store-paused-bottom">
        募集中の求人を見る` : `      <p class="text-gray-400 text-xs mb-2">お電話でのお問い合わせ・ご応募</p>
      <a href="tel:03-4363-7710" class="cta-phone font-num">03-4363-7710</a>
      <p class="text-gray-400 text-xs mb-8">年中無休 / 受付時間 13:00〜20:00</p>
      <a href="entry.html?location=${encodeURIComponent(s.formValue)}" class="btn-cta-large magnetic-btn cta-shimmer" data-cta="store-bottom">
        応募フォームへ進む`}
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 7l5 5m0 0l-5 5m5-5H6"/></svg>
      </a>
      <p class="text-gray-400 text-xs mt-6">ポケモンカードが好きな方、未経験の方も歓迎いたします。</p>
    </div>
  </section>

  </main>

${bodyBottom}
`
}

// ポケカ以外の専門店（ニンニン2nd＝遊戯王）: 店舗固有の部分だけ「ポケモンカード／ポケカ」をその店のジャンルに置き換える。
// 共通ヘッダー・フッター（会社としてのポケカ専門店の紹介）は触らない。開店前の店に「活躍中のスタッフ」の話は書けないので外す
const genreSwap = (html, g) => {
  const keep = [headCommon, bodyTop, bodyBottom]
  let out = html
  keep.forEach((k, i) => { out = out.split(k).join(`@@KEEP${i}@@`) })
  out = out.split('現在活躍中のスタッフの中にも、入社時はポケカ初心者だった方が多数います。').join('').replace(/ポケモンカード|ポケカ/g, g)
  keep.forEach((k, i) => { out = out.split(`@@KEEP${i}@@`).join(k) })
  return out
}
// アルバイト時給が共通（試用 1,400 → 本採用 1,500）と違う店は stores.json の partPay = [試用, 本採用]。その店のページの時給の数字だけ置き換える
// （トレレン秋葉原店 = 1,300 → 1,400・2026-11-27 片山さん決定）
const paySwap = (html, [trial, regular]) => {
  const y = (n) => n.toLocaleString('en-US')
  return html
    .replaceAll('時給1,500円〜', '時給' + y(regular) + '円〜')
    .replaceAll('試用期間は時給1,400円', '試用期間は時給' + y(trial) + '円')
    .replaceAll('試用期間（3ヶ月〜）は時給1,400円', '試用期間（3ヶ月〜）は時給' + y(trial) + '円')
}
// 追従ボタンは共通のひな形（entry.html へ・店も雇用形態も渡らない）→ 店舗/求人票ページでは行き先と文言をそのページのものに
const floatCta = (html, href, label) => html.replace('<a href="entry.html" class="floating-cta-btn cta-shimmer" data-cta="floating">今すぐ応募する</a>', `<a href="${href}" class="floating-cta-btn cta-shimmer" data-cta="floating">${label}</a>`)
// 求人票の仕事内容: 1 段落の長文を、文ごとの段落と「主なお仕事」の箇条書きに開く（文言は JobPosting の description と同じ・swap の後に掛ける）
const introList = (html) => html.replace(/<p class="job-intro">([\s\S]*?)<\/p>/, (_, t) => t.split('。').filter(Boolean).map((sen) => {
  const m = sen.match(/^(主なお仕事は|具体的には)、(.+?)(などです)?$/)
  return m ? `<p class="jp-text text-gray-700 leading-relaxed mb-2">主なお仕事</p>\n      <ul class="guide-list job-intro-list">${m[2].split('、').map((i) => `<li>${i}</li>`).join('')}</ul>`
    : `<p class="jp-text text-gray-700 leading-relaxed mb-3">${sen}。</p>`
}).join('\n      '))
// swap の当たり検査: ひな形の文言を変えると差し替えが黙って外れる → 1 度も当たらなかった swap があれば最後に止める
const swapMiss = new Set(stores.filter((s) => !s.paused).flatMap((s) => (s.swap || []).map(([from]) => `${s.slug}: ${from}`)))
const finish = (s, html) => telFix(finishText(s, html), telOf(s))
// 週5日勤務できる方を優遇する店（stores.json の prefer5: true）。出どころ = NINJA の募集原稿（大阪日本橋・1.5号・2nd・中野・池袋の 5 店だけにある）
const PREFER = '※土日勤務できる方優遇'
const PREFER5 = '※土日勤務できる方・週5日勤務できる方優遇'
if (!tablePart.includes(PREFER) || !jobPart.description.includes(PREFER)) throw new Error(`優遇の文言が変わった: ${PREFER}`)
const finishText = (s, html) => {
  const out = s.genre ? genreSwap(html, s.genre) : html
  const pref = s.prefer5 ? out.replaceAll(PREFER, PREFER5) : out
  const paid = s.partPay ? paySwap(pref, s.partPay) : pref
  // 雇用主が違う店は、応募ボタンのあるカードにも雇用主を出す（店舗情報の表まで読まない人向け）
  // 募集要項の表の「株式会社NINJA だけの条件」（ninja-only の札・ninja-row の行）は外し、募集主の行（recruiter）をその会社にする
  const emp = s.employer ? paid.replaceAll('<p class="job-pick__assure">', `<p class="job-pick__assure">雇用主：${s.employer}（${s.name}の運営会社）</p>\n          <p class="job-pick__assure">`)
    .replace(/\s*<span class="[^"]*\bninja-only\b[^"]*">[\s\S]*?<\/span>/g, '').replace(/\s*<tr class="ninja-row">[\s\S]*?<\/tr>/g, '')
    .replace(/<td class="recruiter">[\s\S]*?<\/td>/g, `<td class="recruiter">${s.employer}（${s.name}の運営会社）</td>`) : paid
  // 仕事の中身が共通のひな形と違う店（トレレン秋葉原店 = レンタルショーケース店・買取査定やスリーブ入れは無い）は stores.json の swap = [[元, 先], …] で文言を差し替える。
  // jobs.html・job-postings.json のひな形の文言を変えたら、swap の「元」も合わせる（合わないと swapMiss で止まる）
  return introList((s.swap || []).reduce((h, [from, to]) => { if (h.includes(from)) swapMiss.delete(`${s.slug}: ${from}`); return h.replaceAll(from, to) }, emp))
}
for (const s of stores) writeFileSync(join(ROOT, `store-${s.slug}.html`), s.comingSoon ? finish(s, page(s)) : s.paused ? floatCta(finish(s, page(s)), 'jobs.html', '募集中の求人を見る') : floatCta(finish(s, page(s)), `entry.html?location=${encodeURIComponent(s.formValue)}`, 'この店舗に応募する'))
console.log(`wrote ${stores.length} store pages`)

// --- お仕事ガイド: 求職者が応募前に検索する疑問（仕事内容・知識・きつい・時給・学生・面接）に、募集要項と店長インタビューの事実だけで答える ---
// 本文の事実の出どころ: jobs.html の募集要項・FAQ／interview.html の店長の発言（引用は原文のまま）
// ガイドは 3 本（検索語ごとに 1 ページ）: バイト全般（GUIDE）／正社員（GUIDE_FULL）／面接・志望動機（GUIDE_INTERVIEW）。枠は guidePage が共通で出す
const q = (text, by, href) => `<blockquote class="store-quote"><p>「${text}」</p><cite>${by}（<a href="${href}">インタビューを読む</a>）</cite></blockquote>`
const list = (items) => `<ul class="guide-list">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`
const h2 = (id, text) => `<h2 id="${id}" class="font-heading font-bold text-xl lg:text-2xl text-gray-900 mt-10 mb-4">${text}</h2>`
const h3 = (text) => `<h3 class="font-bold text-gray-900 mt-6 mb-2">${text}</h3>`
const glink = (href, text) => `<a href="${href}" class="store-dl__map">${text}</a>`
const storeItems = byArea((o) => `<li><a href="store-${o.slug}.html">${o.name}${o.comingSoon ? '（OPEN予定）' : o.paused ? '（募集停止中）' : `（${o.access}${o.employer ? `・雇用主は${o.employer}` : ''}）`}</a></li>`)
// ガイドから求人票（JobPosting のあるページ）へ直に入れるリンク。店舗ページへのリンクと文言が重ならないよう雇用形態を入れる
const jobLinks = (kind, label) => `<p class="mt-6 mb-3 font-bold text-gray-900">店舗ごとの${label}求人票</p>
      <nav aria-label="店舗別の${label}求人票">
        <ul class="store-nav">
          ${byArea((o) => `<li><a href="job-${o.slug}-${kind}.html">${o.name}の${label}求人</a></li>`, stores.filter((o) => !o.comingSoon && !o.paused))}
        </ul>
      </nav>`
// トップと各ガイドの求人検索。募集中の店舗だけを、求人票と同じデータから生成する。
const regions = { 東京都: '東京', 神奈川県: '横浜', 埼玉県: '大宮', 大阪府: '大阪', 沖縄県: '沖縄' }
const finder = (role = 'part') => {
  const active = stores.filter(s => !s.comingSoon && !s.paused)
  const rows = active.map(s => {
    const area = regions[s.pref]
    if (!area) throw Error('地域が未登録 ' + s.name)
    const [trial, regular] = (s.partPay || [1400, 1500]).map(n => n.toLocaleString('ja-JP'))
    const days = s.slug === 'toreren-akihabara' ? '週1〜2日からOK' : '週3日〜'
    const title = s.opening ? 'オープニング募集' : s.slug === 'toreren-akihabara' ? 'レンタルショーケース' : s.titles
    return `          <li data-area="${area}" hidden>
            ${s.photo ? `<img loading="lazy" src="${s.photo}" alt="" width="64" height="64">` : '<span class="finder-opening">OPEN<br>予定</span>'}
            <div><strong>${s.name}</strong><small>${s.access.split('・')[0]} ／ ${title}</small>
              <a href="job-${s.slug}-part.html" data-kind="part" aria-label="${s.name}のアルバイト求人を見る。本採用時給${regular}円〜、試用期間は時給${trial}円、${days}"><strong>時給${regular}円〜</strong> · ${days}<small class="pay-trial">試用期間は時給${trial}円</small></a>
              <a href="job-${s.slug}-full.html" data-kind="full" aria-label="${s.name}の正社員求人を見る">月給25万〜50万円 · 実働8時間</a>
            </div>
          </li>`
  }).join('\n')
  return `<section id="finder" class="finder" aria-label="勤務地から求人を探す" data-initial="${role}" hidden>
        <div class="finder-title"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>勤務地から求人を探す</div>
        <div class="finder-roles" role="group" aria-label="希望の働き方">
          <button type="button" data-role="part">アルバイト</button>
          <button type="button" data-role="full">正社員</button>
        </div>
        <div class="finder-areas" role="group" aria-label="希望の勤務地">
          ${[...new Set(active.map(s => regions[s.pref]))].map(city => `<button type="button" data-city="${city}" aria-controls="finder-results" aria-expanded="false">${city}</button>`).join('\n          ')}
        </div>
        <p class="finder-status" role="status"></p>
        <ul id="finder-results">
${rows}
        </ul>
      </section>`
}
const index = read('index.html')
const home = index.replace(/<!-- finder:start -->[\s\S]*?<!-- finder:end -->/, `<!-- finder:start -->\n          ${finder()}\n          <!-- finder:end -->`)
if (home !== index) writeFileSync(join(ROOT, 'index.html'), home)

// カードショップの給与の相場（自分で数えた値）。元の一覧 = Porano tmp/ninnin-yokohama/r9-market-20261227.json・集計 = r9-market.mjs。数え直したら日付と数字を一緒に直す
const marketNote = '2026年12月27日にGoogleしごと検索に出ていた、カードショップやトレカを扱うリユース店のアルバイト求人を数えました（当サイト調べ）。同じ会社の求人は1社にまとめ、ニンニンは除いています。'
const wageNote = 'ニンニン（株式会社NINJAの店舗）は、本採用が時給1,500円〜、試用期間（3ヶ月〜）が時給1,400円です。2026年10月からの最低賃金は、大阪府1,231円・東京都1,280円・埼玉県1,196円です（<a href="https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/roudoukijun/minimumichiran/index.html" target="_blank" rel="noopener noreferrer" class="store-dl__map">厚生労働省の一覧</a>）。'
const guideNote = `<p class="text-xs text-gray-500 mt-3">株式会社NINJA（ポケモンカード専門店ニンニン）採用チームが、募集要項と店長インタビューをもとに作成しました。最終更新 ${updated}</p>
      <p class="mt-5 mb-6"><a class="btn-primary" data-cta="guide-top" href="jobs.html">ニンニンの募集要項を見る</a></p>`
const related = (items) => `${h2('related', 'あわせて読む')}
      ${list(items.map(([href, text]) => glink(href, text)))}`

const guidePage = ({ file, title, desc, h1: h1Parts, lead, crumb, tag, published, cta, body }) => {
  const h1 = h1Parts.replaceAll('|', '') // h1 の | は折り返してよい位置（見出しだけで使う）
  const url = `${SITE}${file}`
  const isoDay = jst.toISOString().slice(0, 10)
  const org = { '@type': 'Organization', name: '株式会社NINJA', url: 'https://nin-nin-pokeka.jp/', logo: `${SITE}img/common/logo-square.png` }
  const ldBlocks = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: h1, description: desc, inLanguage: 'ja', datePublished: published, dateModified: isoDay, author: org, publisher: org, image: `${SITE}img/index/gallery_cards.webp`, mainEntityOfPage: url },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'ホーム', item: SITE },
      { '@type': 'ListItem', position: 2, name: '募集要項', item: `${SITE}jobs.html` },
      { '@type': 'ListItem', position: 3, name: h1, item: url },
    ] },
  ].map((j) => `  <script type="application/ld+json">\n${JSON.stringify(j, null, 2)}\n  </script>`).join('\n')

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="robots" content="index, follow">
  <meta name="format-detection" content="telephone=no">
  <meta name="theme-color" content="#FFCB05">
  <link rel="canonical" href="https://nin-nin-pokeka.jp/recruit/${file}">
  <link rel="icon" href="img/favicon.png">

  <!-- OGPメタタグ -->
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${url}">
  <meta property="og:site_name" content="ニンニン採用情報">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:image" content="${SITE}img/ogp.png?v=20261227a">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${SITE}img/ogp.png?v=20261227a">

${headCommon}

${ldBlocks}
</head>
${bodyTop}

  <main id="main-content">

  <!-- パンくずリスト -->
  <div class="pt-16 lg:pt-[112px] bg-cream border-b border-gray-200">
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6 py-2 lg:py-3">
      <nav class="breadcrumb" aria-label="パンくずリスト">
        <ol class="flex items-center flex-wrap text-sm">
          <li><a href="index.html">ホーム</a></li>
          <li><span class="mx-2" aria-hidden="true">&gt;</span></li>
          <li><a href="jobs.html">募集要項</a></li>
          <li><span class="mx-2" aria-hidden="true">&gt;</span></li>
          <li aria-current="page"><span>${crumb}</span></li>
        </ol>
      </nav>
    </div>
  </div>

  <!-- ページヘッダー -->
  <div class="subpage-hero subpage-hero--lp">
    <div class="particle-container" aria-hidden="true"></div>
    <span class="sec-bg-num sec-bg-num--right" aria-hidden="true">GUIDE</span>
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6 subpage-hero__content">
      <div class="flex items-center gap-4">
        <div class="w-1 h-10 bg-pika flex-shrink-0"></div>
        <div>
          <h1 class="font-heading font-black text-2xl lg:text-3xl text-white tracking-wide">${phrased(...h1Parts.split('|'))}</h1>
          <p class="subpage-hero__lead">${lead}</p>
        </div>
      </div>
    </div>
  </div>

  <article class="py-10 lg:py-14 bg-white">
    <div class="max-w-[800px] mx-auto px-4 lg:px-6 jp-text text-gray-700 leading-relaxed">

      ${body.replace(guideNote, () => guideNote + "\n\n      " + finder(file === GUIDE_FULL ? "full" : "part"))}
    </div>
  </article>

  <!-- CTA -->
  <section class="sec-cta">
    <div class="sec-cta-bg" aria-hidden="true"></div>
    <div class="max-w-[800px] mx-auto px-5 text-center relative z-10">
      <h2 class="text-2xl lg:text-4xl font-heading font-black text-white mb-4 tracking-wide">ポケカが好きなら、<br><span class="inline-block">まずは話を</span><span class="inline-block">聞きに来てください。</span></h2>
      <p class="text-gray-400 text-xs mb-2">お電話でのお問い合わせ・ご応募</p>
      <a href="tel:03-4363-7710" class="cta-phone font-num">03-4363-7710</a>
      <p class="text-gray-400 text-xs mb-8">年中無休 / 受付時間 13:00〜20:00</p>
      <a href="entry.html" class="btn-cta-large magnetic-btn cta-shimmer" data-cta="${cta}">
        応募フォームへ進む
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 7l5 5m0 0l-5 5m5-5H6"/></svg>
      </a>
      <p class="text-gray-400 text-xs mt-6"><a href="jobs.html" class="underline">募集要項を見る</a></p>
    </div>
  </section>

  </main>

${bodyBottom}
`
}
const jobGuideBody = `<div class="guide-summary">
        <p class="guide-summary__ttl">先に結論</p>
        ${list([
    '<strong>仕事内容</strong>：カードの販売・接客、買取査定、在庫管理・値付け、対戦スペースやイベントの運営など。アルバイトはレジ・陳列・仕分けから始めて、慣れたら買取査定の補助へ進みます。',
    '<strong>知識</strong>：ポケカやトレカの知識は入社後の研修で学べます。大阪店ではスタッフの8割がトレカ未経験から始めています。',
    '<strong>条件（ニンニンの場合）</strong>：アルバイトは原則週3日以上。正社員は月給25万〜50万円。<strong class="pay-regular">本採用 時給1,500円〜</strong><small class="pay-trial">試用期間（3ヶ月〜）は時給1,400円</small><strong class="pay-other">トレレン秋葉原店 時給1,400円〜</strong><small class="pay-trial">試用期間（3ヶ月〜）は時給1,300円</small>トレレン秋葉原店は週1〜2日からOK、週3日以上は優遇。雇用主は合同会社ザデイマインドです。',
    '<strong>応募</strong>：履歴書は面接時でOK。応募から3営業日以内に担当者よりご連絡します。',
  ])}
      </div>
      ${guideNote}

      ${h2('work', 'カードショップのバイトの仕事内容')}
      <p class="mb-4">カードショップ（トレカショップ）の仕事は、レジに立つだけではありません。ポケモンカードの場合、シングルカード（1枚売り）やパックの販売、お客様が持ち込んだカードの買取査定、値付けと在庫の管理、対戦スペースや大会の運営まで、お店を回す仕事が幅広くあります。ニンニンの募集要項にある仕事は次のとおりです。</p>
      <h3 class="font-bold text-gray-900 mt-6 mb-2">アルバイトの主な仕事</h3>
      ${list(['レジ対応・カード販売の接客', '商品の陳列・整理・在庫補充', 'カードの仕分け・スリーブ入れ作業', '店内の清掃・ディスプレイ整備', '慣れてきたら買取査定の補助'])}
      <p class="mb-4">先輩スタッフがマンツーマンで教えるので、アルバイトが初めての方でも始められます。</p>
      <h3 class="font-bold text-gray-900 mt-6 mb-2">正社員の主な仕事</h3>
      ${list(['ポケモンカードのシングル販売・パック販売の接客対応', 'カードの買取査定・在庫管理・値付け作業', 'オリパ（オリジナルパック）の企画・作成', '対戦スペースの運営・イベントの企画サポート', 'ECサイトへの商品登録・発送業務', '店舗ディスプレイの作成・SNS運用'])}
      <img src="img/index/gallery_cards.webp" alt="値札付きのポケモンカードが並ぶニンニンの店内" class="w-full mt-6" decoding="async" loading="lazy" width="1400" height="696">

      ${h2('knowledge', 'ポケカやトレカの知識は必要？')}
      <p class="mb-4">応募の時点で知識は必要ありません。入社後の研修で、カードの種類・レアリティ・相場観など、仕事に必要な知識を学べます。大阪店の店長によると、ニンニン大阪ではスタッフの8割がトレカ未経験から始めて活躍しています。</p>
      ${q('カード知識よりも大切なのは、お客様を楽しませたいという気持ちです。', '秋葉原店 店長', 'interview.html#akihabara')}
      <p class="mb-4">面接ではポケモンカードとの関わりやお気に入りのカード・デッキを聞くことがありますが、詳しくなくても大丈夫です。「興味がある」という気持ちがあれば十分です。</p>

      ${h2('hard', '「きつい」「やめとけ」と言われるのはどんなところ？')}
      <p class="mb-4">「カードショップのバイトはきつい」「やめとけ」という声を見かけることもあります。ニンニンで働く場合に、応募前に知っておいてほしい点を正直にまとめました。</p>
      ${list([
    '<strong>勤務は週3日以上が基本です。</strong><a href="job-toreren-akihabara-part.html" class="store-dl__map">トレレン秋葉原店</a>のみ週1〜2日からOKで、週3日以上は優遇します。勤務時間は平日12:45〜20:15、土日祝10:45〜20:15が基本です。時短勤務は店舗により応相談です。',
    '<strong>立ち仕事が多い仕事です。</strong>力仕事は少なく、お客様と話すことの多い仕事です（株式会社NINJAの店舗の場合）。',
    '<strong>土日に勤務できる方を優遇しています。</strong>週5日勤務できる方を優遇している店舗もあります（' + stores.filter((o) => o.prefer5 && !o.paused).map((o) => o.name).join('・') + '）。',
    '<strong>買取査定にはカードの相場の知識が要ります。</strong>研修でレアリティや相場観を学び、アルバイトは慣れてから査定の補助を任されます。',
    '<strong>社員割引はありません。</strong>交通費は一部支給（上限あり）です。',
  ])}
      <p class="mb-4">一方で、毎日の変化や、お店づくりに関われることにやりがいを感じるスタッフも多い仕事です。</p>
      ${q('大会運営や買取、SNS発信など幅広い仕事に関われるため、毎日変化があって飽きません。', '大阪店 店長', 'interview.html#osaka')}
      ${q('シフトの相談がしやすく、スタッフ同士の協力体制もしっかりしています。', '秋葉原店 店長', 'interview.html#akihabara')}

      <p class="finder-return"><a href="#finder">勤務地から求人を探す ↑</a></p>
      ${h2('pay', '時給・給料はどのくらい？')}
      <h3 class="font-bold text-gray-900 mt-6 mb-2">アルバイト</h3>
      <dl class="store-dl">
        <dt>時給</dt><dd><strong class="pay-regular">本採用 時給1,500円〜</strong><small class="pay-trial">試用期間（3ヶ月〜）は時給1,400円</small><strong class="pay-other">トレレン秋葉原店 時給1,400円〜</strong><small class="pay-trial">試用期間（3ヶ月〜）は時給1,300円</small>トレレン秋葉原店はグループ店で、雇用主は合同会社ザデイマインドです</dd>
        <dt>勤務時間</dt><dd>平日 12:45〜20:15／土日祝 10:45〜20:15（週3日以上が基本。トレレン秋葉原店のみ週1〜2日からOK・週3日以上は優遇）</dd>
        <dt>交通費</dt><dd>一部支給（上限あり）</dd>
        <dt>月収の例</dt><dd>平日のシフト（12:45〜20:15・休憩1時間として計算）に月13日（週3日）入ると、本採用 126,750円／試用期間 118,300円（税金・保険料を引く前）</dd>
        <dt>保険</dt><dd>健康保険・厚生年金保険・雇用保険・労災保険（労災保険は全員。ほかの保険は、勤務日数や時間が法律の条件を満たす場合に加入）</dd>
        <dt>その他</dt><dd>昇給あり・髪型や髪色は自由・副業やWワークOK・研修制度・制服貸与・正社員登用制度あり<br><span class="text-sm text-gray-500">月収の例・保険・その他は、株式会社NINJAの店舗の条件です。トレレン秋葉原店の条件は<a href="job-toreren-akihabara-part.html" class="store-dl__map">求人票</a>をご覧ください</span></dd>
      </dl>
      <h3 class="font-bold text-gray-900 mt-6 mb-2">カードショップのバイトの時給の相場</h3>
      <p class="mb-4">${marketNote}</p>
      ${list([
    '<strong>大阪府</strong>：16社。募集時給の下限は1,231円〜1,400円、中央値は1,265円です。',
    '<strong>東京都千代田区（秋葉原など）</strong>：29社。募集時給の下限は1,280円〜1,750円、中央値は1,400円です。',
  ])}
      <p class="mb-4">${wageNote}</p>
      <h3 class="font-bold text-gray-900 mt-6 mb-2">正社員</h3>
      <dl class="store-dl">
        <dt>月給</dt><dd>25万円〜50万円（経験・能力による）</dd>
        <dt>勤務時間</dt><dd>10:00〜20:00（実働8時間・シフト制）</dd>
        <dt>賞与・昇給</dt><dd>賞与 年2回／昇給 年1回（4月）<br><span class="text-sm text-gray-500">株式会社NINJAの店舗の条件です</span></dd>
        <dt>休日</dt><dd>週休2日制（シフト制）・有給休暇</dd>
        <dt>保険</dt><dd>社会保険完備（雇用保険・労災保険・健康保険・厚生年金）</dd>
      </dl>
      <p class="mt-4 mb-4">くわしい条件は<a href="jobs.html#part-time" class="store-dl__map">アルバイトの募集要項</a>・<a href="jobs.html#full-time" class="store-dl__map">正社員の募集要項</a>をご覧ください。</p>

      ${h2('student', '高校生・大学生・フリーターでも働ける？')}
      <p class="mb-4">高校生の方はご応募いただけません。大学生・専門学校生の方は応相談です。長く安定して働ける方を優先しています。学校のテスト期間や長期休暇の相談もできます。フリーターの方は歓迎です。</p>

      ${h2('interview', '面接では何を聞かれる？服装は？')}
      ${list([
    '応募はWebの応募フォームか、採用ダイヤル（<a href="tel:03-4363-7710" class="font-num">03-4363-7710</a>・年中無休 13:00〜20:00）から。履歴書は応募時には不要で、面接時にご持参ください。',
    '応募から3営業日以内に担当者よりご連絡します。',
    '面接では志望動機やこれまでのご経験のほか、ポケモンカードとの関わりやお気に入りのカード・デッキをお聞きすることがあります。堅苦しい面接ではなく、お互いを知るための対話です。',
    '服装はカジュアルでOKです。',
    '勤務地は面接でご希望をお伺いします。自宅から通いやすい店舗への配属が基本で、複数の店舗を希望として伝えられます。',
  ])}

      <p class="mb-4">${glink(GUIDE_INTERVIEW, 'カードショップの面接で聞かれること・志望動機の考え方・当日の持ち物をくわしく見る →')}</p>

      ${h2('fulltime', '正社員として働くには？')}
      <p class="mb-4">正社員（店舗スタッフ）も募集しています。販売・買取に加えて、オリパの企画、ECサイトの運営、SNS運用など、お店づくり全体に関われます。アルバイトから正社員への登用制度もあります。</p>
      ${q('「こうした方がお客様に喜ばれる」「こんなイベントをやりたい」という提案を積極的に聞いてもらえるため、やらされる仕事ではなく、自分でお店を作っている感覚があります。', '秋葉原店 店長', 'interview.html#akihabara')}
      <p class="mb-4">${glink(GUIDE_FULL, 'カードショップの正社員の仕事内容・給料・休日・大変なところをくわしく見る →')}</p>

      ${h2('stores', 'ニンニンで働ける店舗')}
      <p class="mb-4">東京（秋葉原・中野・池袋）・大宮・大阪（日本橋）の店舗で募集しています。店舗ごとの住所・最寄り駅と応募条件は各店舗の求人ページにまとめています。</p>
      <p class="mb-4">大阪・日本橋の店舗は、${glink(OSAKA, '大阪のカードショップ求人のページ')}で最寄り駅と取扱カードを比べられます。</p>
      <nav aria-label="店舗別求人">
        <ul class="store-nav">
          ${storeItems}
        </ul>
      </nav>
      ${jobLinks('part', 'アルバイト')}
`

const storesBlock = `<nav aria-label="店舗別求人">
        <ul class="store-nav">
          ${storeItems}
        </ul>
      </nav>`
const flowList = list([
  '<strong>1. エントリー</strong>：Webの<a href="entry.html" class="store-dl__map">応募フォーム</a>か、採用ダイヤル（<a href="tel:03-4363-7710" class="font-num">03-4363-7710</a>・年中無休 13:00〜20:00）から応募します。履歴書は応募時には不要です。',
  '<strong>2. 担当者よりご連絡</strong>：応募内容を確認し、3営業日以内に担当者からご連絡します。',
  '<strong>3. 面接</strong>：店舗で対面の面接を行います（15分ほど）。服装はカジュアルでOK。写真付きの履歴書をこの日にご持参ください。',
  '<strong>4. 内定・入社</strong>：勤務を始める日は相談して決め、研修からスタートします。応募から内定までは、平均で1週間〜1ヶ月ほどです。',
])

// 正社員ガイド: 事実の出どころ = jobs.html 正社員の募集要項・index.html の FAQ と選考の流れ・interview.html（引用は原文のまま）
const fullGuideBody = `<div class="guide-summary">
        <p class="guide-summary__ttl">先に結論</p>
        ${list([
    '<strong>仕事内容</strong>：販売・接客に加えて、買取査定・値付け・在庫管理、オリパの企画、対戦スペースやイベントの運営、ECサイト、SNSまで担当します。覚えることは多いですが、お店づくり全体に関われます。',
    '<strong>大変なところ</strong>：休みは曜日固定ではなくシフトで決まる週休2日制です。買取査定と値付けにはカードの相場の知識が要ります（入社後の研修で学べます）。',
    '<strong>給料・年収（ニンニンの場合）</strong>：月給25万〜50万円（経験・能力による）。月給の12か月分で年300万〜600万円になり、ここに賞与 年2回と役職手当・残業手当が加わります。昇給は年1回です。',
    '<strong>未経験</strong>：応募できます。アルバイトから正社員への登用制度もあります。',
  ])}
      </div>
      ${guideNote}

      ${h2('work', 'カードショップの正社員の仕事内容')}
      <p class="mb-4">カードショップ（トレカショップ）の正社員は、売場に立つだけでなく、仕入れにあたる買取から値付け、売場づくり、イベント、ネット販売まで、お店を回す仕事を広く受け持ちます。ニンニンの正社員（店舗スタッフ）の募集要項にある仕事は次のとおりです。</p>
      ${list(['ポケモンカードのシングル販売・パック販売の接客対応', 'カードの買取査定・在庫管理・値付け作業', 'オリパ（オリジナルパック）の企画・作成', '対戦スペースの運営・イベントの企画サポート', 'ECサイトへの商品登録・発送業務', '店舗ディスプレイの作成・SNS運用'])}
      ${h3('アルバイトとの違い')}
      <p class="mb-4">アルバイトはレジ・陳列・カードの仕分けから始めて、慣れてきたら買取査定の補助へ進みます。正社員はそれに加えて、買取査定と値付け、オリパやイベントの企画、ECサイトやSNSの運用まで担当します。アルバイトの仕事は${glink(GUIDE, 'カードショップのバイトの仕事内容')}にまとめています。</p>

      ${h2('hard', '「きつい」「やめとけ」と言われるのはどんなところ？')}
      <p class="mb-4">「カードショップの正社員はきつい」「カードショップ店員はやめとけ」という声を見かけることもあります。ニンニンで正社員として働く場合に、応募前に知っておいてほしい点を正直にまとめました。</p>
      ${list([
    '<strong>休みは曜日固定ではありません。</strong>週休2日制ですが、休日はシフトで決まります。土日祝もお店は営業しています。',
    '<strong>勤務は10:00〜20:00のシフト制です。</strong>このうち実働は8時間です。',
    '<strong>仕事の幅が広く、覚えることが多い仕事です。</strong>接客・販売、買取査定、値付け、オリパの企画、イベント、ECサイト、SNSと、担当する範囲が広くなります。',
    '<strong>買取査定と値付けにはカードの相場の知識が要ります。</strong>カードの種類・レアリティ・相場観は入社後の研修で学べます。',
    '<strong>社員割引はありません。</strong>店舗商品のスタッフ購入もできません。交通費は一部支給（上限あり）です。',
  ])}
      <p class="mb-4">一方で、仕事の幅が広いことを「飽きない」「自分でお店を作っている」と感じて働いている店長もいます。</p>
      ${q('大会運営や買取、SNS発信など幅広い仕事に関われるため、毎日変化があって飽きません。', '大阪店 店長', 'interview.html#osaka')}
      ${q('「こうした方がお客様に喜ばれる」「こんなイベントをやりたい」という提案を積極的に聞いてもらえるため、やらされる仕事ではなく、自分でお店を作っている感覚があります。', '秋葉原店 店長', 'interview.html#akihabara')}

      <p class="finder-return"><a href="#finder">勤務地から求人を探す ↑</a></p>
      ${h2('pay', '給料・年収・賞与はどのくらい？')}
      <p class="mb-4">ニンニンの正社員の年収は、月給の12か月分で300万円〜600万円です（月給25万円なら年300万円、月給50万円なら年600万円）。ここに賞与（年2回）と役職手当・残業手当が加わります。月給は経験と能力で決まります。</p>
      <dl class="store-dl">
        <dt>月給</dt><dd>25万円〜50万円（経験・能力による）</dd>
        <dt>賞与</dt><dd>年2回（業績により6ヶ月分の支給実績あり）</dd>
        <dt>昇給</dt><dd>年1回（4月）</dd>
        <dt>手当</dt><dd>役職手当、残業手当</dd>
        <dt>交通費</dt><dd>一部支給（上限あり）</dd>
      </dl>
      <p class="mt-2 text-sm text-gray-500">株式会社NINJAの店舗の条件です。トレレン秋葉原店（雇用主は合同会社ザデイマインド）の条件は${glink('job-toreren-akihabara-full.html', '求人票')}をご覧ください。</p>
      <p class="mt-4 mb-4">ほかの会社の募集も数えました。2026年12月27日にGoogleしごと検索に出ていた「カードショップ 正社員」の求人（全国26社・ニンニンは除く・当サイト調べ）では、月給の下限は19.2万円〜45万円、中央値は25万円でした。</p>

      ${h2('holiday', '勤務時間・休日・保険')}
      <dl class="store-dl">
        <dt>勤務時間</dt><dd>10:00〜20:00（実働8時間・シフト制）</dd>
        <dt>休日・休暇</dt><dd>週休2日制（シフト制）・有給休暇</dd>
        <dt>加入保険</dt><dd>雇用保険・労災保険・健康保険・厚生年金（社会保険完備）</dd>
        <dt>待遇</dt><dd>研修制度・有給休暇</dd>
      </dl>
      <p class="mt-4 mb-4">くわしい条件は${glink('jobs.html#full-time', '正社員の募集要項')}をご覧ください。</p>

      ${h2('beginner', '未経験からカードショップの正社員になれる？')}
      <p class="mb-4">未経験の方も応募できます。ポケモンカードの知識がなくても、入社後の研修でカードの種類・レアリティ・相場観など、仕事に必要な知識を学べます。接客や販売の経験がない方も、先輩スタッフによるOJT研修でレジ操作・接客・買取査定の基礎から学べます。</p>
      <p class="mb-4">アルバイトとして入社してから正社員になる道もあります。ニンニンには正社員登用制度があり、アルバイトから正社員、さらに店長へとキャリアアップしたスタッフもいます。</p>
      ${q('ニンニンは年齢や経験に関係なく挑戦できる環境があります。', '秋葉原店 店長', 'interview.html#akihabara')}

      ${h2('career', 'カードショップ店員の将来性・キャリアアップは？')}
      <p class="mb-4">「カードショップ店員に将来性はあるのか」と気になる方へ。ニンニンでは、売場の仕事から店舗の運営、複数店舗の統括へと、任される範囲が広がっていくキャリアステップを用意しています。</p>
      ${list([
    '<strong>アルバイト</strong>：接客・販売の基礎、レジ操作、カードの知識を身につけます。',
    '<strong>正社員</strong>：買取査定・在庫管理・EC出品を担当します（アルバイトからの正社員登用制度あり）。',
    '<strong>副店長</strong>：新人教育・シフト管理・売上管理を担い、店長のもとでマネジメントを学びます。',
    '<strong>店長</strong>：売上目標の設定、スタッフの採用・育成、イベント企画まで、店舗の運営全般を受け持ちます。',
    '<strong>エリアマネージャー</strong>：複数店舗を統括し、新店舗の立ち上げにも携わります。',
  ])}
      <p class="mb-4">ニンニンは2022年6月の秋葉原1号店から、東京・神奈川・大阪・埼玉・沖縄の11拠点まで店舗を増やしてきました。くわしくは${glink('index.html#career', 'キャリアステップの紹介')}をご覧ください。</p>

      ${h2('fit', 'どんな人が向いている？')}
      <p class="mb-4">ニンニンの採用チームが募集要項で伝えているのは、知識や経験よりも「好き」という気持ちです。</p>
      <blockquote class="store-quote"><p>「カードの知識や接客経験は入社後にいくらでも身につけられますが、「好き」という気持ちだけは教えることができません。」</p><cite>採用チーム（<a href="jobs.html#full-time">正社員の募集要項</a>）</cite></blockquote>
      ${q('成果や頑張りを見てもらえる環境なので、モチベーション高く働けています。', '秋葉原店 店長', 'interview.html#akihabara')}
      <p class="mb-4">カードゲームが好きな方、人と接するのが好きな方、売場やイベントを自分で考えて形にしたい方に向いている仕事です。</p>

      ${h2('flow', '応募から入社までの流れ')}
      ${flowList}
      <p class="mb-4">面接で聞かれることや志望動機の考え方は${glink(GUIDE_INTERVIEW, 'カードショップの面接で聞かれること')}にまとめています。</p>

      ${h2('stores', '正社員を募集している店舗')}
      <p class="mb-4">東京（秋葉原・中野・池袋）・大宮・大阪（日本橋）の店舗のいずれかに配属となります。勤務地は面接でご希望をお伺いし、自宅から通いやすい店舗への配属を基本としています。</p>
      <p class="mb-4">大阪・日本橋の店舗は、${glink(OSAKA, '大阪のカードショップ求人のページ')}で最寄り駅と取扱カードを比べられます。</p>
      ${storesBlock}
      ${jobLinks('full', '正社員')}

      ${related([
    [GUIDE, 'カードショップのバイトってどんな仕事？（仕事内容・知識・大変なところ・時給）'],
    [GUIDE_INTERVIEW, 'カードショップの面接では何を聞かれる？（志望動機・服装・持ち物）'],
    ['interview.html', '店長インタビュー（大阪店・秋葉原店）'],
    ['jobs.html#full-time', '正社員の募集要項'],
  ])}
`

// 面接ガイド: 事実の出どころ = jobs.html / index.html の FAQ・選考の流れ・募集要項、interview.html。志望動機の「例」は一般的な書き方の例で、会社の事実ではない
const interviewGuideBody = `<div class="guide-summary">
        <p class="guide-summary__ttl">先に結論</p>
        ${list([
    '<strong>聞かれること</strong>：志望動機、これまでのご経験、ポケモンカードとの関わりやお気に入りのカード・デッキ。',
    '<strong>知識</strong>：詳しくなくても大丈夫です。カードの知識は入社後の研修で学べます。',
    '<strong>服装・持ち物</strong>：服装はカジュアルでOK。写真付きの履歴書を面接の日に持参します（応募時は不要）。',
    '<strong>流れ</strong>：応募 → 3営業日以内に担当者からご連絡 → 店舗で対面の面接（15分ほど） → 内定・入社。応募から内定までは、平均で1週間〜1ヶ月ほどです。',
  ])}
      </div>
      ${guideNote}

      ${h2('questions', 'カードショップの面接で聞かれること')}
      <p class="mb-4">ニンニンの面接でお聞きするのは、主に次の3つです。堅苦しい面接ではなく、お互いを知るための対話を大切にしています。</p>
      ${list([
    '<strong>志望動機</strong>：なぜカードショップ（ポケモンカード専門店）で働きたいのか。',
    '<strong>これまでのご経験</strong>：アルバイトやお仕事の経験。接客や販売の経験がなくても応募できます。',
    '<strong>ポケモンカードとの関わり</strong>：ふだんの遊び方や、お気に入りのカード・デッキをお聞きすることがあります。',
  ])}
      <p class="mb-4">あわせて、ご希望の勤務地もお伺いします。自宅から通いやすい店舗への配属が基本で、希望の店舗を複数伝えていただくと選考がスムーズです。</p>

      ${h2('motive', '志望動機はどう考える？')}
      <p class="mb-4">ニンニンの採用チームと店長が大切にしていると話しているのは、知識の量よりも気持ちの部分です。</p>
      <blockquote class="store-quote"><p>「ニンニンでは、ポケカへの「好き」という気持ちを何より大切にしています。」</p><cite>採用チーム（<a href="jobs.html#full-time">募集要項</a>）</cite></blockquote>
      ${q('カード知識よりも大切なのは、お客様を楽しませたいという気持ちです。', '秋葉原店 店長', 'interview.html#akihabara')}
      <p class="mb-4">ですから、志望動機は次の3点を自分の言葉で話せれば十分です。</p>
      ${list([
    '<strong>なぜカードショップか。</strong>カードが好き、好きなものに囲まれて働きたい、接客の仕事がしたい、など。',
    '<strong>お客様にどう接したいか。</strong>自分がお店で嬉しかった経験があれば、それを話すと伝わります。',
    '<strong>どのくらい働けるか。</strong>アルバイトは週3日以上が基本です。<a href="job-toreren-akihabara-part.html" class="store-dl__map">トレレン秋葉原店</a>のみ週1〜2日からOKで、週3日以上は優遇します。土日に勤務できる方も優遇しています。働ける曜日と時間を整理しておくと話が早く進みます。',
  ])}
      ${h3('志望動機の例')}
      <p class="mb-2">書き方の一例です。そのまま使うのではなく、ご自身の経験に置き換えてください。</p>
      ${list([
    '<strong>ポケカにあまり詳しくない方の例</strong>：「人と話す仕事がしたくて接客の仕事を探していました。ポケモンカードは詳しくありませんが、入社後の研修で学べると知り、好きになれる商品を扱うお店で長く働きたいと思い応募しました。週4日、土日も勤務できます。」',
    '<strong>ポケカが好きな方の例</strong>：「ふだんからポケモンカードで遊んでいて、カードを探しに来るお客様の気持ちが分かります。自分がお店で嬉しかった接客を、今度は自分がしたいと思い応募しました。」',
  ])}

      ${h2('knowledge', 'ポケカに詳しくないと不利？')}
      <p class="mb-4">詳しくなくても大丈夫です。「興味がある」という気持ちがあれば十分で、カードの種類・レアリティ・相場観は入社後の研修で学べます。大阪店の店長によると、ニンニン大阪ではスタッフの8割がトレカ未経験から始めて活躍しています。</p>
      ${q('未経験だから、トレカ自体に触れた事がないから心配だ、等心配になる方もいらっしゃるかもしれません。ですがニンニン大阪は8割がそういった未経験のスタッフが現在活躍しております！', '大阪店 店長', 'interview.html#osaka')}

      ${h2('dress', '面接の服装と持ち物')}
      ${list([
    '<strong>服装</strong>：カジュアルでOKです。',
    '<strong>持ち物</strong>：履歴書をご持参ください。応募の時点では履歴書は不要です。',
  ])}

      ${h2('flow', '応募から面接・入社までの流れ')}
      ${flowList}

      ${h2('who', '学生・フリーター・未経験でも応募できる？')}
      ${list([
    '<strong>高校生</strong>：ご応募いただけません。',
    '<strong>大学生・専門学校生</strong>：応相談です。長く安定して働ける方を優先しています。',
    '<strong>フリーター</strong>：歓迎です。',
    '<strong>接客・販売が未経験の方</strong>：応募できます。先輩スタッフによるOJT研修で、レジ操作・接客・買取査定の基礎から学べます。',
  ])}

      <p class="finder-return"><a href="#finder">勤務地から求人を探す ↑</a></p>
      ${h2('conditions', '面接の前に確認しておきたい条件')}
      ${h3('アルバイト')}
      <dl class="store-dl">
        <dt>時給</dt><dd><strong class="pay-regular">本採用 時給1,500円〜</strong><small class="pay-trial">試用期間（3ヶ月〜）は時給1,400円</small><strong class="pay-other">トレレン秋葉原店 時給1,400円〜</strong><small class="pay-trial">試用期間（3ヶ月〜）は時給1,300円</small>トレレン秋葉原店はグループ店で、雇用主は合同会社ザデイマインドです</dd>
        <dt>勤務時間</dt><dd>平日 12:45〜20:15／土日祝 10:45〜20:15（週3日以上が基本。トレレン秋葉原店のみ週1〜2日からOK・週3日以上は優遇。店舗により時短勤務は応相談）</dd>
      </dl>
      ${h3('正社員')}
      <dl class="store-dl">
        <dt>月給</dt><dd>25万円〜50万円（経験・能力による）</dd>
        <dt>勤務時間・休日</dt><dd>10:00〜20:00（実働8時間・シフト制）／週休2日制（シフト制）</dd>
      </dl>
      <p class="mt-4 mb-4">くわしい条件は${glink('jobs.html#part-time', 'アルバイトの募集要項')}・${glink('jobs.html#full-time', '正社員の募集要項')}をご覧ください。</p>

      ${h2('stores', '面接を受けられる店舗')}
      <p class="mb-4">面接は店舗で行います。東京（秋葉原・中野・池袋）・大宮・大阪（日本橋）の店舗で募集しています。</p>
      <p class="mb-4">大阪・日本橋の店舗は、${glink(OSAKA, '大阪のカードショップ求人のページ')}で最寄り駅と取扱カードを比べられます。</p>
      ${storesBlock}
      ${jobLinks('part', 'アルバイト')}

      ${related([
    [GUIDE, 'カードショップのバイトってどんな仕事？（仕事内容・知識・大変なところ・時給）'],
    [GUIDE_FULL, 'カードショップの正社員はきつい？（仕事内容・給料・休日）'],
    ['interview.html', '店長インタビュー（大阪店・秋葉原店）'],
    ['jobs.html', '募集要項（アルバイト・正社員）'],
  ])}
`

// --- 大阪の求人まとめ（「カードショップ 求人 大阪」「日本橋 カードショップ バイト」）: 大阪の 4 店は求人票の条件が同じで場所と取扱カードが違う → 通いやすさで選べる 1 枚 ---
const osakaStores = stores.filter((s) => s.pref === '大阪府' && !s.comingSoon && !s.paused)
const osakaBody = `<div class="guide-summary">
        <p class="guide-summary__ttl">先に結論</p>
        ${list([
    `<strong>募集中の店舗</strong>：大阪・日本橋／難波エリアの${osakaStores.length}店（${osakaStores.map((s) => s.name).join('・')}）。アルバイトも正社員も募集しています。`,
    '<strong>アルバイト</strong>：本採用 時給1,500円〜（試用期間（3ヶ月〜）は時給1,400円）。週3日以上のシフト制です。',
    '<strong>正社員</strong>：月給25万円〜50万円。賞与年2回・昇給年1回・社会保険完備。',
    '<strong>応募</strong>：ポケカの知識は入社後に学べます。履歴書は面接時でOK。応募から3営業日以内に担当者よりご連絡します。',
  ])}
      </div>
      ${guideNote}

      ${h2('stores', '大阪で募集中の店舗を比べる')}
      <p class="mb-4">募集条件は${osakaStores.length}店とも同じです。違うのは場所と取扱カードなので、通いやすさと好きなカードで選べます。面接では複数の店舗を希望として伝えられます。</p>
      ${osakaStores.map((s) => `${h3(`ニンニン${s.name}${s.opening ? `（${s.opening}）` : ''}`)}
      <dl class="store-dl">
        <dt>最寄り駅</dt><dd>${s.access}<br><span class="text-sm text-gray-500">${s.stations}</span></dd>
        <dt>住所</dt><dd>${s.pref}${s.city}${s.street}<br><a href="${mapLink(s)}" target="_blank" rel="noopener noreferrer" class="store-dl__map">Googleマップで見る</a></dd>
        <dt>取扱カード</dt><dd>${s.titles}</dd>${s.note ? `
        <dt>特徴</dt><dd>${s.note}</dd>` : ''}
        <dt>求人票</dt><dd>${glink(`job-${s.slug}-part.html`, `${s.name}のアルバイト求人`)}<br>${glink(`job-${s.slug}-full.html`, `${s.name}の正社員求人`)}<br>${glink(`store-${s.slug}.html`, `${s.name}の店舗紹介`)}</dd>
      </dl>
      <p class="mt-4 mb-6"><a class="btn-primary" data-cta="osaka-${s.slug}" href="${typeParam.part}&location=${encodeURIComponent(s.formValue)}">${s.name}のアルバイトに応募する</a></p>`).join('\n      ')}
      <p class="mt-4 mb-4">${glink('store-shinsaibashi.html', '心斎橋店')}もオープン予定で、オープニングスタッフの募集を予定しています。</p>

      ${h2('pay', '大阪のカードショップのバイトの時給は？')}
      <p class="mb-4">ポケモンカード専門店ニンニン（株式会社NINJA）の大阪・日本橋／難波の${osakaStores.length}店では、アルバイトの時給は本採用で1,500円〜、試用期間（3ヶ月〜）は1,400円です（${updated}時点）。平日のシフト（12:45〜20:15・休憩1時間として計算）に月13日（週3日）入ると、月収は本採用で126,750円、試用期間で118,300円です（税金・保険料を引く前）。</p>
      <p class="mb-4">${marketNote}大阪府は16社で、募集時給の下限は1,231円〜1,400円、中央値は1,265円でした。大阪府の最低賃金は、2026年10月1日から1,231円です。これに対してニンニンの大阪の${osakaStores.length}店は、本採用1,500円〜、試用期間（3ヶ月〜）1,400円です。</p>

      ${h2('work', '大阪の店舗での仕事内容')}
      <p class="mb-4">アルバイトは、レジ対応・カード販売の接客、商品の陳列や在庫補充、カードの仕分け・スリーブ入れから始めて、慣れてきたら買取査定の補助も担当します。正社員は、買取査定・在庫管理・値付け、オリパの企画、イベントの企画サポート、SNS運用まで任されます。</p>
      <p class="mb-4">大阪店の店長によると、ニンニン大阪ではスタッフの8割がトレカ未経験から始めて活躍しています。</p>
      ${q('大会運営や買取、SNS発信など幅広い仕事に関われるため、毎日変化があって飽きません。', '大阪店 店長', 'interview.html#osaka')}

      ${h2('conditions', '勤務時間と応募できる方')}
      <dl class="store-dl">
        <dt>アルバイト</dt><dd>平日 12:45〜20:15／土日祝 10:45〜20:15（週3日以上）。土日に勤務できる方を優遇。${osakaStores.filter((s) => s.prefer5).map((s) => s.name).join('・')}は、週5日勤務できる方も優遇します。店舗により時短応相談。高校生不可、学生は応相談。</dd>
        <dt>正社員</dt><dd>10:00〜20:00（実働8時間・シフト制）。未経験者歓迎。</dd>
        <dt>交通費</dt><dd>アルバイトは一部支給（上限あり）</dd>
      </dl>
      <p class="mt-4 mb-4">くわしい条件は${glink('jobs.html', '募集要項')}をご覧ください。</p>

      ${h2('hair', '髪色やネイルは自由？')}
      <p class="mb-4">はい。大阪の${osakaStores.length}店とも、アルバイトは髪型・髪色が自由で、ピアス・ネイル・ヒゲもOKです。制服は貸与します。</p>

      ${h2('flow', '応募から入社までの流れ')}
      ${flowList}

      ${related([
    [GUIDE, 'カードショップのバイトはきつい？（仕事内容・知識・大変なところ・時給）'],
    [GUIDE_FULL, 'カードショップの正社員はきつい？（仕事内容・給料・年収・休日）'],
    [GUIDE_INTERVIEW, 'カードショップの面接で聞かれること（志望動機・服装・持ち物）'],
  ])}
`

const guides = [
  { file: OSAKA, published: '2026-12-16', cta: 'osaka-bottom', tag: 'OSAKA', crumb: '大阪の求人', body: osakaBody,
    title: `大阪・日本橋のカードショップ求人｜アルバイト時給1,500円〜・正社員月給25万円〜｜ポケカ専門店ニンニン`,
    desc: `大阪・日本橋／難波のカードショップ（トレカショップ）の求人。ポケカ専門店ニンニンの${osakaStores.length}店でアルバイト（本採用時給1,500円〜・試用期間は時給1,400円）と正社員（月給25万円〜50万円）を募集中。最寄り駅と取扱カードで店舗を比べられます。未経験歓迎、履歴書は面接時でOK。`,
    h1: '大阪・日本橋の|カードショップ求人|（アルバイト・正社員）', lead: `日本橋・難波エリアの${osakaStores.length}店で募集中｜未経験歓迎` },
  { file: GUIDE, published: '2026-10-28', cta: 'guide-bottom', tag: 'JOB GUIDE', crumb: 'お仕事ガイド', body: jobGuideBody,
    title: 'カードショップ店員はやめとけ？きつい？バイトの仕事内容・時給をポケカ専門店が解説｜ニンニン採用',
    desc: 'カードショップ（トレカショップ）のバイトの仕事内容、ポケカの知識は必要か、大変なところ、時給・給料、高校生や大学生は働けるか、面接で聞かれることを、全国11拠点のポケカ専門店ニンニンの募集条件と店長の声をもとにまとめました。',
    h1: 'カードショップの|バイトはきつい？|仕事内容・時給・面接', lead: '仕事内容・知識・大変なところ・時給・面接をポケカ専門店ニンニンが解説' },
  { file: GUIDE_FULL, published: '2026-11-12', cta: 'guide-full-bottom', tag: 'FULL-TIME GUIDE', crumb: '正社員ガイド', body: fullGuideBody,
    title: 'カードショップの正社員はきつい？仕事内容・給料・年収・休日をポケカ専門店が解説｜ニンニン採用',
    desc: 'カードショップ（トレカショップ）の正社員の仕事内容、きついと言われる点、月給・賞与・年収の考え方、勤務時間と休日、未経験やアルバイトから正社員になれるかを、全国11拠点のポケカ専門店ニンニンの募集条件と店長の声をもとにまとめました。',
    h1: 'カードショップの|正社員はきつい？|仕事・給料・休日', lead: '仕事内容・大変なところ・月給と賞与・勤務時間をポケカ専門店ニンニンが解説' },
  { file: GUIDE_INTERVIEW, published: '2026-11-12', cta: 'guide-interview-bottom', tag: 'INTERVIEW GUIDE', crumb: '面接ガイド', body: interviewGuideBody,
    title: 'カードショップの面接で聞かれること｜志望動機・服装・持ち物をポケカ専門店が解説｜ニンニン採用',
    desc: 'カードショップ（トレカショップ）のバイト・正社員の面接で聞かれること、志望動機の考え方と例、ポケカの知識は必要か、服装と持ち物、応募から入社までの流れを、全国11拠点のポケカ専門店ニンニンの採用チームがまとめました。',
    h1: 'カードショップの|面接では何を聞かれる？', lead: '聞かれること・志望動機・服装と持ち物・応募からの流れをポケカ専門店ニンニンが解説' },
]
// 「週3日」の途中（週／3日）で改行させない。本文の文字だけが対象で、属性の値には触らない
const keepWeekDays = (html) => html.replace(/<article[\s\S]*?<\/article>/, (art) => art.replace(/>[^<]*週\d[^<]*</g, (t) => t.replace(/週\d(?:〜\d)?日/g, '<span class="whitespace-nowrap">$&</span>')))
for (const g of guides) { writeFileSync(join(ROOT, g.file), keepWeekDays(g.file === OSAKA ? telFix(guidePage(g), telOf({ pref: '大阪府' })) : telGuide(guidePage(g)))); console.log(`wrote ${g.file}`) }

// --- 求人票ページ（1 ページ 1 求人）: job-<slug>-part.html / job-<slug>-full.html ---
// Google しごと検索は「1 つの求人だけを載せたページ」の JobPosting しか出さない（アルバイトと正社員を並べた店舗ページは対象外）。
// 条件の文言は jobs.html の募集要項テーブルと data/job-postings.json をそのまま使い、ここで書き足さない
const jobKinds = {
  part: { base: jobPart, label: 'アルバイト', tag: 'PART-TIME', tagMod: 'pika', table: tablePart, apply: typeParam.part, other: 'full', otherLabel: '正社員',
    titlePay: '時給1,500円〜', descCond: '本採用時給1,500円〜（試用期間は時給1,400円）、週3日以上（シフト制）', descRole: '販売・接客スタッフ',
    card: `<p class="job-pick__pay font-num">時給1,500円〜<span class="pay-label">本採用</span></p>
          <p class="job-pick__step">試用期間（3ヶ月〜）は時給1,400円</p>
          <p class="job-pick__cond">平日 12:45〜20:15／土日祝 10:45〜20:15</p>
          <p class="job-pick__cond">週3日以上（シフト制）<span class="job-pick__note">未経験OK・学生は応相談・店舗により時短応相談（高校生不可）</span></p>`,
    perks: partPerks },
  full: { base: jobFull, label: '正社員', tag: 'FULL-TIME', tagMod: 'navy', table: tableFull, apply: typeParam.full, other: 'part', otherLabel: 'アルバイト',
    titlePay: '月給25万円〜50万円', descCond: '月給25万円〜50万円、賞与年2回・昇給年1回・社会保険完備', descRole: '販売・買取スタッフ',
    card: `<p class="job-pick__pay font-num">月給25万円〜50万円</p>
          <p class="job-pick__cond">10:00〜20:00（実働8時間）</p>
          <p class="job-pick__cond">週休2日制（シフト制）<span class="job-pick__note">未経験者歓迎・ポケカの知識は入社後の研修で</span></p>`,
    perks: fullPerks },
}
const jobPage = (s, kind) => {
  const k = jobKinds[kind]
  const full = `ニンニン${s.name}`
  const file = `job-${s.slug}-${kind}.html`
  const url = `${SITE}${file}`
  const addr = `${s.pref}${s.city}${s.street}`
  const opening = s.opening ? '（オープニングスタッフ）' : ''
  const h1 = `${full}の${k.label}求人${opening}`
  const title = `${h1}｜${k.titlePay}｜${s.employer ? 'トレカのレンタルショーケース店' : 'ポケカ・トレカのカードショップ'}｜${s.access.split('・')[0]}` // 検索語（ポケカ・トレカ・駅名）を title に。店舗ページと同じ並び
  const desc = `${s.opening ? `${s.opening}・オープニングスタッフ募集。` : ''}${full}の${k.label}求人。${k.descCond}。未経験歓迎、履歴書は面接時でOK。${s.access}のポケモンカード専門カードショップで、${k.descRole}を募集中。`
  const ogImage = existsSync(join(ROOT, `img/ogp/store-${s.slug}.jpg`)) ? `${SITE}img/ogp/store-${s.slug}.jpg?v=20261227a` : `${SITE}img/ogp.png?v=20261227a`
  const applyHref = `${k.apply}&location=${encodeURIComponent(s.formValue)}`
  const mapUrl = mapLink(s)
  const job = posting(k.base, s, file)
  const intro = (job.description.match(/<p>([\s\S]*?)<\/p>/) || [])[1] || ''
  const ldBlocks = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'ホーム', item: SITE },
      { '@type': 'ListItem', position: 2, name: full, item: `${SITE}store-${s.slug}.html` },
      { '@type': 'ListItem', position: 3, name: `${k.label}求人`, item: url },
    ] },
    job,
  ].map((j) => `  <script type="application/ld+json">\n${JSON.stringify(j, null, 2)}\n  </script>`).join('\n')

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="robots" content="index, follow">
  <meta name="format-detection" content="telephone=no">
  <meta name="theme-color" content="#FFCB05">
  <link rel="canonical" href="https://nin-nin-pokeka.jp/recruit/${file}">
  <link rel="icon" href="img/favicon.png">

  <!-- OGPメタタグ -->
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:site_name" content="ニンニン採用情報">
  <meta property="og:locale" content="ja_JP">
  <meta property="og:image" content="${ogImage}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${ogImage}">

${headCommon}

${ldBlocks}
</head>
${bodyTop}

  <main id="main-content">

  <!-- パンくずリスト -->
  <div class="pt-16 lg:pt-[112px] bg-cream border-b border-gray-200">
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6 py-2 lg:py-3">
      <nav class="breadcrumb" aria-label="パンくずリスト">
        <ol class="flex items-center flex-wrap text-sm">
          <li><a href="index.html">ホーム</a></li>
          <li><span class="mx-2" aria-hidden="true">&gt;</span></li>
          <li><a href="store-${s.slug}.html">${s.name}</a></li>
          <li><span class="mx-2" aria-hidden="true">&gt;</span></li>
          <li aria-current="page"><span>${k.label}求人</span></li>
        </ol>
      </nav>
    </div>
  </div>

  <!-- ページヘッダー -->
  <div class="subpage-hero subpage-hero--lp">
    <div class="particle-container" aria-hidden="true"></div>
    <span class="sec-bg-num sec-bg-num--right" aria-hidden="true">JOB</span>
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6 subpage-hero__content">
      <div class="flex items-center gap-4">
        <div class="w-1 h-10 bg-pika flex-shrink-0"></div>
        <div>
          <h1 class="font-heading font-black text-2xl lg:text-3xl text-white tracking-wide">${phrased('ニンニン', `${s.name}の`, `${k.label}求人`, opening)}</h1>
          <p class="subpage-hero__lead">${k.base.title}｜${s.access}</p>
        </div>
      </div>
    </div>
  </div>

  <!-- 応募の入口 -->
  <section class="bg-white py-5 lg:py-10 job-pick-sec" aria-label="この求人に応募">
    <div class="max-w-[800px] mx-auto px-4 lg:px-6">
        <div class="job-pick job-pick--main">
          <div class="job-pick__head">
            <span class="job-pick__tag job-pick__tag--${k.tagMod}">${k.tag}</span>
            <span class="job-pick__role">店舗スタッフ（${k.label}）</span>
          </div>
          ${k.card}
          <p class="shop-highlight">${s.opening ? 'オープニングスタッフ募集' : s.slug === 'toreren-akihabara' ? 'レンタルショーケースの接客・出品受付' : '取扱カード　' + s.titles}<br>${s.access}</p>
          <div class="job-pick__actions">
            <a class="btn-primary job-pick__btn" data-cta="job-${kind}" href="${applyHref}"><span>${s.name}</span><span>に応募する</span></a>
            <a class="job-pick__more" href="#detail">詳細を見る ↓</a>
          </div>
          <ul class="job-pick__perks" aria-label="待遇">${k.perks(s).map((p) => `<li>${p}</li>`).join('')}</ul>
          <p class="job-pick__assure">履歴書は面接時にご持参（応募時は不要）・3営業日以内にご連絡</p>
        </div>
    </div>
  </section>

  <section id="detail" class="py-12 lg:py-16 bg-cream" aria-labelledby="job-work-title">
    <div class="max-w-[800px] mx-auto px-4 lg:px-6">
      <p class="sec-label">${k.tag}</p>
      <h2 id="job-work-title" class="font-heading font-bold text-2xl lg:text-3xl text-gray-900 mb-4">仕事内容</h2>
      <p class="job-intro">${intro}</p>
${s.quote && s.interview ? q(s.quote, s.quoteBy, s.interview) : ''}
      <p class="jp-text text-gray-700 leading-relaxed">勤務地は${full}（${s.access}）です。${s.note || ''}</p>
    </div>
  </section>

  <section class="py-12 lg:py-16 bg-white" aria-labelledby="job-cond-title">
    <div class="max-w-[1140px] mx-auto px-4 lg:px-6">
      <h2 id="job-cond-title" class="font-heading font-bold text-2xl lg:text-3xl text-gray-900 mb-6">${phrased(`${s.name}の`, `${k.label}募集条件`)}</h2>
      <div class="table-scroll-wrapper">
        ${k.table}
      </div>
      <p class="mt-5"><a class="btn-primary" data-cta="job-${kind}-mid" href="${applyHref}">${s.name}の${k.label}に応募する</a></p>
    </div>
  </section>

  <section class="py-12 lg:py-16 bg-cream" aria-labelledby="job-place-title">
    <div class="max-w-[800px] mx-auto px-4 lg:px-6">
      <p class="sec-label">STORE</p>
      <h2 id="job-place-title" class="font-heading font-bold text-2xl lg:text-3xl text-gray-900 mb-4">勤務地</h2>
      <dl class="store-dl">
        <dt>店舗名</dt><dd>${full}</dd>${employerRow(s)}
        <dt>住所</dt><dd>${addr}<br><a href="${mapUrl}" target="_blank" rel="noopener noreferrer" class="store-dl__map">Googleマップで見る</a></dd>
        <dt>アクセス</dt><dd>${s.access}</dd>
        ${s.stations ? `<dt>周辺の駅</dt><dd>${s.stations}${s.stations.includes('徒歩') ? '<br><span class="text-xs text-gray-500">※徒歩時間はGoogleマップの徒歩ルートによる目安</span>' : ''}</dd>` : ''}
        ${s.titles ? `<dt>取扱タイトル</dt><dd>${s.titles}</dd>` : ''}
        <dt>募集状況</dt><dd>募集中（${updated} 更新）</dd>
        <dt>採用ダイヤル</dt><dd><a href="tel:03-4363-7710" class="font-num">03-4363-7710</a>（年中無休 13:00〜20:00）</dd>
      </dl>
      ${s.photo ? `<div class="store-card store-card--page mt-5"><div class="store-img"><img src="${s.photo}" alt="${full}の店内" decoding="async" loading="lazy"></div></div>` : ''}
      <p class="mt-4 text-sm"><a href="store-${s.slug}.html" class="store-dl__map">${s.name}の店舗紹介を見る →</a></p>${s.pref === '大阪府' ? `\n      <p class="mt-2 text-sm"><a href="${OSAKA}" class="store-dl__map">大阪の求人をまとめて比べる →</a></p>` : ''}${s.employer ? '' : '\n      <p class="mt-2 text-sm"><a href="interview.html" class="store-dl__map">店長インタビューを読む →</a></p>'}
    </div>
  </section>

  <section class="py-12 lg:py-16 bg-white" aria-labelledby="job-flow-title">
    <div class="max-w-[800px] mx-auto px-4 lg:px-6 jp-text text-gray-700 leading-relaxed">
      <h2 id="job-flow-title" class="font-heading font-bold text-2xl lg:text-3xl text-gray-900 mb-4">応募から入社までの流れ</h2>
      ${flowList}
      <p class="mt-4 text-sm"><a href="${GUIDE_INTERVIEW}" class="store-dl__map">面接では何を聞かれる？（志望動機・服装・持ち物）→</a></p>
      <p class="mt-2 text-sm"><a href="jobs.html#faq" class="store-dl__map">よくある質問を見る →</a></p>
      <p class="mt-2 text-sm"><a href="job-${s.slug}-${k.other}.html" class="store-dl__map">${s.name}の${k.otherLabel}求人を見る →</a></p>
    </div>
  </section>

  <!-- CTA -->
  <section class="sec-cta">
    <div class="sec-cta-bg" aria-hidden="true"></div>
    <div class="max-w-[800px] mx-auto px-5 text-center relative z-10">
      <h2 class="text-2xl lg:text-4xl font-heading font-black text-white mb-4 tracking-wide"><span class="inline-block">${s.name}で、</span><span class="inline-block">あなたの「好き」を</span><br>仕事にしよう。</h2>
      <p class="text-gray-400 text-xs mb-2">お電話でのお問い合わせ・ご応募</p>
      <a href="tel:03-4363-7710" class="cta-phone font-num">03-4363-7710</a>
      <p class="text-gray-400 text-xs mb-8">年中無休 / 受付時間 13:00〜20:00</p>
      <a href="${applyHref}" class="btn-cta-large magnetic-btn cta-shimmer" data-cta="job-${kind}-bottom">
        <span>${phrased(`${s.name}の`, `${k.label}に応募する`)}</span>
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M13 7l5 5m0 0l-5 5m5-5H6"/></svg>
      </a>
      <p class="text-gray-400 text-xs mt-6">ポケモンカードが好きな方、未経験の方も歓迎いたします。</p>
    </div>
  </section>

  </main>

${bodyBottom}
`
}
const jobStores = stores.filter((s) => !s.comingSoon && !s.paused)
// 募集停止中の店の求人票 URL は消さずに店舗ページへ転送（Google しごと検索・共有済みリンクから来た人のため）
for (const s of stores.filter((o) => o.paused)) for (const kind of ['part', 'full']) {
  writeFileSync(join(ROOT, `job-${s.slug}-${kind}.html`), `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ニンニン${s.name}は現在募集していません</title>
  <meta http-equiv="refresh" content="0; url=store-${s.slug}.html">
  <link rel="canonical" href="https://nin-nin-pokeka.jp/recruit/store-${s.slug}.html">
</head>
<body>
  <p><a href="store-${s.slug}.html">ニンニン${s.name}は現在募集していません（店舗ページへ）</a></p>
</body>
</html>
`)
}
for (const s of jobStores) for (const kind of ['part', 'full']) {
  writeFileSync(join(ROOT, `job-${s.slug}-${kind}.html`), floatCta(finish(s, jobPage(s, kind)), `${jobKinds[kind].apply}&location=${encodeURIComponent(s.formValue)}`, 'この求人に応募する'))
}
console.log(`wrote ${jobStores.length * 2} job pages`)
if (swapMiss.size) throw new Error(`stores.json の swap が当たらない（ひな形の文言が変わった）:\n${[...swapMiss].join('\n')}`)
// 手書きのページの「◯店舗で募集」は募集中の店の数。店を増やした・止めたときの直し忘れをここで止める
for (const f of ['index.html', 'jobs.html', 'entry.html']) if (!read(f).includes(`大阪の${jobStores.length}店舗`)) throw new Error(`${f}: 募集中は ${jobStores.length} 店舗（「東京・大宮・大阪の◯店舗」を直す）`)

// sitemap.xml: 店舗 URL を差し替え（<!-- stores --> 〜 <!-- /stores --> の間）
const today = new Date().toISOString().slice(0, 10)
const sm = read('sitemap.xml')
// OPEN 前（comingSoon）の店舗は noindex なので sitemap に載せない
const block = stores.filter((s) => !s.comingSoon).flatMap((s) => s.paused ? [`store-${s.slug}`] : [`store-${s.slug}`, `job-${s.slug}-part`, `job-${s.slug}-full`]).map((f) => `  <url>\n    <loc>${SITE}${f}.html</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>`).join('\n')
const next = sm.includes('<!-- stores -->')
  ? sm.replace(/<!-- stores -->[\s\S]*?<!-- \/stores -->/, `<!-- stores -->\n${block}\n  <!-- /stores -->`)
  : sm.replace('</urlset>', `  <!-- stores -->\n${block}\n  <!-- /stores -->\n</urlset>`)
// ガイドは生成のたびに中身（更新日・店の一覧）が変わるので、lastmod も合わせる
const withGuides = guides.reduce((x, g) => x.replace(new RegExp(`(/${g.file}</loc>\\s*<lastmod>)[^<]*`), (_, head) => head + today), next)
writeFileSync(join(ROOT, 'sitemap.xml'), withGuides)
console.log('sitemap.xml updated')
