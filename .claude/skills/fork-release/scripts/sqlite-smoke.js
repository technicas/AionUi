// better-sqlite3 smoke test for a packaged AionUi (win-unpacked).
// Read-only w.r.t. the package: it only touches the db path given as argv[3] — that path MUST NOT EXIST yet.
// If it already exists the script REFUSES (exit 2, SMOKE_REFUSED) and does NOT delete it. Otherwise the script
// creates the db, inserts one row, reads it back, prints SMOKE_ROW=... SQLITE_VERSION=... and SMOKE_OK, closes,
// and removes ONLY the db file it created itself.
//
// Usage (PowerShell; ELECTRON_RUN_AS_NODE=1 + Start-Process -Wait so the child is awaited; pass a FRESH db path):
//   $po = 'D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>\win-unpacked'
//   $env:ELECTRON_RUN_AS_NODE = '1'
//   $p = Start-Process -FilePath "$po\AionUi.exe" -Wait -PassThru -NoNewWindow `
//          -ArgumentList @('<dir>\sqlite-smoke.js', "$po\resources\app.asar.unpacked\node_modules\better-sqlite3", '<dir>\smoke-new.db') `
//          -RedirectStandardOutput '<dir>\smoke.out' -RedirectStandardError '<dir>\smoke.err'
//   Remove-Item Env:ELECTRON_RUN_AS_NODE
//   "SMOKE_EXIT=$($p.ExitCode)"   # expected 0: SMOKE_ROW={"v":"ok"} SQLITE_VERSION=..., SMOKE_OK, empty stderr
// WARNING: never point argv[3] at an existing file — it is refused (exit 2) rather than deleted.
// Exit codes: 0 ok; 2 refused (db path already exists) or missing args; 1 other error.
const fs = require('fs');
const modPath = process.argv[2];
const dbPath = process.argv[3];
if (!modPath || !dbPath) {
  console.error('SMOKE_USAGE: sqlite-smoke.js <better-sqlite3 module dir> <new db path (must not exist)>');
  process.exit(2);
}
const Database = require(modPath);
if (fs.existsSync(dbPath)) {
  console.error(
    'SMOKE_REFUSED: db path already exists; refusing to delete it: ' + dbPath + ' (pass a path that does not exist yet)'
  );
  process.exit(2);
}
const db = new Database(dbPath);
db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, v TEXT)');
db.prepare('INSERT INTO t (v) VALUES (?)').run('ok');
const row = db.prepare('SELECT v FROM t WHERE id = 1').get();
console.log('SMOKE_ROW=' + JSON.stringify(row) + ' SQLITE_VERSION=' + db.prepare('select sqlite_version() v').get().v);
db.close();
fs.unlinkSync(dbPath); // only the file this script created
console.log('SMOKE_OK');
