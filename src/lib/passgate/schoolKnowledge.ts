import type {
  InterviewLevel,
  PreselectedSchool,
  SchoolBriefing,
} from "./types.ts";
import { EXTRA_SCHOOL_DIRECTORY } from "./schoolDirectoryData.ts";
import type { SchoolDirectoryItem } from "./schoolDirectoryData.ts";
import {
  expandAbbreviationVariants,
  normalizeSchoolText,
  scoreSchoolMatch,
} from "./schoolAbbrev.ts";

type KnownSchoolEntry = {
  canonical: string;
  aliases: string[];
  level: InterviewLevel;
  category: string;
  location: string;
  shortLocation?: string;
  locationKeywords: string[];
  wrongLocationKeywords: string[];
  summary: string;
  talentProfile?: string;
  departments?: string[];
  signaturePrograms?: string[];
  keyFacts: string[];
  commonMisconceptions: string[];
  signatureKeywords: string[];
  forbiddenMismatches: {
    wrongPhrase: string;
    correction: string;
  }[];
};

const KNOWN_SCHOOLS: KnownSchoolEntry[] = [
  {
    canonical: "서울대학교",
    aliases: ["서울대", "설대", "서울대학교", "snu"],
    talentProfile:
      "기초학문 소양을 바탕으로 스스로 문제를 정의하고 다학제 융합 탐구를 수행하는 선도적 지식인",
    departments: [
      "자유전공학부",
      "학부대학(광역)",
      "컴퓨터공학부",
      "경제학부",
      "의예과",
      "첨단융합학부",
    ],
    signaturePrograms: [
      "학부대학 학생설계전공",
      "관악 학부생 연구 지원(UR)",
      "자유전공학부 주제탐구세미나",
    ],
    level: "univ",
    category: "국립 종합대학교",
    location: "서울특별시 관악구 (관악캠퍼스) · 종로구 (연건캠퍼스)",
    locationKeywords: ["관악", "서울", "연건"],
    wrongLocationKeywords: [
      "부산",
      "대전",
      "대구",
      "광주",
      "수원",
      "신촌",
      "안암",
      "인천",
      "춘천",
    ],
    summary:
      "대한민국 대표 국립 종합대학교로, 교훈 '진리는 나의 빛(Veritas Lux Mea)' 아래 기초학문과 융합 연구를 중시합니다.",
    keyFacts: [
      "주 캠퍼스는 서울특별시 관악구 관악로에 있으며 의학·치의학·간호 계열은 종로구 연건캠퍼스를 사용합니다.",
      "교훈은 '진리는 나의 빛(Veritas Lux Mea)'입니다.",
      "자유전공학부, 학부대학 및 다양한 연계·연합전공을 통해 다학제적 탐구 역량을 강조합니다.",
    ],
    commonMisconceptions: [
      "'진리가 너희를 자유케 하리라'는 연세대학교 교훈이며 서울대 교훈은 '진리는 나의 빛'입니다.",
      "신촌·안암·대전 등에 본교 캠퍼스가 있다고 답하면 위치 오류입니다.",
    ],
    signatureKeywords: [
      "진리는 나의 빛",
      "관악",
      "연건",
      "융합",
      "기초학문",
      "자유전공",
      "학부대학",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "자유케 하리라",
        correction:
          "'진리가 너희를 자유케 하리라'는 연세대학교 표어이며, 서울대학교 교훈은 '진리는 나의 빛'입니다.",
      },
      {
        wrongPhrase: "자유 정의 진리",
        correction:
          "'자유·정의·진리'는 고려대학교 교훈이며, 서울대학교 교훈은 '진리는 나의 빛'입니다.",
      },
      {
        wrongPhrase: "자유·정의·진리",
        correction:
          "'자유·정의·진리'는 고려대학교 교훈이며, 서울대학교 교훈은 '진리는 나의 빛'입니다.",
      },
    ],
  },
  {
    canonical: "연세대학교",
    aliases: ["연세대", "연대", "연세대학교", "yonsei"],
    talentProfile:
      "진리·자유의 연세 정신을 바탕으로 공동체와 소통하며 창의적으로 도전하는 글로벌 리더",
    departments: [
      "언더우드국제대학(UIC)",
      "인공지능학과",
      "시스템반도체공학과",
      "경영학과",
      "글로벌인재학부",
    ],
    signaturePrograms: [
      "송도 국제캠퍼스 RC(Residential College)",
      "Y-RC 자기주도 프로젝트",
      "학부융합연구(UROP)",
    ],
    level: "univ",
    category: "사립 종합대학교",
    location: "서울특별시 서대문구 신촌 (신촌캠퍼스) · 인천 송도 (국제캠퍼스)",
    locationKeywords: ["신촌", "서대문", "송도", "서울", "인천", "원주"],
    wrongLocationKeywords: [
      "안암",
      "관악",
      "대전",
      "부산",
      "대구",
      "광주",
      "포항",
    ],
    summary:
      "기독교 정신과 '진리가 너희를 자유케 하리라'의 교육이념을 바탕으로 신촌 및 송도 국제캠퍼스 RC 교육을 운영합니다.",
    keyFacts: [
      "본교 신촌캠퍼스는 서울 서대문구에 위치하며, 1학년 대상 송도 국제캠퍼스 RC(Residential College) 과정을 운영합니다.",
      "대표 교훈은 '진리가 너희를 자유케 하리라'입니다.",
      "연세-고려 정기전 등 공동체 문화와 언더우드국제대학 등 글로벌 교육 프로그램이 특징입니다.",
    ],
    commonMisconceptions: [
      "연세대 본교 위치를 성북구 안암동(고려대)이나 관악구(서울대)와 혼동하기 쉽습니다.",
    ],
    signatureKeywords: [
      "신촌",
      "송도",
      "국제캠퍼스",
      "rc",
      "진리가 너희를 자유케",
      "언더우드",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "진리는 나의 빛",
        correction:
          "'진리는 나의 빛'은 서울대학교 교훈이며, 연세대학교는 '진리가 너희를 자유케 하리라'입니다.",
      },
      {
        wrongPhrase: "자유 정의 진리",
        correction:
          "'자유·정의·진리'는 고려대학교 교육이념이며, 연세대학교는 '진리가 너희를 자유케 하리라'입니다.",
      },
    ],
  },
  {
    canonical: "고려대학교",
    aliases: ["고려대", "고대", "고려대학교", "korea univ"],
    talentProfile:
      "자유·정의·진리의 교훈 아래 사회적 책임을 실천하고 개척적 지성을 발휘하는 인재",
    departments: [
      "사이버국방학과",
      "반도체공학과",
      "스마트모빌리티학부",
      "자유전공학부",
      "정치외교학과",
    ],
    signaturePrograms: [
      "SK미래관 크림슨 브레인 랩",
      "KU 학부생 연구프로그램",
      "유연학기·융합전공 트랙",
    ],
    level: "univ",
    category: "사립 종합대학교",
    location: "서울특별시 성북구 안암동 (서울캠퍼스) · 세종시 (세종캠퍼스)",
    locationKeywords: ["안암", "성북", "서울", "세종"],
    wrongLocationKeywords: [
      "신촌",
      "관악",
      "대전",
      "부산",
      "대구",
      "광주",
      "포항",
    ],
    summary:
      "'자유·정의·진리'의 교훈 아래 민족사적 전통과 실용적 연구·산학 협력을 중시하는 사립 종합대학입니다.",
    keyFacts: [
      "서울캠퍼스는 서울 성북구 안암동에 위치합니다.",
      "교육이념은 '자유·정의·진리'이며 민족고대 전통과 교육구국 정신에서 출발했습니다.",
      "SK미래관, 스마트캠퍼스 및 다양한 융합전공·반도체·사이버국방 특성화 학과를 운영합니다.",
    ],
    commonMisconceptions: [
      "신촌(연세대)이나 관악(서울대)을 고려대 본교 위치로 착각하는 오류에 주의해야 합니다.",
    ],
    signatureKeywords: ["안암", "자유", "정의", "진리", "민족", "성북", "융합"],
    forbiddenMismatches: [
      {
        wrongPhrase: "진리가 너희를 자유케",
        correction:
          "'진리가 너희를 자유케 하리라'는 연세대학교 표어이며, 고려대학교는 '자유·정의·진리'입니다.",
      },
      {
        wrongPhrase: "진리는 나의 빛",
        correction:
          "'진리는 나의 빛'은 서울대학교 교훈이며, 고려대학교는 '자유·정의·진리'입니다.",
      },
    ],
  },
  {
    canonical: "KAIST (한국과학기술원)",
    aliases: ["카이스트", "kaist", "한국과학기술원"],
    talentProfile:
      "실패를 두려워하지 않는 C-Project(창의·도전·배려) 기반의 글로벌 과학기술 혁신가",
    departments: [
      "무학과 입학 후 전산·전기전자·기계·물리·수리과학 등 자유 선택",
      "반도체시스템공학과(계약)",
      "융합인재학부",
    ],
    signaturePrograms: [
      "URP(학부생 연구참여)",
      "1학년 무학과 새내기과정학부",
      "창업원 E*5 창업 프로그램",
    ],
    level: "univ",
    category: "이공계 특성화 국립연구중심대학",
    location:
      "대전광역시 유성구 (본원) · 서울 동대문구/강남구 (경영/일부 대학원)",
    locationKeywords: ["대전", "유성", "대덕"],
    wrongLocationKeywords: [
      "부산",
      "포항",
      "광주",
      "울산",
      "대구",
      "관악",
      "신촌",
      "안암",
    ],
    summary:
      "대전에 본원을 둔 국가 이공계 연구중심대학으로, 무학과 입학 제도와 도전적·창의적 과학기술 인재 양성이 특징입니다.",
    keyFacts: [
      "본원은 대전광역시 유성구 대덕연구단지에 위치해 있습니다.",
      "학부 신입생은 학과 구분 없이 입학한 뒤 1학년 말에 전공을 자유롭게 선택하는 무학과 시스템을 운영합니다.",
      "과학기술정보통신부 산하 특별법 대학으로 수시·정시 지원 횟수(6회) 제한 예외 적용을 받습니다.",
    ],
    commonMisconceptions: [
      "학부 본원이 서울에 있다고 답하거나 포항(POSTECH)·광주(GIST)와 위치를 혼동하면 틀린 설명입니다.",
      "입학 때부터 단일 학과로만 고정된다고 설명하면 무학과 제도와 어긋납니다.",
    ],
    signatureKeywords: [
      "대전",
      "유성",
      "무학과",
      "연구중심",
      "창의",
      "도전",
      "urp",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "포항",
        correction:
          "KAIST 본원은 포항(POSTECH)이 아니라 대전광역시 유성구에 있습니다.",
      },
      {
        wrongPhrase: "수시 6회",
        correction:
          "KAIST는 과기특성화대로서 일반대 수시 6회 지원 제한에 포함되지 않습니다.",
      },
    ],
  },
  {
    canonical: "POSTECH (포항공과대학교)",
    aliases: ["포항공대", "포스텍", "postech", "포항공과대학교"],
    level: "univ",
    category: "사립 이공계 연구중심대학",
    location: "경상북도 포항시 남구",
    locationKeywords: ["포항", "경북", "경상북도"],
    wrongLocationKeywords: ["대전", "서울", "부산", "광주", "울산", "수원"],
    summary:
      "소수 정예 이공계 연구중심 사립대학으로, 무은재학부 단일계열 선발과 포항가속기연구소 등 탄탄한 연구 인프라를 갖추고 있습니다.",
    keyFacts: [
      "캠퍼스는 경상북도 포항시 남구에 위치합니다.",
      "단일계열(무은재학부) 중심으로 입학해 1학년 이후 자유롭게 전공을 탐색·선택할 수 있습니다.",
      "포항방사광가속기와 학생 1인당 높은 장학·연구 지원(UGRP 등)을 자랑합니다.",
    ],
    commonMisconceptions: [
      "국립대학으로 잘못 말하거나 대전(KAIST)에 있다고 답하면 오류입니다.",
    ],
    signatureKeywords: [
      "포항",
      "무은재",
      "단일계열",
      "가속기",
      "소수정예",
      "ugrp",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "국립",
        correction:
          "POSTECH(포항공대)은 국립이 아니라 포스코 등이 설립한 사립 이공계 특성화대학입니다.",
      },
    ],
  },
  {
    canonical: "성균관대학교",
    aliases: ["성균관대", "성대", "성균관대학교", "skku"],
    level: "univ",
    category: "사립 종합대학교",
    location:
      "서울특별시 종로구 (인문사회과학캠퍼스) · 경기도 수원시 (자연과학캠퍼스)",
    locationKeywords: ["혜화", "종로", "서울", "수원", "율전"],
    wrongLocationKeywords: ["대전", "부산", "대구", "광주", "포항"],
    summary:
      "600여 년 성균관의 전통과 '인의예지' 건학이념을 계승하며 인문(서울 혜화)·자연과학(수원) 이원화 캠퍼스를 운영합니다.",
    keyFacts: [
      "인문사회과학캠퍼스는 서울 종로구(혜화), 자연과학캠퍼스는 경기도 수원시(율전)에 위치합니다.",
      "교시는 '인의예지(仁義禮智)'입니다.",
      "글로벌융합학부, 반도체시스템공학 등 첨단·융합 트랙과 대계열 모집 제도가 특징입니다.",
    ],
    commonMisconceptions: [
      "자연과학·공학 계열 캠퍼스가 모두 서울 혜화에만 있다고 답하면 틀립니다.",
    ],
    signatureKeywords: [
      "인의예지",
      "혜화",
      "수원",
      "자연과학캠퍼스",
      "인문사회과학캠퍼스",
      "대계열",
    ],
    forbiddenMismatches: [],
  },
  {
    canonical: "한양대학교",
    aliases: ["한양대", "한대", "한양대학교", "hanyang"],
    level: "univ",
    category: "사립 종합대학교",
    location: "서울특별시 성동구 (서울캠퍼스) · 경기도 안산시 (ERICA캠퍼스)",
    locationKeywords: ["왕십리", "성동", "서울", "안산", "erica", "에리카"],
    wrongLocationKeywords: ["부산", "대전", "대구", "광주", "포항"],
    summary:
      "'사랑의 실천'을 건학이념으로 실용학풍과 산학협력(ERICA 학연산 클러스터)을 강조하는 대학입니다.",
    keyFacts: [
      "서울캠퍼스는 서울 성동구(한양대역/왕십리 인근), ERICA캠퍼스는 경기도 안산시에 있습니다.",
      "건학이념은 '사랑의 실천', 학풍은 실용학풍입니다.",
      "다이아몬드7 특성화 학과, IC-PBL 문제해결형 수업 등이 대표 교육 모델입니다.",
    ],
    commonMisconceptions: [
      "ERICA캠퍼스를 서울 본교 구내나 대전/수원으로 혼동하면 오류입니다.",
    ],
    signatureKeywords: [
      "사랑의 실천",
      "실용학풍",
      "성동",
      "왕십리",
      "에리카",
      "erica",
      "ic-pbl",
    ],
    forbiddenMismatches: [],
  },
  {
    canonical: "서강대학교",
    aliases: ["서강대", "서강대학교", "sogang"],
    level: "univ",
    category: "사립 종합대학교",
    location: "서울특별시 마포구 신수동",
    locationKeywords: ["마포", "신수동", "대흥", "신촌", "서울"],
    wrongLocationKeywords: ["안암", "관악", "수원", "대전", "부산", "대구"],
    summary:
      "가톨릭 예수회 교육이념을 바탕으로 자유로운 다전공 제도와 소수정예 밀착 교육을 강조하는 대학입니다.",
    keyFacts: [
      "캠퍼스는 서울특별시 마포구 신수동(대흥역·신촌역 인근)에 있습니다.",
      "타 대학 대비 전과가 아닌 자유로운 다전공(복수전공) 이수 제도가 매우 활성화되어 있습니다.",
      "기초 교양과 알바트로스 정신(학문적 수월성·인간 존중)을 중시합니다.",
    ],
    commonMisconceptions: [
      "복수전공 요건이 폐쇄적이라고 설명하면 서강대 다전공 제도와 정반대입니다.",
    ],
    signatureKeywords: [
      "마포",
      "다전공",
      "복수전공",
      "예수회",
      "알바트로스",
      "소수정예",
    ],
    forbiddenMismatches: [],
  },
  {
    canonical: "중앙대학교",
    aliases: ["중앙대", "중대", "중앙대학교", "cau"],
    level: "univ",
    category: "사립 종합대학교",
    location:
      "서울특별시 동작구 흑석동 (서울캠퍼스) · 경기도 안성시 (다빈치캠퍼스)",
    locationKeywords: ["흑석", "동작", "서울", "안성", "다빈치"],
    wrongLocationKeywords: ["대전", "부산", "대구", "포항", "수원"],
    summary:
      "'의에 죽고 참에 살자'의 정신 아래 예술·미디어·경영·공학을 두루 육성하는 종합대학입니다.",
    keyFacts: [
      "서울캠퍼스는 서울 동작구 흑석동, 다빈치캠퍼스(구 안성캠퍼스)는 경기도 안성시에 있습니다.",
      "교육이념은 '의에 죽고 참에 살자'입니다.",
    ],
    commonMisconceptions: [],
    signatureKeywords: [
      "흑석",
      "동작",
      "안성",
      "다빈치",
      "의에 죽고 참에 살자",
    ],
    forbiddenMismatches: [],
  },
  {
    canonical: "경희대학교",
    aliases: ["경희대", "경희대학교", "khu"],
    level: "univ",
    category: "사립 종합대학교",
    location:
      "서울특별시 동대문구 회기동 (서울캠퍼스) · 경기도 용인시 (국제캠퍼스)",
    locationKeywords: ["회기", "동대문", "서울", "용인", "수원", "국제캠퍼스"],
    wrongLocationKeywords: ["부산", "대전", "대구", "광주", "포항"],
    summary:
      "'문화세계의 창조'를 건학이념으로 후마니타스 칼리지 교양교육과 한의학·국제학 등 특성화 분야를 운영합니다.",
    keyFacts: [
      "서울캠퍼스는 동대문구 회기동, 국제캠퍼스는 경기도 용인시 기흥구(수원 영통 인접)에 위치합니다.",
      "후마니타스 칼리지 기반의 인문·시민 교양 교육이 대표 프로그램입니다.",
    ],
    commonMisconceptions: [],
    signatureKeywords: [
      "회기",
      "동대문",
      "용인",
      "국제캠퍼스",
      "후마니타스",
      "문화세계",
    ],
    forbiddenMismatches: [],
  },
  {
    canonical: "한국외국어대학교",
    aliases: ["한국외대", "외대", "한국외국어대학교", "hufs"],
    level: "univ",
    category: "사립 종합대학교",
    location:
      "서울특별시 동대문구 이문동 (서울캠퍼스) · 경기도 용인시 (글로벌캠퍼스)",
    locationKeywords: [
      "이문",
      "외대앞",
      "동대문",
      "서울",
      "용인",
      "모현",
      "글로벌캠퍼스",
    ],
    wrongLocationKeywords: ["부산", "대전", "대구", "광주", "포항"],
    summary:
      "다양한 외국어·지역학 교육과 통번역·국제통상 융합 역량을 기르는 글로벌 특화 종합대학입니다.",
    keyFacts: [
      "서울캠퍼스는 서울 동대문구 이문동, 글로벌캠퍼스는 경기도 용인시 처인구 모현읍에 있습니다.",
      "45개 이상 외국어·지역학 전공과 Language & AI, LD·LT 등 특성화 학부를 운영합니다.",
    ],
    commonMisconceptions: [],
    signatureKeywords: [
      "이문",
      "외대",
      "용인",
      "지역학",
      "외국어",
      "통번역",
      "글로벌",
    ],
    forbiddenMismatches: [],
  },
  {
    canonical: "이화여자대학교",
    aliases: ["이화여대", "이대", "이화여자대학교", "ewha"],
    level: "univ",
    category: "사립 여자 종합대학교",
    location: "서울특별시 서대문구 대현동 (신촌)",
    locationKeywords: ["서대문", "대현", "신촌", "이대", "서울"],
    wrongLocationKeywords: ["대전", "부산", "대구", "광주", "포항", "수원"],
    summary:
      "호크마 교양대학과 스크랜튼학부 등 융합·글로벌 여성 리더십 교육을 중시하는 종합대학입니다.",
    keyFacts: [
      "서울특별시 서대문구 대현동에 위치하며 교훈은 '진·선·미'입니다.",
      "전공 구분 없이 입학하는 통합선발(호크마교양대학) 및 뇌·인지과학, AI융합 교육 등을 운영합니다.",
    ],
    commonMisconceptions: [],
    signatureKeywords: ["서대문", "진선미", "호크마", "스크랜튼", "이화"],
    forbiddenMismatches: [],
  },
  {
    canonical: "서울시립대학교",
    aliases: ["서울시립대", "시립대", "서울시립대학교", "uos"],
    level: "univ",
    category: "공립 종합대학교",
    location: "서울특별시 동대문구 전농동",
    locationKeywords: ["전농", "청량리", "동대문", "서울"],
    wrongLocationKeywords: ["대전", "부산", "대구", "광주", "포항", "수원"],
    summary:
      "서울특별시가 설립·운영하는 공립 종합대학으로 도시과학·세무·행정·공학 분야에 강점이 있습니다.",
    keyFacts: [
      "서울특별시 동대문구 전농동에 위치하며 서울시가 지원하는 공립대학입니다.",
      "도시행정·도시공학·환경공학·세무학과 등 도시과학 특성화 분야가 대표적입니다.",
    ],
    commonMisconceptions: [
      "사립대나 국립대로 혼동하기 쉬우나 서울시가 설립한 공립대학입니다.",
    ],
    signatureKeywords: ["전농", "공립", "도시과학", "서울시", "세무"],
    forbiddenMismatches: [
      {
        wrongPhrase: "사립대",
        correction:
          "서울시립대학교는 사립대가 아니라 서울특별시가 설립한 공립대학교입니다.",
      },
    ],
  },
  {
    canonical: "부산대학교",
    aliases: ["부산대", "부대", "부산대학교", "pnu"],
    level: "univ",
    category: "거점 국립 종합대학교",
    location: "부산광역시 금정구 장전동 (부산캠퍼스) · 양산 · 밀양",
    locationKeywords: ["부산", "금정", "장전", "양산", "밀양"],
    wrongLocationKeywords: ["서울", "대전", "대구", "광주", "포항"],
    summary:
      "동남권을 대표하는 거점 국립대학으로 기계·조선·의생명·인문사회 전반에 걸쳐 탄탄한 연구 기반을 갖추고 있습니다.",
    keyFacts: [
      "주 캠퍼스는 부산광역시 금정구 장전동에 있으며 양산(의생명)·밀양(나노·생명자원) 캠퍼스를 운영합니다.",
    ],
    commonMisconceptions: [],
    signatureKeywords: ["부산", "금정", "거점국립", "장전", "양산"],
    forbiddenMismatches: [],
  },
  {
    canonical: "경북대학교",
    aliases: ["경북대", "경대", "경북대학교", "knu"],
    level: "univ",
    category: "거점 국립 종합대학교",
    location: "대구광역시 북구 산격동 (대구캠퍼스) · 상주캠퍼스",
    locationKeywords: ["대구", "북구", "산격", "경북", "상주"],
    wrongLocationKeywords: ["서울", "대전", "부산", "광주"],
    summary:
      "대구·경북을 대표하는 거점 국립대학으로 IT·전자·모바일·사범·의학 분야에 높은 경쟁력을 지니고 있습니다.",
    keyFacts: [
      "본교 대구캠퍼스는 경상북도가 아니라 대구광역시 북구 산격동에 위치합니다.",
    ],
    commonMisconceptions: [
      "교명 때문에 본교가 경상북도 안동이나 구미에 있다고 착각하기 쉽지만 본교는 대구광역시에 있습니다.",
    ],
    signatureKeywords: ["대구", "산격", "거점국립", "it", "전자"],
    forbiddenMismatches: [],
  },
  // ---------- High schools ----------
  {
    canonical: "하나고등학교",
    aliases: ["하나고", "하나고등학교"],
    talentProfile:
      "지·덕·체를 겸비하고 스스로 과목을 설계하며 공동체 속에서 성장하는 자율적 인재",
    departments: ["무계열·무학년 선택형 교육과정"],
    signaturePrograms: [
      "1인 2기(예술·체육 필수 이수)",
      "학점제형 수강신청 개방 교육과정",
      "과제연구·학술제",
    ],
    level: "high",
    category: "전국단위 자율형 사립고등학교",
    location: "서울특별시 은평구 진관동 (은평뉴타운)",
    locationKeywords: ["은평", "진관", "서울", "북한산"],
    wrongLocationKeywords: [
      "대전",
      "부산",
      "대구",
      "강원",
      "횡성",
      "전주",
      "광주",
      "용인",
    ],
    summary:
      "서울 은평구에 위치한 전국단위 자사고로, 전교생 기숙사 생활과 무학년·무계열 선택형 교육과정, 1인 2기(예술·체육) 활동이 핵심입니다.",
    keyFacts: [
      "위치: 서울특별시 은평구 진관동(북한산 자락)에 있습니다.",
      "특색: 모든 학생이 희망 과목을 선택하는 개방형·선택형 교육과정(학점제형 수강신청)과 1인 2기(예체능 각 1종목) 제도를 운영합니다.",
      "전원 기숙사 생활을 하며 자기주도적 학습과 공동체 역량을 강조합니다.",
    ],
    commonMisconceptions: [
      "외고·과학고와 혼동하거나, 문·이과 반을 고정 배정한다고 설명하면 무계열 선택 교육과정과 어긋납니다.",
      "지역이 서울 강남구나 지방(횡성·용인)이라고 답하면 오답입니다.",
    ],
    signatureKeywords: [
      "은평",
      "1인 2기",
      "선택형",
      "기숙사",
      "자사고",
      "무계열",
      "진관",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "한복",
        correction:
          "일상 한복 교복 전통은 민족사관고등학교의 대표 특색이며 하나고등학교는 은평구 자사고입니다.",
      },
      {
        wrongPhrase: "외고",
        correction:
          "하나고등학교는 외국어고가 아니라 전국단위 자율형 사립고등학교입니다.",
      },
      {
        wrongPhrase: "과학고",
        correction:
          "하나고등학교는 과학고가 아니라 전국단위 자율형 사립고등학교입니다.",
      },
    ],
  },
  {
    canonical: "민족사관고등학교",
    aliases: ["민사고", "민족사관고", "민족사관고등학교", "kmla"],
    level: "high",
    category: "전국단위 자율형 사립고등학교",
    location: "강원특별자치도 횡성군 안흥면",
    locationKeywords: ["횡성", "강원", "안흥"],
    wrongLocationKeywords: [
      "서울",
      "부산",
      "대전",
      "대구",
      "전주",
      "용인",
      "은평",
    ],
    summary:
      "강원도 횡성에 위치한 기숙형 자사고로, 민족주체성 교육, 생활 한복 교복, 영어 몰입 수업 및 소질 적성 중심 교육이 특징입니다.",
    keyFacts: [
      "위치: 강원특별자치도 횡성군 안흥면에 자리한 전원 기숙형 학교입니다.",
      "민족주체성 교육을 강조하며 생활 한복 교복 착용, 다도·국궁 등 전통 소양 교육을 실시합니다.",
      "국어·한국사 등 일부 과목을 제외한 대부분 수업에서 영어 몰입(English Only Policy/원어 수업) 및 심화 토론 수업을 운영합니다.",
    ],
    commonMisconceptions: [
      "소재지를 서울·수도권으로 말하거나, 외국어고·영재학교로 분류하면 틀립니다.",
    ],
    signatureKeywords: [
      "횡성",
      "강원",
      "민족주체성",
      "한복",
      "영어",
      "기숙사",
      "토론",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "서울",
        correction:
          "민족사관고등학교는 서울이 아니라 강원특별자치도 횡성군에 있습니다.",
      },
      {
        wrongPhrase: "외고",
        correction:
          "민족사관고등학교는 외국어고가 아니라 자율형 사립고등학교입니다.",
      },
    ],
  },
  {
    canonical: "대원외국어고등학교",
    aliases: ["대원외고", "대원외국어고", "대원외국어고등학교"],
    level: "high",
    category: "사립 외국어고등학교 (특목고)",
    location: "서울특별시 광진구 중곡동",
    locationKeywords: ["광진", "중곡", "서울", "아차산"],
    wrongLocationKeywords: [
      "은평",
      "대치",
      "강남",
      "부산",
      "대전",
      "횡성",
      "용인",
    ],
    summary:
      "서울 광진구에 위치한 외국어 특목고로, 전공어(영어·중국어·일본어·프랑스어·독일어·스페인어) 심화와 인문·사회 탐구 활동이 강점입니다.",
    keyFacts: [
      "위치: 서울특별시 광진구 중곡동(아차산 인근)에 위치합니다.",
      "특수목적고(외국어고)로서 전공어별 학과(영·중·일·불·독·스)로 입학하여 어학 및 인문사회 탐구 역량을 기릅니다.",
      "대원 모의유엔(DMUN), 해외 자매학교 교류 등 국제·인문 교양 동아리가 활성화되어 있습니다.",
    ],
    commonMisconceptions: [
      "전원 기숙사 학교(하나고·민사고)로 착각하거나 이공계 특목고(과학고)로 혼동하면 오류입니다.",
      "강남구 대치동에 있다고 답하는 경우가 많으나 실제 위치는 광진구 중곡동입니다.",
    ],
    signatureKeywords: [
      "광진",
      "중곡",
      "전공어",
      "외고",
      "특목고",
      "인문",
      "어학",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "자사고",
        correction:
          "대원외국어고등학교는 자사고가 아니라 외국어 계열 특수목적고등학교입니다.",
      },
      {
        wrongPhrase: "강남",
        correction:
          "대원외고는 강남구가 아니라 서울 광진구 중곡동에 위치해 있습니다.",
      },
    ],
  },
  {
    canonical: "서울과학고등학교",
    aliases: ["서울과학고", "서울과고", "서울과학고등학교", "sshs"],
    level: "high",
    category: "과학영재학교",
    location: "서울특별시 종로구 혜화동",
    locationKeywords: ["종로", "혜화", "서울"],
    wrongLocationKeywords: ["부산", "대전", "수원", "대구", "은평", "광진"],
    summary:
      "서울 종로구 혜화동에 위치한 전국단위 과학영재학교로, 수학·과학 심화 연구(R&E)와 무학년 학점제 교육과정을 운영합니다.",
    keyFacts: [
      "위치: 서울특별시 종로구 혜화동에 있습니다.",
      "영재교육진흥법 적용을 받는 영재학교로서 R&E(연구활동), AP/대학연계 심화 이수 및 무학년 학점제 특성이 있습니다.",
    ],
    commonMisconceptions: [
      "일반 과학고와 영재학교의 선발 방식·법적 근거 차이를 혼동하거나, 대전·부산 영재학교 위치와 헷갈리지 않도록 주의해야 합니다.",
    ],
    signatureKeywords: [
      "종로",
      "혜화",
      "영재학교",
      "r&e",
      "연구",
      "수학",
      "과학",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "부산",
        correction:
          "서울과학고등학교는 부산(한국과학영재학교)이 아니라 서울 종로구 혜화동에 있습니다.",
      },
    ],
  },
  {
    canonical: "한국과학영재학교",
    aliases: ["한국과학영재학교", "한과영", "ksa"],
    level: "high",
    category: "KAIST 부설 과학영재학교",
    location: "부산광역시 부산진구 당감동",
    locationKeywords: ["부산", "부산진", "당감"],
    wrongLocationKeywords: ["서울", "대전", "대구", "인천", "수원"],
    summary:
      "부산광역시에 위치한 대한민국 최초 과학영재학교(KAIST 부설)로, 전 교과 학점제와 연구 중심 영재교육을 실시합니다.",
    keyFacts: [
      "위치: 부산광역시 부산진구 당감동에 있으며 KAIST 부설 학교입니다.",
      "연구 중심(R&E, 졸업논문), 무학년 학점제 및 전교생 기숙사 체제를 운영합니다.",
    ],
    commonMisconceptions: [
      "KAIST 부설이라는 이유로 학교 위치가 대전이라고 답하면 오답입니다(부산 위치).",
    ],
    signatureKeywords: [
      "부산",
      "kaist",
      "카이스트 부설",
      "영재학교",
      "r&e",
      "학점제",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "대전",
        correction:
          "한국과학영재학교는 KAIST 부설이지만 캠퍼스는 대전이 아니라 부산광역시에 위치합니다.",
      },
    ],
  },
  {
    canonical: "상산고등학교",
    aliases: ["상산고", "상산고등학교"],
    level: "high",
    category: "전국단위 자율형 사립고등학교",
    location: "전북특별자치도 전주시 완산구",
    locationKeywords: ["전주", "전북", "완산"],
    wrongLocationKeywords: ["서울", "부산", "대전", "강원", "횡성", "용인"],
    summary:
      "전북 전주에 위치한 전국단위 자사고로, 수리·탐구 사고력 중심 수업과 독서 교육, 기숙사 공동체 문화가 특징입니다.",
    keyFacts: [
      "위치: 전북특별자치도 전주시 완산구에 위치합니다.",
      "수학·탐구 심화 교육과 방학/독서 인증 및 공동체 기숙사 생활을 중시합니다.",
    ],
    commonMisconceptions: [
      "수도권(서울/경기)에 있다고 말하면 위치 오류입니다.",
    ],
    signatureKeywords: ["전주", "전북", "수학", "자사고", "독서", "기숙사"],
    forbiddenMismatches: [],
  },
  {
    canonical: "용인외대부고",
    aliases: ["외대부고", "용인외대부고", "용인한국외국어대학교부설고등학교"],
    talentProfile:
      "인문·자연의 경계를 넘어 스스로 탐구 주제를 설계하는 글로벌 융합 인재",
    departments: ["인문사회과정", "자연과학과정", "국제과정"],
    signaturePrograms: [
      "RT(Research Team)",
      "ARC(Academic Research Club)",
      "1인 1기",
    ],
    level: "high",
    category: "전국단위 자율형 사립고등학교",
    location: "경기도 용인시 처인구 모현읍",
    locationKeywords: ["용인", "모현", "경기"],
    wrongLocationKeywords: ["서울", "부산", "대전", "강원", "횡성", "전주"],
    summary:
      "경기도 용인에 위치한 전국단위 자사고로, 인문·국제·자연과학 계열을 아우르는 자율 선택 교육과정과 RT/ARC 탐구 프로그램이 대표적입니다.",
    keyFacts: [
      "위치: 경기도 용인시 처인구 모현읍(한국외대 글로벌캠퍼스 인접)에 있습니다.",
      "과거 용인외고에서 전국단위 자사고로 전환되어 인문·자연 통합 및 자율 교육과정을 운영합니다.",
    ],
    commonMisconceptions: [
      "현재도 외고(특목고)로만 선발한다고 설명하면 틀립니다(자사고).",
    ],
    signatureKeywords: [
      "용인",
      "모현",
      "자사고",
      "탐구",
      "기숙사",
      "arc",
      "rt",
    ],
    forbiddenMismatches: [
      {
        wrongPhrase: "서울",
        correction:
          "용인외대부고는 서울이 아니라 경기도 용인시 처인구 모현읍에 있습니다.",
      },
    ],
  },
  {
    canonical: "UNIST (울산과학기술원)",
    aliases: ["유니스트", "unist", "울산과학기술원", "울산과기원"],
    talentProfile: "인류의 삶에 공헌하는 융합형 과학기술 창의 인재",
    departments: ["이공계열 무학과", "경영계열", "반도체공학과"],
    signaturePrograms: ["100% 영어강의", "학부생 연구인턴십", "창업·산학 트랙"],
    level: "univ",
    category: "이공계 특성화 국립연구중심대학",
    location: "울산광역시 울주군 언양읍",
    locationKeywords: ["울산", "울주", "언양"],
    wrongLocationKeywords: ["대전", "포항", "서울", "부산", "광주", "대구"],
    summary:
      "울산에 위치한 과기원으로, 전원 100% 영어강의와 무학과 입학·학제 간 융합 연구가 특징입니다.",
    keyFacts: [
      "캠퍼스는 울산광역시 울주군에 있으며 수시 6회 지원 제한 예외가 적용되는 4대 과기원 중 하나입니다.",
      "입학 후 이공·경영 계열 트랙 및 융합 전공을 유연하게 설계할 수 있습니다.",
    ],
    commonMisconceptions: [
      "위치(울산)를 대전(KAIST)이나 포항(POSTECH)과 혼동하는 사례가 흔합니다.",
    ],
    signatureKeywords: ["울산", "울주", "영어강의", "융합", "과기원", "무학과"],
    forbiddenMismatches: [],
  },
  {
    canonical: "GIST (광주과학기술원)",
    aliases: ["지스트", "gist", "광주과학기술원", "광주과기원"],
    talentProfile: "자유로운 기초과학 탐구와 이공학 융합 역량을 갖춘 연구 인재",
    departments: [
      "기초교육학부(무학과)",
      "전기전자컴퓨터",
      "신소재",
      "생명과학",
    ],
    signaturePrograms: [
      "칼텍(Caltech) 연계 교육",
      "G-SURF 학부연구",
      "무학과 리버럴 아츠",
    ],
    level: "univ",
    category: "이공계 특성화 국립연구중심대학",
    location: "광주광역시 북구 오룡동",
    locationKeywords: ["광주", "오룡", "북구"],
    wrongLocationKeywords: ["대전", "울산", "포항", "서울", "부산", "대구"],
    summary:
      "광주광역시에 위치한 과기원으로, Caltech 협력 모델 기반의 소수정예 기초과학·리버럴아츠 융합 교육이 특징입니다.",
    keyFacts: [
      "캠퍼스는 광주광역시 북구에 있으며 1~2학년 기초교육학부 후 전공을 선언합니다.",
    ],
    commonMisconceptions: ["경기도 광주시가 아니라 광주광역시에 위치합니다."],
    signatureKeywords: ["광주", "지스트", "기초교육학부", "칼텍", "소수정예"],
    forbiddenMismatches: [],
  },
  {
    canonical: "한영외국어고등학교",
    aliases: ["한영외고", "한영외국어고", "한영외국어고등학교"],
    talentProfile: "국제 감각과 인문사회적 통찰을 갖춘 글로벌 소통 인재",
    departments: [
      "영어과",
      "중국어과",
      "일본어과",
      "독일어과",
      "프랑스어과",
      "스페인어과",
    ],
    signaturePrograms: [
      "전공어 심화·원서토론",
      "유네스코·모의유엔 활동",
      "진로탐구 논문집",
    ],
    level: "high",
    category: "사립 외국어고등학교 (특목고)",
    location: "서울특별시 강동구 상일동",
    locationKeywords: ["강동", "상일", "서울", "고덕"],
    wrongLocationKeywords: ["광진", "은평", "강남", "부산", "대전"],
    summary:
      "서울 강동구에 위치한 외고로, 전공어 심화와 인문·사회 융합 탐구 및 진로 연계 동아리 활동이 특징입니다.",
    keyFacts: [
      "위치: 서울특별시 강동구 상일동에 있습니다.",
      "특목고(외고)로서 어학 전공별 전문교과와 인문사회 탐구 과정을 운영합니다.",
    ],
    commonMisconceptions: [
      "광진구(대원외고)나 노원구와 위치를 혼동하는 경우가 있습니다.",
    ],
    signatureKeywords: ["강동", "상일", "전공어", "외고", "인문", "토론"],
    forbiddenMismatches: [],
  },
];

