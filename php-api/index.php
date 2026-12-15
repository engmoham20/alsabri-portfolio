<?php
declare(strict_types=1);

session_name('alsabri_admin');
session_set_cookie_params([
    'lifetime' => 60 * 60 * 8,
    'path' => '/',
    'secure' => (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https',
    'httponly' => true,
    'samesite' => 'Lax',
]);
session_start();

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function loadDotEnv(): void {
    $file = dirname(__DIR__) . '/.env';
    if (!is_file($file)) return;
    foreach (file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [] as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) continue;
        [$name, $value] = explode('=', $line, 2);
        $name = trim($name);
        $value = trim($value);
        if (($value[0] ?? '') === '"' && str_ends_with($value, '"')) $value = substr($value, 1, -1);
        if (($value[0] ?? '') === "'" && str_ends_with($value, "'")) $value = substr($value, 1, -1);
        if (getenv($name) === false) putenv($name . '=' . $value);
    }
}
loadDotEnv();

function envValue(string $name, ?string $fallback = null): ?string {
    $value = getenv($name);
    return ($value === false || $value === '') ? $fallback : $value;
}

function respond(mixed $data, int $status = 200): never {
    http_response_code($status);
    $payload = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    echo $payload === false ? '{"ok":false,"message":"Could not encode response."}' : $payload;
    flush();
    exit;
}

