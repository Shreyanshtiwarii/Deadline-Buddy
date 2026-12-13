import type { Assignment, Priority, Subject } from '@/types';
import { MS_DAY, MS_HOUR, MS_MIN, addDays, withTime } from '@/utils/time';

/**
 * Realistic mock data for Phase 1. Dates are generated relative to "now" at
 * app start so countdowns, "Tomorrow", the calendar and the dashboard always
 * look current. Replace this module with the SQLite repository in Phase 2.
 */

export const SUBJECTS: Subject[] = [
  { id: 'cs452', code: 'CS 452', name: 'Computer Science', tone: 'primary' },
  { id: 'math301', code: 'MATH 301', name: 'Linear Algebra', tone: 'neutral' },
  { id: 'econ201', code: 'ECON 201', name: 'Economics', tone: 'secondary' },
  { id: 'hci310', code: 'HCI 310', name: 'Design', tone: 'neutral' },
  { id: 'cs330', code: 'CS 330', name: 'Database Systems', tone: 'neutral' },
  { id: 'eng102', code: 'ENG 102', name: 'English Composition', tone: 'secondary' },
];

const defaultReminder = (mode = 'Chime & Pulse') => ({
  enabled: true,
  startDaysBefore: 4,
  hour: 20,
  minute: 0,
  mode,
});

const st = (id: string, title: string, done = false) => ({ id, title, done });

