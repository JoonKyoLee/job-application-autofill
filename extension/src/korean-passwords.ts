// 비밀번호 칸에서는 보통 한글 입력이 꺼져 "안녕"이 "dkssud"으로 들어간다.
// 강도 검사 라이브러리는 이런 말을 알지 못하므로 흔한 말을 직접 알려준다. 흔한 순서로 적는다
const COMMON_WORDS = [
  "비밀번호", "사랑해", "안녕하세요", "안녕", "사랑", "대한민국", "패스워드", "암호",
  "사랑해요", "사랑합니다", "감사합니다", "고마워", "미안해", "반갑습니다", "안녕하십니까",
  "한국", "서울", "부산", "대구", "인천", "광주", "대전", "울산", "제주도", "독도", "우리나라",
  "엄마", "아빠", "가족", "우리집", "친구", "아들", "행복", "행복하자", "건강", "화이팅", "파이팅",
  "할수있다", "최고", "천사", "공주", "왕자", "바보", "멍청이", "강아지", "고양이", "호랑이", "토끼",
  "취업", "취뽀", "합격", "최종합격", "취업성공", "합격하자", "입사", "지원서", "자기소개서", "이력서",
  "회사", "학교", "대학교", "학생", "선생님", "컴퓨터", "인터넷", "네이버", "카카오", "구글", "삼성",
  "로그인", "관리자", "테스트", "아이디", "홍길동", "김치", "치킨", "커피", "축구", "야구", "게임",
  "가나다라", "가나다라마바사", "가나다", "하나둘셋", "일이삼사", "동해물과백두산이", "무궁화",
  "봄", "여름", "가을", "겨울", "하늘", "바다", "태양", "오늘", "내일", "영원히", "나는", "너를", "우리",
];

const INITIALS = [
  "r", "R", "s", "e", "E", "f", "a", "q", "Q", "t", "T", "d", "w", "W", "c", "z", "x", "v", "g",
];
const VOWELS = [
  "k", "o", "i", "O", "j", "p", "u", "P", "h", "hk", "ho", "hl", "y", "n", "nj", "np", "nl", "b",
  "m", "ml", "l",
];
const FINALS = [
  "", "r", "R", "rt", "s", "sw", "sg", "e", "f", "fr", "fa", "fq", "ft", "fx", "fv", "fg", "a", "q",
  "qt", "t", "T", "d", "w", "c", "z", "x", "v", "g",
];

const FIRST_SYLLABLE = "가".charCodeAt(0);
const LAST_SYLLABLE = "힣".charCodeAt(0);

// 완성된 글자를 두벌식 자판에서 누르는 영문 키로 바꾼다
export function toKeystrokes(text: string): string {
  return Array.from(text.normalize("NFC"), (char) => {
    const code = char.charCodeAt(0);
    if (code < FIRST_SYLLABLE || code > LAST_SYLLABLE) return char;
    // 유니코드의 한글은 초성, 중성, 종성 순서로 놓여 있어 계산으로 나눌 수 있다
    const index = code - FIRST_SYLLABLE;
    const initial = Math.floor(index / (VOWELS.length * FINALS.length));
    const vowel = Math.floor(index / FINALS.length) % VOWELS.length;
    const final = index % FINALS.length;
    return `${INITIALS[initial]}${VOWELS[vowel]}${FINALS[final]}`;
  }).join("");
}

// 라이브러리가 비밀번호를 소문자로 바꿔 비교하므로 사전도 소문자로 만든다
export const KOREAN_PASSWORDS: string[] = COMMON_WORDS.flatMap((word) => [
  toKeystrokes(word).toLowerCase(),
  word,
]);
