import "server-only";
import { Types } from "mongoose";
import { Errors } from "@/lib/api";
import { formatDateLabelIST } from "@/lib/attendance-time";
import { formatStudentCode } from "@/lib/batch-time";
import { serialize } from "@/lib/utils";
import { Batch } from "@/models/Batch";
import { BatchAssignment } from "@/models/BatchAssignment";
import { Course } from "@/models/Course";
import { Examination } from "@/models/Examination";
import { ExaminationAttempt } from "@/models/ExaminationAttempt";
import { ExaminationResult } from "@/models/ExaminationResult";
import { QuestionBank } from "@/models/QuestionBank";
import { Subject } from "@/models/Subject";
import { User } from "@/models/User";

export async function getAdminExamDashboardData() {
  const now = new Date();
  const [
    totalExams,
    upcomingExams,
    activeExams,
    completedExams,
    totalQuestions,
    totalAttempts,
    resultStats,
    recentExams,
    upcomingSchedule,
    recentSubmissions,
    batchResultsAgg,
  ] = await Promise.all([
    Examination.countDocuments({ status: { $ne: "archived" } }),
    Examination.countDocuments({ status: { $in: ["scheduled", "published"] }, startDateTime: { $gt: now } }),
    Examination.countDocuments({
      status: { $in: ["published", "active"] },
      startDateTime: { $lte: now },
      endDateTime: { $gte: now },
    }),
    Examination.countDocuments({
      $or: [{ status: "completed" }, { status: { $in: ["published", "active"] }, endDateTime: { $lt: now } }],
    }),
    QuestionBank.countDocuments({ status: "active" }),
    ExaminationAttempt.countDocuments({ attemptStatus: { $in: ["submitted", "auto_submitted"] } }),
    ExaminationResult.aggregate<{ avgPct: number; total: number; passCount: number }>([
      {
        $group: {
          _id: null,
          avgPct: { $avg: "$percentage" },
          total: { $sum: 1 },
          passCount: { $sum: { $cond: [{ $eq: ["$resultStatus", "pass"] }, 1, 0] } },
        },
      },
    ]),
    Examination.find({ status: { $ne: "archived" } })
      .select("title testCategory courseId totalQuestions totalMarks startDateTime status")
      .populate("courseId", "code title")
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
    Examination.find({ status: { $in: ["scheduled", "published", "active"] }, endDateTime: { $gte: now } })
      .select("title testCategory courseId durationMinutes startDateTime endDateTime status")
      .populate("courseId", "code title")
      .sort({ startDateTime: 1 })
      .limit(6)
      .lean(),
    ExaminationResult.find()
      .populate("examinationId", "title")
      .populate("studentId", "fullName studentCode createdAt")
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    ExaminationResult.aggregate<{
      _id: Types.ObjectId | null;
      attempts: number;
      avgMarks: number;
      avgPct: number;
      passCount: number;
    }>([
      { $match: { batchId: { $ne: null } } },
      {
        $group: {
          _id: "$batchId",
          attempts: { $sum: 1 },
          avgMarks: { $avg: "$marksObtained" },
          avgPct: { $avg: "$percentage" },
          passCount: { $sum: { $cond: [{ $eq: ["$resultStatus", "pass"] }, 1, 0] } },
        },
      },
      { $sort: { attempts: -1 } },
      { $limit: 10 },
    ]),
  ]);

  const stat = resultStats[0] ?? { avgPct: 0, total: 0, passCount: 0 };
  const batchIds = batchResultsAgg.map((b) => b._id).filter(Boolean) as Types.ObjectId[];
  const batchDocs = batchIds.length
    ? await Batch.find({ _id: { $in: batchIds } }).select("batchName batchCode").lean()
    : [];
  const batchMap = new Map(batchDocs.map((b) => [String(b._id), b]));

  return serialize<{
    counts: {
      totalExams: number;
      upcomingExams: number;
      activeExams: number;
      completedExams: number;
      totalQuestions: number;
      totalAttempts: number;
      averageScorePercentage: number;
      overallPassPercentage: number;
    };
    recentExams: {
      _id: string;
      title: string;
      testCategory: string;
      courseId: { code: string; title: string } | null;
      totalQuestions: number;
      totalMarks: number;
      startDateTime: string;
      status: string;
    }[];
    upcomingSchedule: {
      _id: string;
      title: string;
      testCategory: string;
      courseId: { code: string; title: string } | null;
      durationMinutes: number;
      startDateTime: string;
      endDateTime: string;
      status: string;
    }[];
    recentSubmissions: {
      _id: string;
      examinationTitle: string;
      studentName: string;
      studentCode: string;
      marksObtained: number;
      totalMarks: number;
      percentage: number;
      resultStatus: string;
      createdAt: string;
    }[];
    batchPerformance: {
      batchId: string;
      batchName: string;
      batchCode: string;
      attempts: number;
      avgPercentage: number;
      passRate: number;
    }[];
  }>({
    counts: {
      totalExams,
      upcomingExams,
      activeExams,
      completedExams,
      totalQuestions,
      totalAttempts,
      averageScorePercentage: Number((stat.avgPct ?? 0).toFixed(1)),
      overallPassPercentage: stat.total ? Number(((stat.passCount / stat.total) * 100).toFixed(1)) : 0,
    },
    recentExams: recentExams as never,
    upcomingSchedule: upcomingSchedule as never,
    recentSubmissions: recentSubmissions.map((r) => {
      const ex = r.examinationId as unknown as { title?: string } | null;
      const st = r.studentId as unknown as { _id?: unknown; fullName?: string; studentCode?: string; createdAt?: Date } | null;
      return {
        _id: String(r._id),
        examinationTitle: ex?.title ?? "Examination",
        studentName: st?.fullName ?? "Student",
        studentCode: st ? formatStudentCode({ _id: String(st._id), studentCode: st.studentCode, createdAt: st.createdAt }) : "",
        marksObtained: r.marksObtained,
        totalMarks: r.totalMarks,
        percentage: r.percentage,
        resultStatus: r.resultStatus,
        createdAt: String(r.createdAt),
      };
    }),
    batchPerformance: batchResultsAgg.map((b) => {
      const doc = batchMap.get(String(b._id));
      return {
        batchId: String(b._id),
        batchName: doc?.batchName ?? "Batch",
        batchCode: doc?.batchCode ?? "",
        attempts: b.attempts,
        avgPercentage: Number((b.avgPct ?? 0).toFixed(1)),
        passRate: b.attempts ? Number(((b.passCount / b.attempts) * 100).toFixed(1)) : 0,
      };
    }),
  });
}

