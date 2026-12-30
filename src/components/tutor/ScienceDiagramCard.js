import React, { useState } from 'react';
import { Modal, Platform, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';

function getColors(boardTheme = 'dark') {
  if (boardTheme === 'white') {
    return {
      bg: '#FFFFFF',
      surface: '#F8FAFC',
      grid: '#E2E8F0',
      border: '#CBD5E1',
      ink: '#0F172A',
      muted: '#475569',
      purple: '#6D28D9',
      blue: '#0284C7',
      cyan: '#0891B2',
      emerald: '#059669',
      orange: '#EA580C',
      rose: '#E11D48',
      amber: '#D97706',
    };
  }
  return {
    bg: '#0B1020',
    surface: '#131B33',
    grid: 'rgba(148, 163, 184, 0.16)',
    border: 'rgba(148, 163, 184, 0.28)',
    ink: '#F8FAFC',
    muted: '#94A3B8',
    purple: '#A78BFA',
    blue: '#38BDF8',
    cyan: '#22D3EE',
    emerald: '#34D399',
    orange: '#FB923C',
    rose: '#FB7185',
    amber: '#FBBF24',
  };
}

const DIAGRAM_TITLES = {
  water_molecule_h2o: 'رسم علمي: قطبية جزيء الماء (104.5°)، الروابط الهيدروجينية، وتفكك NaCl',
  water_density_curve: 'منحنيا شذوذ كثافة وحجم الماء عند 4°C وتدريج جهاز الهيدرومتر',
  heating_curve_q: 'منحنى تسخين الماء (الحرارة الكامنة عند 100°C) وعلاقة الكتلة بالحجم',
  colligative_properties_map: 'مخطط الخواص الجمعية الأربع للمحاليل مع زيادة عدد مولات الأيونات',
  cells_and_tissues: 'مقارنة تركيب الخلية البكتيرية والنباتية والحيوانية وتكيفات الطفو والأسموزية',
  solubility_gas_curve: 'منحنى ذوبانية O₂ و CO₂ مع الحرارة ونسبتهما في الهواء مقابل الماء',
  enzyme_ph_light: 'منحنى نشاط الإنزيم مع pH، غليان الماء مع الارتفاع، ونفاذ ألوان الطيف',
  atmosphere_temp_profile: 'منحنى تغير درجة الحرارة عبر طبقات الغلاف الجوي حتى 110 كم والأكسوسفير',
  ozone_uv_diagram: 'آلية تكوين الأوزون على خطوتين وحجب نطاقات الأشعة فوق البنفسجية (UV)',
  temp_scales_barometer: 'مقارنة مقاييس الحرارة الثلاثة (°C / K / °F) ومبدأ البارومتر الزئبقي',
  plant_tissues_greenhouse: 'الأنسجة النباتية الثلاثة، آلية الاحتباس الحراري، وضغط الدم الطبيعي',
};

function renderSvgBody(diagramId, c) {
  switch (diagramId) {
    case 'water_molecule_h2o':
      return (
        <svg viewBox="0 0 680 215" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {/* Panel 1: H2O Polarity */}
          <rect x="8" y="8" width="210" height="198" rx="14" fill={c.bg} stroke={c.border} />
          <text x="113" y="28" textAnchor="middle" fill={c.blue} fontSize="13" fontWeight="800">قطبية جزيء H₂O</text>
          <line x1="113" y1="88" x2="68" y2="145" stroke={c.ink} strokeWidth="4" strokeLinecap="round" />
          <line x1="113" y1="88" x2="158" y2="145" stroke={c.ink} strokeWidth="4" strokeLinecap="round" />
          <path d="M88 120 Q113 135 138 120" fill="none" stroke={c.orange} strokeWidth="2.4" />
          <text x="113" y="148" textAnchor="middle" fill={c.orange} fontSize="12" fontWeight="900">104.5°</text>
          <circle cx="113" cy="84" r="26" fill={c.rose} />
          <text x="113" y="89" textAnchor="middle" fill="#FFFFFF" fontSize="15" fontWeight="900">O</text>
          <text x="148" y="65" textAnchor="middle" fill={c.rose} fontSize="13" fontWeight="900">δ⁻</text>
          <circle cx="65" cy="148" r="17" fill={c.blue} />
          <text x="65" y="153" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="900">H</text>
          <text x="41" y="176" textAnchor="middle" fill={c.blue} fontSize="12" fontWeight="900">δ⁺</text>
          <circle cx="161" cy="148" r="17" fill={c.blue} />
          <text x="161" y="153" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="900">H</text>
          <text x="185" y="176" textAnchor="middle" fill={c.blue} fontSize="12" fontWeight="900">δ⁺</text>
          <text x="113" y="194" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="700">رابطة تساهمية قطبية داخل الجزيء</text>

          {/* Panel 2: Hydrogen Bond */}
          <rect x="234" y="8" width="212" height="198" rx="14" fill={c.bg} stroke={c.border} />
          <text x="340" y="28" textAnchor="middle" fill={c.purple} fontSize="13" fontWeight="800">الرابطة الهيدروجينية</text>
          <circle cx="290" cy="86" r="18" fill={c.rose} />
          <text x="290" y="91" textAnchor="middle" fill="#FFF" fontSize="12" fontWeight="900">O</text>
          <line x1="274" y1="98" x2="262" y2="128" stroke={c.ink} strokeWidth="2.5" />
          <circle cx="260" cy="130" r="11" fill={c.blue} />
          <text x="260" y="134" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="900">H</text>
          <line x1="306" y1="96" x2="322" y2="122" stroke={c.ink} strokeWidth="2.5" />
          <circle cx="326" cy="126" r="11" fill={c.blue} />
          <text x="326" y="130" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="900">H</text>
          {/* Dashed H-bond */}
          <line x1="337" y1="126" x2="375" y2="126" stroke={c.emerald} strokeWidth="3.2" strokeDasharray="5 4" />
          <text x="356" y="114" textAnchor="middle" fill={c.emerald} fontSize="10" fontWeight="900">H-bond</text>
          <circle cx="394" cy="126" r="18" fill={c.rose} />
          <text x="394" y="131" textAnchor="middle" fill="#FFF" fontSize="12" fontWeight="900">O</text>
          <line x1="406" y1="140" x2="418" y2="162" stroke={c.ink} strokeWidth="2.5" />
          <circle cx="422" cy="166" r="10" fill={c.blue} />
          <text x="422" y="170" textAnchor="middle" fill="#FFF" fontSize="9.5" fontWeight="900">H</text>
          <line x1="406" y1="112" x2="418" y2="90" stroke={c.ink} strokeWidth="2.5" />
          <circle cx="422" cy="86" r="10" fill={c.blue} />
          <text x="422" y="90" textAnchor="middle" fill="#FFF" fontSize="9.5" fontWeight="900">H</text>
          <text x="340" y="194" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="700">بين الجزيئات • ترفع الغليان لـ 100°C</text>

          {/* Panel 3: NaCl Hydration */}
          <rect x="462" y="8" width="210" height="198" rx="14" fill={c.bg} stroke={c.border} />
          <text x="567" y="28" textAnchor="middle" fill={c.emerald} fontSize="13" fontWeight="800">تفكك وإحاطة NaCl</text>
          <circle cx="520" cy="112" r="20" fill={c.purple} />
          <text x="520" y="117" textAnchor="middle" fill="#FFF" fontSize="12" fontWeight="900">Na⁺</text>
          <circle cx="520" cy="70" r="8" fill={c.rose} />
          <circle cx="482" cy="112" r="8" fill={c.rose} />
          <circle cx="520" cy="154" r="8" fill={c.rose} />
          <text x="520" y="177" textAnchor="middle" fill={c.rose} fontSize="10" fontWeight="800">يجذب O (δ⁻)</text>
          <circle cx="614" cy="112" r="20" fill={c.emerald} />
          <text x="614" y="117" textAnchor="middle" fill="#FFF" fontSize="12" fontWeight="900">Cl⁻</text>
          <circle cx="614" cy="70" r="8" fill={c.blue} />
          <circle cx="652" cy="112" r="8" fill={c.blue} />
          <circle cx="614" cy="154" r="8" fill={c.blue} />
          <text x="614" y="177" textAnchor="middle" fill={c.blue} fontSize="10" fontWeight="800">يجذب H (δ⁺)</text>
          <text x="567" y="195" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="700">إذابة دون تفاعل كيميائي (متعادل)</text>
        </svg>
      );

    case 'water_density_curve':
      return (
        <svg viewBox="0 0 680 220" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {/* Density vs T curve */}
          <rect x="8" y="8" width="248" height="204" rx="14" fill={c.bg} stroke={c.border} />
          <text x="132" y="28" textAnchor="middle" fill={c.cyan} fontSize="13" fontWeight="800">منحنى الكثافة ρ مع الحرارة (°C)</text>
          <line x1="42" y1="176" x2="238" y2="176" stroke={c.muted} strokeWidth="2" />
          <line x1="42" y1="44" x2="42" y2="176" stroke={c.muted} strokeWidth="2" />
          <path d="M58 135 Q98 46 112 58 Q152 98 228 156" fill="none" stroke={c.cyan} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="106" y1="56" x2="106" y2="176" stroke={c.orange} strokeWidth="1.6" strokeDasharray="4 4" />
          <circle cx="106" cy="56" r="5.5" fill={c.orange} />
          <text x="106" y="194" textAnchor="middle" fill={c.orange} fontSize="12" fontWeight="900">4°C</text>
          <text x="58" y="194" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="700">0°C</text>
          <text x="224" y="194" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="700">10°C</text>
          <text x="155" y="60" textAnchor="middle" fill={c.emerald} fontSize="11" fontWeight="800">قمة 1000 kg/m³</text>
          <text x="26" y="110" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="800">ρ</text>

          {/* Volume vs T curve */}
          <rect x="270" y="8" width="232" height="204" rx="14" fill={c.bg} stroke={c.border} />
          <text x="386" y="28" textAnchor="middle" fill={c.purple} fontSize="13" fontWeight="800">منحنى الحجم V مع الحرارة (°C)</text>
          <line x1="302" y1="176" x2="484" y2="176" stroke={c.muted} strokeWidth="2" />
          <line x1="302" y1="44" x2="302" y2="176" stroke={c.muted} strokeWidth="2" />
          <path d="M316 86 Q356 168 370 156 Q410 120 474 66" fill="none" stroke={c.purple} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="362" y1="158" x2="362" y2="176" stroke={c.orange} strokeWidth="1.6" strokeDasharray="4 4" />
          <circle cx="362" cy="158" r="5.5" fill={c.orange} />
          <text x="362" y="194" textAnchor="middle" fill={c.orange} fontSize="12" fontWeight="900">4°C</text>
          <text x="316" y="194" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="700">0°C</text>
          <text x="415" y="152" textAnchor="middle" fill={c.emerald} fontSize="11" fontWeight="800">أقل حجم</text>
          <text x="288" y="110" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="800">V</text>

          {/* Hydrometer diagram */}
          <rect x="516" y="8" width="156" height="204" rx="14" fill={c.bg} stroke={c.border} />
          <text x="594" y="28" textAnchor="middle" fill={c.emerald} fontSize="12.5" fontWeight="800">تدريج الهيدرومتر</text>
          <rect x="585" y="42" width="18" height="86" rx="4" fill={c.surface} stroke={c.cyan} strokeWidth="2" />
          <line x1="585" y1="58" x2="597" y2="58" stroke={c.blue} strokeWidth="2" />
          <line x1="585" y1="78" x2="597" y2="78" stroke={c.blue} strokeWidth="2" />
          <line x1="585" y1="98" x2="597" y2="98" stroke={c.orange} strokeWidth="2" />
          <line x1="585" y1="114" x2="597" y2="114" stroke={c.orange} strokeWidth="2" />
          <ellipse cx="594" cy="148" rx="20" ry="22" fill={c.surface} stroke={c.cyan} strokeWidth="2" />
          <circle cx="594" cy="166" r="10" fill={c.muted} />
          <text x="548" y="62" textAnchor="middle" fill={c.blue} fontSize="10" fontWeight="800">أقل ρ</text>
          <text x="548" y="118" textAnchor="middle" fill={c.orange} fontSize="10" fontWeight="800">أكبر ρ</text>
          <text x="594" y="194" textAnchor="middle" fill={c.muted} fontSize="10.5" fontWeight="700">زئبق/رصاص للاتزان</text>
        </svg>
      );

    case 'heating_curve_q':
      return (
        <svg viewBox="0 0 680 215" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {/* Heating Curve */}
          <rect x="8" y="8" width="415" height="198" rx="14" fill={c.bg} stroke={c.border} />
          <text x="215" y="28" textAnchor="middle" fill={c.orange} fontSize="13" fontWeight="800">منحنى تسخين الماء والحرارة الكامنة للتصعيد</text>
          <line x1="50" y1="172" x2="404" y2="172" stroke={c.muted} strokeWidth="2" />
          <line x1="50" y1="42" x2="50" y2="172" stroke={c.muted} strokeWidth="2" />
          {/* curve path: ice -> 0 plateau -> liquid -> 100 plateau -> steam */}
          <polyline
            points="58,162 96,136 146,136 226,70 330,70 386,44"
            fill="none"
            stroke={c.orange}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <line x1="50" y1="136" x2="146" y2="136" stroke={c.blue} strokeWidth="1.2" strokeDasharray="3 3" />
          <line x1="50" y1="70" x2="330" y2="70" stroke={c.rose} strokeWidth="1.2" strokeDasharray="3 3" />
          <text x="32" y="140" textAnchor="middle" fill={c.blue} fontSize="11" fontWeight="800">0°C</text>
          <text x="29" y="74" textAnchor="middle" fill={c.rose} fontSize="11" fontWeight="800">100°</text>
          <text x="121" y="152" textAnchor="middle" fill={c.blue} fontSize="10.5" fontWeight="800">انصهار</text>
          <text x="190" y="114" textAnchor="middle" fill={c.cyan} fontSize="11" fontWeight="800">ماء سائل</text>
          <text x="278" y="61" textAnchor="middle" fill={c.rose} fontSize="11" fontWeight="900">ثبات عند 100°C (كامنة للتصعيد)</text>
          <text x="372" y="62" textAnchor="middle" fill={c.orange} fontSize="10.5" fontWeight="800">بخار</text>
          <text x="225" y="193" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="700">كمية الحرارة المضافة (Q) أو الزمن</text>

          {/* Q vs dT linear graph */}
          <rect x="438" y="8" width="234" height="198" rx="14" fill={c.bg} stroke={c.border} />
          <text x="555" y="28" textAnchor="middle" fill={c.emerald} fontSize="13" fontWeight="800">علاقة Q = m · c · Δt</text>
          <line x1="474" y1="168" x2="646" y2="168" stroke={c.muted} strokeWidth="2" />
          <line x1="474" y1="48" x2="474" y2="168" stroke={c.muted} strokeWidth="2" />
          <line x1="474" y1="168" x2="628" y2="62" stroke={c.emerald} strokeWidth="3.5" strokeLinecap="round" />
          <text x="562" y="88" textAnchor="middle" fill={c.emerald} fontSize="11" fontWeight="800">الميل = m · c</text>
          <line x1="474" y1="168" x2="634" y2="112" stroke={c.purple} strokeWidth="2.8" strokeDasharray="5 4" />
          <text x="596" y="138" textAnchor="middle" fill={c.purple} fontSize="10.5" fontWeight="800">c أقل (يسخن أسرع)</text>
          <text x="558" y="192" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="700">فرق درجات الحرارة Δt</text>
        </svg>
      );

    case 'colligative_properties_map':
      return (
        <svg viewBox="0 0 680 190" style={{ width: '100%', height: 'auto', display: 'block' }}>
          <rect x="6" y="6" width="668" height="178" rx="14" fill={c.bg} stroke={c.border} />
          {/* Center pill */}
          <rect x="242" y="64" width="196" height="62" rx="14" fill={c.purple} />
          <text x="340" y="90" textAnchor="middle" fill="#FFFFFF" fontSize="13.5" fontWeight="900">زيادة عدد مولات الأيونات</text>
          <text x="340" y="110" textAnchor="middle" fill="#EDE9FE" fontSize="11.5" fontWeight="700">AlCl₃ (4) &gt; CaCl₂ (3) &gt; NaCl (2) &gt; جلوكوز (1)</text>
          {/* 4 Corners */}
          <rect x="24" y="20" width="184" height="58" rx="12" fill={c.surface} stroke={c.emerald} strokeWidth="2" />
          <text x="116" y="45" textAnchor="middle" fill={c.emerald} fontSize="13" fontWeight="900">↑ درجة الغليان</text>
          <text x="116" y="65" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="700">ترتفع فوق 100°C</text>

          <rect x="472" y="20" width="184" height="58" rx="12" fill={c.surface} stroke={c.blue} strokeWidth="2" />
          <text x="564" y="45" textAnchor="middle" fill={c.blue} fontSize="13" fontWeight="900">↓ الضغط البخاري</text>
          <text x="564" y="65" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="700">ينخفض عن الماء النقي</text>

          <rect x="24" y="112" width="184" height="58" rx="12" fill={c.surface} stroke={c.orange} strokeWidth="2" />
          <text x="116" y="137" textAnchor="middle" fill={c.orange} fontSize="13" fontWeight="900">↑ الضغط الأسموزي</text>
          <text x="116" y="157" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="700">يسحب الماء بقوة أكبر</text>

          <rect x="472" y="112" width="184" height="58" rx="12" fill={c.surface} stroke={c.rose} strokeWidth="2" />
          <text x="564" y="137" textAnchor="middle" fill={c.rose} fontSize="13" fontWeight="900">↓ درجة التجمد</text>
          <text x="564" y="157" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="700">تنخفض تحت 0°C (أكثر سالبية)</text>

          <line x1="208" y1="50" x2="242" y2="82" stroke={c.emerald} strokeWidth="2.5" />
          <line x1="472" y1="50" x2="438" y2="82" stroke={c.blue} strokeWidth="2.5" />
          <line x1="208" y1="140" x2="242" y2="108" stroke={c.orange} strokeWidth="2.5" />
          <line x1="472" y1="140" x2="438" y2="108" stroke={c.rose} strokeWidth="2.5" />
        </svg>
      );

    case 'cells_and_tissues':
      return (
        <svg viewBox="0 0 680 205" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {/* Prokaryote (Bacteria) */}
          <rect x="8" y="8" width="210" height="188" rx="14" fill={c.bg} stroke={c.orange} strokeWidth="1.8" />
          <text x="113" y="30" textAnchor="middle" fill={c.orange} fontSize="13" fontWeight="900">خلية بكتيرية (بدائية النواة)</text>
          <rect x="48" y="54" width="130" height="84" rx="42" fill={c.surface} stroke={c.orange} strokeWidth="3" />
          <path d="M72 96 Q90 74 108 98 T148 92" fill="none" stroke={c.purple} strokeWidth="3" />
          <text x="113" y="160" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="700">المادة الوراثية حرة بالسيتوبلازم</text>
          <text x="113" y="178" textAnchor="middle" fill={c.muted} fontSize="10.5" fontWeight="700">جدار خلوي من الببتيدوجليكان</text>

          {/* Plant Cell */}
          <rect x="234" y="8" width="212" height="188" rx="14" fill={c.bg} stroke={c.emerald} strokeWidth="1.8" />
          <text x="340" y="30" textAnchor="middle" fill={c.emerald} fontSize="13" fontWeight="900">خلية نباتية (حقيقية النواة)</text>
          <rect x="274" y="48" width="132" height="94" rx="16" fill={c.surface} stroke={c.emerald} strokeWidth="3.5" />
          <rect x="308" y="64" width="66" height="58" rx="12" fill={c.blue} opacity="0.35" stroke={c.blue} strokeWidth="2" />
          <text x="341" y="96" textAnchor="middle" fill={c.ink} fontSize="10.5" fontWeight="800">فجوة عصارية</text>
          <circle cx="292" cy="70" r="9" fill={c.purple} />
          <circle cx="388" cy="126" r="7" fill={c.emerald} />
          <text x="340" y="160" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="700">جدار سليلوزي + بلاستيدات خضراء</text>
          <text x="340" y="178" textAnchor="middle" fill={c.muted} fontSize="10.5" fontWeight="700">فجوة مركزية واحدة كبيرة الحجم</text>

          {/* Animal Cell */}
          <rect x="462" y="8" width="210" height="188" rx="14" fill={c.bg} stroke={c.blue} strokeWidth="1.8" />
          <text x="567" y="30" textAnchor="middle" fill={c.blue} fontSize="13" fontWeight="900">خلية حيوانية (حقيقية النواة)</text>
          <ellipse cx="567" cy="96" rx="64" ry="44" fill={c.surface} stroke={c.blue} strokeWidth="2.8" />
          <circle cx="567" cy="96" r="18" fill={c.purple} />
          <text x="567" y="100" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="800">نواة</text>
          <circle cx="525" cy="82" r="6" fill={c.cyan} />
          <circle cx="606" cy="108" r="6" fill={c.cyan} />
          <text x="567" y="160" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="700">غشاء بلازمي فقط (بلا جدار)</text>
          <text x="567" y="178" textAnchor="middle" fill={c.muted} fontSize="10.5" fontWeight="700">فجوات صغيرة وكثيرة العدد</text>
        </svg>
      );

    case 'solubility_gas_curve':
      return (
        <svg viewBox="0 0 680 210" style={{ width: '100%', height: 'auto', display: 'block' }}>
          <rect x="8" y="8" width="385" height="194" rx="14" fill={c.bg} stroke={c.border} />
          <text x="200" y="28" textAnchor="middle" fill={c.cyan} fontSize="13" fontWeight="800">ذوبانية الغازات في الماء مقابل درجة الحرارة</text>
          <line x1="48" y1="168" x2="372" y2="168" stroke={c.muted} strokeWidth="2" />
          <line x1="48" y1="42" x2="48" y2="168" stroke={c.muted} strokeWidth="2" />
          {/* CO2 steeper */}
          <path d="M56 54 Q165 110 356 154" fill="none" stroke={c.orange} strokeWidth="3.2" />
          <text x="165" y="76" textAnchor="middle" fill={c.orange} fontSize="11.5" fontWeight="900">CO₂ (يتناقص بمعدل أسرع)</text>
          {/* O2 lower */}
          <path d="M56 112 Q180 142 356 162" fill="none" stroke={c.blue} strokeWidth="3.2" />
          <text x="275" y="136" textAnchor="middle" fill={c.blue} fontSize="11.5" fontWeight="900">O₂ (عكسي مع الحرارة)</text>
          <text x="210" y="188" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="700">ارتفاع درجة الحرارة ← تقل الذوبانية (0°C إلى 40°C)</text>

          {/* O2 : CO2 Ratio Comparison */}
          <rect x="408" y="8" width="264" height="194" rx="14" fill={c.bg} stroke={c.border} />
          <text x="540" y="28" textAnchor="middle" fill={c.purple} fontSize="13" fontWeight="800">نسبة O₂ : CO₂ (حقيقة امتحانية)</text>
          <rect x="426" y="48" width="228" height="60" rx="12" fill={c.surface} stroke={c.blue} strokeWidth="1.8" />
          <text x="540" y="73" textAnchor="middle" fill={c.blue} fontSize="13" fontWeight="900">في الهواء الجوي: 500 : 1</text>
          <text x="540" y="94" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="700">الأكسجين أعلى بنحو 500 مرة</text>
          <rect x="426" y="122" width="228" height="60" rx="12" fill={c.surface} stroke={c.orange} strokeWidth="1.8" />
          <text x="540" y="147" textAnchor="middle" fill={c.orange} fontSize="13" fontWeight="900">ذوبانية في الماء: 1 : 50</text>
          <text x="540" y="168" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="700">CO₂ أقل ذوبانية؟ خطأ! أعلى 50 مرة من O₂</text>
        </svg>
      );

    case 'enzyme_ph_light':
      return (
        <svg viewBox="0 0 680 210" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {/* Enzyme pH bell curve */}
          <rect x="8" y="8" width="212" height="194" rx="14" fill={c.bg} stroke={c.border} />
          <text x="114" y="28" textAnchor="middle" fill={c.emerald} fontSize="12.5" fontWeight="800">نشاط الإنزيم مع pH</text>
          <line x1="30" y1="168" x2="202" y2="168" stroke={c.muted} strokeWidth="2" />
          <line x1="30" y1="46" x2="30" y2="168" stroke={c.muted} strokeWidth="2" />
          <path d="M40 165 Q114 20 190 165" fill="none" stroke={c.emerald} strokeWidth="3.5" />
          <line x1="114" y1="74" x2="114" y2="168" stroke={c.orange} strokeWidth="1.5" strokeDasharray="4 3" />
          <text x="114" y="186" textAnchor="middle" fill={c.orange} fontSize="11" fontWeight="900">pH الأمثل</text>

          {/* Boiling vs Altitude */}
          <rect x="234" y="8" width="212" height="194" rx="14" fill={c.bg} stroke={c.border} />
          <text x="340" y="28" textAnchor="middle" fill={c.rose} fontSize="12.5" fontWeight="800">غليان الماء مع الارتفاع</text>
          <line x1="258" y1="168" x2="428" y2="168" stroke={c.muted} strokeWidth="2" />
          <line x1="258" y1="46" x2="258" y2="168" stroke={c.muted} strokeWidth="2" />
          <line x1="266" y1="62" x2="420" y2="148" stroke={c.rose} strokeWidth="3.5" />
          <text x="308" y="62" textAnchor="middle" fill={c.rose} fontSize="10.5" fontWeight="800">100°C عند البحر</text>
          <text x="342" y="186" textAnchor="middle" fill={c.muted} fontSize="10.5" fontWeight="700">الارتفاع ↑ الضغط ↓ الغليان ↓</text>

          {/* Light penetration */}
          <rect x="460" y="8" width="212" height="194" rx="14" fill={c.bg} stroke={c.border} />
          <text x="566" y="28" textAnchor="middle" fill={c.blue} fontSize="12.5" fontWeight="800">نفاذ الطيف في المحيط</text>
          <rect x="482" y="46" width="168" height="32" rx="6" fill={c.rose} opacity="0.7" />
          <text x="566" y="66" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="800">0–10m: يُمتص الأحمر و IR (&gt;50%)</text>
          <rect x="482" y="84" width="168" height="46" rx="6" fill={c.blue} opacity="0.65" />
          <text x="566" y="106" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="800">حتى 100–200m: ينفذ الأزرق</text>
          <text x="566" y="122" textAnchor="middle" fill="#E0F2FE" fontSize="10" fontWeight="700">يمتص 99% عند 100m (يبقى 1%)</text>
          <rect x="482" y="136" width="168" height="40" rx="6" fill={c.surface} stroke={c.border} />
          <text x="566" y="160" textAnchor="middle" fill={c.muted} fontSize="11" fontWeight="800">&gt;1000m: منطقة مظلمة تمامًا</text>
        </svg>
      );

    case 'atmosphere_temp_profile':
      return (
        <svg viewBox="0 0 680 230" style={{ width: '100%', height: 'auto', display: 'block' }}>
          <rect x="6" y="6" width="668" height="218" rx="14" fill={c.bg} stroke={c.border} />
          <text x="340" y="27" textAnchor="middle" fill={c.purple} fontSize="13.5" fontWeight="900">تدرج الحرارة عبر طبقات الغلاف الجوي (التروبوبوز والأكسوسفير)</text>
          {/* Layer bands */}
          <rect x="52" y="168" width="590" height="36" fill={c.blue} opacity="0.16" />
          <rect x="52" y="124" width="590" height="44" fill={c.emerald} opacity="0.15" />
          <rect x="52" y="84" width="590" height="40" fill={c.cyan} opacity="0.16" />
          <rect x="52" y="42" width="590" height="42" fill={c.orange} opacity="0.16" />
          {/* Zigzag temp profile */}
          <polyline
            points="430,204 220,168 380,124 120,84 585,44"
            fill="none"
            stroke={c.rose}
            strokeWidth="3.6"
            strokeLinejoin="round"
          />
          <text x="540" y="191" textAnchor="middle" fill={c.blue} fontSize="11.5" fontWeight="800">التروبوسفير (-6.5°C/km) • طقس</text>
          <text x="340" y="172" textAnchor="middle" fill={c.amber} fontSize="10" fontWeight="900">حد التروبوبوز</text>
          <text x="530" y="150" textAnchor="middle" fill={c.emerald} fontSize="11.5" fontWeight="800">الستراتوسفير • الأوزون وطيران</text>
          <text x="530" y="108" textAnchor="middle" fill={c.cyan} fontSize="11.5" fontWeight="800">الميزوسفير (-90°C) • حرق الشهب</text>
          <text x="240" y="66" textAnchor="middle" fill={c.orange} fontSize="11.5" fontWeight="800">الثرموسفير / الأيونوسفير • الشفق والراديو • يليها الأكسوسفير</text>
          <text x="122" y="77" textAnchor="middle" fill={c.rose} fontSize="10.5" fontWeight="900">-90°C</text>
          <text x="396" y="119" textAnchor="middle" fill={c.rose} fontSize="10.5" fontWeight="900">0°C</text>
          <text x="454" y="200" textAnchor="middle" fill={c.rose} fontSize="10.5" fontWeight="900">+15°C</text>
        </svg>
      );

    case 'ozone_uv_diagram':
      return (
        <svg viewBox="0 0 680 198" style={{ width: '100%', height: 'auto', display: 'block' }}>
          <rect x="6" y="6" width="328" height="186" rx="14" fill={c.bg} stroke={c.border} />
          <text x="170" y="28" textAnchor="middle" fill={c.purple} fontSize="13" fontWeight="900">خطوتا تكوين الأوزون بالستراتوسفير</text>
          <rect x="26" y="46" width="288" height="52" rx="11" fill={c.surface} stroke={c.blue} strokeWidth="1.8" />
          <text x="170" y="70" textAnchor="middle" fill={c.blue} fontSize="13" fontWeight="900">1) O₂ + UV (&lt;240 nm) → O + O</text>
          <text x="170" y="88" textAnchor="middle" fill={c.muted} fontSize="10.5" fontWeight="700">تفكك ضوئي للرابطة الثنائية</text>
          <rect x="26" y="114" width="288" height="52" rx="11" fill={c.surface} stroke={c.emerald} strokeWidth="1.8" />
          <text x="170" y="138" textAnchor="middle" fill={c.emerald} fontSize="13" fontWeight="900">2) O + O₂ → O₃ (غاز الأوزون)</text>
          <text x="170" y="156" textAnchor="middle" fill={c.muted} fontSize="10.5" fontWeight="700">يُدمَّر بمركبات CFCs والهالون (البروم)</text>

          <rect x="350" y="6" width="324" height="186" rx="14" fill={c.bg} stroke={c.border} />
          <text x="512" y="28" textAnchor="middle" fill={c.orange} fontSize="13" fontWeight="900">امتصاص نطاقات الأشعة UV</text>
          <rect x="372" y="48" width="280" height="32" rx="8" fill={c.rose} opacity="0.25" stroke={c.rose} />
          <text x="512" y="69" textAnchor="middle" fill={c.rose} fontSize="12" fontWeight="900">UV-C (100–280 nm) ← محجوبة 100%</text>
          <rect x="372" y="92" width="280" height="32" rx="8" fill={c.orange} opacity="0.22" stroke={c.orange} />
          <text x="512" y="113" textAnchor="middle" fill={c.orange} fontSize="12" fontWeight="900">UV-B (280–315 nm) ← محجوبة ~95%</text>
          <rect x="372" y="136" width="280" height="32" rx="8" fill={c.emerald} opacity="0.22" stroke={c.emerald} />
          <text x="512" y="157" textAnchor="middle" fill={c.emerald} fontSize="12" fontWeight="900">UV-A (315–400 nm) ← تنفذ بمعظمها</text>
        </svg>
      );

    case 'temp_scales_barometer':
      return (
        <svg viewBox="0 0 680 210" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {/* 3 Thermometer scales */}
          <rect x="8" y="8" width="420" height="194" rx="14" fill={c.bg} stroke={c.border} />
          <text x="218" y="28" textAnchor="middle" fill={c.cyan} fontSize="13" fontWeight="900">مقارنة مقاييس الحرارة الثلاثة (C / K / F)</text>
          {[
            { x: 95, title: 'كلفن (K)', top: '373 K', mid: '273 K', bot: '0 K', col: c.purple },
            { x: 218, title: 'مئوي (°C)', top: '100°C', mid: '0°C', bot: '-273°C', col: c.blue },
            { x: 341, title: 'فهرنهايت (°F)', top: '212°F', mid: '32°F', bot: '-459°F', col: c.orange },
          ].map((s, idx) => (
            <g key={idx}>
              <text x={s.x} y="52" textAnchor="middle" fill={s.col} fontSize="12" fontWeight="900">{s.title}</text>
              <rect x={s.x - 10} y="62" width="20" height="106" rx="10" fill={c.surface} stroke={s.col} strokeWidth="2.2" />
              <circle cx={s.x} cy="172" r="14" fill={s.col} />
              <text x={s.x + 36} y="74" textAnchor="middle" fill={c.rose} fontSize="10.5" fontWeight="800">{s.top}</text>
              <text x={s.x + 36} y="120" textAnchor="middle" fill={c.emerald} fontSize="10.5" fontWeight="800">{s.mid}</text>
              <text x={s.x + 38} y="160" textAnchor="middle" fill={c.muted} fontSize="10" fontWeight="700">{s.bot}</text>
            </g>
          ))}
          <text x="218" y="196" textAnchor="middle" fill={c.muted} fontSize="10.5" fontWeight="700">تطابق المئوي والفهرنهايت عند -40° • التغير ΔT_K = Δt_C</text>

          {/* Mercury Barometer */}
          <rect x="442" y="8" width="230" height="194" rx="14" fill={c.bg} stroke={c.border} />
          <text x="557" y="28" textAnchor="middle" fill={c.emerald} fontSize="13" fontWeight="900">البارومتر الزئبقي</text>
          <rect x="494" y="146" width="126" height="32" rx="6" fill={c.surface} stroke={c.muted} strokeWidth="2" />
          <rect x="544" y="54" width="26" height="114" rx="6" fill={c.surface} stroke={c.cyan} strokeWidth="2" />
          <rect x="547" y="86" width="20" height="82" fill={c.muted} opacity="0.85" />
          <text x="557" y="74" textAnchor="middle" fill={c.muted} fontSize="9.5" fontWeight="800">فراغ</text>
          <text x="557" y="193" textAnchor="middle" fill={c.emerald} fontSize="11" fontWeight="900">1 atm = 76 cmHg = 760 mmHg</text>
          <text x="495" y="114" textAnchor="middle" fill={c.orange} fontSize="10.5" fontWeight="800">1013</text>
          <text x="495" y="128" textAnchor="middle" fill={c.orange} fontSize="10" fontWeight="700">ملي بار</text>
        </svg>
      );

    case 'plant_tissues_greenhouse':
      return (
        <svg viewBox="0 0 680 205" style={{ width: '100%', height: 'auto', display: 'block' }}>
          {/* 3 Plant Tissues */}
          <rect x="8" y="8" width="290" height="188" rx="14" fill={c.bg} stroke={c.border} />
          <text x="153" y="28" textAnchor="middle" fill={c.emerald} fontSize="13" fontWeight="900">الأنسجة النباتية الثلاثة</text>
          <rect x="22" y="44" width="262" height="42" rx="10" fill={c.surface} stroke={c.emerald} />
          <text x="153" y="69" textAnchor="middle" fill={c.emerald} fontSize="11.5" fontWeight="800">بارانشيمي: بناء ضوئي وتخزين وتهوية</text>
          <rect x="22" y="96" width="262" height="42" rx="10" fill={c.surface} stroke={c.blue} />
          <text x="153" y="121" textAnchor="middle" fill={c.blue} fontSize="11.5" fontWeight="800">كولنشيمي (حي): ليونة ومرونة ضد الرياح</text>
          <rect x="22" y="148" width="262" height="38" rx="10" fill={c.surface} stroke={c.orange} />
          <text x="153" y="171" textAnchor="middle" fill={c.orange} fontSize="11.5" fontWeight="800">إسكلرنشيمي (لجنين): صلابة وقوة ميكانيكية</text>

          {/* Greenhouse Effect */}
          <rect x="312" y="8" width="360" height="188" rx="14" fill={c.bg} stroke={c.border} />
          <text x="492" y="28" textAnchor="middle" fill={c.orange} fontSize="13" fontWeight="900">آلية الاحتباس الحراري (الأطوال الموجية)</text>
          <rect x="330" y="44" width="324" height="28" rx="8" fill={c.purple} opacity="0.28" stroke={c.purple} />
          <text x="492" y="62" textAnchor="middle" fill={c.purple} fontSize="11" fontWeight="900">طبقة الغازات الدفيئة (CO₂ • CH₄ • H₂O • N₂O)</text>
          <line x1="400" y1="74" x2="400" y2="148" stroke={c.amber} strokeWidth="3.5" />
          <polygon points="400,158 392,144 408,144" fill={c.amber} />
          <text x="394" y="116" textAnchor="end" fill={c.amber} fontSize="10.5" fontWeight="800">ضوء قصير ينفذ</text>
          <path d="M530 156 L530 82" stroke={c.rose} strokeWidth="3.5" strokeDasharray="5 4" />
          <polygon points="530,74 522,86 538,86" fill={c.rose} />
          <text x="540" y="116" textAnchor="start" fill={c.rose} fontSize="10.5" fontWeight="800">IR طويل يُحبس!</text>
          <rect x="330" y="158" width="324" height="28" rx="8" fill={c.emerald} opacity="0.25" stroke={c.emerald} />
          <text x="492" y="176" textAnchor="middle" fill={c.ink} fontSize="11" fontWeight="800">سطح الأرض (يمتص الطاقة ثم يشع تحت حمراء IR)</text>
        </svg>
      );

    default:
      return null;
  }
}

