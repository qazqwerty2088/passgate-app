import type { InterviewLevel } from "./types.ts";

export type SchoolTypeInfo = {
  id: string;
  level: InterviewLevel;
  title: string;
  shortLabel: string;
  searchHintKeyword: string;
  examples: string[];
  summary: string;
  curriculumFocus: string;
  admissionRoute: string;
  interviewFocus: string;
};

export const HIGH_SCHOOL_TYPES: SchoolTypeInfo[] = [
  {
    id: "general-high",
    level: "high",
    title: "일반고등학교 (일반고)",
    shortLabel: "일반고",
    searchHintKeyword: "일반고",
    examples: ["지역 배정 공·사립 일반고", "과학중점·인공지능중점 일반고"],
    summary:
      "가장 보편적인 인문·자연계 고등학교로, 고교학점제 아래 다양한 진로·선택 과목을 균형 있게 배울 수 있습니다.",
    curriculumFocus:
      "국·영·수·탐구 기본 교과와 진로에 맞춘 선택과목(심화·융합 과목, 중점학급 등)을 폭넓게 이수합니다.",
    admissionRoute:
      "지역별 후기 전형(선지원·추첨 배정)으로 입학하며, 대학 입시에서는 수시(학생부교과·종합)·정시 전반을 폭넓게 준비합니다.",
    interviewFocus:
      "별도 입학 면접이 없는 지역이 많지만, 학교 내 중점학급·기숙사·장학 선발이나 이후 대입 면접에서는 선택과목과 세특(교과 탐구) 연결성을 봅니다.",
  },
  {
    id: "special-science-high",
    level: "high",
    title: "특목고 — 과학고등학교 · 영재학교",
    shortLabel: "과학고 · 영재학교",
    searchHintKeyword: "과학고",
    examples: [
      "한성과학고 · 경기북과학고 · 부산일과학고",
      "한국과학영재학교(한과영) · 서울과학고 · 세종과영",
    ],
    summary:
      "수학·과학 분야에 잠재력이 큰 학생을 위해 심화 실험, R&E 연구, 과제 탐구 중심의 이공계 수업을 집중 운영합니다.",
    curriculumFocus:
      "일반 고교 과정보다 빠른 심화 수학·과학, 대학 연계 연구(R&E), 연구 발표 및 과학 실험 프로젝트 비중이 매우 높습니다.",
    admissionRoute:
      "영재학교는 전국단위 영재성 검사·캠프로 선발(전기)하고, 과학고는 광역단위 자기주도학습전형(서류·소집면접)으로 선발합니다.",
    interviewFocus:
      "공식을 단순히 외웠는지보다 '왜 이런 현상이 생기는가'를 스스로 실험·증명해 본 탐구 과정과 수학·과학 기본 개념의 정확한 이해를 묻습니다.",
  },
  {
    id: "special-foreign-intl-high",
    level: "high",
    title: "특목고 — 외국어고등학교 · 국제고등학교",
    shortLabel: "외고 · 국제고",
    searchHintKeyword: "외국어고",
    examples: [
      "전남외국어고(전남외고) · 대원외고 · 경기외고",
      "서울국제고 · 인천국제고 · 청심국제고",
    ],
    summary:
      "외국어(영어·중국어·일본어·독일어·프랑스어 등) 심화 교육과 국제사회·인문사회 탐구를 집중적으로 배우는 학교입니다.",
    curriculumFocus:
      "외고는 전공 외국어 전문교과 이수 비중이 높고, 국제고는 영어 기반 국제정치·경제·비교문화 등 글로벌 인문사회 교과를 깊게 다룹니다.",
    admissionRoute:
      "후기 전형에서 영어 내신 등급과 자기소개서·생활기록부 기반 자기주도학습전형(면접 포함)으로 선발합니다.",
    interviewFocus:
      "어학 성적이나 활동 나열보다 그 언어나 사회 이슈에 관심을 갖게 된 계기, 스스로 자료를 찾아 비교·분석한 독서·탐구 경험을 깊이 확인합니다.",
  },
  {
    id: "autonomous-private-high",
    level: "high",
    title: "자율형 사립고등학교 (자사고)",
    shortLabel: "자사고 (전국·광역)",
    searchHintKeyword: "자사고",
    examples: [
      "하나고 · 민족사관고(민사고) · 외대부고 · 상산고",
      "휘문고 · 세화고 · 충남삼성고 · 해운대고",
    ],
    summary:
      "사립학교가 건학이념에 맞춰 교육과정을 자율적으로 편성해, 무학년 선택수업·과제연구·1인 2기 등 특색 프로그램을 운영하는 학교입니다.",
    curriculumFocus:
      "기초 교과는 물론 토론·논술·학술 연구·예체능 활동 등 학교별 고유 커리큘럼과 심화 선택과목 개설 폭이 넓습니다.",
    admissionRoute:
      "전국단위(지역 무관) 또는 광역단위(시·도 내)로 모집하며, 내신과 자기소개서·생활기록부 기반 면접을 거칩니다.",
    interviewFocus:
      "지원 학교의 실제 프로그램과 인재상을 제대로 알고 왔는지, 기숙·자율 학습 환경 속에서 스스로 계획을 세우고 공동체와 협업할 수 있는지 점검합니다.",
  },
  {
    id: "autonomous-public-high",
    level: "high",
    title: "자율형 공립고등학교 (자공고 2.0)",
    shortLabel: "자공고",
    searchHintKeyword: "자율",
    examples: ["지역별 교육청 지정 자율형 공립고 2.0 지정교"],
    summary:
      "공립 일반고의 학비 부담은 유지하면서도 지자체·대학·기업과 협약을 맺어 특화된 교과목과 지역 연계 프로젝트를 운영하는 학교입니다.",
    curriculumFocus:
      "지역 대학 교수·산업체 전문가 연계 특강, AI·바이오·인문 지역특화 교과 등 일반고 대비 확장된 교육과정을 운영합니다.",
    admissionRoute:
      "대부분 일반고 후기 배정 또는 지역 우선 선발 트랙을 따르며, 학생부종합전형 대비에 유리한 특색 비교과 기회를 제공합니다.",
    interviewFocus:
      "지역·협약 특화 프로그램이 본인 진로와 어떻게 연결되는지, 학교가 제공한 환경에서 능동적으로 참여한 경험이 있는지 봅니다.",
  },
  {
    id: "special-meister-arts-high",
    level: "high",
    title: "특목고 — 마이스터고 · 예술고 · 체육고",
    shortLabel: "마이스터고 · 예고 · 체고",
    searchHintKeyword: "마이스터",
    examples: [
      "대덕소프트웨어마이스터고(대덕소마고) · 미림마이스터고",
      "서울예고 · 계원예고 · 서울체고",
    ],
    summary:
      "특정 산업 분야의 영 마이스터(전문 기술 인재)나 예술·체육 분야의 실기 전문가 양성을 목표로 운영되는 특수목적고입니다.",
    curriculumFocus:
      "마이스터고는 산업체 현장 맞춘 실무·프로젝트·기숙사 교육이 중심이며, 예고·체고는 전공 실기·연습과 일반 교양을 병행합니다.",
    admissionRoute:
      "전기에 학업성적·적성검사·실기·심층면접 등을 통해 선발합니다(마이스터고는 졸업 후 우수 기업 취업·선취업 후진학 비율이 높음).",
    interviewFocus:
      "해당 기술·예술·체육 분야에 대한 꾸준한 열정과 입학 후 현장 중심·실기 중심의 고된 훈련 과정을 완주할 의지·협업 태도를 봅니다.",
  },
  {
    id: "vocational-high",
    level: "high",
    title: "특성화고등학교 (특성화고)",
    shortLabel: "특성화고",
    searchHintKeyword: "디지털",
    examples: [
      "선린인터넷고(선린인고) · 한국디지털미디어고(디미고)",
      "지역 공업·상업·보건·조리·관광 특성화고",
    ],
    summary:
      "IT·반도체·디자인·금융·보건·조리 등 특정 직무 분야의 소질과 적성을 살려 실무 능력과 자격증·포트폴리오를 기르는 학교입니다.",
    curriculumFocus:
      "일반 교과 비중을 줄이고 전공 실습, 국가기술자격 취득, 프로젝트 작품 제작, 산학 일체형 도제 교육 등을 집중 이수합니다.",
    admissionRoute:
      "전기에 특별전형(미래인재·취업희망·가업승계 등)과 일반전형으로 선발하며, 졸업 후 취업 또는 특성화고 특별전형·재직자전형 대학 진학을 선택합니다.",
    interviewFocus:
      "지원 학과와 미래 진로(취업/진학 계획)가 얼마나 구체적인지, 중학교 때 관련 분야에 보인 실제 관심과 성실한 출결·태도를 중시합니다.",
  },
];