export function createMockAssignments(now = Date.now()): Assignment[] {
  const today = new Date(now);

  const pending: Assignment[] = [
    {
      id: 'a1',
      title: 'Distributed Systems Lab 3: Raft Consensus',
      subjectId: 'cs452',
      summary: 'Leader election and log replication testbench',
      description:
        'Implement the leader election and log replication algorithm as detailed in Section 5 of the Raft paper. Must pass all unit tests in `part3_test.go` with zero race conditions (`go test -race`).',
      icon: 'terminal',
      detailIcon: 'hub',
      instructor: 'Prof. K. Vance',
      section: 'Section B',
      portal: 'Canvas LMS • Submit as .zip with README',
      priority: 'high',
      dueAt: Math.floor((now + 18 * MS_HOUR + 24 * MS_MIN) / MS_MIN) * MS_MIN,
      assignedAt: now - 55 * MS_HOUR,
      completed: false,
      progress: 72,
      estimatedHours: 24,
      subtasks: [
        st('a1-1', 'Complete leader election state machine', true),
        st('a1-2', 'Implement AppendEntries RPC handling', true),
        st('a1-3', 'Handle network partition test cases'),
        st('a1-4', 'Write 2-page design summary'),
      ],
      reminder: defaultReminder(),
    },
    {
      id: 'a2',
      title: 'Linear Algebra Problem Set 7',
      subjectId: 'math301',
      summary: 'Eigenvalues, eigenvectors, and diagonal matrices exercises',
      description:
        'Complete problems 1–12 from Chapter 7. Show full working for the spectral theorem proofs and include a short `numpy` verification of the SVD example in problem 10.',
      icon: 'article',
      detailIcon: 'pie_chart',
      instructor: 'Dr. M. Okafor',
      section: 'Section A',
      portal: 'Gradescope • Upload a single PDF',
      priority: 'medium',
      dueAt: Math.floor((now + 12 * MS_HOUR) / MS_MIN) * MS_MIN,
      assignedAt: now - 5 * MS_DAY,
      completed: false,
      progress: 40,
      estimatedHours: 8,
      subtasks: [
        st('a2-1', 'Problems 1–6: eigenvalue computation', true),
        st('a2-2', 'Problems 7–9: diagonalization'),
        st('a2-3', 'Problem 10: SVD with numpy check'),
        st('a2-4', 'Problems 11–12: spectral theorem proofs'),
      ],
      reminder: { ...defaultReminder('Chime'), startDaysBefore: 2 },
    },
    {
      id: 'a3',
      title: 'Macroeconomics Policy Analysis Essay',
      subjectId: 'econ201',
      summary: 'Interest rate impact on emerging market liquidity',
      description:
        'Write a 4-page analysis of how a 50bp federal reserve rate move would affect liquidity in emerging markets. Use at least three scholarly sources and one data chart.',
      icon: 'article',
      detailIcon: 'article',
      instructor: 'Prof. L. Hartmann',
      portal: 'Moodle • Submit as .docx or .pdf',
      priority: 'medium',
      dueAt: withTime(addDays(today, 3), 17, 0),
      assignedAt: now - 9 * MS_DAY,
      completed: false,
      progress: 35,
      estimatedHours: 10,
      subtasks: [
        st('a3-1', 'Collect three scholarly sources', true),
        st('a3-2', 'Draft outline and thesis'),
        st('a3-3', 'Write first draft (4 pages)'),
        st('a3-4', 'Add data chart and citations'),
      ],
      reminder: defaultReminder(),
    },
    {
      id: 'a4',
      title: 'Human-Computer Interaction User Study Report',
      subjectId: 'hci310',
      summary: 'Affinity diagram synthesis & heuristic walkthrough',
      description:
        'Synthesise findings from the six usability sessions into an affinity diagram, then report a Nielsen heuristic evaluation of the mobile checkout flow with severity ratings.',
      icon: 'pie_chart',
      detailIcon: 'pie_chart',
      instructor: 'Prof. D. Lindqvist',
      portal: 'Canvas LMS • Submit as PDF',
      priority: 'normal',
      dueAt: withTime(addDays(today, 6), 14, 0),
      assignedAt: now - 8 * MS_DAY,
      completed: false,
      progress: 20,
      estimatedHours: 14,
      subtasks: [
        st('a4-1', 'Transcribe session notes', true),
        st('a4-2', 'Build affinity diagram'),
        st('a4-3', 'Heuristic evaluation with severity ratings'),
        st('a4-4', 'Write report and export PDF'),
      ],
      reminder: defaultReminder(),
    },
    {
      id: 'a5',
      title: 'Database Systems Query Optimization',
      subjectId: 'cs330',
      summary: 'B-Tree index analysis and EXPLAIN ANALYZE comparison report',
      description:
        'Compare query plans before and after adding B-Tree indexes to the provided schema. Include `EXPLAIN ANALYZE` output and a written analysis of the cost differences.',
      icon: 'terminal',
      detailIcon: 'storage',
      instructor: 'Prof. R. Alvarez',
      portal: 'Canvas LMS • Submit as .zip',
      priority: 'normal',
      dueAt: withTime(addDays(today, 11), 23, 59),
      assignedAt: now - 3 * MS_DAY,
      completed: false,
      progress: 10,
      estimatedHours: 12,
      subtasks: [
        st('a5-1', 'Load the benchmark dataset'),
        st('a5-2', 'Capture baseline query plans'),
        st('a5-3', 'Add indexes and re-run'),
        st('a5-4', 'Write comparison report'),
      ],
      reminder: defaultReminder(),
    },
    {
      id: 'a6',
      title: 'Reflective Essay: Draft Two',
      subjectId: 'eng102',
      summary: 'Revise the narrative essay based on peer feedback',
      description:
        'Revise draft one using the three peer-review comments. Highlight what changed in a short cover note and keep the essay between 1,200 and 1,500 words.',
      icon: 'article',
      detailIcon: 'edit_note',
      instructor: 'Prof. A. Brennan',
      portal: 'Canvas LMS • Submit as .docx',
      priority: 'normal',
      dueAt: withTime(addDays(today, 13), 18, 0),
      assignedAt: now - 1 * MS_DAY,
      completed: false,
      progress: 0,
      estimatedHours: 6,
      subtasks: [
        st('a6-1', 'Address peer-review comments'),
        st('a6-2', 'Rewrite introduction and conclusion'),
        st('a6-3', 'Write cover note'),
      ],
      reminder: defaultReminder('Chime'),
    },
  ];

  // 14 finished assignments this term.
  const doneSpec: [string, string, number, Priority][] = [
    ['Distributed Systems Lab 2: MapReduce', 'cs452', 5, 'high'],
    ['Linear Algebra Problem Set 6', 'math301', 6, 'medium'],
    ['Supply & Demand Case Study', 'econ201', 8, 'medium'],
    ['Contextual Inquiry Plan', 'hci310', 9, 'normal'],
    ['SQL Joins Practice Set', 'cs330', 11, 'normal'],
    ['Narrative Essay: First Draft', 'eng102', 12, 'normal'],
    ['Distributed Systems Lab 1: RPC', 'cs452', 15, 'medium'],
    ['Linear Algebra Problem Set 5', 'math301', 16, 'normal'],
    ['Midterm Study Guide', 'econ201', 18, 'normal'],
    ['Persona & Journey Map', 'hci310', 19, 'medium'],
    ['ER Diagram Assignment', 'cs330', 21, 'normal'],
    ['Peer Review Worksheet', 'eng102', 22, 'normal'],
    ['Concurrency Quiz Reflection', 'cs452', 24, 'normal'],
    ['Vector Spaces Problem Set 4', 'math301', 26, 'normal'],
  ];

  const completed: Assignment[] = doneSpec.map(([title, subjectId, daysAgo, priority], i) => {
    const due = withTime(addDays(today, -daysAgo), 17 + (i % 4), i % 2 ? 30 : 0);
    return {
      id: `c${i + 1}`,
      title,
      subjectId,
      summary: 'Submitted and graded.',
      description: 'Completed earlier this term.',
      icon: 'task_alt',
      detailIcon: 'task_alt',
      instructor: 'Course staff',
      portal: 'Canvas LMS',
      priority,
      assignedAt: due - 7 * MS_DAY,
      dueAt: due,
      completed: true,
      completedAt: due - 6 * MS_HOUR,
      progress: 100,
      estimatedHours: 4,
      subtasks: [st(`c${i + 1}-1`, 'Submit assignment', true)],
      reminder: defaultReminder(),
    };
  });

  return [...pending, ...completed];
}

/** Approximate size of one stored record, used for the Settings "database status" row. */
export const BYTES_PER_RECORD = 9_420;
export { MS_DAY };
