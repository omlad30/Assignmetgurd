const express = require('express');
const router = express.Router();
const { uploadMaterial, getClassroomMaterials, deleteMaterial } = require('../controllers/materialController');
const { protect, teacherOnly } = require('../middleware/authMiddleware');
const { materialUpload } = require('../middleware/uploadMiddleware');

// Upload study material (documents, notes, PDFs, presentations, images)
router.post('/', protect, teacherOnly, materialUpload.single('file'), uploadMaterial);

// Get materials for a classroom (supports optional ?subject= query)
router.get('/classroom/:classroomId', protect, getClassroomMaterials);

// Delete study material
router.delete('/:id', protect, teacherOnly, deleteMaterial);

module.exports = router;
