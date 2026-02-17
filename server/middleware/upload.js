const multer = require('multer');
const path = require('path');
const { AppError } = require('./errorHandler');

// Memory storage for processing before upload to S3
const storage = multer.memoryStorage();

// File filter
const fileFilter = (req, file, cb) => {
	// Allowed image types
	const allowedTypes = /jpeg|jpg|png|gif|webp/;
	const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
	const mimetype = allowedTypes.test(file.mimetype);

	if (mimetype && extname) {
		return cb(null, true);
	} else {
		cb(new AppError('Only image files are allowed (jpeg, jpg, png, gif, webp)', 400));
	}
};

// Configure multer
const upload = multer({
	storage: storage,
	limits: {
		fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB default
	},
	fileFilter: fileFilter,
});

// Export different upload configurations
module.exports = {
	uploadSingle: upload.single('image'),
	uploadMultiple: upload.array('images', parseInt(process.env.MAX_FILES_PER_REQUEST) || 5),
	uploadFields: upload.fields([
		{ name: 'image', maxCount: 1 },
		{ name: 'images', maxCount: 5 },
	]),
};
