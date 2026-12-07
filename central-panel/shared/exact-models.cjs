'use strict';
// Suggestions only; no design quantities or mandatory reinforcement assumptions.
module.exports=[
  {
    "id": "joistPre",
    "label": "تیرچه و بلوک پیش‌تنیده",
    "geometry": "ribbed",
    "bars": [
      "استرند کارخانه‌ای",
      "میلگرد بالایی/مهار تیرچه",
      "آرماتور منفی تکیه‌گاه",
      "مش حرارتی",
      "کلاف عرضی",
      "میلگرد لبه و بازشو",
      "میلگرد اتصال تیرچه به تکیه‌گاه",
      "میلگرد دوخت درز/نواحی توپر"
    ],
    "materials": [
      "تیرچه پیش‌ساخته",
      "بلوک",
      "اسپیسر",
      "قالب لبه",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن رویه اجرایی",
      "حجم تیرچه کارخانه‌ای (جدا از بتن کارگاهی)",
      "قالب کف در ناحیه توپر",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "استرند کارخانه‌ای",
        "group": "میلگرد",
        "method": "bar",
        "source": "factory"
      },
      {
        "label": "میلگرد بالایی/مهار تیرچه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور منفی تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "مش حرارتی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "کلاف عرضی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "میلگرد لبه و بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد اتصال تیرچه به تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد دوخت درز/نواحی توپر",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تیرچه پیش‌ساخته",
        "group": "مصرفی",
        "method": "manual",
        "source": "factory",
        "unit": "عدد"
      },
      {
        "label": "بلوک",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب لبه",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن رویه اجرایی",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "حجم تیرچه کارخانه‌ای (جدا از بتن کارگاهی)",
        "group": "مصرفی",
        "method": "manual",
        "source": "factory",
        "unit": "m³"
      },
      {
        "label": "قالب کف در ناحیه توپر",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "joistTruss",
    "label": "تیرچه خرپایی",
    "geometry": "ribbed",
    "bars": [
      "میلگرد تحتانی",
      "میلگرد فوقانی",
      "زیگزاگ خرپا",
      "میلگرد منفی",
      "مش حرارتی",
      "کلاف عرضی",
      "آرماتور بازشو",
      "میلگرد اتصال تکیه‌گاه",
      "میلگرد تقویت ناحیه توپر"
    ],
    "materials": [
      "تیرچه",
      "بلوک",
      "اسپیسر",
      "قالب لبه",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن رویه و جان تیرچه اجرایی",
      "قالب کف ناحیه توپر",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "میلگرد تحتانی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد فوقانی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "زیگزاگ خرپا",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد منفی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "مش حرارتی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "کلاف عرضی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "آرماتور بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد اتصال تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد تقویت ناحیه توپر",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تیرچه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بلوک",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب لبه",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن رویه و جان تیرچه اجرایی",
        "group": "مصرفی",
        "method": "ribbed",
        "source": "site"
      },
      {
        "label": "قالب کف ناحیه توپر",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "joistEPS",
    "label": "تیرچه یونولیت",
    "geometry": "ribbed",
    "bars": [
      "میلگرد پایین",
      "میلگرد بالا",
      "زیگزاگ/مهار",
      "منفی تکیه‌گاه",
      "مش حرارتی",
      "کلاف عرضی",
      "آرماتور بازشو",
      "میلگرد اتصال تکیه‌گاه"
    ],
    "materials": [
      "بلوک EPS",
      "تیرچه",
      "اسپیسر",
      "قالب لبه",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن رویه و جان تیرچه اجرایی",
      "قطعات برش‌خورده EPS طبق نقشه",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "میلگرد پایین",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد بالا",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "زیگزاگ/مهار",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "منفی تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "مش حرارتی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "کلاف عرضی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "آرماتور بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد اتصال تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "بلوک EPS",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "تیرچه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب لبه",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن رویه و جان تیرچه اجرایی",
        "group": "مصرفی",
        "method": "ribbed",
        "source": "site"
      },
      {
        "label": "قطعات برش‌خورده EPS طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "kermit",
    "label": "کرمیت",
    "geometry": "profile",
    "bars": [
      "وتر تحتانی",
      "وتر فوقانی",
      "عضو زیگزاگ",
      "مش حرارتی",
      "آرماتور منفی/تقویتی",
      "آرماتور لبه و بازشو",
      "میلگرد تقویت جان/اتصال طبق نقشه"
    ],
    "materials": [
      "تیرچه فولادی/ورق",
      "بلوک یا قالب",
      "برشگیر",
      "اسپیسر",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن رویه و جان",
      "نشیمن و اتصال تیرچه",
      "وزن قطعات فولادی با جرم واحد محصول",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "وتر تحتانی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "وتر فوقانی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "عضو زیگزاگ",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "مش حرارتی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "آرماتور منفی/تقویتی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور لبه و بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد تقویت جان/اتصال طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تیرچه فولادی/ورق",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "بلوک یا قالب",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "برشگیر",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن رویه و جان",
        "group": "مصرفی",
        "method": "profile",
        "source": "site"
      },
      {
        "label": "نشیمن و اتصال تیرچه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "وزن قطعات فولادی با جرم واحد محصول",
        "group": "مصرفی",
        "method": "lengthMass",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "metalDeck",
    "label": "عرشه فولادی",
    "geometry": "profile",
    "bars": [
      "مش حرارتی",
      "آرماتور منفی",
      "آرماتور لبه و بازشو",
      "آرماتور تقویتی",
      "آرماتور اطراف گل‌میخ/تکیه‌گاه طبق نقشه"
    ],
    "materials": [
      "ورق عرشه (با همپوشانی مصوب)",
      "گل‌میخ",
      "فلاشینگ",
      "پیچ/اتصال",
      "اسپیسر",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن رویه و شیار عرشه",
      "تعداد ورق بر اساس عرض مفید",
      "قالب یا فلاشینگ لبه",
      "اتصالات جانبی ورق",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "مش حرارتی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "آرماتور منفی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور لبه و بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور تقویتی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور اطراف گل‌میخ/تکیه‌گاه طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "ورق عرشه (با همپوشانی مصوب)",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "گل‌میخ",
        "group": "مصرفی",
        "method": "lineCount",
        "source": "site"
      },
      {
        "label": "فلاشینگ",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "پیچ/اتصال",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن رویه و شیار عرشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m³"
      },
      {
        "label": "تعداد ورق بر اساس عرض مفید",
        "group": "مصرفی",
        "method": "sheetCount",
        "source": "site"
      },
      {
        "label": "قالب یا فلاشینگ لبه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "اتصالات جانبی ورق",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "waffle",
    "label": "وافل دوطرفه",
    "geometry": "ribbed",
    "bars": [
      "میلگرد پایین X",
      "میلگرد پایین Y",
      "میلگرد بالا X",
      "میلگرد بالا Y",
      "سنجاقی/خاموت تیرچه‌ها",
      "منفی تکیه‌گاه",
      "تقویت ناحیه توپر",
      "آرماتور برش پانچ (طبق نقشه)",
      "آرماتور لبه و بازشو",
      "خرک",
      "آرماتور تیر مخفی/کلاف",
      "آرماتور ستون و سرستون طبق نقشه"
    ],
    "materials": [
      "قالب وافل",
      "اسپیسر",
      "قالب لبه",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن رویه و تیرچه X/Y",
      "قالب ناحیه توپر",
      "پایه و متعلقات قالب طبق سیستم",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "میلگرد پایین X",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد پایین Y",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد بالا X",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد بالا Y",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "سنجاقی/خاموت تیرچه‌ها",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "منفی تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت ناحیه توپر",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور برش پانچ (طبق نقشه)",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور لبه و بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور تیر مخفی/کلاف",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور ستون و سرستون طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "قالب وافل",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب لبه",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن رویه و تیرچه X/Y",
        "group": "مصرفی",
        "method": "ribbed",
        "source": "site"
      },
      {
        "label": "قالب ناحیه توپر",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "پایه و متعلقات قالب طبق سیستم",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "cobiax",
    "label": "کوبیاکس",
    "geometry": "voided",
    "bars": [
      "مش پایین X",
      "مش پایین Y",
      "مش بالا X",
      "مش بالا Y",
      "تقویت ناحیه توپر",
      "سنجاقی/برشگیر",
      "آرماتور پانچ",
      "آرماتور لبه و بازشو",
      "خرک",
      "آرماتور نگهدارنده قفس طبق نقشه"
    ],
    "materials": [
      "ماژول حفره‌ساز",
      "قفس/نگهدارنده",
      "مهار شناوری",
      "اسپیسر",
      "قالب",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص دال",
      "حفره‌ساز با نوع و حجم واقعی",
      "قالب کف و لبه",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "مش پایین X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش پایین Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "تقویت ناحیه توپر",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "سنجاقی/برشگیر",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "آرماتور پانچ",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور لبه و بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور نگهدارنده قفس طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "ماژول حفره‌ساز",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "قفس/نگهدارنده",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "مهار شناوری",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص دال",
        "group": "مصرفی",
        "method": "voided",
        "source": "site"
      },
      {
        "label": "حفره‌ساز با نوع و حجم واقعی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "قالب کف و لبه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "solid1",
    "label": "دال توپر یک‌طرفه",
    "geometry": "prism",
    "bars": [
      "اصلی پایین",
      "توزیعی پایین",
      "مش حرارتی بالا",
      "منفی تکیه‌گاه",
      "تقویت کنسول",
      "آرماتور لبه و بازشو",
      "خرک",
      "میلگرد جمع‌کننده و اتصال طبق نقشه"
    ],
    "materials": [
      "اسپیسر",
      "قالب کف و لبه",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص دال",
      "قالب دور بازشو",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "اصلی پایین",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "توزیعی پایین",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش حرارتی بالا",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "منفی تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت کنسول",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور لبه و بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد جمع‌کننده و اتصال طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب کف و لبه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص دال",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "solid2",
    "label": "دال توپر دوطرفه",
    "geometry": "prism",
    "bars": [
      "مش پایین X",
      "مش پایین Y",
      "مش بالا X",
      "مش بالا Y",
      "نوار ستونی",
      "نوار میانی",
      "تقویت پانچ/سرستون",
      "آرماتور گوشه و لبه",
      "آرماتور بازشو",
      "خرک",
      "میلگرد اتصال سرستون و کلاف طبق نقشه"
    ],
    "materials": [
      "اسپیسر",
      "قالب کف و لبه",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص دال",
      "قالب دور بازشو",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "مش پایین X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش پایین Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "نوار ستونی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "نوار میانی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت پانچ/سرستون",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور گوشه و لبه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد اتصال سرستون و کلاف طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب کف و لبه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص دال",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "joistClay",
    "label": "تیرچه بلوک سفالی",
    "geometry": "ribbed",
    "bars": [
      "میلگرد پایین",
      "میلگرد بالا",
      "خاموت/زیگزاگ",
      "منفی تکیه‌گاه",
      "مش حرارتی",
      "کلاف عرضی",
      "آرماتور بازشو",
      "میلگرد مهار در تکیه‌گاه"
    ],
    "materials": [
      "بلوک سفالی",
      "تیرچه",
      "اسپیسر",
      "قالب لبه",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن رویه و جان تیرچه",
      "قالب نواحی توپر",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "میلگرد پایین",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد بالا",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خاموت/زیگزاگ",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "منفی تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "مش حرارتی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "کلاف عرضی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "آرماتور بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد مهار در تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "بلوک سفالی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "تیرچه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب لبه",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن رویه و جان تیرچه",
        "group": "مصرفی",
        "method": "ribbed",
        "source": "site"
      },
      {
        "label": "قالب نواحی توپر",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "roofix",
    "label": "روفیکس",
    "geometry": "profile",
    "bars": [
      "آرماتور اصلی",
      "توزیعی/حرارتی",
      "منفی تکیه‌گاه",
      "تقویتی لبه و بازشو",
      "میلگرد تکیه‌گاه و اتصال"
    ],
    "materials": [
      "قالب ماندگار روفیکس",
      "همپوشانی/اتصالات",
      "اسپیسر",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "تعداد ورق روفیکس بر اساس عرض مفید",
      "وزن قالب ماندگار با جرم واحد محصول",
      "بتن خالص",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "آرماتور اصلی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "توزیعی/حرارتی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "منفی تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویتی لبه و بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد تکیه‌گاه و اتصال",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "قالب ماندگار روفیکس",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "همپوشانی/اتصالات",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "تعداد ورق روفیکس بر اساس عرض مفید",
        "group": "مصرفی",
        "method": "sheetCount",
        "source": "site"
      },
      {
        "label": "وزن قالب ماندگار با جرم واحد محصول",
        "group": "مصرفی",
        "method": "areaMass",
        "source": "site"
      },
      {
        "label": "بتن خالص",
        "group": "مصرفی",
        "method": "profile",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "hollowCore",
    "label": "هالوکور",
    "geometry": "profile",
    "bars": [
      "استرند کارخانه‌ای",
      "مش رویه",
      "آرماتور درز و اتصال",
      "آرماتور لبه و بازشو",
      "آرماتور اتصال دیافراگم و کلاف طبق نقشه"
    ],
    "materials": [
      "پانل پیش‌ساخته",
      "گروت درز",
      "بتن رویه",
      "پرکننده انتهای حفره",
      "اسپیسر",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "تعداد پانل با عرض مفید",
      "بتن کارخانه‌ای پانل",
      "گروت درز طولی",
      "قالب دور بازشو و لبه",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "استرند کارخانه‌ای",
        "group": "میلگرد",
        "method": "bar",
        "source": "factory"
      },
      {
        "label": "مش رویه",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "آرماتور درز و اتصال",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور لبه و بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور اتصال دیافراگم و کلاف طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "پانل پیش‌ساخته",
        "group": "مصرفی",
        "method": "manual",
        "source": "factory",
        "unit": "عدد"
      },
      {
        "label": "گروت درز",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m³"
      },
      {
        "label": "بتن رویه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m³"
      },
      {
        "label": "پرکننده انتهای حفره",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "تعداد پانل با عرض مفید",
        "group": "مصرفی",
        "method": "sheetCount",
        "source": "site"
      },
      {
        "label": "بتن کارخانه‌ای پانل",
        "group": "مصرفی",
        "method": "manual",
        "source": "factory",
        "unit": "m³"
      },
      {
        "label": "گروت درز طولی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m³"
      },
      {
        "label": "قالب دور بازشو و لبه",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "waffleOne",
    "label": "وافل یک‌طرفه",
    "geometry": "ribbed",
    "bars": [
      "میلگرد پایین تیرچه",
      "میلگرد بالای تیرچه",
      "توزیعی پایین",
      "مش بالا",
      "سنجاقی تیرچه",
      "منفی تکیه‌گاه",
      "تقویت کلاف عرضی",
      "آرماتور ناحیه توپر و بازشو",
      "خرک",
      "میلگرد تیر مخفی/کلاف"
    ],
    "materials": [
      "قالب وافل",
      "اسپیسر",
      "قالب لبه",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن رویه و تیرچه",
      "قالب ناحیه توپر",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "میلگرد پایین تیرچه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد بالای تیرچه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "توزیعی پایین",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "سنجاقی تیرچه",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "منفی تکیه‌گاه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت کلاف عرضی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "آرماتور ناحیه توپر و بازشو",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد تیر مخفی/کلاف",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "قالب وافل",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب لبه",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن رویه و تیرچه",
        "group": "مصرفی",
        "method": "ribbed",
        "source": "site"
      },
      {
        "label": "قالب ناحیه توپر",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "foundIsolated",
    "label": "فونداسیون منفرد",
    "geometry": "prism",
    "bars": [
      "مش پایین X",
      "مش پایین Y",
      "مش بالا X",
      "مش بالا Y",
      "ریشه ستون",
      "مهاری/خم",
      "تقویت موضعی",
      "خاموت ریشه",
      "خرک",
      "میلگرد انتقال نیرو به پدستال"
    ],
    "materials": [
      "بتن مگر",
      "اسپیسر کف و کناره",
      "قالب جانبی",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص پی",
      "قالب پدستال طبق نقشه",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "مش پایین X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش پایین Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "ریشه ستون",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "مهاری/خم",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت موضعی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خاموت ریشه",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد انتقال نیرو به پدستال",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "بتن مگر",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "اسپیسر کف و کناره",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب جانبی",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص پی",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "قالب پدستال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "foundStrip",
    "label": "فونداسیون نواری",
    "geometry": "prism",
    "bars": [
      "طولی پایین",
      "طولی بالا",
      "عرضی",
      "خاموت",
      "ریشه دیوار/ستون",
      "اتصال L/T و تقاطع",
      "تقویت موضعی",
      "خرک",
      "میلگرد گوشه و اتصال متقاطع",
      "میلگرد انتظار موضعی"
    ],
    "materials": [
      "بتن مگر",
      "اسپیسر کف و جانبی",
      "قالب جانبی",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص نواری با کسر اشتراک",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "طولی پایین",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "طولی بالا",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "عرضی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "خاموت",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "ریشه دیوار/ستون",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "اتصال L/T و تقاطع",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت موضعی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد گوشه و اتصال متقاطع",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد انتظار موضعی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "بتن مگر",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "اسپیسر کف و جانبی",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب جانبی",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص نواری با کسر اشتراک",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "foundCombined",
    "label": "فونداسیون مرکب",
    "geometry": "profile",
    "bars": [
      "مش پایین X",
      "مش پایین Y",
      "مش بالا X",
      "مش بالا Y",
      "ریشه ستون‌ها",
      "تقویت بین ستون‌ها",
      "آرماتور برش/پانچ طبق نقشه",
      "خرک",
      "میلگرد توزیعی/مهاری بین ستون‌ها"
    ],
    "materials": [
      "بتن مگر",
      "اسپیسر",
      "قالب جانبی",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص پی مرکب",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "مش پایین X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش پایین Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "ریشه ستون‌ها",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت بین ستون‌ها",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور برش/پانچ طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد توزیعی/مهاری بین ستون‌ها",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "بتن مگر",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب جانبی",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص پی مرکب",
        "group": "مصرفی",
        "method": "profile",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "foundRaft",
    "label": "رادیه",
    "geometry": "prism",
    "bars": [
      "مش پایین X",
      "مش پایین Y",
      "مش بالا X",
      "مش بالا Y",
      "نوار ستونی",
      "تقویت برش/پانچ",
      "ریشه دیوار/ستون",
      "آرماتور لبه و تغییر ضخامت",
      "خرک",
      "آرماتور چاله آسانسور/گودال طبق نقشه",
      "میلگرد انتظار دیوار"
    ],
    "materials": [
      "بتن مگر",
      "اسپیسر سنگین",
      "کوپلر طبق نقشه",
      "قالب جانبی",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص رادیه",
      "قالب سطوح تغییر تراز",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "مش پایین X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش پایین Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "نوار ستونی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت برش/پانچ",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "ریشه دیوار/ستون",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور لبه و تغییر ضخامت",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور چاله آسانسور/گودال طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد انتظار دیوار",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "بتن مگر",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "اسپیسر سنگین",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "کوپلر طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "قالب جانبی",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص رادیه",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "قالب سطوح تغییر تراز",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "foundRaftBeam",
    "label": "رادیه با تیر نواری",
    "geometry": "ribbed",
    "bars": [
      "مش پایین X",
      "مش پایین Y",
      "مش بالا X",
      "مش بالا Y",
      "طولی تیر X بالا",
      "طولی تیر X پایین",
      "طولی تیر Y بالا",
      "طولی تیر Y پایین",
      "خاموت X",
      "خاموت Y",
      "سنجاقی و تقویت تقاطع",
      "ریشه ستون",
      "خرک",
      "تقویت مهاری تیرها و اتصال به دال",
      "آرماتور برش/پانچ طبق نقشه"
    ],
    "materials": [
      "بتن مگر",
      "اسپیسر",
      "کوپلر طبق نقشه",
      "قالب جانبی",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص دال و تیرهای متقاطع",
      "قالب جان تیر و تغییر تراز",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "مش پایین X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش پایین Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "طولی تیر X بالا",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "طولی تیر X پایین",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "طولی تیر Y بالا",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "طولی تیر Y پایین",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خاموت X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "خاموت Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "سنجاقی و تقویت تقاطع",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "ریشه ستون",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت مهاری تیرها و اتصال به دال",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "آرماتور برش/پانچ طبق نقشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "بتن مگر",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "کوپلر طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "قالب جانبی",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص دال و تیرهای متقاطع",
        "group": "مصرفی",
        "method": "ribbed",
        "source": "site"
      },
      {
        "label": "قالب جان تیر و تغییر تراز",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "foundPileCap",
    "label": "کلاهک شمع",
    "geometry": "prism",
    "bars": [
      "مش پایین X",
      "مش پایین Y",
      "مش بالا X",
      "مش بالا Y",
      "ریشه ستون",
      "میلگرد طولی قفس شمع",
      "خاموت/مارپیچ شمع",
      "حلقه سخت‌کننده قفس",
      "مهار شمع به کلاهک",
      "خرک",
      "مارپیچ قفس شمع",
      "خاموت مجزای قفس شمع",
      "میلگرد انتظار شمع"
    ],
    "materials": [
      "بتن شمع",
      "بتن مگر",
      "سنترالایزر",
      "اسپیسر",
      "قالب",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص کلاهک",
      "بتن شمع بر اساس قطر و طول",
      "قالب کلاهک",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "مش پایین X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش پایین Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا X",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مش بالا Y",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "ریشه ستون",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد طولی قفس شمع",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خاموت/مارپیچ شمع",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "حلقه سخت‌کننده قفس",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "مهار شمع به کلاهک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خرک",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "مارپیچ قفس شمع",
        "group": "میلگرد",
        "method": "spiral",
        "source": "site"
      },
      {
        "label": "خاموت مجزای قفس شمع",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "میلگرد انتظار شمع",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "بتن شمع",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m³"
      },
      {
        "label": "بتن مگر",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "سنترالایزر",
        "group": "مصرفی",
        "method": "lineCount",
        "source": "site"
      },
      {
        "label": "اسپیسر",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص کلاهک",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "بتن شمع بر اساس قطر و طول",
        "group": "مصرفی",
        "method": "cylinder",
        "source": "site"
      },
      {
        "label": "قالب کلاهک",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "m²"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  },
  {
    "id": "foundTie",
    "label": "شناژ / کلاف رابط",
    "geometry": "prism",
    "bars": [
      "طولی بالا",
      "طولی پایین",
      "خاموت",
      "سنجاقی",
      "مهاری در اتصال و گوشه",
      "تقویت موضعی",
      "میلگرد عرضی/تقویت تکیه‌گاه"
    ],
    "materials": [
      "بتن مگر",
      "اسپیسر کناری",
      "قالب جانبی",
      "سیم آرماتوربندی",
      "کوپلر در صورت تصریح نقشه",
      "بتن خالص شناژ با کسر اشتراک",
      "قالب دور بازشو (در صورت وجود)",
      "سطح نمایان / سطح کاری واقعی",
      "متعلقات و قطعات اتصال طبق نقشه"
    ],
    "items": [
      {
        "label": "طولی بالا",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "طولی پایین",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "خاموت",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "سنجاقی",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "مهاری در اتصال و گوشه",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "تقویت موضعی",
        "group": "میلگرد",
        "method": "bar",
        "source": "site"
      },
      {
        "label": "میلگرد عرضی/تقویت تکیه‌گاه",
        "group": "میلگرد",
        "method": "spacedBar",
        "source": "site"
      },
      {
        "label": "بتن مگر",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "اسپیسر کناری",
        "group": "مصرفی",
        "method": "gridCount",
        "source": "site"
      },
      {
        "label": "قالب جانبی",
        "group": "مصرفی",
        "method": "perimeterArea",
        "source": "site"
      },
      {
        "label": "سیم آرماتوربندی",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "kg"
      },
      {
        "label": "کوپلر در صورت تصریح نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      },
      {
        "label": "بتن خالص شناژ با کسر اشتراک",
        "group": "مصرفی",
        "method": "prism",
        "source": "site"
      },
      {
        "label": "قالب دور بازشو (در صورت وجود)",
        "group": "مصرفی",
        "method": "reveal",
        "source": "site"
      },
      {
        "label": "سطح نمایان / سطح کاری واقعی",
        "group": "مصرفی",
        "method": "face",
        "source": "site"
      },
      {
        "label": "متعلقات و قطعات اتصال طبق نقشه",
        "group": "مصرفی",
        "method": "manual",
        "source": "site",
        "unit": "عدد"
      }
    ]
  }
];