function input(): array {
    $raw = file_get_contents('php://input') ?: '';
    if ($raw === '') return [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function text(mixed $value, string $fallback = ''): string { return is_scalar($value) ? trim((string) $value) : $fallback; }
function boolValue(mixed $value): bool { return filter_var($value, FILTER_VALIDATE_BOOLEAN); }
function jsonValue(mixed $value): string { return json_encode(is_array($value) ? array_values($value) : [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }
function idValue(mixed $value): string { $id = text($value); return $id !== '' ? $id : bin2hex(random_bytes(16)); }
function pathName(): string { return parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/'; }
function method(): string { return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'); }

function db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    $url = envValue('DATABASE_URL');
    if (!$url) respond(['ok' => false, 'message' => 'DATABASE_URL is not configured for Neon PostgreSQL.'], 503);
    $parts = parse_url($url);
    if (!$parts || empty($parts['host'])) respond(['ok' => false, 'message' => 'Invalid DATABASE_URL.'], 500);
    $dsn = 'pgsql:host=' . $parts['host'] . ';port=' . ($parts['port'] ?? 5432) . ';dbname=' . ltrim($parts['path'] ?? '', '/');
    $query = [];
    parse_str($parts['query'] ?? '', $query);
    if (envValue('DATABASE_SSL', 'true') !== 'false') $dsn .= ';sslmode=' . ($query['sslmode'] ?? 'require');
    $connectionOptions = $query['options'] ?? '';
    if ($connectionOptions === '' && str_ends_with($parts['host'], '.neon.tech')) {
        $endpoint = explode('.', $parts['host'], 2)[0];
        $endpoint = preg_replace('/-pooler$/', '', $endpoint);
        if (str_starts_with($endpoint, 'ep-')) $connectionOptions = 'endpoint=' . $endpoint;
    }
    if ($connectionOptions !== '') $dsn .= ";options='" . str_replace("'", "\\'", $connectionOptions) . "'";
    try {
        $pdo = new PDO($dsn, urldecode($parts['user'] ?? ''), urldecode($parts['pass'] ?? ''), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        return $pdo;
    } catch (Throwable $error) {
        error_log($error->getMessage());
        respond(['ok' => false, 'message' => 'Could not connect to Neon PostgreSQL.'], 503);
    }
}

function requireAdmin(): void {
    if (empty($_SESSION['admin_username'])) respond(['ok' => false, 'message' => 'Authentication required.'], 401);
}
function rowJson(array $row, string $key): array {
    $value = $row[$key] ?? '[]';
    $decoded = is_string($value) ? json_decode($value, true) : $value;
    return is_array($decoded) ? $decoded : [];
}
function projectRow(array $row): array { return ['id'=>text($row['id']), 'title'=>text($row['title']), 'category'=>text($row['category']), 'eyebrow'=>text($row['eyebrow']), 'description'=>text($row['description']), 'detail'=>text($row['detail']), 'year'=>text($row['year']), 'tags'=>rowJson($row,'tags'), 'accent'=>text($row['accent']), 'featured'=>(bool)$row['featured'], 'image'=>text($row['image_url']), 'githubUrl'=>text($row['github_url']), 'liveUrl'=>text($row['live_url'])]; }
function skillRow(array $row): array { return ['id'=>text($row['id']), 'name'=>text($row['name']), 'note'=>text($row['note']), 'level'=>(int)$row['level'], 'color'=>text($row['color']), 'icon'=>text($row['icon'])]; }
function experienceRow(array $row): array { return ['id'=>text($row['id']), 'title'=>text($row['title']), 'company'=>text($row['company']), 'employmentType'=>text($row['employment_type']), 'startDate'=>text($row['start_date']), 'endDate'=>text($row['end_date']), 'description'=>text($row['description']), 'achievements'=>rowJson($row,'achievements'), 'technologies'=>rowJson($row,'technologies'), 'current'=>(bool)$row['current']]; }
function educationRow(array $row): array { return ['id'=>text($row['id']), 'institution'=>text($row['institution']), 'degree'=>text($row['degree']), 'field'=>text($row['field']), 'startDate'=>text($row['start_date']), 'endDate'=>text($row['end_date']), 'coursework'=>text($row['coursework']), 'training'=>text($row['training'])]; }
function certificateRow(array $row): array { return ['id'=>text($row['id']), 'title'=>text($row['title']), 'issuer'=>text($row['issuer']), 'issueDate'=>text($row['issue_date']), 'description'=>text($row['description']), 'verificationUrl'=>text($row['verification_url']), 'image'=>text($row['image_url'])]; }

$path = pathName(); $verb = method();
try {
    if ($path === '/api/health' && $verb === 'GET') {
        db()->query('SELECT 1')->fetchColumn();
        respond(['ok'=>true, 'service'=>'alsabri-php-api', 'database'=>'connected']);
    }
    if ($path === '/api/admin/login' && $verb === 'POST') {
        $body = input(); $username = text($body['username'] ?? ''); $password = text($body['password'] ?? '');
        if (!hash_equals((string)envValue('ADMIN_USERNAME', 'admin'), $username) || !hash_equals((string)envValue('ADMIN_PASSWORD', 'Admin@2026!'), $password)) respond(['ok'=>false,'message'=>'Invalid username or password.'], 401);
        session_regenerate_id(true); $_SESSION['admin_username'] = $username; respond(['ok'=>true,'username'=>$username]);
    }
    if ($path === '/api/admin/logout' && $verb === 'POST') { requireAdmin(); $_SESSION = []; session_destroy(); respond(['ok'=>true]); }
    if ($path === '/api/admin/me' && $verb === 'GET') { requireAdmin(); respond(['ok'=>true,'username'=>$_SESSION['admin_username']]); }

    if ($path === '/api/content' && $verb === 'GET') {
        $pdo = db();
        $profile = $pdo->query('SELECT * FROM profiles WHERE id=1')->fetch() ?: ['name'=>'','roles'=>'[]','bio'=>'','email'=>'','phone'=>'','github_url'=>'','linkedin_url'=>'','whatsapp_url'=>'','cv_url'=>'','photo_url'=>''];
        $projects = $pdo->query('SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC')->fetchAll();
        $skills = $pdo->query('SELECT * FROM skills ORDER BY sort_order ASC, created_at DESC')->fetchAll();
        $experiences = $pdo->query('SELECT * FROM experiences ORDER BY sort_order ASC, created_at DESC')->fetchAll();
        $education = $pdo->query('SELECT * FROM education ORDER BY sort_order ASC, created_at DESC')->fetchAll();
        $certificates = $pdo->query('SELECT * FROM certificates ORDER BY sort_order ASC, created_at DESC')->fetchAll();
        respond(['profile'=>['name'=>text($profile['name']),'roles'=>rowJson($profile,'roles'),'bio'=>text($profile['bio']),'email'=>text($profile['email']),'phone'=>text($profile['phone']),'github'=>text($profile['github_url']),'linkedin'=>text($profile['linkedin_url']),'whatsapp'=>text($profile['whatsapp_url']),'cvUrl'=>text($profile['cv_url']),'imageUrl'=>text($profile['photo_url'])], 'projects'=>array_map('projectRow',$projects), 'skills'=>array_map('skillRow',$skills), 'experiences'=>array_map('experienceRow',$experiences), 'education'=>array_map('educationRow',$education), 'certificates'=>array_map('certificateRow',$certificates)]);
    }
    if ($path === '/api/profile' && $verb === 'GET') { $content = db()->query('SELECT * FROM profiles WHERE id=1')->fetch(); respond($content ?: []); }
    if ($path === '/api/contact' && $verb === 'POST') { $body=input(); foreach(['fullName','email','subject','message'] as $field) if (text($body[$field] ?? '') === '') respond(['ok'=>false,'message'=>'Please complete every field.'],400); respond(['ok'=>true,'message'=>'Message received.'],202); }

    requireAdmin(); $pdo = db(); $body = input();
    if ($path === '/api/admin/profile' && $verb === 'PUT') {
        $existing = $pdo->query('SELECT * FROM profiles WHERE id=1')->fetch() ?: [];
        $profile = array_merge($existing, $body);
        $photoUrl = text($profile['imageUrl'] ?? $profile['photo_url'] ?? '');
        if ($photoUrl !== '' && (filter_var($photoUrl, FILTER_VALIDATE_URL) === false || !in_array(strtolower((string)parse_url($photoUrl, PHP_URL_SCHEME)), ['http', 'https'], true))) respond(['ok'=>false,'message'=>'Profile photo must be a valid HTTP or HTTPS URL.'],400);
        $stmt=$pdo->prepare('INSERT INTO profiles (id,name,roles,bio,email,phone,github_url,linkedin_url,whatsapp_url,cv_url,photo_url,updated_at) VALUES (1,?,?,?,?,?,?,?,?,?,?,NOW()) ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name,roles=EXCLUDED.roles,bio=EXCLUDED.bio,email=EXCLUDED.email,phone=EXCLUDED.phone,github_url=EXCLUDED.github_url,linkedin_url=EXCLUDED.linkedin_url,whatsapp_url=EXCLUDED.whatsapp_url,cv_url=EXCLUDED.cv_url,photo_url=EXCLUDED.photo_url,updated_at=NOW()');
        $stmt->execute([text($profile['name']??''),jsonValue($profile['roles']??[]),text($profile['bio']??''),text($profile['email']??''),text($profile['phone']??''),text($profile['github']??$profile['github_url']??''),text($profile['linkedin']??$profile['linkedin_url']??''),text($profile['whatsapp']??$profile['whatsapp_url']??''),text($profile['cvUrl']??$profile['cv_url']??''),$photoUrl]); respond($body);
    }

    $resourceMap = ['projects'=>['table'=>'projects','mapper'=>'projectRow'], 'skills'=>['table'=>'skills','mapper'=>'skillRow'], 'experiences'=>['table'=>'experiences','mapper'=>'experienceRow'], 'education'=>['table'=>'education','mapper'=>'educationRow'], 'certificates'=>['table'=>'certificates','mapper'=>'certificateRow']];
    foreach ($resourceMap as $resource=>$config) {
        $prefix = '/api/admin/'.$resource; $table=$config['table']; $mapper=$config['mapper'];
        if ($path === $prefix && $verb === 'GET') { respond(array_map($mapper, $pdo->query("SELECT * FROM {$table} ORDER BY sort_order ASC, created_at DESC")->fetchAll())); }
        if ($path === $prefix && $verb === 'POST') {
            $id=idValue($body['id']??null); $order=(int)$pdo->query("SELECT COALESCE(MIN(sort_order),0)-1 FROM {$table}")->fetchColumn();
            if ($resource==='projects') { if(text($body['title']??'')==='') respond(['ok'=>false,'message'=>'Project title is required.'],400); $stmt=$pdo->prepare('INSERT INTO projects (id,title,category,eyebrow,description,detail,year,tags,accent,featured,image_url,github_url,live_url,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)'); $stmt->execute([$id,text($body['title']),text($body['category']??'Other'),text($body['eyebrow']??'Portfolio project'),text($body['description']??''),text($body['detail']??$body['description']??''),text($body['year']??date('Y')),jsonValue($body['tags']??[]),text($body['accent']??'#39d7ff'),boolValue($body['featured']??false),text($body['image']??''),text($body['githubUrl']??''),text($body['liveUrl']??''),$order]); }
            elseif ($resource==='skills') { if(text($body['name']??'')==='') respond(['ok'=>false,'message'=>'Skill name is required.'],400); $stmt=$pdo->prepare('INSERT INTO skills (id,name,note,level,color,icon,sort_order) VALUES (?,?,?,?,?,?,?)'); $stmt->execute([$id,text($body['name']),text($body['note']??''),max(0,min(100,(int)($body['level']??50))),text($body['color']??'#39d7ff'),text($body['icon']??'code'),$order]); }
            elseif ($resource==='experiences') { $stmt=$pdo->prepare('INSERT INTO experiences (id,title,company,employment_type,start_date,end_date,description,achievements,technologies,current,sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?)'); $stmt->execute([$id,text($body['title']??'New position'),text($body['company']??''),text($body['employmentType']??'Full-time'),text($body['startDate']??''),text($body['endDate']??''),text($body['description']??''),jsonValue($body['achievements']??[]),jsonValue($body['technologies']??[]),boolValue($body['current']??false),$order]); }
            elseif ($resource==='education') { $stmt=$pdo->prepare('INSERT INTO education (id,institution,degree,field,start_date,end_date,coursework,training,sort_order) VALUES (?,?,?,?,?,?,?,?,?)'); $stmt->execute([$id,text($body['institution']??''),text($body['degree']??''),text($body['field']??''),text($body['startDate']??''),text($body['endDate']??''),text($body['coursework']??''),text($body['training']??''),$order]); }
            else { $stmt=$pdo->prepare('INSERT INTO certificates (id,title,issuer,issue_date,description,verification_url,image_url,sort_order) VALUES (?,?,?,?,?,?,?,?)'); $stmt->execute([$id,text($body['title']??'New certificate'),text($body['issuer']??''),text($body['issueDate']??''),text($body['description']??''),text($body['verificationUrl']??''),text($body['image']??''),$order]); }
            $stmt=$pdo->prepare("SELECT * FROM {$table} WHERE id=?"); $stmt->execute([$id]); respond($mapper($stmt->fetch()),201);
        }
        if (preg_match('#^'.preg_quote($prefix,'#').'/([^/]+)$#',$path,$matches)) {
            $id=$matches[1]; $exists=$pdo->prepare("SELECT * FROM {$table} WHERE id=?"); $exists->execute([$id]); $current=$exists->fetch(); if (!$current) respond(['ok'=>false,'message'=>ucfirst(rtrim($resource,'s')).' not found.'],404);
            if ($verb==='DELETE') { $delete=$pdo->prepare("DELETE FROM {$table} WHERE id=?"); $delete->execute([$id]); respond(['ok'=>true]); }
            if ($verb==='PUT') {
                $merged=$current; foreach($body as $key=>$value) $merged[$key]=$value;
                if($resource==='projects') { $stmt=$pdo->prepare('UPDATE projects SET title=?,category=?,eyebrow=?,description=?,detail=?,year=?,tags=?::jsonb,accent=?,featured=?,image_url=?,github_url=?,live_url=?,updated_at=NOW() WHERE id=?'); $stmt->execute([text($merged['title']),text($merged['category']),text($merged['eyebrow']),text($merged['description']),text($merged['detail']),text($merged['year']),jsonValue($body['tags']??json_decode($current['tags'],true)),text($merged['accent']),boolValue($merged['featured']),text($body['image']??$current['image_url']),text($body['githubUrl']??$current['github_url']),text($body['liveUrl']??$current['live_url']),$id]); }
                elseif($resource==='skills') { $stmt=$pdo->prepare('UPDATE skills SET name=?,note=?,level=?,color=?,icon=?,updated_at=NOW() WHERE id=?'); $stmt->execute([text($merged['name']),text($merged['note']),max(0,min(100,(int)$merged['level'])),text($merged['color']),text($merged['icon']),$id]); }
                elseif($resource==='experiences') { $stmt=$pdo->prepare('UPDATE experiences SET title=?,company=?,employment_type=?,start_date=?,end_date=?,description=?,achievements=?::jsonb,technologies=?::jsonb,current=?,updated_at=NOW() WHERE id=?'); $stmt->execute([text($body['title']??$current['title']),text($body['company']??$current['company']),text($body['employmentType']??$current['employment_type']),text($body['startDate']??$current['start_date']),text($body['endDate']??$current['end_date']),text($body['description']??$current['description']),jsonValue($body['achievements']??json_decode($current['achievements'],true)),jsonValue($body['technologies']??json_decode($current['technologies'],true)),boolValue($body['current']??$current['current']),$id]); }
                elseif($resource==='education') { $stmt=$pdo->prepare('UPDATE education SET institution=?,degree=?,field=?,start_date=?,end_date=?,coursework=?,training=?,updated_at=NOW() WHERE id=?'); $stmt->execute([text($body['institution']??$current['institution']),text($body['degree']??$current['degree']),text($body['field']??$current['field']),text($body['startDate']??$current['start_date']),text($body['endDate']??$current['end_date']),text($body['coursework']??$current['coursework']),text($body['training']??$current['training']),$id]); }
                else { $stmt=$pdo->prepare('UPDATE certificates SET title=?,issuer=?,issue_date=?,description=?,verification_url=?,image_url=?,updated_at=NOW() WHERE id=?'); $stmt->execute([text($body['title']??$current['title']),text($body['issuer']??$current['issuer']),text($body['issueDate']??$current['issue_date']),text($body['description']??$current['description']),text($body['verificationUrl']??$current['verification_url']),text($body['image']??$current['image_url']),$id]); }
                $stmt=$pdo->prepare("SELECT * FROM {$table} WHERE id=?"); $stmt->execute([$id]); respond($mapper($stmt->fetch()));
            }
        }
    }
    respond(['ok'=>false,'message'=>'Route not found.'],404);
} catch (Throwable $error) {
    error_log($error->getMessage());
    respond(['ok'=>false,'message'=>'Server error.'],500);
}
