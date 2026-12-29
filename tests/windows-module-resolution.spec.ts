import ts from "typescript";
import {existsSync,readdirSync,readFileSync} from "node:fs";
import {basename,dirname,join,resolve} from "node:path";
import {describe,expect,it} from "vitest";

// Model Windows' usual case-insensitive sibling-file lookup on any CI host.
function actualPath(p:string):string{
 if(existsSync(p))return p;
 const parent=dirname(p);
 if(!existsSync(parent))return p;
 const match=readdirSync(parent).find(n=>n.toLowerCase()===basename(p).toLowerCase());
 return match?join(parent,match):p;
}
const host:ts.ModuleResolutionHost={
 fileExists:p=>existsSync(actualPath(p)),
 readFile:p=>ts.sys.readFile(actualPath(p)),
 useCaseSensitiveFileNames:false,
};
const options:ts.CompilerOptions={moduleResolution:ts.ModuleResolutionKind.Bundler,module:ts.ModuleKind.ESNext,allowImportingTsExtensions:true};
describe("Windows match finale module imports",()=>{
 it("resolves the actual component and model imports without case-insensitive ambiguity",()=>{
  for(const [source,expected] of [["Prototype25D.tsx","MatchResult.tsx"],["MatchResult.tsx","matchResult.ts"]] as const){
   const file=resolve("apps/client/src/game",source);
   const imported=ts.preProcessFile(readFileSync(file,"utf8")).importedFiles.find(x=>x.fileName.toLowerCase().startsWith("./matchresult")&&!x.fileName.endsWith(".css"));
   expect(imported).toBeDefined();
   const resolved=ts.resolveModuleName(imported!.fileName,file,options,host).resolvedModule;
   expect(resolved).toBeDefined();
   expect(basename(resolved!.resolvedFileName)).toBe(expected);
  }
 });
});
