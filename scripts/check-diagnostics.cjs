const ts = require('typescript');
const fs = require('fs');

const configPath = ts.findConfigFile('./', ts.sys.fileExists, 'tsconfig.json');
const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
const parsedConfig = ts.parseJsonConfigFileContent(configFile.config, ts.sys, './');

const program = ts.createProgram(parsedConfig.fileNames, parsedConfig.options);
const diagnostics = ts.getPreEmitDiagnostics(program);

const appDiags = diagnostics.filter(d => d.file && d.file.fileName.includes('App.tsx'));
console.log('App.tsx errors count:', appDiags.length);

appDiags.forEach(d => {
  const message = ts.flattenDiagnosticMessageText(d.messageText, '\n');
  const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
  console.log(`Line ${line + 1}:${character + 1} - ${message}`);
});

