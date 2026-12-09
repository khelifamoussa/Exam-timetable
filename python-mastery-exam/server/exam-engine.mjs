function h32(s){var h=2166136261>>>0;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}

function rng(seed){var a=h32(seed)||1;return function(){a+=0x6D2B79F5;var t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function rint(r,a,b){return Math.floor(r()*(b-a+1))+a}

function baseQuestions(mat,n){var r=rng(mat+'|'+n+'|PY26');var a=rint(r,2,8),b=rint(r,1,9),m=rint(r,2,5),stop=rint(r,4,8),coef=rint(r,2,7),cons=rint(r,2,10),q=[];q.push({p:1,title:'Code output & trace',prompt:'Predict the exact output and explain why.',code:'x = '+a+'\ny = '+b+'\nprint(x * 2 + y)',kind:'text',ans:String(a*2+b)});q.push({p:1.5,title:'Debugging',prompt:'Correct the code. Keep the intended behaviour.',code:'value = '+m+'\nif value > 2\n    pritn("HIGH")',kind:'code',checks:['if value > 2:','print("HIGH")']});q.push({p:1.5,title:'Conditions',prompt:'Write code that prints PASS when score >= '+(10+b%4)+' and RETRY otherwise.',code:'score = '+(8+b),kind:'code',checks:['if','else','print']});q.push({p:2,title:'for / range control',prompt:'Write a loop that prints every integer from 1 through '+stop+' INCLUDED. Explain the stop value.',code:'',kind:'code',checks:['range(1, '+(stop+1)+')','for']});q.push({p:2,title:'First-degree equation',prompt:'Solve '+coef+'*x + '+cons+' = 0. Give x and write Python code that handles a == 0.',code:'a = '+coef+'\nb = '+cons,kind:'code',numeric:-cons/coef,checks:['if','a == 0']});q.push({p:2,title:'Calculator modification',prompt:'Complete a calculator branch for division and protect against division by zero.',code:'a = 12\nb = '+m+'\nop = "/"\n# complete here',kind:'code',checks:['/','0','if']});q.push({p:2,title:'Pydroid 3 / Matplotlib',prompt:'Correct the two mistakes and explain why the graph may fail when Matplotlib is missing.',code:'import matplotlib.pyplot as plt\nxs=[]\nys=[]\nfor x in range(-2,3):\n    xs.append()\n    ys.append(x*x)\nplot.plot(xs,ys)\nplt.show()',kind:'code',checks:['xs.append(x)','plt.plot','matplotlib']});q.push({p:3,title:'Integrated challenge',prompt:'Build xs and ys for y = '+m+'*x*x - '+b+' with x from -3 to 3 INCLUDED, then print max(ys).',code:'',kind:'code',checks:['range(-3, 4)','append','max','x*x']});return q}

export function generateQuestions(mat,n){
 const q=baseQuestions(mat,n);
 const rule=(label,pattern)=>({label,pattern});
 q[0].rules=[rule('Exact numeric output', '^\\s*'+q[0].ans+'(\\s|$)')];
 q[1].rules=[rule('Condition colon','if\\s+value\\s*>\\s*2\\s*:'),rule('Print HIGH', 'print\\s*\\(\\s*["\']HIGH["\']\\s*\\)')];
 const threshold=q[2].prompt.match(/>= (\d+)/)[1];
 q[2].rules=[rule('Threshold condition','if\\s+score\\s*>=\\s*'+threshold+'\\s*:'),rule('Both output branches','print[\\s\\S]*PASS[\\s\\S]*else\\s*:[\\s\\S]*print[\\s\\S]*RETRY')];
 const stop=q[3].prompt.match(/through (\d+)/)[1];
 q[3].rules=[rule('Inclusive range','for\\s+\\w+\\s+in\\s+range\\s*\\(\\s*1\\s*,\\s*'+(Number(stop)+1)+'\\s*\\)\\s*:'),rule('Print loop value','print\\s*\\(\\s*\\w+\\s*\\)')];
 q[4].rules=[rule('Handle zero coefficient','if\\s+a\\s*==\\s*0\\s*:'),rule('Compute root','-\\s*b\\s*/\\s*a')];
 q[5].rules=[rule('Division by zero guard','if\\s+b\\s*(==|!=)\\s*0\\s*:'),rule('Division expression','a\\s*/\\s*b')];
 q[6].rules=[rule('Append x','xs\\.append\\s*\\(\\s*x\\s*\\)'),rule('Use pyplot plot','plt\\.plot\\s*\\(\\s*xs\\s*,\\s*ys\\s*\\)'),rule('Dependency explanation','matplotlib')];
 const pars=q[7].prompt.match(/y = (\d+)\*x\*x - (\d+)/);
 q[7].rules=[rule('Inclusive x range','range\\s*\\(\\s*-3\\s*,\\s*4\\s*\\)'),rule('Quadratic expression',pars[1]+'\\s*\\*\\s*(x\\s*\\*\\s*x|x\\s*\\*\\*\\s*2)\\s*-\\s*'+pars[2]),rule('Append samples','append\\s*\\('),rule('Print maximum','print\\s*\\(\\s*max\\s*\\(\\s*ys\\s*\\)\\s*\\)')];
 q.forEach((x,i)=>{x.rules.forEach(r=>r.points=x.p/x.rules.length);x.number=i+1;});return q;
}

export function generateScheduledQuestions(studentKey, eventId, attempt, minutes) {
 const seed=studentKey+'|'+eventId;
 const questions=generateQuestions(seed,attempt);
 const threshold=questions[2].prompt.match(/>= (\d+)/)[1];
 const stop=questions[3].prompt.match(/through (\d+)/)[1];
 const equation=questions[4].prompt.match(/Solve (.*) = 0/)[1];
 const expression=questions[7].prompt.match(/y = (.*?) with/)[1];
 const arabic=[
   ['تتبّع التنفيذ','اكتب الناتج الدقيق واشرح كيفية حسابه.'],
   ['تصحيح الكود','صحّح الكود مع الحفاظ على السلوك المقصود.'],
   ['الشروط','اكتب كودًا يطبع PASS عندما تكون score أكبر من أو تساوي '+threshold+'، ويطبع RETRY في غير ذلك.'],
   ['حلقة for والدالة range','اكتب حلقة تطبع الأعداد من 1 إلى '+stop+' شاملة الطرفين، واشرح قيمة التوقّف.'],
   ['معادلة من الدرجة الأولى','حلّ '+equation+' = 0. أعطِ قيمة x واكتب كود بايثون يعالج الحالة a == 0.'],
   ['تعديل الحاسبة','أكمل فرع القسمة في الحاسبة، مع معالجة حالة القسمة على صفر.'],
   ['الرسم بـ Matplotlib','صحّح الخطأين وفسّر سبب تعذّر الرسم عند غياب مكتبة Matplotlib.'],
   ['تمرين على القوائم','أنشئ القائمتين xs وys للدالة y = '+expression+'، حيث يأخذ x القيم من −3 إلى 3 شاملة، ثم اطبع أكبر قيمة في ys.'],
 ];
 questions.forEach((question,index)=>{[question.titleAr,question.promptAr]=arabic[index];});
 const shortExam=minutes<=20;
 const second=shortExam?(minutes<=15?[1,2,3,4]:[0,2,4,7]):[0,1,2,3,4,5,6,7];
 const marks=shortExam?[3,3,4,5]:null;
 const selected=second.map((index,pos)=>{
   const question=questions[index];
   if(marks){
     question.p=marks[pos];
     question.rules.forEach(rule=>{rule.points=question.p/question.rules.length;});
   }
   return question;
 });
 // Keep the difficulty and total constant while changing parameters and order by identity.
 const random=rng(seed+'|order|'+attempt);
 for(let i=selected.length-1;i>0;i--){
   const j=rint(random,0,i);
   [selected[i],selected[j]]=[selected[j],selected[i]];
 }
 selected.forEach((question,index)=>{question.number=index+1;});
 return selected;
}
