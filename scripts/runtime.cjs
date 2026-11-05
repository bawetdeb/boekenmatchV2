const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
function runtime({baseline = false} = {}) {
  const c = {structuredClone, URL, fetch: async file => ({ok: fs.existsSync(path.join(root,file)), json: async () => JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))})};
  c.window = c; vm.createContext(c);
  for (const file of ['data/books.js','data/aura-catalog.js','js/questions.js',...(baseline ? [] : ['js/bookProfile.js']),'js/bookRepository.js','js/diversification.js','js/matchingEngine.js']) {
    let text;
    if (baseline && ['js/bookRepository.js','js/diversification.js','js/matchingEngine.js'].includes(file)) {
      text = require('node:child_process').execFileSync('git',['show',`a0ab0a7:${file}`],{cwd:root,encoding:'utf8'});
    } else text = fs.readFileSync(path.join(root,file),'utf8');
    vm.runInContext(text,c,{filename:file});
  }
  return c;
}
module.exports = {runtime, root};
