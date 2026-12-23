export const NOTES_CATEGORY_KEYS = ['engineering', 'nursing', 'kea', 'others'] as const;

export type NotesCategory = (typeof NOTES_CATEGORY_KEYS)[number];

export interface NotesCategoryMeta {
  key: NotesCategory;
  label: string;
  shortLabel: string;
  adminLabel: string;
  subtitle: string;
  badgeClass: string;
  tabActiveClass: string;
  iconWrapClass: string;
  sectionAccentClass: string;
}

export const NOTES_CATEGORIES: NotesCategoryMeta[] = [
  {
    key: 'engineering',
    label: 'Engineering & VTU Notes',
    shortLabel: 'Engineering',
    adminLabel: 'Engineering & VTU',
    subtitle: 'Semester-wise VTU & engineering subject notes, solved PYQs, and module PDFs.',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    tabActiveClass: 'bg-[#1e40af] text-white border-[#1e40af] shadow-md shadow-blue-900/15',
    iconWrapClass: 'bg-blue-100 text-blue-700',
    sectionAccentClass: 'border-l-4 border-l-blue-600 bg-blue-50/60',
  },
  {
    key: 'nursing',
    label: 'BSc Nursing & RGUHS',
    shortLabel: 'BSc Nursing',
    adminLabel: 'BSc Nursing / RGUHS',
    subtitle: 'RGUHS & INC-aligned BSc Nursing notes, anatomy, clinical & exam-ready study guides.',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    tabActiveClass: 'bg-emerald-700 text-white border-emerald-700 shadow-md shadow-emerald-900/15',
    iconWrapClass: 'bg-emerald-100 text-emerald-700',
    sectionAccentClass: 'border-l-4 border-l-emerald-600 bg-emerald-50/60',
  },
  {
    key: 'kea',
    label: 'KEA & Competitive Exams',
    shortLabel: 'KEA Exams',
    adminLabel: 'KEA Exams',
    subtitle: 'Focused preparation material for KEA, PU Lecturer, and Karnataka competitive exams.',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    tabActiveClass: 'bg-violet-700 text-white border-violet-700 shadow-md shadow-violet-900/15',
    iconWrapClass: 'bg-violet-100 text-violet-700',
    sectionAccentClass: 'border-l-4 border-l-violet-600 bg-violet-50/60',
  },
  {
    key: 'others',
    label: 'Skill & General Resources',
    shortLabel: 'More Resources',
    adminLabel: 'Others',
    subtitle: 'Curated guides, reference packs, and multidisciplinary study material.',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    tabActiveClass: 'bg-slate-800 text-white border-slate-800 shadow-md shadow-slate-900/15',
    iconWrapClass: 'bg-slate-200 text-slate-700',
    sectionAccentClass: 'border-l-4 border-l-slate-500 bg-slate-100/70',
  },
];

const CATEGORY_MAP = new Map<NotesCategory, NotesCategoryMeta>(
  NOTES_CATEGORIES.map((c) => [c.key, c])
);

export function isNotesCategory(value: string | null | undefined): value is NotesCategory {
  return Boolean(value && CATEGORY_MAP.has(value as NotesCategory));
}

export function getNotesCategoryMeta(category?: string | null): NotesCategoryMeta {
  if (isNotesCategory(category)) {
    return CATEGORY_MAP.get(category)!;
  }
  return CATEGORY_MAP.get('others')!;
}

export const ENGINEERING_SCHEMES = ['2025', '2022'] as const;
export type EngineeringScheme = (typeof ENGINEERING_SCHEMES)[number];

export const ENGINEERING_ODD_SEMESTERS = ['1', '3', '5', '7'] as const;
export const ENGINEERING_ALL_SEMESTERS = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;
export type EngineeringSemester = (typeof ENGINEERING_ALL_SEMESTERS)[number];

export function isEngineeringScheme(value: string | null | undefined): value is EngineeringScheme {
  return value === '2025' || value === '2022';
}

export function isEngineeringOddSemester(
  value: string | null | undefined
): value is (typeof ENGINEERING_ODD_SEMESTERS)[number] {
  return value === '1' || value === '3' || value === '5' || value === '7';
}

export function formatSemesterLabel(sem: string): string {
  switch (sem) {
    case '1':
      return '1st Sem';
    case '2':
      return '2nd Sem';
    case '3':
      return '3rd Sem';
    case '4':
      return '4th Sem';
    case '5':
      return '5th Sem';
    case '6':
      return '6th Sem';
    case '7':
      return '7th Sem';
    case '8':
      return '8th Sem';
    default:
      return sem ? `Sem ${sem}` : '';
  }
}

/**
 * Resolve scheme ('2025' | '2022' | '') and semester ('1'..'8' | '') for an engineering product.
 * Prefers explicit DB fields, with a gentle text fallback from product name/description.
 */
export function resolveEngineeringMeta(product: {
  scheme?: string;
  semester?: string;
  name?: string;
  description?: string;
}): { scheme: EngineeringScheme | ''; semester: string } {
  const explicitScheme = (product.scheme || '').trim();
  const explicitSem = (product.semester || '').trim();

  const text = `${product.name || ''} ${product.description || ''}`;

  let scheme: EngineeringScheme | '' = isEngineeringScheme(explicitScheme) ? explicitScheme : '';
  if (!scheme) {
    if (/\b2025\b/.test(text)) scheme = '2025';
    else if (/\b2022\b/.test(text)) scheme = '2022';
  }

  let semester = explicitSem;
  if (!semester) {
    const m =
      text.match(/\b([1-8])(?:st|nd|rd|th)?\s*sem(?:ester)?\b/i) ||
      text.match(/\bsem(?:ester)?\s*[-:]?\s*([1-8])\b/i);
    if (m?.[1]) semester = m[1];
  }

  return { scheme, semester };
}