export async function getExamAnalytics(examId: string) {
  const exam = await Examination.findById(examId)
    .populate("courseId", "title code")
    .populate("batchIds", "batchName batchCode")
    .lean();
  if (!exam) throw Errors.notFound("Examination");

  const [attempts, results] = await Promise.all([
    ExaminationAttempt.find({ examinationId: exam._id, attemptStatus: { $in: ["submitted", "auto_submitted"] } })
      .populate("studentId", "fullName studentCode createdAt")
      .lean(),
    ExaminationResult.find({ examinationId: exam._id }).lean(),
  ]);

  // Batch-wise performance including not-attempted counts
  const assignedBatchIds = (exam.batchIds ?? []).map((b) =>
    typeof b === "object" && b && "_id" in b ? String((b as { _id: unknown })._id) : String(b),
  );
  const batchRosterAgg = assignedBatchIds.length
    ? await BatchAssignment.aggregate<{ _id: Types.ObjectId; totalStudents: number }>([
        { $match: { batchId: { $in: assignedBatchIds.map((id) => new Types.ObjectId(id)) }, assignmentStatus: "active" } },
        { $group: { _id: "$batchId", totalStudents: { $sum: 1 } } },
      ])
    : [];
  const rosterCountMap = new Map(batchRosterAgg.map((r) => [String(r._id), r.totalStudents]));

  const batchBreakdown = (exam.batchIds ?? []).map((b) => {
    const bid = typeof b === "object" && b && "_id" in b ? String((b as { _id: unknown })._id) : String(b);
    const bName = typeof b === "object" && b && "batchName" in b ? String((b as { batchName: string }).batchName) : "Batch";
    const bCode = typeof b === "object" && b && "batchCode" in b ? String((b as { batchCode: string }).batchCode) : "";
    const totalStudents = rosterCountMap.get(bid) ?? 0;
    const bResults = results.filter((r) => String(r.batchId ?? "") === bid);
    const studentsAttempted = new Set(bResults.map((r) => String(r.studentId))).size;
    const marksArr = bResults.map((r) => r.marksObtained);
    const passCount = bResults.filter((r) => r.resultStatus === "pass").length;
    const failCount = bResults.filter((r) => r.resultStatus === "fail").length;

    return {
      batchId: bid,
      batchName: bName,
      batchCode: bCode,
      totalStudents,
      studentsAttempted,
      studentsNotAttempted: Math.max(0, totalStudents - studentsAttempted),
      averageMarks: marksArr.length ? Number((marksArr.reduce((s, n) => s + n, 0) / marksArr.length).toFixed(2)) : 0,
      highestMarks: marksArr.length ? Math.max(...marksArr) : 0,
      lowestMarks: marksArr.length ? Math.min(...marksArr) : 0,
      passPercentage: bResults.length ? Number(((passCount / bResults.length) * 100).toFixed(1)) : 0,
      failPercentage: bResults.length ? Number(((failCount / bResults.length) * 100).toFixed(1)) : 0,
    };
  });

  // Question-level & topic-level performance
  const qStats = exam.questionSnapshots.map((q) => {
    let answered = 0;
    let correct = 0;
    let incorrect = 0;
    const expected = [...(q.correctAnswers ?? [])].sort();

    for (const att of attempts) {
      const ans = att.answers.find((a) => a.questionSnapshotId === q.snapshotId);
      const sel = [...(ans?.selectedOptionIds ?? [])].sort();
      if (!sel.length) continue;
      answered += 1;
      if (sel.length === expected.length && sel.every((v, i) => v === expected[i])) {
        correct += 1;
      } else {
        incorrect += 1;
      }
    }

    const accuracy = answered > 0 ? Number(((correct / answered) * 100).toFixed(1)) : 0;
    const failureRate = answered > 0 ? Number(((incorrect / answered) * 100).toFixed(1)) : 0;

    return {
      snapshotId: q.snapshotId,
      questionCode: q.questionCode,
      questionText: q.questionText,
      topic: q.topic || "General",
      difficulty: q.difficulty,
      answered,
      correct,
      incorrect,
      accuracy,
      failureRate,
    };
  });

  const topicMap = new Map<string, { topic: string; correct: number; answered: number }>();
  for (const qs of qStats) {
    const cur = topicMap.get(qs.topic) ?? { topic: qs.topic, correct: 0, answered: 0 };
    cur.correct += qs.correct;
    cur.answered += qs.answered;
    topicMap.set(qs.topic, cur);
  }
  const topicPerformance = Array.from(topicMap.values()).map((t) => ({
    topic: t.topic,
    answered: t.answered,
    correct: t.correct,
    accuracy: t.answered > 0 ? Number(((t.correct / t.answered) * 100).toFixed(1)) : 0,
  }));

  return serialize<{
    exam: {
      _id: string;
      title: string;
      totalQuestions: number;
      totalMarks: number;
      passingMarks: number;
    };
    summary: {
      totalAttempts: number;
      averagePercentage: number;
      highestMarks: number;
      lowestMarks: number;
      passRate: number;
    };
    batchBreakdown: typeof batchBreakdown;
    mostCorrect: typeof qStats;
    mostMissed: typeof qStats;
    questionStats: typeof qStats;
    topicPerformance: typeof topicPerformance;
  }>({
    exam: {
      _id: String(exam._id),
      title: exam.title,
      totalQuestions: exam.totalQuestions,
      totalMarks: exam.totalMarks,
      passingMarks: exam.passingMarks,
    },
    summary: {
      totalAttempts: attempts.length,
      averagePercentage: results.length
        ? Number((results.reduce((s, r) => s + r.percentage, 0) / results.length).toFixed(1))
        : 0,
      highestMarks: results.length ? Math.max(...results.map((r) => r.marksObtained)) : 0,
      lowestMarks: results.length ? Math.min(...results.map((r) => r.marksObtained)) : 0,
      passRate: results.length
        ? Number(((results.filter((r) => r.resultStatus === "pass").length / results.length) * 100).toFixed(1))
        : 0,
    },
    batchBreakdown,
    mostCorrect: [...qStats].sort((a, b) => b.accuracy - a.accuracy).slice(0, 5),
    mostMissed: [...qStats].sort((a, b) => b.failureRate - a.failureRate).slice(0, 5),
    questionStats: qStats,
    topicPerformance,
  });
}

