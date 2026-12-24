const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

test('phase30: TurboLanesGameView is 60 FPS Canvas lane racer with keyboard/touch controls & clean unmount', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'games', 'TurboLanesGameView.js'),
    'utf8'
  );
  assert.match(src, /requestAnimationFrame/);
  assert.match(src, /cancelAnimationFrame/);
  assert.match(src, /removeEventListener\('keydown'/);
  assert.match(src, /React\.memo\(TurboLanesGameView\)/);
  assert.match(src, /ArrowLeft/);
  assert.match(src, /ArrowRight/);
});

test('phase30: GlassBridgeGameView animates leaping mascot & shattering shards with clean unmount', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'games', 'GlassBridgeGameView.js'),
    'utf8'
  );
  assert.match(src, /requestAnimationFrame/);
  assert.match(src, /cancelAnimationFrame/);
  assert.match(src, /removeEventListener\('keydown'/);
  assert.match(src, /React\.memo\(GlassBridgeGameView\)/);
  assert.match(src, /shatterSide/);
  assert.match(src, /shards/);
});

test('phase30: StudyArcadeModal & HubRanksTab wire turbolanes and glassbridge and api/ stays 3 files', () => {
  const modalSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'games', 'StudyArcadeModal.js'),
    'utf8'
  );
  assert.match(modalSrc, /TurboLanesGameView/);
  assert.match(modalSrc, /GlassBridgeGameView/);

  const ranksSrc = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'hub', 'HubRanksTab.js'),
    'utf8'
  );
  assert.match(ranksSrc, /onOpenStudyGame\('turbolanes'\)/);
  assert.match(ranksSrc, /onOpenStudyGame\('glassbridge'\)/);

  const topLevelApiFiles = fs
    .readdirSync(path.join(ROOT, 'api'))
    .filter((f) => f.endsWith('.js'))
    .sort();
  assert.deepEqual(topLevelApiFiles, ['sync.js', 'tts.js', 'tutor.js']);
});
