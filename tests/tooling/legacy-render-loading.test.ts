import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {resolve,dirname,extname} from 'node:path';
import ts from 'typescript';

test('the real default static module graph excludes the legacy renderer and WebGPU backend',()=>{
 const visited=new Set<string>(),external=new Set<string>();
 function walk(file:string){
  if(visited.has(file))return;
  visited.add(file);
  const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true);
  for(const statement of source.statements){
   if(!ts.isImportDeclaration(statement)&&!ts.isExportDeclaration(statement))continue;
   if(ts.isExportDeclaration(statement)&&statement.isTypeOnly)continue;
   if(ts.isImportDeclaration(statement)){
    const clause=statement.importClause,bindings=clause?.namedBindings;
    if(clause?.isTypeOnly||(!clause?.name&&bindings&&ts.isNamedImports(bindings)&&bindings.elements.length>0&&bindings.elements.every(item=>item.isTypeOnly)))continue;
   }else if(statement.exportClause&&ts.isNamedExports(statement.exportClause)&&statement.exportClause.elements.length>0&&statement.exportClause.elements.every(item=>item.isTypeOnly))continue;
   const specifier=statement.moduleSpecifier;
   if(!specifier||!ts.isStringLiteral(specifier))continue;
   const name=specifier.text;
   if(!name.startsWith('.')){external.add(name);continue;}
   let dependency=resolve(dirname(file),name);
   if(!existsSync(dependency)&&dependency.endsWith('.js'))dependency=dependency.slice(0,-3)+'.ts';
   if(['.js','.ts'].includes(extname(dependency)))walk(dependency);
  }
 }
 walk(resolve('src/studies/marathon/entry.ts'));
 assert.equal(visited.has(resolve('src/legacy-renderer.ts')),false);
 assert.equal(visited.has(resolve('src/legacy-scene.ts')),false);
 assert.equal(external.has('three/webgpu'),false);
});
