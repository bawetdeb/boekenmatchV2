const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function runtime({baseline = false} = {}) {
  const original=file=>require('node:child_process').execFileSync('git',['show',`a0ab0a7:${file}`],{cwd:root,encoding:'utf8',maxBuffer:20*1024*1024});
  const c = {structuredClone, URL, fetch: async file => ({ok: fs.existsSync(path.join(root,file)), json: async () => JSON.parse(baseline?original(file):fs.readFileSync(path.join(root,file),'utf8'))})};
  c.window = c; vm.createContext(c);
  for (const file of ['data/books.js','data/aura-catalog.js','js/questions.js',...(baseline ? [] : ['js/bookProfile.js']),'js/bookRepository.js','js/diversification.js','js/matchingEngine.js']) {
    let text;
    if (baseline) {
      text = original(file);
    } else text = fs.readFileSync(path.join(root,file),'utf8');
    vm.runInContext(text,c,{filename:file});
  }
  return c;
}
module.exports = {runtime, root};
