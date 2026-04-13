const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

const server = http.createServer(app);
const io = socketIo(server, {
  cors: { origin: '*' }
});

// Настройка загрузки файлов
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + path.extname(file.originalname));
  }
});
const upload = multer({ storage });

// Простая БД в памяти
const users = new Map(); // userId -> { id, name, socketId }
const messages = [];

// Загрузка картинки
app.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file' });
  const fileUrl = `http://localhost:3000/uploads/${req.file.filename}`;
  res.json({ url: fileUrl });
});

// Socket.IO
io.on('connection', (socket) => {
  console.log('✅ User connected:', socket.id);

  socket.on('register', (userData) => {
    const user = { id: socket.id, name: userData.name, socketId: socket.id };
    users.set(socket.id, user);
    io.emit('users_online', Array.from(users.values()));
    socket.emit('registered', user);
  });

  socket.on('send_message', (data) => {
    const msg = {
      id: Date.now() + '-' + Math.random().toString(36),
      senderId: socket.id,
      senderName: users.get(socket.id)?.name || 'Аноним',
      text: data.text,
      imageUrl: data.imageUrl || null,
      timestamp: new Date().toISOString()
    };
    messages.push(msg);
    io.emit('new_message', msg);
  });

  socket.on('disconnect', () => {
    users.delete(socket.id);
    io.emit('users_online', Array.from(users.values()));
    console.log('❌ User disconnected:', socket.id);
  });
});


const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на порту ${PORT}`);
  if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
});