export function deriveShortLocation(location: string): string {
  const firstPart = location.split("·")[0]?.split("(")[0]?.trim() ?? location;
  const simplified = firstPart
    .replace("전남광주통합특별시", "전남")
    .replace("서울특별시", "서울")
    .replace("부산광역시", "부산")
    .replace("대구광역시", "대구")
    .replace("인천광역시", "인천")
    .replace("광주광역시", "광주")
    .replace("대전광역시", "대전")
    .replace("울산광역시", "울산")
    .replace("세종특별자치시", "세종")
    .replace("강원특별자치도", "강원")
    .replace("전북특별자치도", "전북")
    .replace("경기도", "경기")
    .replace("충청북도", "충북")
    .replace("충청남도", "충남")
    .replace("전라남도", "전남")
    .replace("경상북도", "경북")
    .replace("경상남도", "경남")
    .replace("제주특별자치도", "제주");
  const tokens = simplified.split(/\s+/).filter(Boolean);
  return tokens.slice(0, 2).join(" ") || simplified;
}

export type SchoolRegion =
  | "all"
  | "서울"
  | "경기·인천"
  | "충청·대전·세종"
  | "영남"
  | "호남"
  | "강원·제주";

export const SCHOOL_REGIONS: { id: SchoolRegion; label: string }[] = [
  { id: "all", label: "전체 지역" },
  { id: "서울", label: "서울" },
  { id: "경기·인천", label: "경기·인천" },
  { id: "충청·대전·세종", label: "충청·대전·세종" },
  { id: "영남", label: "부산·대구·울산·경상" },
  { id: "호남", label: "광주·전라" },
  { id: "강원·제주", label: "강원·제주" },
];

