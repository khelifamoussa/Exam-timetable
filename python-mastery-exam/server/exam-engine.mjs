// Server-only deterministic question generation. Rubric checks are provisional, not secure code execution.
function h32(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function rng(seed){let a=h32(seed)||1;return function(){a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function rint(r,a,b){return Math.floor(r()*(b-a+1))+a}
const rule=(label,pattern,points)=>({label,pattern,points});
export function generateQuestions(registration,attempt){
 const r=rng(registration+'|'+attempt+'|PYTHON-LAB-2026');
 const threshold=rint(r,11,14),voltage=r()<.5?380:400,limit=rint(r,5,7)*1000;
 return [
  {number:1,p:5,suggestedMinutes:7,kind:'code',title:'Exercise 1 — Input, calculation and comparison / الإدخال والحساب والمقارنة',
   prompt:'Write a complete Python program. Read TWO integers (one per line). Print their sum on the first output line and the greater integer on the second line. / اكتب برنامجا يقرأ عددين صحيحين ثم يطبع المجموع وبعده العدد الأكبر.',
   code:'# Exercise 1 — write your Python solution below\n',stdinExample:'4\n7',
   rules:[
    rule('Read integers using input()',/int\s*\(\s*input\s*\(/.source,2),
    rule('Compute the sum',/\+/.source,1),
    rule('Compare two values',/max\s*\(|if\s+/.source,1),
    rule('Print the results',/print\s*\(/.source,1)]},
  {number:2,p:7,suggestedMinutes:10,kind:'code',title:'Exercise 2 — Loops, lists and average / الحلقات والقوائم والمتوسط',
   prompt:'Read exactly FIVE numerical measurements (one per input line). Compute and print their arithmetic mean. Then print PASS when the mean is at least '+threshold+', otherwise print RETRY. Your program must work for different inputs. / اقرأ خمس قيم، احسب المتوسط واطبعه ثم اطبع PASS إذا بلغ '+threshold+' أو أكثر، وإلا RETRY.',
   code:'# Exercise 2 — read five values and compute their mean\n',stdinExample:'10\n12\n14\n16\n18',
   rules:[
    rule('Read from standard input',/input\s*\(/.source,1),
    rule('Repeat to collect values',/for\s+|while\s+/.source,1.5),
    rule('Collect or accumulate measurements',/append\s*\(|\+=/.source,1),
    rule('Compute an average',/sum\s*\(|\/\s*(?:5|len\s*\()/.source,1.5),
    rule('Use a conditional',/if\s+/.source,1),
    rule('Print PASS or RETRY',/PASS|RETRY/.source,1)]},
  {number:3,p:8,suggestedMinutes:13,kind:'code',title:'Exercise 3 — Electrical power laboratory / مخبر الاستطاعة الكهربائية',
   prompt:'A three-phase circuit has line voltage U = '+voltage+' V and power factor cos(phi) = 0.85. Read THREE current values in amperes (one per line). For each reading compute P = sqrt(3) * U * I * 0.85 in watts. Print the maximum power, rounded to 2 decimals; then print OVERLOAD if that maximum exceeds '+limit+' W, or NORMAL otherwise. / احسب الاستطاعة لثلاث قراءات للتيار واطبع الاستطاعة العظمى وحالة الحمل.',
   code:'# Exercise 3 — 3-phase active power\n# P = sqrt(3) * U * I * cos_phi\n',stdinExample:'8\n12\n16',
   rules:[
    rule('Read measurement inputs',/input\s*\(/.source,1),
    rule('Process repeated readings',/for\s+|while\s+/.source,1),
    rule('Use square root of three',/sqrt\s*\(|3\s*\*\*\s*0\.5/.source,1),
    rule('Use line voltage',String(voltage),1),
    rule('Use power factor',/0\.85/.source,1),
    rule('Save or compare calculated power',/append\s*\(|max\s*\(/.source,1),
    rule('Print a computed result',/print\s*\(/.source,1),
    rule('Classify overload',/OVERLOAD|NORMAL/.source,1)]}
 ];
}
