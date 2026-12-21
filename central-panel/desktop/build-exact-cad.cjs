'use strict';
const { mkdirSync, statSync, existsSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

if (process.platform === 'win32') {
  const framework = path.join(process.env.SystemRoot || 'C:\\Windows', 'Microsoft.NET', 'Framework64', 'v4.0.30319');
  const compiler = path.join(framework, 'csc.exe');
  const directory = path.join(__dirname, '.exact-cad-bin');
  if (!existsSync(compiler)) {
    console.log('Windows .NET Framework compiler unavailable; live CAD and native Excel clipboard formats are unavailable.');
  } else {
    mkdirSync(directory, { recursive: true });
    compile('native-window', ['native-window.cs'], []);
    compile('exact-cad-reader', ['exact-cad-reader.cs', 'exact-cad-regions.cs'], ['System.Web.Extensions.dll']);
    compile('excel-clipboard-reader', ['excel-clipboard-reader.cs'], ['System.Web.Extensions.dll', 'System.Windows.Forms.dll']);
  }

  function compile(name, files, references) {
    const sources = files.map(file => path.join(__dirname, file));
    const output = path.join(directory, name + '.exe');
    if (existsSync(output) && sources.every(source => statSync(source).mtimeMs <= statSync(output).mtimeMs)) return;
    const result = spawnSync(compiler, ['/nologo', '/optimize+', '/platform:x64', '/target:exe',
      ...references.map(reference => '/r:' + path.join(framework, reference)), '/out:' + output, ...sources],
      { windowsHide: true, shell: false, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}
