import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, FileText, RefreshCw, Sparkles, X } from 'lucide-react'
import { gradeEssay, gradeLiteracy, generateLesson } from '../teacher/ai'
import { examMaxPoints, getExamById } from '../exams'
import { buildGapMap, buildRetakePlan } from '../exams/gaps'
import {
  countWords,
  essayChoice,
  essayText,
  gradeTask,
  isAnswered,
  needsAiCheck,
  validateAnswer,
} from '../exams/grade'
import {
  countByCategory,
  egeThresholds,
  literacyRows,
  scaleMark,
} from '../exams/literacy'
import { getStudentKey, loadAttempt, saveAttempt } from '../lib/examProgress'
import './ExamTestPage.css'

const STUDENT_STORAGE_KEY = 'alma-exam-name'

function examLabel(exam) {
  return exam.exam === 'OGE' ? 'ОГЭ' : 'ЕГЭ'
}

// Склонение слова «слово» по количеству: 0 слов, 1 слово, 2 слова, 5 слов.
function pluralWords(count) {
  const mod10 = count % 10
  const mod100 = count % 100

  if (mod10 === 1 && mod100 !== 11) return 'слово'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'слова'
  return 'слов'
}

function ExamTestPage() {
  const { examId } = useParams()
  const exam = getExamById(examId)

  const [phase, setPhase] = useState('intro')
  const [answers, setAnswers] = useState(() => {
    const saved = loadAttempt(
      getStudentKey(localStorage.getItem(STUDENT_STORAGE_KEY)),
      exam?.id,
    )
    return saved?.answers || {}
  })
  const [result, setResult] = useState(null)
  const [course, setCourse] = useState(null)
  const [retakeExam, setRetakeExam] = useState(null)
  const [activeSkill, setActiveSkill] = useState('')
  const [lessonLoading, setLessonLoading] = useState('')
  const [lessonError, setLessonError] = useState('')
  const [lessonAnswers, setLessonAnswers] = useState({})
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const [studentName, setStudentName] = useState(
    () => localStorage.getItem(STUDENT_STORAGE_KEY) || '',
  )
  const [completedLessons, setCompletedLessons] = useState([])

  const studentKey = getStudentKey(studentName)
  const savedAnswers = Object.keys(answers).length > 0
  // Повторная работа по слабым умениям: набор заданий из варианта.
  const activeExam = retakeExam || exam

  if (!exam) {
    return <Navigate to="/exams" replace />
  }

  function persist(targetAnswers = answers) {
    saveAttempt(studentKey, exam.id, targetAnswers)
  }

  function start() {
    persist()
    setPhase('taking')
  }

  // Обновление через функциональный setState: обработчики не читают
  // устаревшее состояние, поэтому серия быстрых кликов не теряет ответы.
  function updateAnswer(taskId, valueOrUpdater) {
    setAnswers((prev) => {
      const value =
        typeof valueOrUpdater === 'function'
          ? valueOrUpdater(prev[taskId])
          : valueOrUpdater
      const next = { ...prev, [taskId]: value }
      saveAttempt(studentKey, exam.id, next)
      return next
    })
  }

  function toggleDigit(taskId, digit) {
    updateAnswer(taskId, (current) => {
      const list = Array.isArray(current) ? current : []
      return list.includes(digit)
        ? list.filter((item) => item !== digit)
        : [...list, digit].sort((a, b) => a - b)
    })
  }

  async function submit() {
    if (!exam) return

    for (let index = 0; index < activeExam.tasks.length; index += 1) {
      const task = activeExam.tasks[index]
      const message = validateAnswer(task, answers[task.id])

      if (message) {
        const label = task.text || task.intro || task.title || ''
        setError(`${message} Задание ${task.number ?? index + 1}: ${label}`)
        return
      }
    }

    setError('')
    setChecking(true)

    try {
      // Объективные задания считаем в браузере по ключу варианта.
      // Развёрнутые работы уходят в ИИ двумя запросами: баллы по содержательным
      // критериям (grade) и список ошибок с цитатами (literacy). Баллы за
      // грамотность (ГК1–ГК4/ФК1 и К7–К10) по списку ошибок считает код ниже.
      const localResults = []
      const aiIndexes = []

      activeExam.tasks.forEach((task, index) => {
        if (needsAiCheck(task)) {
          aiIndexes.push(index)
          return
        }

        localResults.push({ taskIndex: index, ...gradeTask(task, answers[task.id]) })
      })

      let aiResults = []
      let literacyBlock = null
      let criteriaScores = {}

      if (aiIndexes.length > 0) {
        const works = aiIndexes.map((index) => {
          const task = exam.tasks[index]
          return {
            id: task.id,
            title: task.title || 'Письменная работа',
            text: essayText(answers[task.id]),
          }
        })

        const common = {
          subject: exam.subjectTitle,
          grade: exam.grade,
        }

        // Содержательные критерии: грамотность (К7–К10 ЕГЭ) считает код
        // по списку ошибок, поэтому модели её не отправляем.
        const computedCodes = ['К7', 'К8', 'К9', 'К10']
        const contentCriteria = (task) => {
          const defs = (task.criteria || []).filter(
            (criterion) => !computedCodes.includes(criterion.code),
          )

          return defs.map((criterion) => ({
            id: criterion.code,
            title: criterion.name,
            description: criterion.levels?.[0]?.text || '',
            maxScore: criterion.max,
          }))
        }

        const gradePromises = aiIndexes.map((index) => {
          const task = exam.tasks[index]
          const choiceId = essayChoice(answers[task.id])
          const choice = (task.choices || []).find((item) => item.id === choiceId)

          return gradeEssay({
            ...common,
            taskTitle: `${examLabel(exam)}, задание ${task.number}: ${task.title || 'письменная работа'}`,
            assignment: [task.intro || '', choice ? `Выбранная тема: «${choice.topic}»` : '']
              .filter(Boolean)
              .join(' '),
            criteria: contentCriteria(task),
            text: essayText(answers[task.id]),
          })
        })

        // Оба типа запросов идут параллельно: суммарно всё равно быстрее минуты.
        const [gradedEssays, literacyPayload] = await Promise.all([
          Promise.all(gradePromises),
          gradeLiteracy({ ...common, works }),
        ])

        aiResults = gradedEssays.map((payload, payloadIndex) => {
          const originalIndex = aiIndexes[payloadIndex]
          const task = exam.tasks[originalIndex]
          const defs = contentCriteria(task)
          const contentEarned = payload.criteria.reduce(
            (sum, item) => sum + item.score,
            0,
          )
          const contentMax = defs.reduce((sum, item) => sum + item.maxScore, 0)

          return {
            taskIndex: originalIndex,
            kind: task.kind,
            // Сочинение считается выполненным, только если набран максимум:
            // недобранные баллы попадают в курс по ошибкам.
            ok: contentMax > 0 && contentEarned >= contentMax,
            earned: contentEarned,
            maxPoints: contentMax,
            correctAnswer: '',
            explanation: '',
            feedback:
              contentEarned < contentMax
                ? 'Часть критериев выполнена не полностью — смотрите разбор по критериям ниже.'
                : '',
          }
        })

        literacyBlock = buildLiteracy(literacyPayload?.errors || [], works)

        criteriaScores = Object.fromEntries(
          gradedEssays.map((payload, payloadIndex) => {
            const task = exam.tasks[aiIndexes[payloadIndex]]

            return [
              task.id,
              payload.criteria.map((item) => {
                const def = (task.criteria || []).find(
                  (criterion) => criterion.code === item.id,
                )

                return {
                  code: item.id,
                  name: def?.name || '',
                  max: item.maxScore,
                  score: item.score,
                  comment: item.comment,
                }
              }),
            ]
          }),
        )
      }

      const results = [...localResults, ...aiResults].sort(
        (a, b) => a.taskIndex - b.taskIndex,
      )
      const literacyEarned = (literacyBlock?.rows || []).reduce(
        (sum, row) => sum + row.earned,
        0,
      )
      const totalEarned =
        results.reduce((sum, item) => sum + (Number(item.earned) || 0), 0) +
        literacyEarned
      const maxTotal = activeExam.maxPrimary || examMaxPoints(activeExam)

      setResult({
        results,
        totalEarned,
        maxPoints: maxTotal,
        criteriaScores,
        literacy: literacyBlock,
        mark: retakeExam ? '' : scaleMark(exam.scale, totalEarned),
        retake: Boolean(retakeExam),
      })
      setPhase('results')
      persist()
    } catch (err) {
      setError(err.message || 'Не удалось проверить работу. Попробуйте ещё раз.')
      setPhase('taking')
    } finally {
      setChecking(false)
    }
  }

  // Строки грамотности по официальным порогам из списка ошибок модели.
  // ОГЭ: общие критерии ГК1–ГК4 и ФК1 на изложение и сочинение вместе
  // (если суммарно не менее minWords слов). ЕГЭ: критерии К7–К10 сочинения.
  function buildLiteracy(errors, works) {
    const counts = countByCategory(errors)
    const essayTasks = activeExam.tasks.filter((task) => needsAiCheck(task))
    const CATEGORY_BY_CODE = {
      'К7': 'орфографическая',
      'К8': 'пунктуационная',
      'К9': 'грамматическая',
      'К10': 'речевая',
    }

    if (exam.literacy) {
      const words = (exam.literacy.appliesTo || []).reduce(
        (sum, taskId) => sum + countWords(essayText(answers[taskId])),
        0,
      )
      const applied = words >= Number(exam.literacy.minWords || 0)

      return {
        title: 'Грамотность: изложение и сочинение вместе',
        errors,
        works,
        applied,
        words,
        minWords: exam.literacy.minWords,
        rows: applied
          ? literacyRows(
              exam.literacy.criteria,
              counts,
              (criterion) => criterion.category,
              (criterion) => criterion.thresholds,
            )
          : literacyRows(
              exam.literacy.criteria,
              {},
              (criterion) => criterion.category,
              (criterion) => criterion.thresholds,
            ),
      }
    }

    // ЕГЭ: грамотность — часть критериев сочинения К7–К10.
    const defs = (essayTasks[0]?.criteria || []).filter((criterion) =>
      Object.hasOwn(CATEGORY_BY_CODE, criterion.code),
    )

    if (defs.length === 0) return null

    return {
      title: 'Грамотность: К7–К10 по сочинению',
      errors,
      works,
      applied: true,
      rows: literacyRows(
        defs,
        counts,
        (criterion) => CATEGORY_BY_CODE[criterion.code],
        (criterion) => egeThresholds(criterion.max),
      ),
    }
  }


  function runCourse() {
    if (!exam || !result) return

    // Карта пробелов строится локально по результатам проверки: ИИ нужен
    // только для уроков, и то по одному умению в момент открытия.
    const gaps = buildGapMap(
      exam,
      result.results,
      result.literacy,
      result.literacy?.applied !== false,
    )

    setCourse({ gaps, lessons: {} })
    setActiveSkill('')
    setCompletedLessons([])
    setLessonError('')
    setPhase('course')
  }

  // Урок по одному умению генерируется в момент открытия.
  async function openLesson(skillId) {
    if (course?.lessons[skillId]) {
      setActiveSkill(skillId)
      return
    }

    const gap = course?.gaps.find((item) => item.skillId === skillId)
    if (!gap) return

    setLessonLoading(skillId)
    setLessonError('')

    try {
      const payload = await generateLesson({
        subject: exam.subjectTitle,
        grade: exam.grade,
        skillTitle: gap.title,
        skillDescription: gap.hint,
      })

      setCourse((prev) => ({
        ...prev,
        lessons: { ...prev.lessons, [skillId]: payload },
      }))
      setActiveSkill(skillId)
    } catch (err) {
      setLessonError(err.message || 'Не удалось сгенерировать урок. Попробуйте ещё раз.')
    } finally {
      setLessonLoading('')
    }
  }

  // Мгновенная проверка практики урока по ключу — без ИИ.
  function checkLessonAnswer(item, value) {
    return gradeTask(item, value)
  }

  function completeLesson(skillId) {
    setCompletedLessons((prev) =>
      prev.includes(skillId) ? prev : [...prev, skillId],
    )
  }

  // Повторная работа: задания только по слабым умениям, порядок по seed.
  function startRetake() {
    const tasks = buildRetakePlan(exam, course?.gaps || [], Date.now() % 1000000)

    if (tasks.length === 0) {
      setLessonError('Повторная работа не собрана: нет объективных заданий по слабым умениям.')
      return
    }

    setRetakeExam({ ...exam, tasks })
    setAnswers({})
    setResult(null)
    setError('')
    setPhase('taking')
  }

  const answeredCount = activeExam.tasks.filter((task) =>
    isAnswered(task, answers[task.id]),
  ).length

  /* ---------------- Ввод ответов ---------------- */

  if (phase === 'taking') {
    return (
      <section className="exam-page">
        <div className="exam-topbar">
          <button
            type="button"
            className="exam-linklike"
            onClick={() => {
              persist()
              setPhase('intro')
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            К правилам пробника
          </button>
          <span className="exam-progress">
            Отвечено: {answeredCount} из {activeExam.tasks.length}
          </span>
        </div>

        {activeExam.tasks.map((task, taskIndex) => {
          const passage = task.textId ? activeExam.texts?.[task.textId] : null
          const previousTask = exam.tasks[taskIndex - 1]
          const showPassage = Boolean(passage) && previousTask?.textId !== task.textId

          const value = answers[task.id]
          const number = task.number ?? taskIndex + 1
          const needsAi = needsAiCheck(task)

          let control = null

          if (task.kind === 'choice') {
            control = (
              <div className="quiz-options">
                {task.options.map((option, optionIndex) => (
                  <button
                    key={optionIndex}
                    type="button"
                    className={`quiz-option${
                      value === optionIndex ? ' selected' : ''
                    }`}
                    onClick={() => updateAnswer(task.id, optionIndex)}
                  >
                    <span className="quiz-letter">
                      {String.fromCharCode(1040 + optionIndex)}
                    </span>
                    {option}
                  </button>
                ))}
              </div>
            )
          } else if (task.kind === 'digits') {
            control = (
              <div className="quiz-options">
                {task.options.map((option, optionIndex) => {
                  const digit = optionIndex + 1
                  const selected = Array.isArray(value) && value.includes(digit)

                  return (
                    <button
                      key={optionIndex}
                      type="button"
                      className={`quiz-option${selected ? ' selected' : ''}`}
                      onClick={() => toggleDigit(task.id, digit)}
                    >
                      <span className="quiz-letter">{digit}</span>
                      {option}
                    </button>
                  )
                })}
              </div>
            )
          } else if (task.kind === 'matching') {
            control = (
              <div className="exam-matching">
                <ol className="exam-matching-right">
                  {task.right.map((right, rightIndex) => (
                    <li key={rightIndex}>{right}</li>
                  ))}
                </ol>

                <div className="exam-matching-left">
                  {task.left.map((left, leftIndex) => (
                    <label className="exam-matching-row" key={left.label}>
                      <span className="exam-matching-label">
                        <strong>{left.label}</strong> {left.text}
                      </span>
                      <select
                        className="exam-matching-select"
                        value={
                          Array.isArray(value) && value[leftIndex]
                            ? value[leftIndex]
                            : ''
                        }
                        onChange={(event) => {
                          const selected = event.target.value
                            ? Number(event.target.value)
                            : null
                          updateAnswer(task.id, (current) => {
                            const next = task.left.map((_, index) =>
                              Array.isArray(current)
                                ? current[index] ?? null
                                : null,
                            )
                            next[leftIndex] = selected
                            return next
                          })
                        }}
                      >
                        <option value="">—</option>
                        {task.right.map((_, rightIndex) => (
                          <option key={rightIndex} value={rightIndex + 1}>
                            {rightIndex + 1}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>
            )
          } else if (needsAi) {
            const text = essayText(value)
            const words = countWords(text)
            const minWords = Number(task.minWords) || 0
            const selectedChoice = essayChoice(value)

            control = (
              <>
                {Array.isArray(task.choices) && (
                  <div className="quiz-options exam-essay-choices">
                    {task.choices.map((choice) => (
                      <button
                        key={choice.id}
                        type="button"
                        className={`quiz-option${
                          selectedChoice === choice.id ? ' selected' : ''
                        }`}
                        onClick={() =>
                          updateAnswer(task.id, (current) => ({
                            choiceId: choice.id,
                            text: essayText(current),
                          }))
                        }
                      >
                        <span className="quiz-letter">{choice.id}</span>
                        {choice.topic}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  className="exam-textarea"
                  value={text}
                  onChange={(event) => {
                    const nextText = event.target.value
                    updateAnswer(task.id, (current) => {
                      const choiceId = essayChoice(current) || selectedChoice
                      return choiceId ? { choiceId, text: nextText } : nextText
                    })
                  }}
                  placeholder={
                    task.placeholder ||
                    'Пиши ответ через клавиатуру — ИИ проверит его по критериям…'
                  }
                  rows={8}
                />

                <p
                  className={`exam-wordcount${
                    minWords && words < minWords ? ' exam-wordcount--short' : ''
                  }`}
                >
                  {words} {pluralWords(words)}
                  {minWords > 0 && ` · не менее ${minWords}`}
                </p>
              </>
            )
          } else {
            control = (
              <input
                className="exam-input"
                type="text"
                value={String(value ?? '')}
                onChange={(event) => updateAnswer(task.id, event.target.value)}
                placeholder={task.placeholder || 'Запишите ответ'}
                inputMode={task.kind === 'number' ? 'decimal' : 'text'}
              />
            )
          }

          return (
            <div key={task.id}>
              {showPassage && (
                <div className="exam-passage">
                  <p className="exam-passage-title">{passage.title}</p>
                  {passage.author && (
                    <p className="exam-passage-author">{passage.author}</p>
                  )}
                  {passage.paragraphs.map((paragraph, paragraphIndex) => (
                    <p className="exam-passage-text" key={paragraphIndex}>
                      {paragraph}
                    </p>
                  ))}
                </div>
              )}

              <div className="quiz-card">
                <p className="quiz-question">
                  {number}. {task.text || task.intro}
                </p>

                {task.title && (
                  <p className="exam-task-title">{task.title}</p>
                )}

                {Array.isArray(task.instruction) && (
                  <ul className="exam-instruction">
                    {task.instruction.map((line, lineIndex) => (
                      <li key={lineIndex}>{line}</li>
                    ))}
                  </ul>
                )}

                {control}

                {Array.isArray(task.criteria) && (
                  <details className="exam-criteria">
                    <summary>Критерии проверки</summary>
                    <ul>
                      {task.criteria.map((criterion) => (
                        <li key={criterion.code}>
                          <strong>
                            {`${criterion.code} — ${criterion.name} (${criterion.max} ${criterion.max === 1 ? 'балл' : 'балла'})`}
                          </strong>
                          <span>{criterion.levels?.[0]?.text}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            </div>
          )
        })}

        {error && <p className="exam-error">{error}</p>}

        <div className="exam-actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={submit}
            disabled={checking}
          >
            {checking ? (
              <>
                <RefreshCw size={16} aria-hidden="true" className="spin" />
                Проверяю работу…
              </>
            ) : (
              'Проверить работу'
            )}
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              persist()
              setPhase('intro')
            }}
          >
            Выйти
          </button>
        </div>
      </section>
    )
  }

  /* ---------------- Проверка ---------------- */

  if (phase === 'checking') {
    return (
      <section className="exam-page">
        <div className="exam-loading">
          <RefreshCw size={28} aria-hidden="true" className="spin" />
          <p>ИИ проверяет письменные работы по критериям…</p>
        </div>
      </section>
    )
  }

  /* ---------------- Результаты ---------------- */

  if (phase === 'results') {
    if (!result) {
      return (
        <section className="exam-page">
          <div className="exam-loading">
            <p>Загрузка результатов…</p>
          </div>
        </section>
      )
    }

    const percent = result.maxPoints > 0
      ? Math.round((result.totalEarned / result.maxPoints) * 100)
      : 0

    return (
      <section className="exam-page">
        <Link to="/exams" className="exam-back">
          <ArrowLeft size={16} aria-hidden="true" />
          Все пробники
        </Link>

        <h1 className="page-title">
          {result.retake ? 'Результаты повторной работы' : 'Результаты проверки'}
        </h1>

        <div className="exam-score">
          <div>
            <span className="exam-score-value">
              {result.totalEarned} из {result.maxPoints}
            </span>
            <span className="exam-score-max">
              первичных баллов · {percent}% выполненного
              {result.mark && ` · отметка «${result.mark}»`}
            </span>
          </div>
        </div>

        {result.results.map((item) => {
          const task = activeExam.tasks[item.taskIndex]

          if (!task) return null

          const number = task.number ?? item.taskIndex + 1
          const showKey = item.correctAnswer && (!item.ok || needsAiCheck(task))

          return (
            <div className="quiz-card" key={item.taskIndex}>
              <p className="quiz-question">
                {number}. {task.text || task.intro}
              </p>

              <p className="exam-verdict">
                {item.ok ? (
                  <Check size={18} aria-hidden="true" />
                ) : (
                  <X size={18} aria-hidden="true" />
                )}
                {task.kind === 'essay'
                  ? 'Проверено по критериям'
                  : item.ok
                    ? 'Ответ верный'
                    : 'Есть ошибки в ответе'}{' '}
                · {item.earned} из {item.maxPoints} баллов
              </p>

              {Array.isArray(result.criteriaScores?.[task.id]) && (
                <ul className="exam-criteria-list">
                  {result.criteriaScores[task.id].map((row) => (
                    <li key={row.code}>
                      <strong>
                        {row.code} — {row.name} ({row.score} из {row.max})
                      </strong>
                      {row.comment && <span>{row.comment}</span>}
                    </li>
                  ))}
                </ul>
              )}

              {showKey && (
                <p className="exam-answer">
                  <span className="exam-answer-label">Эталон:</span>{' '}
                  {item.correctAnswer}
                </p>
              )}

              {item.explanation && (
                <p className="quiz-explanation">{item.explanation}</p>
              )}

              {!item.ok && item.feedback && (
                <p className="quiz-explanation quiz-explanation-warn">
                  {item.feedback}
                </p>
              )}
            </div>
          )
        })}

        {result.literacy && (
          <div className="quiz-card exam-literacy">
            <p className="quiz-question">{result.literacy.title}</p>

            <ul className="exam-criteria-list">
              {result.literacy.rows.map((row) => (
                <li key={row.code}>
                  <strong>
                    {row.code} — {row.name} ({row.earned} из {row.max})
                  </strong>
                  <span>
                    ошибок по норме: {row.count}
                  </span>
                </li>
              ))}
            </ul>

            {!result.literacy.applied && (
              <p className="quiz-explanation quiz-explanation-warn">
                В письменных работах вместе {result.literacy.words} слов — меньше
                норматива ({result.literacy.minWords}). По нормативам ФИПИ
                грамотность в этом случае не начисляется.
              </p>
            )}

            {result.literacy.errors.length > 0 && (
              <div className="exam-errors">
                <p className="exam-errors-title">Найденные ошибки (с цитатами)</p>
                <ul>
                  {result.literacy.errors.map((error, errorIndex) => {
                    const workTitle = result.literacy.works.find(
                      (work) => work.id === error.workId,
                    )?.title

                    return (
                      <li key={errorIndex}>
                        <strong>{error.type}.</strong> «{error.original}» →{' '}
                        {error.correction || 'исправить'} — {workTitle || 'работа'}
                        {error.comment && <span>. {error.comment}</span>}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            <p className="exam-note">
              ИИ проверяет ошибки не идеально и может пропустить тонкие опечатки
              в корнях — окончательную проверку делает учитель.
            </p>
          </div>
        )}

        <div className="exam-actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              setAnswers({})
              setRetakeExam(null)
              setPhase('taking')
            }}
          >
            {result.retake ? 'Пройти пробник целиком' : 'Пройти пробник ещё раз'}
          </button>

          {!result.retake && (
            <button type="button" className="btn btn--ghost" onClick={runCourse}>
              <Sparkles size={16} aria-hidden="true" />
              Составить курс по слабым умениям
            </button>
          )}

          <Link to="/exams" className="btn btn--ghost">
            К списку пробников
          </Link>
        </div>

        {error && <p className="exam-error">{error}</p>}
      </section>
    )
  }

  /* ---------------- Курс по слабым умениям ---------------- */

  if (phase === 'course') {
    const gaps = course?.gaps || []
    const lessons = course?.lessons || {}
    const allDone = gaps.every((gap) => completedLessons.includes(gap.skillId))
    const activeGap = gaps.find((gap) => gap.skillId === activeSkill)
    const activeLesson = lessons[activeSkill]?.lesson

    return (
      <section className="exam-page">
        <div className="exam-topbar">
          <button
            type="button"
            className="exam-linklike"
            onClick={() => setPhase('results')}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            К результатам
          </button>
        </div>

        <h1 className="page-title">Курс по слабым умениям</h1>

        <p className="exam-lead">
          Карта пробелов собрана по результатам проверки. Открывай умения
          по порядку — урок сгенерируется при открытии, практика проверяется
          сразу по ключу.
        </p>

        {gaps.length === 0 && (
          <p className="exam-note">
            Слабых умений не найдено: все задания выполнены на максимум.
          </p>
        )}

        {gaps.map((gap, gapIndex) => {
          const done = completedLessons.includes(gap.skillId)
          const isBussy = lessonLoading === gap.skillId

          return (
            <article className="exam-lesson" key={gap.skillId}>
              <h2 className="exam-lesson-title">
                {gapIndex + 1}. {gap.title} {done && '· пройдено'}
              </h2>
              <p className="exam-lesson-goal">
                Потеряно {gap.lost}{' '}
                {gap.lost === 1 ? 'балл' : 'баллов'}
                {gap.tasks.length > 0 && ` · задания ${gap.tasks.join(', ')}`}
              </p>

              {lessons[gap.skillId] && (
                <>
                  <p className="exam-lesson-goal">
                    Цель: {lessons[gap.skillId].lesson.goal}
                  </p>
                  <p className="exam-lesson-content">{lessons[gap.skillId].lesson.content}</p>
                  {lessons[gap.skillId].lesson.example && (
                    <p className="exam-lesson-content exam-lesson-example">
                      Пример: {lessons[gap.skillId].lesson.example}
                    </p>
                  )}

                  <ul className="exam-lesson-tasks">
                    {lessons[gap.skillId].items.map((item, itemIndex) => {
                      const value = lessonAnswers[gap.skillId]?.[itemIndex]
                      const verdict = value !== undefined && value !== ''
                        ? checkLessonAnswer(item, value)
                        : null

                      return (
                        <li key={itemIndex}>
                          <span>{item.text}</span>

                          {item.kind === 'choice' ? (
                            <div className="quiz-options">
                              {item.options.map((option, optionIndex) => (
                                <button
                                  key={optionIndex}
                                  type="button"
                                  className={`quiz-option${
                                    value === optionIndex ? ' selected' : ''
                                  }`}
                                  onClick={() =>
                                    setLessonAnswers((prev) => ({
                                      ...prev,
                                      [gap.skillId]: {
                                        ...prev[gap.skillId],
                                        [itemIndex]: optionIndex,
                                      },
                                    }))
                                  }
                                >
                                  <span className="quiz-letter">
                                    {String.fromCharCode(1040 + optionIndex)}
                                  </span>
                                  {option}
                                </button>
                              ))}
                            </div>
                          ) : (
                            <input
                              className="exam-input"
                              type="text"
                              value={String(value ?? '')}
                              placeholder="Запишите ответ"
                              onChange={(event) =>
                                setLessonAnswers((prev) => ({
                                  ...prev,
                                  [gap.skillId]: {
                                    ...prev[gap.skillId],
                                    [itemIndex]: event.target.value,
                                  },
                                }))
                              }
                            />
                          )}

                          {verdict && (
                            <p
                              className={`exam-verdict${
                                verdict.ok ? '' : ' exam-verdict--wrong'
                              }`}
                            >
                              {verdict.ok ? 'Верно. ' : 'Неверно. '}
                              {verdict.correctAnswer && (
                                <>Эталон: {verdict.correctAnswer}. </>
                              )}
                              {item.explanation}
                            </p>
                          )}
                        </li>
                      )
                    })}
                  </ul>

                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => completeLesson(gap.skillId)}
                  >
                    {done ? 'Урок пройден' : 'Я разобрался в этом умении'}
                  </button>
                </>
              )}

              {!lessons[gap.skillId] && (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => openLesson(gap.skillId)}
                  disabled={isBussy}
                >
                  {isBussy ? (
                    <>
                      <RefreshCw size={16} aria-hidden="true" className="spin" />
                      Генерирую урок…
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} aria-hidden="true" />
                      Открыть урок
                    </>
                  )}
                </button>
              )}
            </article>
          )
        })}

        {lessonError && <p className="exam-error">{lessonError}</p>}

        {activeGap && !activeLesson && lessonLoading && (
          <div className="exam-loading">
            <RefreshCw size={28} aria-hidden="true" className="spin" />
            <p>Генерирую урок по умению «{activeGap.title}»…</p>
          </div>
        )}

        {gaps.length > 0 && (
          <div className="exam-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={startRetake}
              disabled={!allDone}
            >
              Решить новый вариант по слабым умениям
            </button>
            <span className="exam-hint">
              Доступно после прохождения всех уроков ({completedLessons.length} из{' '}
              {gaps.length}).
            </span>
          </div>
        )}
      </section>
    )
  }

  /* ---------------- Старт ---------------- */

  return (
    <section className="exam-page">
      <Link to="/exams" className="exam-back">
        <ArrowLeft size={16} aria-hidden="true" />
        Все пробники
      </Link>

      <h1 className="page-title">{exam.title}</h1>

      <p className="exam-lead">
        {exam.subjectTitle} · {examLabel(exam)} · {exam.year} год. Объективные
        задания проверяются в браузере сразу по ключу варианта, письменные
        работы — через ИИ по условиям и критериям.
      </p>

      <div className="exam-chips">
        <span className="exam-chip">{exam.subjectTitle}</span>
        <span className="exam-chip">{examLabel(exam)}</span>
        <span className="exam-chip">{exam.year}</span>
        <span className="exam-chip">{exam.tasks.length} заданий</span>
        <span className="exam-chip">{examMaxPoints(exam)} баллов</span>
        <span className="exam-chip">{exam.minutes} мин</span>
      </div>

      {Array.isArray(exam.structure) && (
        <div className="exam-structure">
          <h2>Структура работы</h2>
          <ul>
            {exam.structure.map((row) => (
              <li key={row.title}>
                <strong>{row.title}.</strong> {row.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      {exam.scoreNote && <p className="exam-note">{exam.scoreNote}</p>}

      {exam.demo && (
        <p className="exam-note">
          Демонстрационный пробник: объективная часть проверяется по ключу
          варианта, письменная — через ИИ по заранее описанным критериям.
        </p>
      )}

      {exam.literacy && (
        <p className="exam-note">
          Грамотность речи (ГК1–ГК4 и ФК1 — до {exam.literacy.maxPoints}{' '}
          баллов) оценивается по письменным работам вместе, если в них суммарно
          не менее {exam.literacy.minWords} слов.
        </p>
      )}

      <div className="exam-rules">
        <h2>Правила работы</h2>
        <ul>
          <li>
            Отвечай на все задания: варианты — кнопками, краткие ответы — полем
            ввода, письменные работы — текстом.
          </li>
          <li>
            Объективные задания проверяются мгновенно в браузере по ключу
            варианта: сразу видно верный ответ и разбор.
          </li>
          <li>
            Сочинения и изложения проверяет ИИ по критериям — с баллами и
            разбором ошибок.
          </li>
          <li>
            После результата можно получить индивидуальный курс устранения
            ошибок.
          </li>
          <li>Прогресс сохраняется в этом браузере — без регистрации и паролей.</li>
        </ul>
      </div>

      <div className="exam-field">
        <label htmlFor="exam-student">Как тебя зовут? (необязательно)</label>
        <input
          id="exam-student"
          type="text"
          value={studentName}
          placeholder="Твоё имя"
          onChange={(event) => {
            const value = event.target.value
            setStudentName(value)
            localStorage.setItem(STUDENT_STORAGE_KEY, value)
          }}
        />
      </div>

      {error && <p className="exam-error">{error}</p>}

      <div className="exam-actions">
        <button type="button" className="btn btn--primary" onClick={start}>
          {savedAnswers ? 'Продолжить' : 'Начать работу'}
        </button>
        <span className="exam-hint">
          <FileText size={15} aria-hidden="true" />
          Работа сохраняется автоматически в этом браузере.
        </span>
      </div>
    </section>
  )
}

export default ExamTestPage
