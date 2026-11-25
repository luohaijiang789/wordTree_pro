// Convert the reviewed static JSX illustration into a standalone SVG.
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ts=require('typescript');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const source=fs.readFileSync('design/step-05/kitchen-artwork.tsx','utf8');
if (/\b(import|require|fetch|process|window|document)\b/.test(source)) throw Error('Unexpected dependency in static illustration');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const exports={};
new Function('exports','require',code)(exports,name=>{
  if(name!=='react/jsx-runtime')throw Error('Unexpected module');
  return require(name);
});
const svg=renderToStaticMarkup(React.createElement(exports.KitchenArt)).replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');
fs.writeFileSync('design/step-05/kitchen.svg',svg+'\n');