export async function getStudentPerformanceOverview(studentId: string) {
  const [student, attempts] = await Promise.all([
    User.findById(studentId).select("fullName email phone studentCode createdAt").lean(),
    ExaminationAttempt.find({ studentId, attemptStatus: { $in: ["submitted", "auto_submitted"] } })
      .populate({
        path: "examinationId",
        select: "title testCategory courseId subjectId questionSnapshots passingMarks",
        populate: [
          { path: "courseId", select: "title code" },
          { path: "subjectId", select: "subjectName subjectCode" },
        ],
      })
      .sort({ submittedAt: -1 })
      .lean(),
  ]);

  if (!student) throw Errors.notFound("Student");

  const percentages = attempts.map((a) => a.percentage);
  const subjectMap = new Map<string, { subject: string; totalPct: number; count: number }>();
  const topicMap = new Map<string, { topic: string; correct: number; answered: number }>();

  for (const att of attempts) {
    const ex = att.examinationId as unknown as {
      subjectId?: { subjectName?: string } | null;
      questionSnapshots?: { snapshotId: string; topic?: string; correctAnswers?: string[] }[];
    } | null;

    const sName = ex?.subjectId?.subjectName ?? "General";
    const sEntry = subjectMap.get(sName) ?? { subject: sName, totalPct: 0, count: 0 };
    sEntry.totalPct += att.percentage;
    sEntry.count += 1;
    subjectMap.set(sName, sEntry);

    for (const q of ex?.questionSnapshots ?? []) {
      const ans = att.answers.find((a) => a.questionSnapshotId === q.snapshotId);
      const sel = [...(ans?.selectedOptionIds ?? [])].sort();
      if (!sel.length) continue;
      const exp = [...(q.correctAnswers ?? [])].sort();
      const tName = q.topic || "General";
      const tEntry = topicMap.get(tName) ?? { topic: tName, correct: 0, answered: 0 };
      tEntry.answered += 1;
      if (sel.length === exp.length && sel.every((v, idx) => v === exp[idx])) tEntry.correct += 1;
      topicMap.set(tName, tEntry);
    }
  }

  const subjectPerformance = Array.from(subjectMap.values()).map((s) => ({
    subject: s.subject,
    attempts: s.count,
    avgPercentage: Number((s.totalPct / s.count).toFixed(1)),
  }));

  const topicBreakdown = Array.from(topicMap.values()).map((t) => ({
    topic: t.topic,
    answered: t.answered,
    accuracy: Number(((t.correct / t.answered) * 100).toFixed(1)),
  }));

  return serialize({
    student: {
      _id: String(student._id),
      fullName: student.fullName,
      email: student.email,
      phone: student.phone,
      studentCode: formatStudentCode({ _id: String(student._id), studentCode: student.studentCode, createdAt: student.createdAt }),
    },
    summary: {
      totalAttempts: attempts.length,
      averagePercentage: percentages.length
        ? Number((percentages.reduce((s, n) => s + n, 0) / percentages.length).toFixed(1))
        : 0,
      highestScore: percentages.length ? Math.max(...percentages) : 0,
      lowestScore: percentages.length ? Math.min(...percentages) : 0,
      passed: attempts.filter((a) => a.resultStatus === "pass").length,
      failed: attempts.filter((a) => a.resultStatus === "fail").length,
    },
    subjectPerformance,
    strongTopics: topicBreakdown.filter((t) => t.accuracy >= 70).sort((a, b) => b.accuracy - a.accuracy),
    weakTopics: topicBreakdown.filter((t) => t.accuracy < 60).sort((a, b) => a.accuracy - b.accuracy),
    history: attempts.map((a) => {
      const ex = a.examinationId as unknown as { _id?: unknown; title?: string; subjectId?: { subjectName?: string } | null } | null;
      return {
        attemptId: String(a._id),
        examinationId: String(ex?._id ?? ""),
        title: ex?.title ?? "Examination",
        subject: ex?.subjectId?.subjectName ?? "General",
        attemptNumber: a.attemptNumber,
        date: a.submittedAt ? formatDateLabelIST(new Date(a.submittedAt).toISOString().slice(0, 10)) : "—",
        marksObtained: a.marksObtained,
        maximumMarks: a.maximumMarks,
        percentage: a.percentage,
        resultStatus: a.resultStatus,
      };
    }),
  });
}

