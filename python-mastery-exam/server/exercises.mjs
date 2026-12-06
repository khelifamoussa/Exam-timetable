const tr = (en, ar) => ({ en, ar });
const one = (input, expected) => ({ input: String(input), expected: String(expected) });
const decimals = (value) => value.toFixed(2);
const catalog = {
  calculator: {
    title: tr('Safe calculator', 'آلة حاسبة آمنة'),
    build: (k) => ({
      description: tr('Build a calculator for addition, subtraction, multiplication and division.', 'أنشئ آلة حاسبة للجمع والطرح والضرب والقسمة.'),
      input: tr('Two integers and one operator (+, -, * or /), each on its own line.', 'عددان صحيحان وعامل من (+ أو - أو * أو /)، كل قيمة في سطر مستقل.'),
      output: tr('Print the result to two decimal places or DIVISION_BY_ZERO when the divisor is zero.', 'اطبع النتيجة بمنزلتين عشريتين، أو DIVISION_BY_ZERO عند القسمة على صفر.'),
      constraints: tr('Integers are between −100 and 100. Print one line only.', 'الأعداد الصحيحة من ‎−100 إلى 100. اطبع سطرًا واحدًا فقط.'),
      example: one(`${k}\n2\n+`, decimals(k + 2)),
      cases: [
        ['Addition', 'الجمع', one(`${k + 1}\n3\n+`, decimals(k + 4))],
        ['Subtraction', 'الطرح', one(`-${k}\n3\n-`, decimals(-k - 3))],
        ['Multiplication', 'الضرب', one(`0\n-${k}\n*`, '0.00')],
        ['Division', 'القسمة', one(`${k + 1}\n-3\n/`, decimals(-(k + 1) / 3))],
        ['Zero divisor', 'المقسوم عليه صفر', one(`${k}\n0\n/`, 'DIVISION_BY_ZERO')],
      ],
    }),
  },
  linear: {
    title: tr('Linear equation', 'معادلة من الدرجة الأولى'),
    build: (k) => ({
      description: tr('Solve a·x + b = 0 and handle degenerate equations.', 'حل المعادلة a·x + b = 0 وعالج حالتي انعدام المعامل a.'),
      input: tr('Read integer coefficients a and b on separate lines.', 'اقرأ المعاملين الصحيحين a وb في سطرين منفصلين.'),
      output: tr('Print the unique root to two decimal places, INFINITE if both coefficients are zero, or NONE if no solution exists.', 'اطبع الجذر الوحيد بمنزلتين عشريتين، أو INFINITE إذا كان المعاملان صفرًا، أو NONE عند انعدام الحل.'),
      constraints: tr('Coefficients range from −100 to 100. Print one line only.', 'المعاملات من ‎−100 إلى 100. اطبع سطرًا واحدًا فقط.'),
      example: one(`2\n${-2 * k}`, decimals(k)),
      cases: [
        ['Fractional root', 'جذر كسري', one(`3\n${k}`, decimals(-k / 3))],
        ['Negative coefficient', 'معامل سالب', one(`-2\n${k}`, decimals(k / 2))],
        ['Zero root', 'جذر صفري', one(`${k}\n0`, '0.00')],
        ['No solution', 'انعدام الحل', one(`0\n${k}`, 'NONE')],
        ['Infinite solutions', 'عدد لا نهائي من الحلول', one('0\n0', 'INFINITE')],
      ],
    }),
  },
  quadratic: {
    title: tr('Quadratic equation', 'معادلة من الدرجة الثانية'),
    build: (k) => ({
      description: tr('Use the discriminant to find the real roots of x² + b·x + c = 0.', 'استعمل المميز لإيجاد الجذور الحقيقية للمعادلة x² + b·x + c = 0.'),
      input: tr('Read integer coefficients b and c, one per line.', 'اقرأ المعاملين الصحيحين b وc، كل منهما في سطر مستقل.'),
      output: tr('Print each distinct real root to two decimal places in ascending order, one per line. Print NONE if there are no real roots.', 'اطبع كل جذر حقيقي مميز بمنزلتين عشريتين، بالترتيب التصاعدي وفي سطر مستقل. اطبع NONE عند انعدام الجذور الحقيقية.'),
      constraints: tr('Coefficients are between −200 and 200.', 'المعاملات من ‎−200 إلى 200.'),
      example: one(`${1-k}\n${-k}`, `-1.00\n${decimals(k)}`),
      cases: [
        ['Two roots', 'جذران حقيقيان', one(`${2-k}\n${-2*k}`, `-2.00\n${decimals(k)}`)],
        ['Repeated root', 'جذر مضاعف', one(`${-2*k}\n${k*k}`, decimals(k))],
        ['No real roots', 'انعدام الجذور الحقيقية', one(`0\n${k}`, 'NONE')],
        ['Zero root', 'جذر صفري', one(`${k}\n0`, `${decimals(-k)}\n0.00`)],
        ['Irrational roots', 'جذور غير ناطقة', one(`0\n${-k}`, `${decimals(-Math.sqrt(k))}\n${decimals(Math.sqrt(k))}`)],
      ],
    }),
  },
  measurements: {
    title: tr('Laboratory measurements', 'القياسات المخبرية'),
    build: (k) => {
      const sample = (numbers) => one(`${numbers.length}\n${numbers.join('\n')}`, [
        decimals(numbers.reduce((a, b) => a + b) / numbers.length),
        Math.min(...numbers), Math.max(...numbers),
      ].join('\n'));
      return {
        description: tr('Calculate the mean, minimum and maximum of a series of readings.', 'احسب المتوسط والقيمة الدنيا والقيمة العليا لسلسلة قراءات.'),
        input: tr('Read the number of measurements n, then n integers, each on its own line.', 'اقرأ عدد القياسات n ثم n من الأعداد الصحيحة، كل قيمة في سطر مستقل.'),
        output: tr('Print the mean to two decimal places, then the minimum, then the maximum, on three lines.', 'اطبع المتوسط بمنزلتين عشريتين ثم القيمة الدنيا ثم القيمة العليا في ثلاثة أسطر.'),
        constraints: tr('1 ≤ n ≤ 50. Readings may be zero or negative.', '‎1 ≤ n ≤ 50. قد تكون القراءات صفرًا أو سلبية.'),
        example: sample([1, k, 2]),
        cases: [
          ['Mixed readings', 'قراءات مختلفة', sample([3, -k, 0, k+1])],
          ['One reading', 'قراءة وحيدة', sample([-k])],
          ['All equal', 'قراءات متساوية', sample([k, k, k, k])],
          ['All negative', 'قراءات سالبة', sample([-10, -k, -3])],
          ['Unsorted input', 'مدخلات غير مرتبة', sample([k, 1, 0, 20, 4, 0])],
        ],
      };
    },
  },
  power: {
    title: tr('Three-phase active power', 'الاستطاعة الفعالة في نظام ثلاثي الطور'),
    build: (k) => {
      const voltage = 365 + 5*k;
      const sample = (values) => {
        const maximum = Math.max(...values) * Math.sqrt(3) * voltage * 0.85;
        return one(values.join('\n'), `${decimals(maximum)}\n${maximum > 5000 ? 'OVERLOAD' : 'NORMAL'}`);
      };
      return {
        description: tr(`The line voltage is ${voltage} V and the power factor is 0.85. For each current I, use P = √3 × U × I × 0.85.`, `جهد الخط ${voltage} فولت ومعامل الاستطاعة 0.85. لكل تيار I احسب ‎P = √3 × U × I × 0.85.`),
        input: tr('Read three nonnegative currents in amperes, one on each line.', 'اقرأ ثلاثة تيارات غير سالبة بالأمبير، كل قراءة في سطر.'),
        output: tr('Print the maximum power in watts to two decimal places. On the second line print OVERLOAD if it exceeds 5000 W or NORMAL otherwise.', 'اطبع الاستطاعة العظمى بالواط بمنزلتين عشريتين. في السطر الثاني اطبع OVERLOAD إذا تجاوزت 5000 واط، وإلا اطبع NORMAL.'),
        constraints: tr('Currents range from 0 to 100 A and may be decimal numbers.', 'التيارات من 0 إلى 100 أمبير وقد تتضمن كسورًا عشرية.'),
        example: sample([1, 5, 4]),
        cases: [
          ['Normal load', 'حمل عادي', sample([2, 4, 1])],
          ['Overload', 'حمل زائد', sample([10, 3, 2])],
          ['Zero current', 'تيار صفري', sample([0, 0, 0])],
          ['Decimal currents', 'تيارات كسرية', sample([1.1, 9.4, 4.8])],
          ['Maximum in middle', 'القيمة العظمى في الوسط', sample([0, 8.2, 3])],
        ],
      };
    },
  },
  ohm: {
    title: tr('Ohm’s law and electrical energy', 'قانون أوم والطاقة الكهربائية'),
    build: (k) => {
      const sample = (u, r, hours) => one([u, r, hours].join('\n'), r === 0 ? 'INVALID' : `${decimals(u/r)}\n${decimals(u*u*hours/r)}`);
      return {
        description: tr('Compute current I = U/R and energy E = U·I·t.', 'احسب التيار ‎I = U/R والطاقة ‎E = U·I·t.'),
        input: tr('Read voltage (V), resistance (Ω) and duration (hours) on separate lines.', 'اقرأ الجهد (فولت) والمقاومة (أوم) والمدة (ساعة) في أسطر منفصلة.'),
        output: tr('Print current in amperes then energy in watt-hours, each to two decimal places. For zero resistance, print INVALID only.', 'اطبع التيار بالأمبير ثم الطاقة بالواط ساعة، بمنزلتين عشريتين لكل منهما. إذا كانت المقاومة صفرًا، اطبع INVALID فقط.'),
        constraints: tr('All three inputs are nonnegative decimals.', 'المدخلات الثلاثة أعداد عشرية غير سالبة.'),
        example: sample(12, k, 2),
        cases: [
          ['Regular circuit', 'دائرة عادية', sample(24, k, 3)],
          ['Zero resistance', 'مقاومة صفرية', sample(10, 0, k)],
          ['Zero voltage', 'جهد صفري', sample(0, k, 2)],
          ['Decimal values', 'قيم كسرية', sample(12.5, 2.5, 1.5)],
          ['Zero duration', 'مدة صفرية', sample(15, k, 0)],
        ],
      };
    },
  },
};

