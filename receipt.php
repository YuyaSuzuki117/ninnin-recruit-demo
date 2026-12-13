<?php
// Same-origin bridge for the public recruiting form. Never store or log applicant data.
declare(strict_types=1);
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function reply(int $status, string $result): void {
    http_response_code($status);
    echo json_encode(['result' => $result]);
    exit;
}

function confirmed(int $status, string $html): bool {
    if ($status !== 200 || $html === '' || !class_exists('DOMDocument')) return false;
    $doc = new DOMDocument();
    if (!@$doc->loadHTML('<?xml encoding="utf-8" ?>' . $html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING)) return false;
    $xpath = new DOMXPath($doc);
    // A 200 may also be the form again, a sign-in prompt or a closed form.
    if ($xpath->query('//form')->length !== 0) return false;
    foreach ($xpath->query('//body//*[self::div or self::p or self::span][not(*)]') as $el) {
        if (in_array(trim($el->textContent), [
            'Your response has been recorded.', '回答を記録しました。', '回答を記録しました'
        ], true)) return true;
    }
    return false;
}

function fields(array $input): array {
    $map = [
        'name' => 1628432266, 'furigana' => 1049953475, 'email' => 66930341,
        'phone' => 1288521894, 'age' => 1948866994, 'job_type' => 1942523993,
        'location' => 542653453, 'motivation' => 1845980084, 'questions' => 1699287720,
        'source' => 2023564994, 'source_detail' => 157378797,
    ];
    $data = [];
    foreach ($map as $name => $id) {
        $value = $input[$name] ?? '';
        if (!is_string($value) || strlen($value) > 16000 || !preg_match('//u', $value)) return [];
        $data[$name] = trim($value);
    }
    if (($input['privacy'] ?? '') !== 'yes' || ($input['_honey'] ?? '') !== '') return [];
    if (!$data['name'] || !preg_match('/\A[ぁ-ゟー　\s]+\z/u', $data['furigana'])) return [];
    if (!preg_match('/\A[^\s@]+@[^\s@]+\.[^\s@]+\z/u', $data['email'])) return [];
    if (!preg_match('/\A[0-9+() \-]{10,}\z/', $data['phone'])) return [];
    if ($data['age'] !== '' && (!preg_match('/^\d+$/D', $data['age']) || (int)$data['age'] < 18 || (int)$data['age'] > 99)) return [];
    if (!in_array($data['job_type'], ['アルバイト', '正社員', 'どちらでも'], true)) return [];
    if (!in_array($data['location'], [
        '秋葉原店', '秋葉原2号店', '中野店', '池袋店', '大阪日本橋店', '大阪日本橋1.5号店',
        '2nd遊戯王専門店', '大阪日本橋2号店', 'トレレン秋葉原店', '横浜店',
        '沖縄店（2026年夏〜秋OPEN予定）', '大宮店（2026年夏〜秋OPEN予定）',
        '心斎橋店（2026年秋口OPEN予定）', 'どこでも可',
    ], true)) return [];
    $data['source'] = '求人サイト';
    $post = [];
    foreach ($map as $name => $id) $post['entry.'.$id] = $data[$name];
    return $post;
}

function deliver(array $data): array {
    $ch = curl_init('https://docs.google.com/forms/d/e/1FAIpQLSejyfjZMzDMjfIONjWN1ByoChy9wPReVtvh6913ag3kcmo7iw/formResponse?hl=en');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => http_build_query($data),
        CURLOPT_HTTPHEADER => ['Accept-Language: en', 'Content-Type: application/x-www-form-urlencoded'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => 12,
    ]);
    $body = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    return [$code, is_string($body) ? $body : ''];
}

if (PHP_SAPI === 'cli') return;
if ($_SERVER['REQUEST_METHOD'] !== 'POST') reply(405, 'method');
if (($_SERVER['HTTP_X_RECRUIT_FORM'] ?? '') !== '1' ||
    ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') reply(403, 'forbidden');
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 131072) reply(413, 'invalid');
$payload = fields($_POST);
if (!$payload) reply(422, 'invalid');
if (!function_exists('curl_init') || !class_exists('DOMDocument')) reply(503, 'unavailable');
[$code, $html] = deliver($payload);
if (!confirmed($code, $html)) reply(502, 'unconfirmed');
reply(200, 'recorded');