export const UNIVERSITY_TYPES: SchoolTypeInfo[] = [
  {
    id: "general-comprehensive-univ",
    level: "univ",
    title: "일반 4년제 종합대학교 (국·공립 / 사립)",
    shortLabel: "4년제 종합대",
    searchHintKeyword: "종합대",
    examples: [
      "거점국립대 (서울대 · 부산대 · 경북대 · 전남대 · 충남대 등)",
      "사립 종합대 (연세대 · 고려대 · 성균관대 · 건국대 · 인하대 등)",
    ],
    summary:
      "인문·사회·자연과학·공학·의약·예술 등 다양한 단과대학을 갖추고 학문 연구와 전공 교육을 폭넓게 운영하는 기본 4년제 대학입니다.",
    curriculumFocus:
      "전공 심화뿐 아니라 복수전공·부전공·연계전공·자유전공학부가 활발하며, 국·공립대는 상대적으로 낮은 등록금과 지역·기초학문 기반이 강점입니다.",
    admissionRoute:
      "수시(학생부교과·학생부종합·논술)와 정시(수능)로 선발하며 수시 최대 6회 지원 제한이 적용됩니다.",
    interviewFocus:
      "지원 학과와 고교 시절 탐구·교과 성취도(세특·생기부) 간의 연결고리, 학업 역량의 깊이, 전공 개념에 대한 자기만의 이해도를 날카롭게 확인합니다.",
  },
  {
    id: "science-tech-institute",
    level: "univ",
    title: "이공계 특성화대학 (과기원 · 포스텍 · KENTECH)",
    shortLabel: "과기원 · 이공계특성화대",
    searchHintKeyword: "과학기술원",
    examples: [
      "KAIST(카이스트) · POSTECH(포스텍) · UNIST · GIST · DGIST",
      "KENTECH(한국에너지공과대학교)",
    ],
    summary:
      "국가 과학기술·에너지 혁신 인재를 기르기 위해 특별법 등으로 설립된 연구중심 대학으로, 소수정예 밀착 교육과 학부 연구 환경이 뛰어납니다.",
    curriculumFocus:
      "대부분 1학년 무학과(단일계열)로 입학해 기초과학·코딩을 익힌 뒤 전공을 정하며, 학부생 연구참여(URP/UGRP)·장학 혜택이 풍부합니다.",
    admissionRoute:
      "KAIST·UNIST·GIST·DGIST·KENTECH 등은 일반대 수시 6회 지원 제한에 포함되지 않는 특별법 대학(포스텍은 일반대 수시 6회에 포함)입니다.",
    interviewFocus:
      "수학·과학 구술 풀이나 기존 탐구에서 '왜 그 가설과 변인을 잡았는지', 실패와 오차를 어떻게 검증했는지 연구자적 태도를 집요하게 묻습니다.",
  },
  {
    id: "special-purpose-univ",
    level: "univ",
    title: "특수목적대학교 (교육대 · 사관학교 · 경찰대 · 한예종)",
    shortLabel: "교대 · 사관 · 특수대",
    searchHintKeyword: "교육대",
    examples: [
      "서울교대 · 경인교대 · 한국교원대 · 부산교대 등 전국 교대",
      "육·해·공군사관학교 · 국군간호사관학교 · 경찰대학 · 한국예술종합학교",
    ],
    summary:
      "초등교원, 정예 장교·경찰 간부, 예술 전문가 등 명확한 국가·전문 직역 인재를 양성하기 위해 설립된 특수목적 고등교육 기관입니다.",
    curriculumFocus:
      "교육대는 초등 전 교과 교수법·교육실습, 사관·경찰대는 군사·치안·학문 융합과 공동체 생활, 한예종은 실기·창작 집중 과정을 운영합니다.",
    admissionRoute:
      "사관학교·경찰대·한예종은 1차 필기/실기 시험과 체력·심층면접을 별도 일정으로 진행해 수시 6회 제한과 무관하게 지원 가능합니다(교대는 수시 6회 포함).",
    interviewFocus:
      "직업적 사명감, 공적 책임감, 교직/공직 적·인성 딜레마 상황에서의 판단 기준과 공동체 윤리를 특히 비중 있게 평가합니다.",
  },
  {
    id: "junior-college",
    level: "univ",
    title: "전문대학 (2·3년제 / 간호 4년제 실무중심대학)",
    shortLabel: "전문대학 (2~3년제)",
    searchHintKeyword: "전문대",
    examples: [
      "인하공전 · 동양미래대 · 서울예대 · 연성대 · 영진전문대",
      "대구보건대 · 대전보건대 · 울산과학대 등",
    ],
    summary:
      "국가직무능력표준(NCS) 기반의 현장 실무·자격 취득·산학협력을 통해 졸업 후 곧바로 전문 직업인으로 진출하도록 돕는 실용 대학입니다.",
    curriculumFocus:
      "이론보다 실습·캡스톤·기업 주문식 교육 비중이 높으며, 간호학과(4년제)나 전공심화과정을 통해 4년제 학사 학위를 취득할 수도 있습니다.",
    admissionRoute:
      "수시 1·2차 지원 횟수 제한 없이 지원 가능하며, 내신·면접·실기(항공·예술·보건 등) 비중이 큽니다.",
    interviewFocus:
      "지원 직무에 대한 현실적인 이해, 서비스·협업·성실한 현장 태도, 입학 후 자격증 취득과 취업 목표의 명확성을 중요하게 확인합니다.",
  },
  {
    id: "polytechnic-open-univ",
    level: "univ",
    title: "기능·산업·원격대학 (폴리텍 · 방통대 등)",
    shortLabel: "폴리텍 · 원격대",
    searchHintKeyword: "폴리텍",
    examples: [
      "한국폴리텍대학",
      "한국방송통신대학교(방통대)",
      "한국전통문화대",
    ],
    summary:
      "국가 산업현장 맞춤형 기술 교육(폴리텍)이나 시간·공간 제약 없이 학위를 취득하는 원격·평생 고등교육 기관입니다.",
    curriculumFocus:
      "폴리텍은 최신 산업 장비 실습과 높은 취업 연계가 특징이며, 방송대·원격대는 온라인 강의와 출석 수업 병행으로 자기주도 학습 유연성이 큽니다.",
    admissionRoute:
      "정시·수시 외 별도 모집이나 서류·면접 전형 등 다양한 경로로 입학할 수 있어 재직자·만학도·기술 특기생에게 열려 있습니다.",
    interviewFocus:
      "실무 기술 습득 목적이나 학습 지속 계획(일·학습 병행 관리 등), 지원 분야에 대한 진지한 실행 의지를 확인합니다.",
  },
];
