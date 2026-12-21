import { EXAMS, ExamId, MarksGrid, SUBJECTS, SubjectId } from '../config/constants';

export type EditableMarksState = Record<SubjectId, Record<ExamId, string>>;

export function createEmptyMarksState(): EditableMarksState {
  const state = {} as EditableMarksState;
  for (const subject of SUBJECTS) {
    state[subject.id] = {} as Record<ExamId, string>;
    for (const exam of EXAMS) {
      state[subject.id][exam.id] = '';
    }
  }
  return state;
}

export function marksGridToEditableState(marks?: Partial<MarksGrid> | Record<string, never>): EditableMarksState {
  const state = createEmptyMarksState();
  if (!marks) return state;
  for (const subject of SUBJECTS) {
    const row = (marks as Partial<MarksGrid>)[subject.id];
    if (!row) continue;
    for (const exam of EXAMS) {
      const val = row[exam.id];
      if (typeof val === 'number' && !Number.isNaN(val)) {
        state[subject.id][exam.id] = String(val);
      }
    }
  }
  return state;
}

export function validateAndBuildMarksGrid(
  state: EditableMarksState
): { valid: true; marks: MarksGrid } | { valid: false; error: string } {
  const result = {} as MarksGrid;

  for (const subject of SUBJECTS) {
    result[subject.id] = {} as Record<ExamId, number>;
    for (const exam of EXAMS) {
      const raw = state[subject.id]?.[exam.id]?.trim() ?? '';
      if (raw === '') {
        return {
          valid: false,
          error: `Please enter marks for ${subject.name} (${exam.name}). All 50 cells are required.`,
        };
      }
      const num = Number(raw);
      if (!Number.isInteger(num) || num < 0 || num > exam.maxMarks) {
        return {
          valid: false,
          error: `${subject.name} (${exam.name}) must be a whole number between 0 and ${exam.maxMarks}.`,
        };
      }
      result[subject.id][exam.id] = num;
    }
  }

  return { valid: true, marks: result };
}

export type PartialMarksGrid = Partial<Record<SubjectId, Partial<Record<ExamId, number>>>>;

export function validatePartialMarksGrid(
  state: EditableMarksState
): { valid: true; marks: PartialMarksGrid } | { valid: false; error: string } {
  const result: PartialMarksGrid = {};

  for (const subject of SUBJECTS) {
    const subjectMarks: Partial<Record<ExamId, number>> = {};
    let hasAny = false;

    for (const exam of EXAMS) {
      const raw = state[subject.id]?.[exam.id]?.trim() ?? '';
      if (raw === '') continue;

      const num = Number(raw);
      if (!Number.isInteger(num) || num < 0 || num > exam.maxMarks) {
        return {
          valid: false,
          error: `${subject.name} (${exam.name}) must be a whole number between 0 and ${exam.maxMarks}.`,
        };
      }
      subjectMarks[exam.id] = num;
      hasAny = true;
    }

    if (hasAny) {
      result[subject.id] = subjectMarks;
    }
  }

  return { valid: true, marks: result };
}

interface MarksTableProps {
  editable: boolean;
  marks?: Partial<MarksGrid> | Record<string, never>;
  editableMarks?: EditableMarksState;
  onChange?: (subjectId: SubjectId, examId: ExamId, value: string) => void;
}

export function MarksTable({ editable, marks, editableMarks, onChange }: MarksTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th
              scope="col"
              className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-left font-semibold text-slate-700"
            >
              Subject
            </th>
            {EXAMS.map((exam) => (
              <th
                key={exam.id}
                scope="col"
                className="px-4 py-3 text-center font-semibold text-slate-700 whitespace-nowrap"
              >
                <div>{exam.name}</div>
                <div className="text-xs font-normal text-slate-500">Max {exam.maxMarks}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 bg-white">
          {SUBJECTS.map((subject) => (
            <tr key={subject.id} className="hover:bg-slate-50/70">
              <td className="sticky left-0 z-10 bg-white px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                {subject.name}
              </td>
              {EXAMS.map((exam) => {
                if (editable && editableMarks && onChange) {
                  const val = editableMarks[subject.id]?.[exam.id] ?? '';
                  return (
                    <td key={exam.id} className="px-3 py-2 text-center">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={exam.maxMarks}
                        step={1}
                        value={val}
                        onChange={(e) => onChange(subject.id, exam.id, e.target.value)}
                        aria-label={`${subject.name} ${exam.name}`}
                        placeholder="0"
                        className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-center text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </td>
                  );
                }

                const readVal = (marks as Partial<MarksGrid> | undefined)?.[subject.id]?.[exam.id];
                return (
                  <td key={exam.id} className="px-4 py-3 text-center text-slate-700">
                    {typeof readVal === 'number' ? (
                      <span className="font-medium text-slate-900">{readVal}</span>
                    ) : (
                      <span className="text-slate-400">–</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
