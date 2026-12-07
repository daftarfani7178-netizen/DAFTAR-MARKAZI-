'use strict';
const { mkdirSync, statSync, existsSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

if (process.platform === 'win32') {
  const framework = path.join(process.env.SystemRoot || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319');
  const compiler = path.join(framework, 'csc.exe');
  const sources = ['exact-cad-reader.cs', 'exact-cad-regions.cs'].map(name => path.join(__dirname, name));
  const directory = path.join(__dirname, '.exact-cad-bin');
  const output = path.join(directory, 'exact-cad-reader.exe');
  if (!existsSync(compiler)) {
    console.log('Windows .NET Framework compiler unavailable; live CAD is unavailable.');
  } else if (!existsSync(output) || sources.some(source => statSync(source).mtimeMs > statSync(output).mtimeMs)) {
    mkdirSync(directory, { recursive: true });
    const result = spawnSync(compiler, ['/nologo', '/optimize+', '/platform:x64', '/target:exe',
      '/r:' + path.join(framework, 'System.Web.Extensions.dll'), '/out:' + output, ...sources],
      { windowsHide: true, shell: false, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}
