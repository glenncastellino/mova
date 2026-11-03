import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function load(path){
 const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};new Function('module','exports','require',js)(mod,mod.exports,require);return mod.exports;
}
const {cleanCity,extractCityPhoto,photoDownloadLocation}=load('src/lib/unsplash-city.ts');
test('destination labels are sanitized before reaching an upstream photo search',()=>{
 assert.equal(cleanCity(' Phoenix, Arizona '),'Phoenix, Arizona');
 assert.equal(cleanCity('Montréal'),'Montréal');
 assert.equal(cleanCity('<script>alert(1)</script>'),'scriptalert1script');
 assert.equal(cleanCity(''),'');
});
test('keeps original Unsplash hotlink and builds visible photographer/source referral links',()=>{
 const img='https://images.unsplash.com/photo-abc123?ixid=demo-345&fm=jpg&w=1080';
 const result=extractCityPhoto({results:[{
  urls:{regular:img},alt_description:'Phoenix city downtown at sunset',
  user:{name:'Example Photographer',links:{html:'https://unsplash.com/@example'}},
  links:{html:'https://unsplash.com/photos/abc123',
   download_location:'https://api.unsplash.com/photos/abc123/download?ixid=demo-345'}
 }]},'Phoenix');
 assert.ok(result);
 assert.equal(result.photo.url,img);
 assert.equal(result.photo.alt,'Phoenix city downtown at sunset');
 assert.equal(result.photo.photographer,'Example Photographer');
 assert.match(result.photo.photographerUrl,/utm_source=mova/);
 assert.match(result.photo.photographerUrl,/utm_medium=referral/);
 assert.match(result.photo.unsplashUrl,/utm_source=mova/);
 assert.equal(result.downloadLocation,'https://api.unsplash.com/photos/abc123/download?ixid=demo-345');
});
test('rejects untrusted image hosts, user profile links and download endpoints',()=>{
 const fake={results:[{urls:{regular:'https://images.unsplash.com.evil.com/photo-1'},
  user:{name:'A',links:{html:'https://unsplash.com/@a'}},
  links:{html:'https://unsplash.com/photos/p'}}]};
 assert.equal(extractCityPhoto(fake,'Phoenix'),null);
 assert.equal(photoDownloadLocation('https://api.unsplash.com.evil.com/photos/abc/download'),null);
 assert.equal(photoDownloadLocation('https://api.unsplash.com/users/bob/delete'),null);
 assert.equal(photoDownloadLocation('http://api.unsplash.com/photos/abc/download'),null);
});
test('only the server holds Unsplash credential and hero never uses a fake photo',()=>{
 const endpoint=readFileSync('src/app/api/city-photo/route.ts','utf8');
 const hero=readFileSync('src/components/DestinationHero.tsx','utf8');
 const planner=readFileSync('src/components/Planner.tsx','utf8');
 assert.match(endpoint,/process\.env\.UNSPLASH_ACCESS_KEY/);
 assert.match(endpoint,/Authorization:'Client-ID '\+key/);
 assert.match(endpoint,/search\/photos/);
 assert.match(endpoint,/cached\('unsplash-hero-v1:/);
 assert.match(endpoint,/photoDownloadLocation/);
 assert.match(hero,/src=\{photo\.url\}/);
 assert.match(hero,/photo\.photographerUrl/);
 assert.match(hero,/photo\.unsplashUrl/);
 assert.match(hero,/setPhoto\(null\)/);
 assert.match(planner,/<DestinationHero/);
 assert.doesNotMatch(planner,/Explore homes <ArrowRight|Your next chapter/);
 assert.doesNotMatch(hero,/UNSPLASH_ACCESS_KEY|UNSPLASH_SECRET_KEY/);
});
