import Link from 'next/link';

const descriptions = [
  'Xây nền tảng từ vựng, phát âm và khả năng sử dụng tiếng Anh trong những tình huống quen thuộc.',
  'Luyện diễn đạt ý kiến, hỏi đáp và trình bày bằng tiếng Anh qua các hoạt động thực hành.'
];

export function ProgramCards({ programs }) {
  return <div className="programs">{programs.map((program, index) => (
    <article className="program" key={program}>
      <h2>{program}</h2><p>{descriptions[index]}</p>
      <Link href={{ pathname:'/dang-ky-hoc-thu', query:{ program } }}>Đăng ký học thử</Link>
    </article>
  ))}</div>;
}