const SKETCH_ANIM_CSS = `
@keyframes shantatSvgStrokeDraw {
  0% { stroke-dashoffset: 900; opacity: 0.25; }
  75% { stroke-dashoffset: 0; opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 1; }
}
@keyframes shantatSvgFadeReveal {
  0% { opacity: 0; transform: translateY(4px); }
  55% { opacity: 0; transform: translateY(4px); }
  100% { opacity: 1; transform: translateY(0); }
}
.shantat-live-sketch svg path,
.shantat-live-sketch svg line,
.shantat-live-sketch svg polyline,
.shantat-live-sketch svg rect,
.shantat-live-sketch svg circle {
  stroke-dasharray: 900;
  animation: shantatSvgStrokeDraw 2.2s ease-out forwards;
}
.shantat-live-sketch svg text,
.shantat-live-sketch svg polygon {
  animation: shantatSvgFadeReveal 1.6s ease-out forwards;
}
`;

export default function ScienceDiagramCard({
  diagramId,
  boardTheme = 'dark',
  animateDraw = true,
  inlineInBoard = false,
}) {
  const { width } = useWindowDimensions();
  const [zoomed, setZoomed] = useState(false);
  const [drawRunKey, setDrawRunKey] = useState(0);
  const isCompact = width < 640;
  if (!diagramId || !DIAGRAM_TITLES[diagramId]) return null;
  const c = getColors(boardTheme);
  const rowDir = Platform.OS === 'web' ? 'row' : 'row-reverse';

  return (
    <>
      <View
        style={[
          styles.wrap,
          isCompact && { padding: 10 },
          inlineInBoard && { marginTop: 8, borderStyle: 'dashed' },
          { backgroundColor: c.surface, borderColor: c.purple },
        ]}
      >
        <View style={[styles.headerRow, { flexDirection: rowDir }]}>
          <Text style={[styles.title, { color: c.purple, flex: 1, textAlign: 'right' }]}>
            ✏️ {DIAGRAM_TITLES[diagramId]}
          </Text>
          {Platform.OS === 'web' && (
            <View style={{ flexDirection: rowDir, gap: 6 }}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setDrawRunKey((k) => k + 1)}
                style={[styles.actionBtn, { backgroundColor: c.bg, borderColor: c.border }]}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: c.cyan }}>🔄 أعد الرسم</Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setZoomed(true)}
                style={[styles.actionBtn, { backgroundColor: c.bg, borderColor: c.border }]}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: c.purple }}>🔍 تكبير</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
        {Platform.OS === 'web' ? (
          <View style={styles.svgBox}>
            <style>{SKETCH_ANIM_CSS}</style>
            <div key={`${diagramId}-${drawRunKey}`} className={animateDraw ? 'shantat-live-sketch' : undefined}>
              {renderSvgBody(diagramId, c)}
            </div>
          </View>
        ) : (
          <View style={[styles.nativeFallback, { backgroundColor: c.bg, borderColor: c.border }]}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: c.ink, textAlign: 'center' }}>
              الرسم البياني التفاعلي متاح بدقة كاملة على عرض الويب والتابلت.
            </Text>
          </View>
        )}
      </View>

      {Platform.OS === 'web' && zoomed && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setZoomed(false)}>
          <View style={styles.zoomOverlay}>
            <View style={[styles.zoomCard, { backgroundColor: c.surface, borderColor: c.purple }]}>
              <View style={[styles.headerRow, { flexDirection: rowDir, marginBottom: 10 }]}>
                <Text style={[styles.title, { color: c.purple, flex: 1, textAlign: 'right' }]}>
                  🔍 {DIAGRAM_TITLES[diagramId]}
                </Text>
                <TouchableOpacity
                  onPress={() => setZoomed(false)}
                  style={[styles.actionBtn, { backgroundColor: c.rose, borderColor: c.rose }]}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: '900', color: '#FFFFFF' }}>إغلاق ✕</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.svgBox}>{renderSvgBody(diagramId, c)}</View>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 14,
    gap: 10,
  },
  headerRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  actionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 22,
  },
  svgBox: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: 12,
  },
  nativeFallback: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  zoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.86)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  zoomCard: {
    width: '100%',
    maxWidth: 960,
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 18,
  },
});