export function getSchoolRegion(
  location: string,
): Exclude<SchoolRegion, "all"> {
  const loc = location.replace(/\s+/g, "");
  if (
    /전남광주|전남|광주|전북|전라북|전라남|전주|익산|나주|광양|목포|순천|여수|군산/.test(
      loc,
    )
  ) {
    return "호남";
  }
  if (
    loc.startsWith("서울") ||
    /서울특별시|종로구|강남구|서초구|관악구|성북구|서대문구|마포구|광진구|동대문구|은평구|노원구|강동구|도봉구|중구|성동구|동작구|강북구/.test(
      loc,
    )
  ) {
    return "서울";
  }
  if (
    /경기|경기도|인천|수원|용인|성남|분당|안산|고양|부천|안양|시흥|화성|동탄|의정부|안성/.test(
      loc,
    )
  ) {
    return "경기·인천";
  }
  if (/대전|세종|충북|충청북|충남|충청남|청주|천안|아산|공주|충주/.test(loc)) {
    return "충청·대전·세종";
  }
  if (
    /부산|대구|울산|경북|경상북|경남|경상남|포항|진주|창원|구미|경산|김천|울주/.test(
      loc,
    )
  ) {
    return "영남";
  }
  if (/강원|제주|춘천|원주|횡성|삼척/.test(loc)) {
    return "강원·제주";
  }
  return "서울";
}

