const fs=require('fs'),vm=require('vm')
for(const n of 'journal19 world paths16 world19 economy17 contacts14 social14 command19 circles14 run19 core19 camp15 treaty15 duty18 aim17 bonds15 war19 inquiry15 trip18 council17 staff18 letter18 levy17 battle19 brain19 supply19 logistics19 bridge19 turn19'.split(' '))vm.runInThisContext(fs.readFileSync(__dirname+'/'+n+'.js','utf8'),{filename:n})
