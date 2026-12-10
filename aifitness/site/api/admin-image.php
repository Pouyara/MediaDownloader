<?php
// Manager dashboard: make a photo for an exercise, recipe, program or article with OpenAI.
// Only a signed-in manager can use it. The OpenAI key stays outside the website folder.
header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store');
function out($code, $arr){ http_response_code($code); echo json_encode($arr); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['error' => 'POST only']);
@set_time_limit(170);
$private = dirname($_SERVER['DOCUMENT_ROOT']) . '/aifitness-private';
$key = trim(@file_get_contents($private . '/openai_key.txt'));
if (strpos($key, 'sk-') !== 0) out(503, ['error' => 'OpenAI is not set up yet.']);
$cfg = @file_get_contents(__DIR__ . '/../app/config.js');
preg_match("/supabaseUrl:\s*'([^']*)'/", $cfg, $u); preg_match("/supabaseAnonKey:\s*'([^']*)'/", $cfg, $a);
$sbUrl = rtrim($u[1] ?? '', '/'); $sbAnon = $a[1] ?? '';
$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
if (!preg_match('/^Bearer\s+([A-Za-z0-9._-]+)$/', $auth, $m)) out(401, ['error' => 'Please sign in again.']);
function post_json($url, $headers, $body, $timeout){
  $ch = curl_init($url);
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout,
    CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json'], $headers), CURLOPT_POSTFIELDS => json_encode($body)]);
  $res = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  return [$code, $res === false ? null : json_decode($res, true)];
}
[$c, $acc] = post_json("$sbUrl/rest/v1/rpc/my_access", ["apikey: $sbAnon", "Authorization: Bearer {$m[1]}"], new stdClass, 10);
if ($c !== 200 || empty($acc['is_admin'])) out(403, ['error' => 'Managers only.']);
$in = json_decode(file_get_contents('php://input'), true) ?: [];
$kind = in_array($in['kind'] ?? '', ['exercise','recipe','program','article'], true) ? $in['kind'] : 'exercise';
$name = trim(mb_substr((string)($in['name'] ?? ''), 0, 80)); $extra = trim(mb_substr((string)($in['extra'] ?? ''), 0, 300));
if ($name === '') out(400, ['error' => 'Add a name first.']);
$style = 'Clean bright photography, warm off-white background, soft daylight, one orange-red (#ff4b1f) accent. Photorealistic. No text, no logos, no watermark.';
$prompt = [
  'exercise' => "Fitness instruction photo, whole body in frame, three-quarter view: an athlete in black training clothes performing \"$name\" with correct form. $extra. $style",
  'recipe'   => "Overhead food photo of \"$name\", plated simply on a light ceramic plate. Ingredients: $extra. $style",
  'program'  => "Fitness program cover photo for \"$name\": an athlete in black training clothes mid-workout in a modern gym, strong composition with empty space at the top. $extra. $style",
  'article'  => "Editorial lifestyle photo for a fitness article titled \"$name\". $extra. $style",
][$kind];
[$code, $j] = post_json('https://api.openai.com/v1/images/generations', ["Authorization: Bearer $key"],
  ['model' => 'gpt-image-2', 'prompt' => $prompt, 'size' => '1024x1024', 'quality' => 'medium', 'n' => 1, 'output_format' => 'webp', 'output_compression' => 82], 160);
if ($code !== 200 || empty($j['data'][0]['b64_json'])) out(502, ['error' => $j['error']['message'] ?? ('OpenAI error ' . $code)]);
$dir = $_SERVER['DOCUMENT_ROOT'] . '/img/u'; if (!is_dir($dir)) mkdir($dir, 0755, true);
$file = substr(preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), 0, 40) . '-' . time() . '.webp';
file_put_contents("$dir/$file", base64_decode($j['data'][0]['b64_json'])); chmod("$dir/$file", 0644);
out(200, ['ok' => true, 'url' => '/img/u/' . $file]);