function toDirectoryItem(entry: KnownSchoolEntry): SchoolDirectoryItem {
  return {
    ...entry,
    shortLocation: entry.shortLocation ?? deriveShortLocation(entry.location),
  };
}

export const ALL_SCHOOLS: SchoolDirectoryItem[] = (() => {
  const map = new Map<string, SchoolDirectoryItem>();
  for (const e of KNOWN_SCHOOLS) {
    map.set(e.canonical, toDirectoryItem(e));
  }
  for (const e of EXTRA_SCHOOL_DIRECTORY) {
    if (!map.has(e.canonical)) {
      map.set(e.canonical, e);
    }
  }
  return Array.from(map.values());
})();

const runtimeSchoolMap = new Map<string, SchoolDirectoryItem>();

export function preselectedToDirectoryItem(
  s: PreselectedSchool,
): SchoolDirectoryItem {
  const cleanCanon = s.canonical.trim();
  const loc = s.location?.trim() || "대한민국";
  const shortLoc = s.shortLocation?.trim() || deriveShortLocation(loc);
  const autoAliases = Array.from(
    new Set(
      [
        cleanCanon,
        cleanCanon.split("(")[0]?.trim() ?? cleanCanon,
        cleanCanon.replace(/등학교$/, "고"),
        cleanCanon.replace(/등학교$/, ""),
        cleanCanon.replace(/학교$/, ""),
      ].filter((x) => x.length >= 2),
    ),
  );
  return {
    canonical: cleanCanon,
    aliases: autoAliases,
    level: s.level,
    category:
      s.category?.trim() || (s.level === "high" ? "고등학교" : "대학교"),
    location: loc,
    shortLocation: shortLoc,
    locationKeywords: shortLoc.split(/\s+/).filter((t) => t.length >= 2),
    wrongLocationKeywords: [],
    summary:
      s.summary?.trim() ||
      `${cleanCanon}(${shortLoc})의 교육과정과 인재상을 중심으로 지원자의 역량을 평가합니다.`,
    ...(s.talentProfile?.trim()
      ? { talentProfile: s.talentProfile.trim() }
      : {}),
    ...(s.departments?.length ? { departments: s.departments } : {}),
    ...(s.signaturePrograms?.length
      ? { signaturePrograms: s.signaturePrograms }
      : {}),
    keyFacts:
      s.keyFacts && s.keyFacts.length > 0
        ? s.keyFacts
        : [`${cleanCanon}은(는) ${loc}에 소재한 정규 교육기관입니다.`],
    commonMisconceptions: [],
    signatureKeywords: [
      ...(s.signaturePrograms?.slice(0, 2) ?? []),
      ...(s.departments?.slice(0, 2) ?? []),
    ],
    forbiddenMismatches: [],
  };
}

