import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { EXAM_SUBJECTS, EXAMS, examMaxPoints, getExamSourceLabel } from '../exams'
import { getStudentKey } from '../lib/examProgress'
import './ExamHomePage.css'

function ExamHomePage() {
  const studentKey = getStudentKey(localStorage.getItem('alma-exam-name'))

  return (
    <section className="exam-page">
      <span className="kicker">Раздел для учеников</span>
      <h1 className="page-title">Подготовка к экзаменам</h1>
      <p className="exam-lead">
        Пробники по ОГЭ и ЕГЭ: объективные задания проверяются в браузере
        сразу по ключу варианта, письменные работы — через ИИ по условиям и
        критериям. Баллы проставляются автоматически, ошибки объясняются, а
        после результата предлагается индивидуальный курс устранения пробелов.
      </p>

      <div className="exam-subjects">
        {EXAM_SUBJECTS.map((subject) => {
          const Icon = subject.icon
          const exams = EXAMS.filter((exam) => exam.subjectId === subject.id)

          return (
            <article className="exam-subject" key={subject.id}>
              <span className="exam-subject-icon" aria-hidden="true">
                <Icon size={26} strokeWidth={1.6} />
              </span>
              <h2 className="exam-subject-title">{subject.title}</h2>
              <p className="exam-subject-text">
                {subject.examTypes.map((type) => type.label).join(' и ')}{' '}
                · пробники с автоматической проверкой
              </p>

              <ul className="exam-subject-list">
                {exams.map((exam) => (
                  <li key={exam.id}>
                    <Link to={`/exams/${exam.id}`} className="exam-subject-link">
                      <span>
                        {exam.title}
                        <span className="exam-subject-meta">
                          {exam.tasks.length} заданий ·{' '}
                          {examMaxPoints(exam)}{' '}
                          баллов · {getExamSourceLabel(exam)}
                        </span>
                      </span>
                      <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </article>
          )
        })}
      </div>

      <div className="exam-note">
        <p>
          Текущий прогресс хранится в этом браузере под именем{' '}
          <strong>{studentKey}</strong> — без регистрации и паролей. Имена
          школьников у разных учеников не путаются.
        </p>
      </div>
    </section>
  )
}

export default ExamHomePage
