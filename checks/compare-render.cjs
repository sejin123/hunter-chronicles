const {execFileSync}=require('node:child_process');
const fs=require('node:fs/promises');
const path=require('node:path');
const {writeEvidence}=require('./browser-support.cjs');

async function main(){
  if(!process.argv[2])throw Error('Pass the checkout of the previous public game as the first argument');
  const previous=path.resolve(process.argv[2]);
  const reference=execFileSync('git',['-C',previous,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
  if(reference!=='9f6100e911b3b8c8927e5c1de55112f3f3f4430f')throw Error('Expected the archived source commit 9f6100e911b3b8c8927e5c1de55112f3f3f4430f.');
  const root=path.resolve(__dirname,'..');
  const runs={before:[],after:[]};
  // Two counterbalanced passes prevent the newer build always receiving a warmed host.
  for(const build of ['before','after','after','before']){
    const before=build==='before';
    const args=before?['--before-integration','--reference',previous]:['--integration'];
    execFileSync(process.execPath,[path.join(__dirname,'rebirth-render.cjs'),...args],{stdio:'inherit'});
    const filename='rebirth-'+(before?'before-integration':'integration')+'-render.json';
    const result=JSON.parse(await fs.readFile(path.join(root,'dist','evidence',filename)));
    const sample=section=>({fps:section.fpsMean,low1:section.fps1PercentLow,p95ms:section.frameMsP95,frames:section.frames,sampledMs:section.sampleMs});
    if(result.errors.length||!result.stress.ultimateWith140AndShadows||!result.stress.peakFx.overlapFrames)throw Error('Dense fixture did not exercise the complete workload.');
    runs[build].push({utc:result.checkedAt,browser:result.browser,normal:sample(result.normal),stress:sample(result.stress),enemies:result.stress.peakEnemies,shadows:result.stress.peakShadows,peakFx:result.stress.peakFx,errors:result.errors});
  }
  function medianPair(samples,scene,key){
    return Number(((samples[0][scene][key]+samples[1][scene][key])/2).toFixed(2));
  }
  const summary={};
  for(const [name,samples] of Object.entries(runs)){
    summary[name]={normalFps:medianPair(samples,'normal','fps'),stressFps:medianPair(samples,'stress','fps'),stress1PercentLowFps:medianPair(samples,'stress','low1')};
  }
  await writeEvidence('rebirth-integration-render-comparison.json',{reference,method:'Two independent runs per build, order before/after/after/before. Each sample uses the same benchmark file and the two original game directories. Only one benchmark process at a time. 960 × 540, DPR 1, headless Chromium, 1.5-second warm-up, 8-second sample. Median of the two samples. All hits are sent to the production renderer. Frame timing depends on host load and does not measure a physical phone or discrete GPU.',summary,runs});
  console.log(JSON.stringify(summary,null,2));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