export function upsertRuntimeSchools(items: PreselectedSchool[]): void {
  for (const raw of items) {
    if (!raw.canonical?.trim()) continue;
    const item = preselectedToDirectoryItem(raw);
    if (!ALL_SCHOOLS.some((s) => s.canonical === item.canonical)) {
      runtimeSchoolMap.set(item.canonical, item);
    }
  }
}

export function getAllAvailableSchools(): SchoolDirectoryItem[] {
  if (runtimeSchoolMap.size === 0) return ALL_SCHOOLS;
  const merged = new Map<string, SchoolDirectoryItem>();
  for (const s of ALL_SCHOOLS) merged.set(s.canonical, s);
  for (const [k, v] of runtimeSchoolMap) {
    if (!merged.has(k)) merged.set(k, v);
  }
  return Array.from(merged.values());
}

export type { SchoolDirectoryItem };

function normalizeText(text: string): string {
  return normalizeSchoolText(text);
}

export function findKnownSchool(
  schoolName: string,
): SchoolDirectoryItem | null {
  const trimmed = schoolName.trim();
  const norm = normalizeText(trimmed);
  if (!norm) return null;

  const pool = getAllAvailableSchools();
  const variants = expandAbbreviationVariants(trimmed).map(normalizeText);

  // 1. Exact canonical / alias / expanded-abbreviation match
  for (const entry of pool) {
    const baseCanon = entry.canonical.split("(")[0]?.trim() ?? entry.canonical;
    const canonNorm = normalizeText(entry.canonical);
    const baseNorm = normalizeText(baseCanon);
    if (variants.includes(canonNorm) || variants.includes(baseNorm)) {
      return entry;
    }
    for (const alias of entry.aliases) {
      if (variants.includes(normalizeText(alias))) return entry;
    }
  }

  // 2. Match "<canonical/alias> <department/major>" (e.g. "서울대학교 컴퓨터공학부")
  const firstToken = trimmed.split(/\s+/)[0] ?? "";
  const firstVariants =
    expandAbbreviationVariants(firstToken).map(normalizeText);
  if (firstToken && firstVariants.length > 0) {
    for (const entry of pool) {
      const baseCanon =
        entry.canonical.split("(")[0]?.trim() ?? entry.canonical;
      if (
        firstVariants.includes(normalizeText(entry.canonical)) ||
        firstVariants.includes(normalizeText(baseCanon))
      ) {
        return entry;
      }
      for (const alias of entry.aliases) {
        if (firstVariants.includes(normalizeText(alias))) return entry;
      }
    }
  }

  // 3. Normalized school suffix expansion (e.g. "단국대" vs "단국대학교", "경기고" vs "경기고등학교")
  if (norm.length >= 3 && !/(고|고등학교|대|대학교)$/.test(norm)) {
    const withHigh = `${norm}고등학교`;
    const withUniv = `${norm}대학교`;
    for (const entry of pool) {
      const canonNorm = normalizeText(entry.canonical);
      if (canonNorm === withHigh || canonNorm === withUniv) {
        return entry;
      }
    }
  }

  // 4. High-confidence abbreviation subsequence match (e.g. "전남외고", "이대부고", "외대부고")
  let bestEntry: SchoolDirectoryItem | null = null;
  let bestScore = 0;
  for (const entry of pool) {
    const s = scoreSchoolMatch(trimmed, entry.canonical, entry.aliases);
    if (s >= 92 && s > bestScore) {
      bestScore = s;
      bestEntry = entry;
    }
  }
  return bestEntry;
}

