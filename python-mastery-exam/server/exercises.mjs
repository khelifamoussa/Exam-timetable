const tr = (en, ar) => ({ en, ar });
const one = (input, expected) => ({ input: String(input), expected: String(expected) });
const decimals = (value) => value.toFixed(2);
const catalog = {
  calculator: {
    title: tr('Safe calculator', 'آلة حاسبة آمنة'),
    build: (k, h) => ({
      description: tr('Build a calculator for addition, subtraction, multiplication and division.', 'أنشئ آلة حاسبة للجمع والطرح والضرب والقسمة.'),
      data: tr('Two operands a and b, and one arithmetic operator.', 'عددان a وb وعامل حسابي واحد.'),
      task: tr('Use the operator to compute a + b, a − b, a × b or a ÷ b. Handle division by zero.', 'حدّد العملية وفق العامل، ثم احسب ‎a + b أو ‎a − b أو ‎a × b أو ‎a ÷ b. عالج القسمة على صفر.'),
      input: tr('Two integers and one operator (+, -, * or /), each on its own line.', 'عددان صحيحان وعامل من (+ أو - أو * أو /)، كل قيمة في سطر مستقل.'),
      output: tr('Print the result to two decimal places or DIVISION_BY_ZERO when the divisor is zero.', 'اطبع النتيجة بمنزلتين عشريتين، أو DIVISION_BY_ZERO عند القسمة على صفر.'),
      constraints: tr('Integers are between −100 and 100. Print one line only.', 'الأعداد الصحيحة من ‎−100 إلى 100. اطبع سطرًا واحدًا فقط.'),
      example: one(`${k}\n2\n+`, decimals(k + 2)),
      cases: [
        ['Addition', 'الجمع', one(`${h + 1}\n3\n+`, decimals(h + 4))],
        ['Subtraction', 'الطرح', one(`-${h}\n3\n-`, decimals(-h - 3))],
        ['Multiplication', 'الضرب', one(`0\n-${h}\n*`, '0.00')],
        ['Division', 'القسمة', one(`${h + 1}\n-3\n/`, decimals(-(h + 1) / 3))],
        ['Zero divisor', 'المقسوم عليه صفر', one(`${h}\n0\n/`, 'DIVISION_BY_ZERO')],
      ],
    }),
  },
  linear: {
    title: tr('Linear equation', 'معادلة من الدرجة الأولى'),
    build: (k, h) => ({
      description: tr('Solve a·x + b = 0 and handle degenerate equations.', 'حل المعادلة a·x + b = 0 وعالج حالتي انعدام المعامل a.'),
      data: tr('The coefficients a and b of the equation a·x + b = 0.', 'المعاملان a وb في المعادلة ‎a·x + b = 0.'),
      task: tr('Determine whether the equation has one solution, no solution or infinitely many solutions. Calculate the root when it is unique.', 'حدّد هل للمعادلة حل وحيد أو لا حل لها أو لها عدد لا نهائي من الحلول. احسب الجذر عند وجود حل وحيد.'),
      input: tr('Read integer coefficients a and b on separate lines.', 'اقرأ المعاملين الصحيحين a وb في سطرين منفصلين.'),
      output: tr('Print the unique root to two decimal places, INFINITE if both coefficients are zero, or NONE if no solution exists.', 'اطبع الجذر الوحيد بمنزلتين عشريتين، أو INFINITE إذا كان المعاملان صفرًا، أو NONE عند انعدام الحل.'),
      constraints: tr('Coefficients range from −100 to 100. Print one line only.', 'المعاملات من ‎−100 إلى 100. اطبع سطرًا واحدًا فقط.'),
      example: one(`2\n${-2 * k}`, decimals(k)),
      cases: [
        ['Fractional root', 'جذر كسري', one(`3\n${h}`, decimals(-h / 3))],
        ['Negative coefficient', 'معامل سالب', one(`-2\n${h}`, decimals(h / 2))],
        ['Zero root', 'جذر صفري', one(`${h}\n0`, '0.00')],
        ['No solution', 'انعدام الحل', one(`0\n${h}`, 'NONE')],
        ['Infinite solutions', 'عدد لا نهائي من الحلول', one('0\n0', 'INFINITE')],
      ],
    }),
  },
  quadratic: {
    title: tr('Quadratic equation', 'معادلة من الدرجة الثانية'),
    build: (k, h) => ({
      description: tr('Use the discriminant to find the real roots of x² + b·x + c = 0.', 'استعمل المميز لإيجاد الجذور الحقيقية للمعادلة x² + b·x + c = 0.'),
      data: tr('The coefficient of x² is 1. The other coefficients are b and c.', 'معامل x² يساوي 1، والمعاملان الآخران هما b وc.'),
      task: tr('Compute the discriminant, determine the number of distinct real roots and calculate those roots.', 'احسب المميز وحدّد عدد الجذور الحقيقية المختلفة واحسب قيمها.'),
      input: tr('Read integer coefficients b and c, one per line.', 'اقرأ المعاملين الصحيحين b وc، كل منهما في سطر مستقل.'),
      output: tr('Print each distinct real root to two decimal places in ascending order, one per line. Print NONE if there are no real roots.', 'اطبع كل جذر حقيقي مميز بمنزلتين عشريتين، بالترتيب التصاعدي وفي سطر مستقل. اطبع NONE عند انعدام الجذور الحقيقية.'),
      constraints: tr('Coefficients are between −200 and 200.', 'المعاملات من ‎−200 إلى 200.'),
      example: one(`${1-k}\n${-k}`, `-1.00\n${decimals(k)}`),
      cases: [
        ['Two roots', 'جذران حقيقيان', one(`${2-h}\n${-2*h}`, `-2.00\n${decimals(h)}`)],
        ['Repeated root', 'جذر مضاعف', one(`${-2*(h%11+2)}\n${(h%11+2)**2}`, decimals(h%11+2))],
        ['No real roots', 'انعدام الجذور الحقيقية', one(`0\n${h}`, 'NONE')],
        ['Zero root', 'جذر صفري', one(`${h}\n0`, `${decimals(-h)}\n0.00`)],
        ['Irrational roots', 'جذور غير ناطقة', one(`0\n${-h}`, `${decimals(-Math.sqrt(h))}\n${decimals(Math.sqrt(h))}`)],
      ],
    }),
  },
  measurements: {
    title: tr('Laboratory measurements', 'القياسات المخبرية'),
    build: (k, h) => {
      const sample = (numbers) => one(`${numbers.length}\n${numbers.join('\n')}`, [
        decimals(numbers.reduce((a, b) => a + b) / numbers.length),
        Math.min(...numbers), Math.max(...numbers),
      ].join('\n'));
      return {
        description: tr('Calculate the mean, minimum and maximum of a series of readings.', 'احسب المتوسط والقيمة الدنيا والقيمة العليا لسلسلة قراءات.'),
        data: tr('A series of n laboratory readings.', 'سلسلة من n قراءة مخبرية.'),
        task: tr('Process all n readings and calculate their arithmetic mean, smallest value and largest value.', 'عالج القراءات n كلها واحسب متوسطها الحسابي وأصغر قيمة وأكبر قيمة.'),
        input: tr('Read the number of measurements n, then n integers, each on its own line.', 'اقرأ عدد القياسات n ثم n من الأعداد الصحيحة، كل قيمة في سطر مستقل.'),
        output: tr('Print the mean to two decimal places, then the minimum, then the maximum, on three lines.', 'اطبع المتوسط بمنزلتين عشريتين ثم القيمة الدنيا ثم القيمة العليا في ثلاثة أسطر.'),
        constraints: tr('1 ≤ n ≤ 50. Readings may be zero or negative.', '‎1 ≤ n ≤ 50. قد تكون القراءات صفرًا أو سلبية.'),
        example: sample([1, k, 2]),
        cases: [
          ['Mixed readings', 'قراءات مختلفة', sample([3, -h, 0, h+1])],
          ['One reading', 'قراءة وحيدة', sample([-h])],
          ['All equal', 'قراءات متساوية', sample([h, h, h, h])],
          ['All negative', 'قراءات سالبة', sample([-10, -h, -3])],
          ['Unsorted input', 'مدخلات غير مرتبة', sample([h, 1, 0, 20, 4, 0])],
        ],
      };
    },
  },
  power: {
    title: tr('Three-phase active power', 'الاستطاعة الفعالة في نظام ثلاثي الطور'),
    build: (k, h) => {
      const voltage = 365 + 5*k;
      const sample = (values) => {
        const maximum = Math.max(...values) * Math.sqrt(3) * voltage * 0.85;
        return one(values.join('\n'), `${decimals(maximum)}\n${maximum > 5000 ? 'OVERLOAD' : 'NORMAL'}`);
      };
      return {
        description: tr(`A three-phase system has a line voltage of ${voltage} V and a power factor of 0.85.`, `جهد الخط في النظام ثلاثي الطور ${voltage} فولت ومعامل الاستطاعة 0.85.`),
        data: tr(`U = ${voltage} V, power factor = 0.85, and three current readings.`, `جهد الخط ${voltage} فولت، ومعامل الاستطاعة 0.85، وثلاث قراءات للتيار.`),
        task: tr('For each current I, calculate P = √3 × U × I × 0.85. Find the largest power and compare it with 5000 W.', 'لكل تيار I احسب ‎P = √3 × U × I × 0.85. أوجد أكبر استطاعة وقارنها مع 5000 واط.'),
        input: tr('Read three nonnegative currents in amperes, one on each line.', 'اقرأ ثلاثة تيارات غير سالبة بالأمبير، كل قراءة في سطر.'),
        output: tr('Print the maximum power in watts to two decimal places. On the second line print OVERLOAD if it exceeds 5000 W or NORMAL otherwise.', 'اطبع الاستطاعة العظمى بالواط بمنزلتين عشريتين. في السطر الثاني اطبع OVERLOAD إذا تجاوزت 5000 واط، وإلا اطبع NORMAL.'),
        constraints: tr('Currents range from 0 to 100 A and may be decimal numbers.', 'التيارات من 0 إلى 100 أمبير وقد تتضمن كسورًا عشرية.'),
        example: sample([1, 5, 4]),
        cases: [
          ['Normal load', 'حمل عادي', sample([2, 3+h/25, 1])],
          ['Overload', 'حمل زائد', sample([12+h/17, 3, 2])],
          ['Zero current', 'تيار صفري', sample([0, 0, 0])],
          ['Decimal currents', 'تيارات كسرية', sample([1.1+h/100, 9.4, 4.8])],
          ['Maximum in middle', 'القيمة العظمى في الوسط', sample([0, 5+h/20, 3])],
        ],
      };
    },
  },
  ohm: {
    title: tr('Ohm’s law and electrical energy', 'قانون أوم والطاقة الكهربائية'),
    build: (k, h) => {
      const sample = (u, r, hours) => one([u, r, hours].join('\n'), r === 0 ? 'INVALID' : `${decimals(u/r)}\n${decimals(u*u*hours/r)}`);
      return {
        description: tr('Compute current I = U/R and energy E = U·I·t.', 'احسب التيار ‎I = U/R والطاقة ‎E = U·I·t.'),
        data: tr('Voltage U, resistance R and operating time t for one circuit.', 'الجهد U والمقاومة R ومدة التشغيل t لدائرة كهربائية واحدة.'),
        task: tr('Calculate current and energy from the given measurements. Handle zero resistance before dividing.', 'احسب التيار والطاقة من المعطيات، وعالج حالة المقاومة الصفرية قبل القسمة.'),
        input: tr('Read voltage (V), resistance (Ω) and duration (hours) on separate lines.', 'اقرأ الجهد (فولت) والمقاومة (أوم) والمدة (ساعة) في أسطر منفصلة.'),
        output: tr('Print current in amperes then energy in watt-hours, each to two decimal places. For zero resistance, print INVALID only.', 'اطبع التيار بالأمبير ثم الطاقة بالواط ساعة، بمنزلتين عشريتين لكل منهما. إذا كانت المقاومة صفرًا، اطبع INVALID فقط.'),
        constraints: tr('All three inputs are nonnegative decimals.', 'المدخلات الثلاثة أعداد عشرية غير سالبة.'),
        example: sample(12, k, 2),
        cases: [
          ['Regular circuit', 'دائرة عادية', sample(24, h, 3)],
          ['Zero resistance', 'مقاومة صفرية', sample(10, 0, h)],
          ['Zero voltage', 'جهد صفري', sample(0, h, 2)],
          ['Decimal values', 'قيم كسرية', sample(8+h/10, 2.5, 1.5)],
          ['Zero duration', 'مدة صفرية', sample(15, h, 0)],
        ],
      };
    },
  },
};

export const exerciseIds = Object.keys(catalog);
export function generateLab(config, seed, attempt, references = {}) {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return config.exercises.map((id, index) => {
    const entry = catalog[id];
    const k = 3 + ((hash >>> 0) + attempt + index * 3) % 9;
    const h=3+crypto.getRandomValues(new Uint8Array(1))[0]%83;
    const { cases, example, ...content } = entry.build(k,h);
    const solution=typeof references[id]==='string'?references[id].replaceAll('{{voltage}}',String(365+5*k)):null;
    const p = config.marks[index];
    const hundredths = Math.round(p * 100);
    return {
      id, number: index + 1, title: entry.title, p, kind: 'code', ...content, example, solution,
      tests: cases.map(([en, ar, test], i) => ({
        ...test, label: tr(en, ar),
        points: (Math.floor(hundredths / cases.length) + (i < hundredths % cases.length ? 1 : 0)) / 100,
      })),
    };
  });
}
