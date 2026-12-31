const baseUrl = (process.env.GOODNY_API_URL ?? 'https://goodny-gps-api-cyvq2o.freebuff.site').replace(
  /\/$/,
  '',
);
const returnTo = 'https://goodny.vth-mc.fr/';
const steps = [];
let createdReportId = null;
let reportDeleted = false;
let failure = null;

const timeout = () => AbortSignal.timeout(30_000);

async function request(path, init = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    signal: init.signal ?? timeout(),
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  });
  let body = null;
  try {
    body = await response.json();
  } catch {
    // Réponse vide ou non JSON : le statut HTTP suffit pour le diagnostic.
  }
  return { response, body };
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function checkHealth() {
  const { response, body } = await request('/health');
  expect(response.ok, `GET /health a répondu ${response.status}`);
  expect(body?.status === 'ok', 'GET /health ne renvoie pas status=ok');
  expect(
    Array.isArray(body.shards) && body.shards.length > 0,
    'GET /health ne renvoie aucun shard',
  );
  expect(
    body.shards.every((shard) => shard.status === 'ok'),
    'Au moins un shard est en erreur sur /health',
  );
  steps.push(`Santé : ok (${body.shards.length} shard${body.shards.length > 1 ? 's' : ''})`);
}

async function checkOAuthStart() {
  const params = new URLSearchParams({ returnTo });
  const google = await request(`/auth/google/start?${params.toString()}`);
  expect(google.response.ok, `GET /auth/google/start a répondu ${google.response.status}`);
  expect(
    typeof google.body?.url === 'string' &&
      google.body.url.startsWith('https://accounts.google.com/'),
    'Google OAuth ne renvoie pas une URL accounts.google.com valide',
  );

  const vth = await request(`/auth/vth/start?${params.toString()}`);
  expect(vth.response.ok, `GET /auth/vth/start a répondu ${vth.response.status}`);
  expect(
    typeof vth.body?.url === 'string' && vth.body.url.startsWith('https://auth.vth-mc.fr/'),
    'VTH OAuth ne renvoie pas une URL auth.vth-mc.fr valide',
  );
  steps.push('OAuth : départs Google et VTH valides');
}

async function checkWazeAlerts() {
  // Zone dense (Paris et petite couronne), sur une seule tuile Waze (≤ 2,95°).
  // Une liste vide dans cette zone signale une panne, un budget épuisé ou un cache vide,
  // pas une absence normale d'alertes : le contrôle doit échouer dans ces cas.
  const bbox = '48.40,1.80,49.20,3.00';
  const { response, body } = await request(`/traffic/alerts?bbox=${bbox}&limit=50`, {
    signal: AbortSignal.timeout(60_000),
  });
  expect(response.status !== 503, 'Alertes Waze non configurées (503)');
  expect(response.ok, `GET /traffic/alerts a répondu ${response.status}`);
  expect(Array.isArray(body?.alerts), 'GET /traffic/alerts ne renvoie pas de liste alerts');
  expect(body?.error === undefined, `GET /traffic/alerts a renvoyé une erreur : ${body?.error}`);
  expect(
    body.alerts.length > 0,
    'GET /traffic/alerts a renvoyé une liste vide sur la zone de contrôle (panne Waze, budget épuisé ou cache vide)',
  );
  expect(
    body.count === body.alerts.length,
    'GET /traffic/alerts renvoie un count différent de la liste alerts',
  );
  const valid = body.alerts.filter(
    (alert) =>
      alert &&
      typeof alert.id === 'string' &&
      typeof alert.type === 'string' &&
      alert.type.length > 0 &&
      typeof alert.lat === 'number' &&
      Number.isFinite(alert.lat) &&
      alert.lat >= 48.4 &&
      alert.lat <= 49.2 &&
      typeof alert.lng === 'number' &&
      Number.isFinite(alert.lng) &&
      alert.lng >= 1.8 &&
      alert.lng <= 3.0,
  );
  expect(
    valid.length > 0,
    'GET /traffic/alerts ne renvoie aucune alerte Waze valide (identifiant, type et coordonnées dans la zone)',
  );
  steps.push(`Alertes Waze : ok (${body.alerts.length} alerte${body.alerts.length > 1 ? 's' : ''})`);
}

async function checkReportRoundTrip() {
  const create = await request('/reports', {
    method: 'POST',
    body: JSON.stringify({
      type: 'police',
      lat: 48.8566,
      lng: 2.3522,
      area: 'Test production',
    }),
  });
  expect(create.response.status === 201, `POST /reports a répondu ${create.response.status}`);
  const id = create.body?.report?.id;
  expect(typeof id === 'string' && id.startsWith('report-'), 'POST /reports ne renvoie pas d’id');
  createdReportId = id;

  const list = await request('/reports?limit=200');
  expect(list.response.ok, `GET /reports a répondu ${list.response.status}`);
  expect(
    Array.isArray(list.body?.reports) && list.body.reports.some((report) => report.id === id),
    'Le signalement créé est absent de GET /reports',
  );

  const remove = await request(`/reports/${id}`, { method: 'DELETE' });
  expect(remove.response.ok, `DELETE /reports/:id a répondu ${remove.response.status}`);
  expect(remove.body?.deleted === true, 'DELETE /reports/:id ne renvoie pas deleted=true');
  reportDeleted = true;

  const after = await request('/reports?limit=200');
  expect(after.response.ok, `GET /reports après suppression a répondu ${after.response.status}`);
  expect(
    Array.isArray(after.body?.reports) && !after.body.reports.some((report) => report.id === id),
    'Le signalement supprimé est encore présent dans GET /reports',
  );
  steps.push('Signalements : création, lecture et suppression ok');
}

try {
  await checkHealth();
  await checkOAuthStart();
  await checkWazeAlerts();
  await checkReportRoundTrip();
} catch (error) {
  failure = error instanceof Error ? error : new Error(String(error));
} finally {
  if (createdReportId && !reportDeleted) {
    try {
      await request(`/reports/${createdReportId}`, { method: 'DELETE' });
    } catch {
      // Signale le nettoyage impossible ci-dessous.
    }
  }
}

if (failure) {
  console.error('GoodNy · vérification production échouée :', failure.message);
  for (const step of steps) console.error(`  ok  ${step}`);
  process.exit(1);
}

for (const step of steps) console.log(`  ok  ${step}`);
console.log(`GoodNy · vérification production réussie (${baseUrl}).`);
if (createdReportId) {
  // Confirme qu'aucune donnée de test ne reste après le scénario.
  try {
    const final = await request('/reports?limit=200');
    const remains =
      Array.isArray(final.body?.reports) &&
      final.body.reports.some((report) => report.id === createdReportId);
    if (remains) {
      console.error('Attention : le signalement de test est encore présent.');
      process.exit(1);
    }
  } catch {
    console.error('Impossible de vérifier le nettoyage final du signalement de test.');
    process.exit(1);
  }
}