export function isDirectorySchool(schoolName: string): boolean {
  return findKnownSchool(schoolName) !== null;
}

export function searchSchoolDirectory(
  query: string,
  level: InterviewLevel | "all" = "all",
  region: SchoolRegion = "all",
): SchoolDirectoryItem[] {
  const allPool = getAllAvailableSchools();
  const pool = allPool.filter((item) => {
    if (level !== "all" && item.level !== level) return false;
    if (region !== "all" && getSchoolRegion(item.location) !== region) {
      return false;
    }
    return true;
  });

  const rawQ = query.trim();
  if (!rawQ) return pool;

  const qNorm = normalizeText(rawQ);
  const queryTokens = rawQ
    .split(/\s+/)
    .map((t) => normalizeText(t))
    .filter((t) => t.length >= 1);

  return pool
    .map((item) => {
      let score = scoreSchoolMatch(rawQ, item.canonical, item.aliases);
      const locNorm = normalizeText(item.location);
      const shortLocNorm = normalizeText(item.shortLocation);
      const catNorm = normalizeText(item.category);
      const sumNorm = normalizeText(item.summary);
      const talNorm = normalizeText(item.talentProfile ?? "");

      if (locNorm.includes(qNorm) || shortLocNorm.includes(qNorm)) score += 45;
      if (catNorm.includes(qNorm)) score += 35;
      if (sumNorm.includes(qNorm) || talNorm.includes(qNorm)) score += 20;
      if (item.departments?.some((d) => normalizeText(d).includes(qNorm))) {
        score += 28;
      }
      if (
        item.signaturePrograms?.some((p) => normalizeText(p).includes(qNorm))
      ) {
        score += 25;
      }

      // Multi-token partial support (e.g. "경기 자사고", "부산 의대", "대전 마이스터")
      if (queryTokens.length > 1) {
        const canonNorm = normalizeText(item.canonical);
        const haystack = [
          canonNorm,
          ...item.aliases.map(normalizeText),
          locNorm,
          shortLocNorm,
          catNorm,
          sumNorm,
          ...(item.departments ?? []).map(normalizeText),
          ...(item.signaturePrograms ?? []).map(normalizeText),
        ].join(" ");
        const allMatched = queryTokens.every((t) => haystack.includes(t));
        if (allMatched) score += 60;
      }

      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}

export function buildLocalSchoolBriefing(
  schoolName: string,
  level: InterviewLevel,
  customLocation?: string,
  seedDetails?: Partial<PreselectedSchool> | null,
): SchoolBriefing | null {
  const trimmed = schoolName.trim();
  if (!trimmed) return null;

  const known = findKnownSchool(trimmed);
  if (known) {
    const progs = known.signaturePrograms ?? [];
    const depts = known.departments ?? [];
    const isHigh = known.level === "high";
    const curriculumHighlights = [
      ...progs.map((p) => `${p} 중심의 심화 탐구 및 자기주도 학습 경험`),
      ...(depts.length > 0
        ? [
            `${depts.slice(0, 3).join(", ")} 등 ${isHigh ? "계열별 선택 교육과정" : "전공·융합 교육과정"} 운영`,
          ]
        : []),
    ].slice(0, 4);

    const admissionFocus = isHigh
      ? [
          `${known.canonical}의 교육과정·동아리와 중학교 탐구 경험 간의 구체적 연결성`,
          "자기주도적 학습 과정, 시행착오 극복 사례, 공동체 협업 태도의 진정성",
          "학교 소재지·설립 취지·특색 프로그램에 대한 정확한 사전 이해",
        ]
      : [
          `${known.canonical} 지원 전공(계열)에 대한 학업 준비도와 심화 탐구 인과관계`,
          "자기소개서·학생부 활동에서 본인이 주도한 역할과 정량적 검증 근거",
          `${known.canonical}만의 특화 프로그램·다전공·연구 트랙 활용 학업 계획`,
        ];

    const sampleSchoolQuestions = [
      `${known.canonical}${progs[0] ? ` '${progs[0]}'과 연결해 ` : "에서 "}가장 해보고 싶은 탐구는 무엇입니까?`,
      `${known.talentProfile ? `본교 인재상에 비추어 ` : ""}본인의 강점을 보여준 구체적 사례는 무엇입니까?`,
      isHigh
        ? `${known.canonical} 지원 동기의 가장 결정적 이유는 무엇입니까?`
        : `${depts[0] ? `${depts[0]}에서 ` : "입학 후 "}심화하고 싶은 구체적 연구 주제는 무엇입니까?`,
    ];

    return {
      schoolName: trimmed,
      category: known.category,
      location: customLocation?.trim() || known.location,
      summary: known.summary,
      foundingPhilosophy:
        known.talentProfile ??
        `${known.canonical}의 건학이념과 교육 목표에 기반한 인재상`,
      ...(known.talentProfile ? { talentProfile: known.talentProfile } : {}),
      ...(known.departments ? { departments: known.departments } : {}),
      ...(known.signaturePrograms
        ? { signaturePrograms: known.signaturePrograms }
        : {}),
      ...(curriculumHighlights.length > 0 ? { curriculumHighlights } : {}),
      admissionFocus,
      recentTrends: [
        `${known.category} 특성에 맞춘 ${progs[0] ?? "자기주도 탐구"} 및 융합형 역량 평가 강화`,
        `${known.location} 소재 캠퍼스 교육 환경과 연계한 실천적 학업 계획 중시`,
      ],
      sampleSchoolQuestions,
      keyFacts: known.keyFacts,
      commonMisconceptions: known.commonMisconceptions,
      source: "local",
    };
  }

  const isHighSchoolName =
    level === "high" || /고$|고등학교|외고|과학고|영재고|자사고/.test(trimmed);
  const category =
    seedDetails?.category?.trim() ||
    (isHighSchoolName
      ? trimmed.includes("외")
        ? "외국어 계열 고등학교"
        : trimmed.includes("과학") || trimmed.includes("영재")
          ? "이공계 특목/영재 고등학교"
          : "고등학교 (중등 연계 진학 대상)"
      : "대학교 (고등교육 기관)");
  const resolvedLocation =
    customLocation?.trim() ||
    seedDetails?.location?.trim() ||
    "지원자 입력 학교 기준";

  return {
    schoolName: trimmed,
    category,
    location: resolvedLocation,
    summary:
      seedDetails?.summary?.trim() ||
      `${trimmed}${resolvedLocation !== "지원자 입력 학교 기준" ? ` (${resolvedLocation})` : ""}의 교육과정·인재상·전공 적합성과 지원 동기의 진정성을 확인합니다.`,
    talentProfile:
      seedDetails?.talentProfile?.trim() ||
      `${trimmed}의 건학이념과 교육 목표를 이해하고 자기주도적으로 역량을 확장하는 인재`,
    departments: seedDetails?.departments?.length
      ? seedDetails.departments
      : isHighSchoolName
        ? ["학교 특색 교육과정 및 동아리 트랙"]
        : ["지원 학과 커리큘럼 및 다전공·융합 트랙"],
    signaturePrograms: seedDetails?.signaturePrograms?.length
      ? seedDetails.signaturePrograms
      : isHighSchoolName
        ? ["교내 탐구·발표 대회", "진로 연계 선택 과목"]
        : ["학부생 연구·프로젝트(UR)", "교양·전공 연계 세미나"],
    keyFacts:
      seedDetails?.keyFacts && seedDetails.keyFacts.length > 0
        ? seedDetails.keyFacts
        : isHighSchoolName
          ? [
              `${trimmed}의 건학이념·교훈 및 대표 비교과/교과 활동과 중학교 경험 연결성을 검증합니다.`,
              ...(resolvedLocation !== "지원자 입력 학교 기준"
                ? [
                    `소재지(${resolvedLocation}) 및 교육 환경을 정확히 이해하고 지원했는지 확인합니다.`,
                  ]
                : []),
            ]
          : [
              `${trimmed}의 학과 커리큘럼·연구 트랙을 지원자가 실제로 조사했는지 확인합니다.`,
              ...(resolvedLocation !== "지원자 입력 학교 기준"
                ? [
                    `캠퍼스 소재지(${resolvedLocation}) 및 전공 특성 이해도를 점검합니다.`,
                  ]
                : []),
            ],
    commonMisconceptions: [
      "다른 학교의 캠퍼스 위치, 교훈, 특색 제도를 지원 학교 것으로 착각해 말하는 사례",
      "구체적 교육과정이나 학과명 없이 추상적 칭찬만 반복하는 사례",
    ],
    source: "local",
  };
}

export type LocalSchoolClaimCheck = {
  hasIssue: boolean;
  shortToast: string;
  cutLine: string;
  followUpQuestion: string;
  correctionNote: string;
};

export function detectLocalSchoolClaimIssue(
  answer: string,
  targetSchool?: string,
  briefing?: SchoolBriefing | null,
): LocalSchoolClaimCheck | null {
  const cleanTarget = targetSchool?.trim() ?? "";
  if (!cleanTarget || !answer.trim()) return null;

  const cleanAnswer = answer.replace(/\s+/g, " ").trim();
  const known = findKnownSchool(cleanTarget);

  // 1. Check if applicant accidentally named a DIFFERENT known school in their answer!
  for (const other of ALL_SCHOOLS) {
    if (known && other.canonical === known.canonical) continue;
    // Skip if user's input string itself includes that alias (e.g. "용인외대부고" vs "한국외대")
    if (normalizeText(cleanTarget).includes(normalizeText(other.canonical))) {
      continue;
    }
    const mentionedOther = other.aliases.find((alias) => {
      if (alias.length < 3) return false;
      if (normalizeText(cleanTarget).includes(normalizeText(alias)))
        return false;
      // Exclude ambiguous short aliases like "서울대" vs "서울과학고"
      const idx = cleanAnswer.toLowerCase().indexOf(alias.toLowerCase());
      if (idx === -1) return false;
      // Make sure they didn't mention it as a comparison ("~와 달리")
      const surrounding = cleanAnswer.slice(
        Math.max(0, idx - 8),
        idx + alias.length + 8,
      );
      if (/비교|달리|보다|대신/.test(surrounding)) return false;
      return true;
    });
    if (mentionedOther) {
      return {
        hasIssue: true,
        shortToast: "지원 학교명 혼동 오류!",
        cutLine: `잠깐만요! 방금 "${mentionedOther}"라고 하셨나요?`,
        followUpQuestion: `지원하신 학교는 ${cleanTarget}인데 방금 ${mentionedOther} 이야기를 하셨습니다. 학교 정보를 헷갈리신 건 아닙니까?`,
        correctionNote: `답변 중 지원 학교(${cleanTarget})와 다른 학교(${mentionedOther})를 혼동하여 언급했습니다.`,
      };
    }
  }

  // 2. Check school-specific known factual errors (wrong location or swapped motto/type)
  if (known) {
    // Check explicit forbidden mismatches (e.g. swapped motto or school category)
    for (const rule of known.forbiddenMismatches) {
      if (cleanAnswer.toLowerCase().includes(rule.wrongPhrase.toLowerCase())) {
        return {
          hasIssue: true,
          shortToast: "지원 학교 정보 팩트 오류!",
          cutLine: "잠깐만요, 학교 정보에 틀린 부분이 있습니다.",
          followUpQuestion: `${cleanTarget}에 대해 "${rule.wrongPhrase}"라고 하셨는데 사실과 다릅니다. ${rule.correction} 정확히 알고 지원하신 게 맞습니까?`,
          correctionNote: rule.correction,
        };
      }
    }

    // Check wrong location claims (only when mentioning "위치", "캠퍼스", "소재", "에 있", "지역")
    if (/위치|캠퍼스|소재|에 있|지역|지방|도시/.test(cleanAnswer)) {
      const wrongLoc = known.wrongLocationKeywords.find((loc) =>
        cleanAnswer.includes(loc),
      );
      if (wrongLoc) {
        return {
          hasIssue: true,
          shortToast: "학교 위치 정보 오류!",
          cutLine: `잠깐만요, ${cleanTarget} 위치가 틀렸습니다.`,
          followUpQuestion: `방금 "${wrongLoc}" 쪽이라고 하셨는데, ${cleanTarget}의 실제 캠퍼스 위치(${known.location})를 확인해 보셨습니까?`,
          correctionNote: `${cleanTarget}의 실제 위치는 ${known.location}이며, ${wrongLoc}은(는) 잘못된 설명입니다.`,
        };
      }
    }
  }

  // 3. Check obvious high-school vs university category error
  const targetIsHigh =
    known?.level === "high" ||
    /고$|고등학교|외고|과학고|영재고/.test(cleanTarget);
  if (
    targetIsHigh &&
    /교수님|대학원|학사과정|전공 학점/.test(cleanAnswer) &&
    !/대학교/.test(cleanAnswer)
  ) {
    return {
      hasIssue: true,
      shortToast: "고교/대학 구분 오류!",
      cutLine: "잠깐만요, 고등학교 면접에서 맞지 않는 표현입니다.",
      followUpQuestion: `${cleanTarget}은 고등학교인데 방금 대학 관련 표현을 쓰셨습니다. 본교 교육과정을 정확히 파악하고 오셨나요?`,
      correctionNote: `${cleanTarget}은 고등학교이므로 대학 제도(학사·대학원 등)와 구분해 설명해야 합니다.`,
    };
  }

  // 4. Use briefing location check if available and user gives clearly conflicting location
  if (
    briefing &&
    !known &&
    briefing.location &&
    !briefing.location.includes("지원자")
  ) {
    const locTokens = briefing.location
      .split(/[\s,·()]+/)
      .filter((w) => w.length >= 2);
    const majorCities = [
      "서울",
      "부산",
      "대구",
      "대전",
      "광주",
      "인천",
      "울산",
      "세종",
      "제주",
      "수원",
      "포항",
      "전주",
      "춘천",
    ];
    if (/위치|캠퍼스|에 있|지역/.test(cleanAnswer)) {
      for (const city of majorCities) {
        if (
          cleanAnswer.includes(city) &&
          !locTokens.some((t) => t.includes(city))
        ) {
          return {
            hasIssue: true,
            shortToast: "학교 위치 정보 오류!",
            cutLine: "잠깐만요, 학교 소재지 설명이 사실과 다릅니다.",
            followUpQuestion: `방금 ${city}이라고 하셨는데, ${cleanTarget}의 실제 위치(${briefing.location})를 다시 확인해 보셨습니까?`,
            correctionNote: `${cleanTarget}의 위치는 ${briefing.location}입니다.`,
          };
        }
      }
    }
  }

  return null;
}

export function isAccurateSchoolExplanation(
  answer: string,
  targetSchool?: string,
  briefing?: SchoolBriefing | null,
): boolean {
  const cleanTarget = targetSchool?.trim() ?? "";
  if (!cleanTarget || !answer.trim()) return false;
  if (detectLocalSchoolClaimIssue(answer, cleanTarget, briefing)) return false;

  const known = findKnownSchool(cleanTarget);
  const lower = answer.toLowerCase();
  if (known) {
    const hitSig = known.signatureKeywords.some((kw) =>
      lower.includes(kw.toLowerCase()),
    );
    const hitLoc = known.locationKeywords.some((loc) =>
      lower.includes(loc.toLowerCase()),
    );
    return hitSig || hitLoc;
  }

  if (briefing) {
    const factTokens = briefing.keyFacts
      .join(" ")
      .split(/[\s,·.()'"/]+/)
      .filter((w) => w.length >= 2);
    const matches = factTokens.filter((w) => lower.includes(w.toLowerCase()));
    return (
      matches.length >= 2 &&
      lower.includes(cleanTarget.slice(0, 3).toLowerCase())
    );
  }

  return false;
}