export async function buildExamReportDataset(
  reportType: string,
  filters: {
    examId?: string;
    batchId?: string;
    courseId?: string;
    subjectId?: string;
    studentId?: string;
  },
) {
  const resultFilter: Record<string, unknown> = {};
  if (filters.examId) resultFilter.examinationId = filters.examId;
  if (filters.batchId) resultFilter.batchId = filters.batchId;
  if (filters.courseId) resultFilter.courseId = filters.courseId;
  if (filters.studentId) resultFilter.studentId = filters.studentId;

  if (reportType === "question-performance") {
    const exams = await Examination.find(filters.examId ? { _id: filters.examId } : {})
      .select("title questionSnapshots")
      .lean();
    const examIds = exams.map((e) => e._id);
    const attempts = await ExaminationAttempt.find({
      examinationId: { $in: examIds },
      attemptStatus: { $in: ["submitted", "auto_submitted"] },
    }).lean();

    const rows: (string | number)[][] = [];
    for (const ex of exams) {
      const exAttempts = attempts.filter((a) => String(a.examinationId) === String(ex._id));
      for (const q of ex.questionSnapshots) {
        let answered = 0;
        let correct = 0;
        const expected = [...(q.correctAnswers ?? [])].sort();
        for (const att of exAttempts) {
          const ans = att.answers.find((a) => a.questionSnapshotId === q.snapshotId);
          const sel = [...(ans?.selectedOptionIds ?? [])].sort();
          if (!sel.length) continue;
          answered += 1;
          if (sel.length === expected.length && sel.every((v, i) => v === expected[i])) correct += 1;
        }
        const acc = answered ? `${((correct / answered) * 100).toFixed(1)}%` : "0%";
        rows.push([q.questionCode, ex.title, q.topic, q.difficulty, answered, correct, answered - correct, acc]);
      }
    }
    return {
      title: "Question Performance Report",
      subtitle: "Accuracy & failure analysis across MCQ snapshots",
      metaLines: [`Generated: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`],
      summaryLine: `Total Question Rows: ${rows.length}`,
      headers: ["Question ID", "Examination", "Topic", "Difficulty", "Attempted", "Correct", "Incorrect", "Accuracy"],
      rows,
    };
  }

  if (reportType === "attempts") {
    const attFilter: Record<string, unknown> = {};
    if (filters.examId) attFilter.examinationId = filters.examId;
    if (filters.batchId) attFilter.batchId = filters.batchId;
    if (filters.studentId) attFilter.studentId = filters.studentId;

    const attempts = await ExaminationAttempt.find(attFilter)
      .populate("examinationId", "title")
      .populate("studentId", "fullName studentCode createdAt")
      .populate("batchId", "batchCode")
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    const rows = attempts.map((a) => {
      const ex = a.examinationId as unknown as { title?: string } | null;
      const st = a.studentId as unknown as { _id?: unknown; fullName?: string; studentCode?: string; createdAt?: Date } | null;
      const bt = a.batchId as unknown as { batchCode?: string } | null;
      return [
        st ? formatStudentCode({ _id: String(st._id), studentCode: st.studentCode, createdAt: st.createdAt }) : "",
        st?.fullName ?? "Student",
        bt?.batchCode ?? "—",
        ex?.title ?? "Exam",
        `#${a.attemptNumber}`,
        a.attemptStatus,
        a.tabSwitchCount,
        `${a.marksObtained}/${a.maximumMarks}`,
        `${a.percentage}%`,
      ];
    });
    return {
      title: "Student Examination Attempt Report",
      subtitle: "Detailed attempt audit & completion summary",
      metaLines: [`Generated: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`],
      summaryLine: `Total Attempts: ${rows.length}`,
      headers: ["Student ID", "Name", "Batch", "Examination", "Attempt", "Status", "Tab Switches", "Marks", "Percentage"],
      rows,
    };
  }

  // Standard result-based reports (student, batch, course, subject, test, pass-fail)
  if (filters.subjectId) {
    const exIds = await Examination.find({ subjectId: filters.subjectId }).distinct("_id");
    resultFilter.examinationId = { $in: exIds };
  }

  const results = await ExaminationResult.find(resultFilter)
    .populate({
      path: "examinationId",
      select: "title testCategory subjectId",
      populate: { path: "subjectId", select: "subjectName" },
    })
    .populate("studentId", "fullName studentCode createdAt")
    .populate("batchId", "batchName batchCode")
    .populate("courseId", "code title")
    .sort({ createdAt: -1 })
    .limit(1000)
    .lean();

  if (reportType === "batch" || reportType === "course" || reportType === "subject") {
    const groups = new Map<string, { label: string; count: number; totalPct: number; pass: number; high: number }>();
    for (const r of results) {
      const bt = r.batchId as unknown as { batchName?: string; batchCode?: string } | null;
      const cr = r.courseId as unknown as { code?: string; title?: string } | null;
      const ex = r.examinationId as unknown as { subjectId?: { subjectName?: string } | null } | null;
      const label =
        reportType === "batch"
          ? bt ? `${bt.batchName} (${bt.batchCode})` : "Unassigned"
          : reportType === "course"
            ? cr ? `${cr.code} — ${cr.title}` : "Course"
            : ex?.subjectId?.subjectName ?? "General";
      const cur = groups.get(label) ?? { label, count: 0, totalPct: 0, pass: 0, high: 0 };
      cur.count += 1;
      cur.totalPct += r.percentage;
      if (r.resultStatus === "pass") cur.pass += 1;
      if (r.percentage > cur.high) cur.high = r.percentage;
      groups.set(label, cur);
    }
    const rows = Array.from(groups.values()).map((g) => [
      g.label,
      g.count,
      `${(g.totalPct / g.count).toFixed(1)}%`,
      `${g.high}%`,
      g.pass,
      g.count - g.pass,
      `${((g.pass / g.count) * 100).toFixed(1)}%`,
    ]);
    return {
      title: `${reportType[0]!.toUpperCase() + reportType.slice(1)}-Wise Performance Report`,
      subtitle: "Aggregated examination performance metrics",
      metaLines: [`Generated: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`],
      summaryLine: `Groups: ${rows.length} · Evaluated Results: ${results.length}`,
      headers: [reportType.toUpperCase(), "Attempts", "Avg %", "Highest %", "Passed", "Failed", "Pass Rate"],
      rows,
    };
  }

  const rows = results.map((r) => {
    const ex = r.examinationId as unknown as { title?: string; subjectId?: { subjectName?: string } | null } | null;
    const st = r.studentId as unknown as { _id?: unknown; fullName?: string; studentCode?: string; createdAt?: Date } | null;
    const bt = r.batchId as unknown as { batchCode?: string } | null;
    return [
      st ? formatStudentCode({ _id: String(st._id), studentCode: st.studentCode, createdAt: st.createdAt }) : "",
      st?.fullName ?? "Student",
      bt?.batchCode ?? "—",
      ex?.title ?? "Exam",
      ex?.subjectId?.subjectName ?? "General",
      `${r.marksObtained}/${r.totalMarks}`,
      `${r.percentage}%`,
      `${r.correctAnswers}/${r.incorrectAnswers}/${r.unansweredQuestions}`,
      r.resultStatus.toUpperCase(),
    ];
  });

  const labelMap: Record<string, string> = {
    student: "Individual Student Result Report",
    test: "Test-Wise Result Report",
    "pass-fail": "Pass / Fail Summary Report",
  };

  return {
    title: labelMap[reportType] ?? "Examination Result Report",
    subtitle: "OM SAI INSTITUTE OF IT & MANAGEMENT — Official Score Sheet",
    metaLines: [`Generated: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`],
    summaryLine: `Total Records: ${rows.length} · Pass: ${results.filter((r) => r.resultStatus === "pass").length} · Fail: ${results.filter((r) => r.resultStatus === "fail").length}`,
    headers: ["Student ID", "Student Name", "Batch", "Test", "Subject", "Marks", "%", "C / W / U", "Result"],
    rows,
  };
}

export async function listReferenceCourseSubjectBatch() {
  const [courses, subjects, batches] = await Promise.all([
    Course.find().select("_id title code").sort({ order: 1, title: 1 }).lean(),
    Subject.find({ isActive: true }).populate("courseId", "title code slug").sort({ subjectName: 1 }).lean(),
    Batch.find().populate("courseId", "title code slug").populate("facultyId", "name designation slug").sort({ startTime: 1 }).lean(),
  ]);
  return { courses, subjects, batches };
}
