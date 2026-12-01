const fs = require("fs");
const path = require("path");
const vm = require("vm");
const directory = path.join(__dirname, "../../app/src/main/assets");
const context = vm.createContext({});
for (const name of ["core", "study-cases", "foundations", "basics", "staples", "sides", "vegetables"]) {
  vm.runInContext(fs.readFileSync(path.join(directory,name+".js"),"utf8"), context);
}
const bank = vm.runInContext("Object.fromEntries(ALL_LESSONS.map(l=>[l.id,l.rows.map(r=>r.slice(0,2))]))",context);
process.stdout.write(JSON.stringify(bank));
