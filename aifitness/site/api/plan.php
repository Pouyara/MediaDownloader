<?php
// MyAIFit AI plan builder: the app sends the member's data and the exercises they can do; OpenAI returns a weekly plan as JSON.
// Uses the same key, access rules and daily coach allowance as coach.php (one plan = one coach question).
// The OpenAI key NEVER goes in this folder. It lives OUTSIDE public_html, in:
//   /home/<your-cpanel-user>/aifitness-private/openai_key.txt
// Only signed-in members with access can use it, and each member gets DAILY_LIMIT questions a day.
const DAILY_LIMIT = 20;
const DEFAULT_MODEL = 'gpt-4o-mini';   // change here, or put a model name in aifitness-private/openai_model.txt
const MAX_QUESTION = 600;

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function out($code, $arr){ http_response_code($code); echo json_encode($arr); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['error' => 'POST only']);

$private = dirname($_SERVER['DOCUMENT_ROOT']) . '/aifitness-private';
$keyFile = $private . '/openai_key.txt';
if (!is_readable($keyFile)) out(503, ['error' => 'The coach is not set up yet.']);
$key = trim(file_get_contents($keyFile));
if (strpos($key, 'sk-') !== 0) out(503, ['error' => 'The coach is not set up yet.']);
$model = is_readable($private . '/openai_model.txt') ? trim(file_get_contents($private . '/openai_model.txt')) : DEFAULT_MODEL;

// Supabase settings are read from the app's public config, so there is one place to edit them.
$cfg = @file_get_contents(__DIR__ . '/../app/config.js');
preg_match("/supabaseUrl:\s*'([^']*)'/", $cfg, $u); preg_match("/supabaseAnonKey:\s*'([^']*)'/", $cfg, $a);
$sbUrl = rtrim($u[1] ?? '', '/'); $sbAnon = $a[1] ?? '';
if (!$sbUrl || !$sbAnon) out(503, ['error' => 'Accounts are not set up yet.']);

// 1. Who is asking, and do they have access? (asks Supabase with the member's own login token)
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
if ($c !== 200 || !is_array($acc)) out(401, ['error' => 'Please sign in again.']);
if (empty($acc['has_access']) && empty($acc['is_admin'])) out(403, ['error' => 'The coach is for members.']);
if (isset($acc['coach_enabled']) && $acc['coach_enabled'] === false && empty($acc['is_admin'])) out(403, ['error' => 'The AI coach is switched off for now.']);
$limit = isset($acc['coach_daily_limit']) ? (int)$acc['coach_daily_limit'] : DAILY_LIMIT;
if (empty($acc['is_admin']) && ($acc['tier'] ?? 'standard') !== 'pro') out(403, ['error' => 'The AI coach is part of the AI Pro membership.']);
// user id from the token (already verified by Supabase above)
$parts = explode('.', $m[1]); $claims = json_decode(base64_decode(strtr($parts[1] ?? '', '-_', '+/')), true);
$uid = preg_replace('/[^a-f0-9-]/', '', $claims['sub'] ?? ''); if (!$uid) out(401, ['error' => 'Please sign in again.']);

// 2. Daily limit per member
$dir = $private . '/coach-usage'; if (!is_dir($dir)) @mkdir($dir, 0700, true);
$f = "$dir/$uid-" . gmdate('Ymd') . '.txt'; $used = is_readable($f) ? (int)file_get_contents($f) : 0;
if ($used >= $limit) out(429, ['error' => 'You\'ve used today\'s ' . $limit . ' coach questions. More tomorrow.']);

// 3. Ask OpenAI for a plan (JSON only)
$in = json_decode(file_get_contents('php://input'), true) ?: [];
$ctx = mb_substr((string)($in['context'] ?? ''), 0, 4000);
$exl = mb_substr((string)($in['exercises'] ?? ''), 0, 9000);
$days = max(1, min(7, (int)($in['days'] ?? 3))); $mins = max(15, min(120, (int)($in['minutes'] ?? 45)));
if ($exl === '') out(400, ['error' => 'No exercises to choose from.']);
$system = "You are the AI coach inside a strength-training app. Build a safe weekly plan for this member. "
  . "Use ONLY exercise ids from the list given. Respect injuries, the health check, level and equipment. Beginners: mostly machines/dumbbells, 2-3 sets. "
  . "Fit each day in about $mins minutes (roughly one exercise per 8-10 minutes). Make exactly $days training days. "
  . "Give realistic starting weights in kg from their body data and history (0 for bodyweight or timed holds; for timed holds 'reps' means seconds). "
  . "Also give daily calories and macros for their goal (no crash diets, at least 1500 kcal for men and 1200 for women) and 4 simple meal ideas. "
  . "You are not a doctor. Reply with JSON only, shaped exactly: "
  . '{"name":"short plan name","note":"under 90 words: why this plan suits them and how it will progress","days":[{"name":"e.g. Upper A","ex":[{"id":"exercise_id","sets":3,"reps":10,"kg":20,"rest":90}]}],"food":{"kcal":2200,"p":150,"c":230,"f":70,"meals":["..."]}}'
  . "\nMember data:\n" . $ctx;
[$c, $r] = post_json('https://api.openai.com/v1/chat/completions', ["Authorization: Bearer $key"],
  ['model' => $model, 'max_tokens' => 1800, 'temperature' => 0.4, 'response_format' => ['type' => 'json_object'],
   'messages' => [['role' => 'system', 'content' => $system], ['role' => 'user', 'content' => "Exercises I can do (id | name | muscles):\n" . $exl]]], 60);
$txt = $r['choices'][0]['message']['content'] ?? null; $plan = $txt ? json_decode($txt, true) : null;
if ($c !== 200 || !is_array($plan) || empty($plan['days'])) out(502, ['error' => 'The AI could not build a plan right now. Try again in a minute.']);
file_put_contents($f, (string)($used + 1), LOCK_EX);
out(200, ['plan' => $plan, 'left' => $limit - $used - 1]);
