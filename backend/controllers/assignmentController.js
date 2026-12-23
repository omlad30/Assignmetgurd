const Assignment = require('../models/Assignment');
const { generateExpectedAnswer } = require('../utils/geminiCheck');

exports.createAssignment = async (req, res) => {
  try {
    const { title, subject, description, deadline, classroomId, expectedAnswer } = req.body;

    const assignment = await Assignment.create({
      title,
      subject,
      description,
      deadline,
      expectedAnswer: expectedAnswer ? expectedAnswer.trim() : '',
      teacherId: req.user._id,
      classroomId: classroomId || null,
    });

    res.status(201).json(assignment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getTeacherAssignments = async (req, res) => {
  try {
    const assignments = await Assignment.find({ teacherId: req.user._id }).sort({ createdAt: -1 });
    res.json(assignments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAllAssignments = async (req, res) => {
  // For students to view assignments (could filter by subject/class in future)
  try {
    const assignments = await Assignment.find()
      .populate('teacherId', 'fullName')
      .sort({ createdAt: -1 });
    res.json(assignments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAssignmentById = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
      .populate('teacherId', 'fullName');
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }
    res.json(assignment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getClassroomAssignments = async (req, res) => {
  try {
    let query = { classroomId: req.params.classroomId };

    const assignments = await Assignment.find(query)
      .populate('teacherId', 'fullName')
      .sort({ createdAt: -1 });
    res.json(assignments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.updateAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    if (assignment.teacherId && assignment.teacherId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized to edit this assignment' });
    }

    const { title, subject, description, deadline, expectedAnswer } = req.body;
    if (title) assignment.title = title;
    if (subject) assignment.subject = subject;
    if (description !== undefined) assignment.description = description;
    if (deadline) assignment.deadline = deadline;
    if (expectedAnswer !== undefined) assignment.expectedAnswer = expectedAnswer ? expectedAnswer.trim() : '';

    await assignment.save();
    res.json(assignment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Ensure only the teacher who created it can delete it (allow legacy assignments with no teacherId to be deleted)
    if (assignment.teacherId && assignment.teacherId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized to delete this assignment' });
    }

    await Assignment.findByIdAndDelete(req.params.id);

    // Optionally delete related submissions (omitted for brevity, or add if needed)
    const Submission = require('../models/Submission');
    await Submission.deleteMany({ assignmentId: req.params.id });

    // Emit real-time socket event to all students in the classroom
    if (req.io && assignment.classroomId) {
      req.io.to(`classroom_${assignment.classroomId}`).emit('assignment_deleted', req.params.id);
    }

    res.json({ message: 'Assignment removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAssignmentAnalytics = async (req, res) => {
  try {
    const Submission = require('../models/Submission');

    const submissions = await Submission.find({ assignmentId: req.params.id })
      .populate('studentId', 'fullName')
      .populate('matchedWithStudentId', 'fullName');

    const nodes = [];
    const links = [];
    const nodeIds = new Set();
    let totalAiScore = 0;
    const allSuspiciousSentences = [];

    submissions.forEach(sub => {
      if (sub.studentId) {
        if (!nodeIds.has(sub.studentId._id.toString())) {
          nodes.push({ id: sub.studentId._id.toString(), name: sub.studentId.fullName, val: 1 });
          nodeIds.add(sub.studentId._id.toString());
        }

        if (sub.matchedWithStudentId && sub.similarityScore > 0) {
          if (!nodeIds.has(sub.matchedWithStudentId._id.toString())) {
            nodes.push({ id: sub.matchedWithStudentId._id.toString(), name: sub.matchedWithStudentId.fullName, val: 1 });
            nodeIds.add(sub.matchedWithStudentId._id.toString());
          }
          links.push({
            source: sub.studentId._id.toString(),
            target: sub.matchedWithStudentId._id.toString(),
            value: sub.similarityScore,
            label: `${sub.similarityScore}% Similar`
          });
        }
      }
      if (sub.aiScore) totalAiScore += sub.aiScore;
      if (sub.suspiciousSentences && sub.suspiciousSentences.length > 0) {
        allSuspiciousSentences.push(...sub.suspiciousSentences);
      }
    });

    const averageAiScore = submissions.length > 0 ? (totalAiScore / submissions.length).toFixed(1) : 0;

    res.json({
      graphData: { nodes, links },
      averageAiScore,
      totalSubmissions: submissions.length,
      struggleMetrics: allSuspiciousSentences.slice(0, 10)
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.exportAssignmentGrades = async (req, res) => {
  try {
    const Assignment = require('../models/Assignment');
const { generateExpectedAnswer } = require('../utils/geminiCheck');
    const Submission = require('../models/Submission');

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    if (assignment.teacherId && assignment.teacherId.toString() !== req.user._id.toString()) {
      return res.status(401).json({ message: 'Not authorized to export this assignment' });
    }

    const submissions = await Submission.find({ assignmentId: req.params.id })
      .populate('studentId', 'fullName email rollNo division');

    // Generate CSV string
    const headers = [
      'Name',
      'Roll No',
      'Div',
      'Email',
      'Grade',
      'Similarity Score',
      'AI Score',
      'Status'
    ];

    const rows = submissions.map(sub => {
      return [
        sub.studentId?.fullName || 'Unknown Student',
        sub.studentId?.rollNo || 'N/A',
        sub.studentId?.division || 'N/A',
        sub.studentId?.email || 'N/A',
        sub.grade || 'Not Graded',
        `${sub.similarityScore || 0}%`,
        `${sub.aiScore || 0}%`,
        sub.status || 'pending'
      ].map(val => `"${String(val).replace(/"/g, '""')}"`).join(','); // Escape quotes for CSV
    });

    const csvContent = [headers.join(','), ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=assignment_${req.params.id}_grades.csv`);

    res.status(200).send(csvContent);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getStudentUpcomingAssignments = async (req, res) => {
  try {
    const Classroom = require('../models/Classroom');
    const Assignment = require('../models/Assignment');
const { generateExpectedAnswer } = require('../utils/geminiCheck');

    // Find classrooms the student is enrolled in
    const classrooms = await Classroom.find({ students: req.user._id }).select('_id');
    const classroomIds = classrooms.map(c => c._id);

    // Find upcoming assignments in these classrooms
    const assignments = await Assignment.find({
      classroomId: { $in: classroomIds },
      deadline: { $gte: new Date() }
    })
      .populate('teacherId', 'fullName')
      .populate('classroomId', 'name')
      .sort({ deadline: 1 });

    res.json(assignments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.generateExpectedAnswerKey = async (req, res) => {
  try {
    const { title, subject, description } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Please enter an assignment title first.' });
    }

    const expectedAnswer = await generateExpectedAnswer(title.trim(), subject?.trim() || '', description?.trim() || '');
    res.json({ expectedAnswer });
  } catch (error) {
    console.error('Generate Expected Answer Error:', error.message);
    res.status(500).json({ message: error.message || 'Failed to generate expected answer with Gemini.' });
  }
};