const solutions = {
  calculator: () => `a, b = int(input()), int(input())
op = input()
if op == '/' and b == 0:
    print('DIVISION_BY_ZERO')
else:
    if op == '+':
        result = a + b
    elif op == '-':
        result = a - b
    elif op == '*':
        result = a * b
    else:
        result = a / b
    print(f'{result:.2f}')`,
  linear: () => `a, b = int(input()), int(input())
if a:
    print(f'{-b/a:.2f}')
else:
    print('INFINITE' if b == 0 else 'NONE')`,
  quadratic: () => `import math

b, c = int(input()), int(input())
d = b*b - 4*c
if d < 0:
    print('NONE')
else:
    print(f'{(-b-math.sqrt(d))/2:.2f}')
    if d:
        print(f'{(-b+math.sqrt(d))/2:.2f}')`,
  measurements: () => `readings = [int(input()) for _ in range(int(input()))]
print(f'{sum(readings)/len(readings):.2f}')
print(min(readings))
print(max(readings))`,
  power: k => `import math

voltage = ${365+5*k}
powers = [math.sqrt(3)*voltage*float(input())*0.85 for _ in range(3)]
peak = max(powers)
print(f'{peak:.2f}')
print('OVERLOAD' if peak > 5000 else 'NORMAL')`,
  ohm: () => `voltage, resistance, hours = float(input()), float(input()), float(input())
if resistance == 0:
    print('INVALID')
else:
    current = voltage / resistance
    print(f'{current:.2f}')
    print(f'{voltage*current*hours:.2f}')`,
};

export const exerciseIds = Object.keys(catalog);
export function generateLab(config, seed, attempt) {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return config.exercises.map((id, index) => {
    const entry = catalog[id];
    const k = 3 + ((hash >>> 0) + attempt + index * 3) % 9;
    const { cases, example, ...content } = entry.build(k);
    const p = config.marks[index];
    return {
      id, number: index + 1, title: entry.title, p, kind: 'code', ...content, example, solution:solutions[id](k),
      tests: cases.map(([en, ar, test], i) => ({
        ...test, label: tr(en, ar),
        points: (Math.floor(p * 100 / cases.length) + (i < p * 100 % cases.length ? 1 : 0)) / 100,
      })),
    };
  });
}
