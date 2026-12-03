/* Express backend for the Afterschool Club application. */

require('dotenv').config();

const express = require('express');
const path    = require('path');
const { MongoClient, ObjectId } = require('mongodb');

const logger = require('./middleware/logger');

const app  = express();
const PORT = process.env.PORT || 3000;

// CORS middleware
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,OPTIONS,POST,PUT,DELETE');
  res.setHeader('Access-Control-Allow-Headers',
    'Origin, Accept, X-Requested-With, Content-Type');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }

  next();
});

app.use(express.json());
app.use(logger);

// Custom middleware to serve lesson images and handle missing files
app.get('/images/:filename', (req, res) => {
  const filename = req.params.filename;

  // Prevent path traversal attacks
  if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
    return res.status(400).json({ error: 'Invalid filename' });
  }

  const filepath = path.join(__dirname, 'public', 'images', filename);

  res.sendFile(filepath, (err) => {
    if (err) {
      return res.status(404).json({
        error:    'Image not found',
        filename: filename,
        message:  `The image "${filename}" does not exist on the server.`
      });
    }
  });
});

// Database connection
const client = new MongoClient(process.env.MONGODB_URI);
let db;

async function connectDB() {
  try {
    await client.connect();
    db = client.db('afterSchool');
    console.log('Connected to MongoDB Atlas');
  } catch (err) {
    console.error('MongoDB connection failed:', err);
    process.exit(1);
  }
}

/**
 * Formats a MongoDB document into the structure expected by the frontend.
 * @param {Object} doc - The raw database document.
 * @param {Object} teacherMap - Map of lesson IDs to teacher names.
 * @returns {Object} The formatted lesson object.
 */
function formatLesson(doc, teacherMap = {}) {
  const id = doc._id.toString();
  return {
    id:       id,
    topic:    doc.topic,
    location: doc.location,
    price:    doc.price,
    space:    doc.space,
    icon:     doc.icon,
    image:    doc.image,
    teacherName: teacherMap[id] || 'Unassigned'
  };
}

/**
 * Creates a map linking lesson IDs to their teacher's full name.
 * @param {Array} teachers - Array of teacher documents.
 * @returns {Object} A map of lesson ID strings to teacher names.
 */
function buildTeacherMap(teachers) {
  const map = {};
  teachers.forEach(t => {
    t.lessonIds.forEach(lid => {
      map[lid.toString()] = `${t.firstName} ${t.lastName}`;
    });
  });
  return map;
}

// Health check route
app.get('/', (req, res) => {
  res.json({
    status:  'ok',
    message: 'Afterschool Club API is running',
    student: 'M01026868'
  });
});

// GET all lessons
app.get('/lessons', async (req, res) => {
  try {
    const lessons = await db.collection('lessons').find({}).toArray();
    const teachers = await db.collection('teachers').find({}).toArray();
    const teacherMap = buildTeacherMap(teachers);
    res.json(lessons.map(l => formatLesson(l, teacherMap)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch lessons' });
  }
});

// GET search results.
// Must be defined before /lessons/:id so Express does not treat "search" as an ID.
app.get('/lessons/search', async (req, res) => {
  try {
    const term = (req.query.q || '').trim();
    if (!term) return res.json([]);

    const regex = new RegExp(term, 'i');

    // Convert numbers to strings so they can be searched with the regex
    const results = await db.collection('lessons').aggregate([
      { $addFields: {
          priceStr: { $toString: '$price' },
          spaceStr: { $toString: '$space' }
      }},
      { $match: {
          $or: [
            { topic:    regex },
            { location: regex },
            { priceStr: regex },
            { spaceStr: regex }
          ]
      }}
    ]).toArray();

    const teachers = await db.collection('teachers').find({}).toArray();
    const teacherMap = buildTeacherMap(teachers);
    
    res.json(results.map(l => formatLesson(l, teacherMap)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Search failed' });
  }
});

// PUT update lesson details
app.put('/lessons/:id', async (req, res) => {
  try {
    const id = req.params.id;

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid lesson id' });
    }

    const updates = { ...req.body };
    delete updates._id; // The _id field cannot be modified

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const result = await db.collection('lessons').updateOne(
      { _id: new ObjectId(id) },
      { $set: updates }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Lesson not found' });
    }

    const updated = await db.collection('lessons').findOne({ _id: new ObjectId(id) });
    
    const teachers = await db.collection('teachers').find({}).toArray();
    const teacherMap = buildTeacherMap(teachers);
    
    res.json(formatLesson(updated, teacherMap));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Update failed' });
  }
});

// POST new order
app.post('/orders', async (req, res) => {
  try {
    const { name, phone, lessonIds, spaces, lessons } = req.body;

    if (!name || !phone || !Array.isArray(lessonIds) || typeof spaces !== 'number') {
      return res.status(400).json({ error: 'Missing required order fields' });
    }

    const order = {
      name,
      phone,
      lessonIds,
      spaces,
      lessons: lessons || [], // Stores individual lesson quantities for enrolment calculations
      createdAt: new Date()
    };

    const result = await db.collection('orders').insertOne(order);

    res.status(201).json({
      _id:     result.insertedId.toString(),
      message: 'Order created successfully'
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save order' });
  }
});

// GET all teachers
app.get('/teachers', async (req, res) => {
  try {
    const teachers = await db.collection('teachers').find({}).toArray();
    res.json(teachers.map(t => ({
      _id:       t._id.toString(),
      firstName: t.firstName,
      lastName:  t.lastName
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch teachers' });
  }
});

// GET lessons by teacher ID
app.get('/teachers/:id/lessons', async (req, res) => {
  try {
    const id = req.params.id;
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid teacher id' });
    }

    const teacher = await db.collection('teachers').findOne({ _id: new ObjectId(id) });
    if (!teacher) return res.status(404).json({ error: 'Teacher not found' });

    const lessons = await db.collection('lessons').find({
      _id: { $in: teacher.lessonIds }
    }).toArray();

    const teacherMap = buildTeacherMap([teacher]);
    res.json(lessons.map(l => formatLesson(l, teacherMap)));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch teacher lessons' });
  }
});

// GET enrolment count for a lesson
app.get('/enrolment/:lessonId', async (req, res) => {
  try {
    const lessonId = req.params.lessonId;

    const result = await db.collection('orders').aggregate([
      { $unwind: '$lessons' },
      { $match:  { 'lessons.lessonId': lessonId } },
      { $group:  { _id: null, total: { $sum: '$lessons.quantity' } } }
    ]).toArray();

    const enrolment = result.length > 0 ? result[0].total : 0;

    res.json({ lessonId, enrolment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to calculate enrolment' });
  }
});

// Start server after connecting to the database
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});