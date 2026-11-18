const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
const env = { ...process.env, NODE_PATH: path.join(root, 'artifacts/adlens/node_modules') };
for (const name of fs.readdirSync(__dirname).filter(n => n.endsWith('.test.cjs'))) {
  const result = spawnSync(process.execPath, [path.join(__dirname, name)], { stdio: 'inherit', env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
