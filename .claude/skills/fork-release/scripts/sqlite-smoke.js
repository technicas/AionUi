// better-sqlite3 smoke test for a packaged AionUi (win-unpacked).
// Read-only w.r.t. the package: creates a temp SQLite db at argv[3], inserts one row, reads it back,
// prints SMOKE_ROW=... SQLITE_VERSION=... and SMOKE_OK, then deletes the db again.
//
// Usage (PowerShell; ELECTRON_RUN_AS_NODE=1 + Start-Process -Wait so the child is awaited):
//   $po = 'D:\AionUi\.build\pack-out-p<NNNN>-fork<NN>\win-unpacked'
//   $env:ELECTRON_RUN_AS_NODE = '1'
//   $p = Start-Process -FilePath "$po\AionUi.exe" -Wait -PassThru -NoNewWindow `
//          -ArgumentList @('<dir>\sqlite-smoke.js', "$po\resources\app.asar.unpacked\node_modules\better-sqlite3", '<dir>\smoke.db') `
//          -RedirectStandardOutput '<dir>\smoke.out' -RedirectStandardError '<dir>\smoke.err'
//   Remove-Item Env:ELECTRON_RUN_AS_NODE
//   "SMOKE_EXIT=$($p.ExitCode)"   # expected: SMOKE_ROW={"v":"ok"} SQLITE_VERSION=..., SMOKE_OK, empty stderr, exit 0
const fs = require('fs');
const Database = require(process.argv[2]);
const dbPath = process.argv[3];
if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
const db = new Database(dbPath);
db.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, v TEXT)');
db.prepare('INSERT INTO t (v) VALUES (?)').run('ok');
const row = db.prepare('SELECT v FROM t WHERE id = 1').get();
console.log('SMOKE_ROW=' + JSON.stringify(row) + ' SQLITE_VERSION=' + db.prepare('select sqlite_version() v').get().v);
db.close();
fs.unlinkSync(dbPath);
console.log('SMOKE_OK');
