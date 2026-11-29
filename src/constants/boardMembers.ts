import { BoardMember } from '../types/tournamentSystem';

export const BOARD_MEMBERS_SCHEMA_VERSION = '2';

export const DEFAULT_BOARD_MEMBERS: BoardMember[] = [
  {
    slot: 1,
    id: 'ecc_board_01',
    name: 'AL Amin',
    designation: 'Board President',
    photoUrl: '/assets/aistudio/FB_IMG_1795985421525_c3507fe7.jpg',
  },
  {
    slot: 2,
    id: 'ecc_board_02',
    name: 'Bone Amin',
    designation: 'Chief Executive Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985438654_69f276e0.jpg',
  },
  {
    slot: 3,
    id: 'ecc_board_03',
    name: 'Sagir Ahmed',
    designation: 'Finance and Commercial',
    photoUrl: '/assets/aistudio/FB_IMG_1795985378239_52ce7f0f.jpg',
  },
  {
    slot: 4,
    id: 'ecc_board_04',
    name: 'Hasan Mahmud',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985483424_d2d1ac18.jpg',
  },
  {
    slot: 5,
    id: 'ecc_board_05',
    name: 'Imran Raj',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985325427_b08618c9.jpg',
  },
  {
    slot: 6,
    id: 'ecc_board_06',
    name: 'Sohag Khan',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985337276_7e324665.jpg',
  },
  {
    slot: 7,
    id: 'ecc_board_07',
    name: 'Ismail Hossain',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985391860_ac62d446.jpg',
  },
  {
    slot: 8,
    id: 'ecc_board_08',
    name: 'Omor Faruk',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985453011_6172640b.jpg',
  },
  {
    slot: 9,
    id: 'ecc_board_09',
    name: 'Shahriar Rasel',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985499183_dd2b861c.jpg',
  },
  {
    slot: 10,
    id: 'ecc_board_10',
    name: 'Hasan Ali',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985662036_b75fdaf1.jpg',
  },
  {
    slot: 11,
    id: 'ecc_board_11',
    name: 'Raju Hossain Nobi',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985518913_04046c3c.jpg',
  },
  {
    slot: 12,
    id: 'ecc_board_12',
    name: 'Hasib Howlader Sayem',
    designation: 'Director of Sports Operations',
    photoUrl: '/assets/aistudio/FB_IMG_1795985642555_3019c525.jpg',
  },
  {
    slot: 13,
    id: 'ecc_board_13',
    name: 'Musa Jomaddar',
    designation: 'Director of Sports Operations',
    photoUrl: '/assets/aistudio/FB_IMG_1795985562625_deafcd91.jpg',
  },
  {
    slot: 14,
    id: 'ecc_board_14',
    name: 'Shadat Fatih',
    designation: 'Digital And Corporate Affairs - GSA',
    photoUrl: '/assets/aistudio/file_00000000bd3082468e86ac96fa7a19d3_227092e5.jpg',
  },
  {
    slot: 15,
    id: 'ecc_board_15',
    name: 'Rakib Jomaddar',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985356860_69bc77ce.jpg',
  },
  {
    slot: 16,
    id: 'ecc_board_16',
    name: 'Sabbir Rahman',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985599211_ec599fa7.jpg',
  },
  {
    slot: 17,
    id: 'ecc_board_17',
    name: 'Foysal Ahmed',
    designation: 'Board Member',
    photoUrl: '',
  },
  {
    slot: 18,
    id: 'ecc_board_18',
    name: 'Emran Howlader',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985542126_d85916b3.jpg',
  },
  {
    slot: 19,
    id: 'ecc_board_19',
    name: 'Tanvir Ahmed',
    designation: 'Director',
    photoUrl: '/assets/aistudio/FB_IMG_1795985697439_fab6c081.jpg',
  },
  {
    slot: 20,
    id: 'ecc_board_20',
    name: 'Md Yousuf',
    designation: 'Director',
    photoUrl: '',
  },
  {
    slot: 21,
    id: 'ecc_board_21',
    name: 'Md Jahid',
    designation: 'Director',
    photoUrl: '',
  },
  {
    slot: 22,
    id: 'ecc_board_22',
    name: 'Hasibul Islam',
    designation: 'Board Member',
    photoUrl: '',
  },
  ...Array.from({ length: 3 }, (_, i) => {
    const slot = 23 + i;
    return {
      slot,
      id: `ecc_board_${String(slot).padStart(2, '0')}`,
      name: 'Board Member',
      designation: 'Reserved Board Position',
      photoUrl: '',
      isReserved: true,
    };
  }),
];

export function mergeBoardMembersWithDefaults(
  saved?: Partial<BoardMember>[] | null,
  schemaVersion?: string
): BoardMember[] {
  if (
    schemaVersion !== BOARD_MEMBERS_SCHEMA_VERSION ||
    !Array.isArray(saved) ||
    saved.length === 0
  ) {
    return DEFAULT_BOARD_MEMBERS;
  }

  const bySlot = new Map<number, Partial<BoardMember>>();
  saved.forEach((item) => {
    if (item && typeof item.slot === 'number') {
      bySlot.set(item.slot, item);
    }
  });

  return DEFAULT_BOARD_MEMBERS.map((def) => {
    const override = bySlot.get(def.slot);
    if (!override) return def;
    const cleanName =
      typeof override.name === 'string' && override.name.trim()
        ? override.name.trim()
        : def.name;
    const cleanDesignation =
      typeof override.designation === 'string' && override.designation.trim()
        ? override.designation.trim()
        : def.designation;
    const cleanPhoto =
      typeof override.photoUrl === 'string' && override.photoUrl.trim()
        ? override.photoUrl.trim()
        : def.photoUrl;
    const isReserved =
      Boolean(def.isReserved) &&
      cleanName === 'Board Member' &&
      cleanDesignation === 'Reserved Board Position';
    return {
      ...def,
      name: cleanName,
      designation: cleanDesignation,
      photoUrl: cleanPhoto,
      isReserved,
    };
  });
}
