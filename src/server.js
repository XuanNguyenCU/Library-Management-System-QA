// server.js - Library Web App (Assignment 3)
const express = require('express');
const path = require('path');
const app = express();
const PORT = 3000;

// ===== Middleware =====
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public'))); // serve index.html, app.js, etc.

// ===== Session (single-user) =====
let currentUser = null;

// ===== Business logic imports (from /lib) =====
const Catalogue = require('./lib/catalogue');
const Users = require('./lib/users');
const BorrowBook = require('./lib/borrowBook');
const ReturnBook = require('./lib/returnBook');
const HoldSystem = require('./lib/holdSystem');
const NotificationSystem = require('./lib/notificationSystem');
const InitializeLibrary = require('./lib/initializeLibrary');
const InitializeUsers = require('./lib/initializeUsers');
const Authentication = require('./lib/authentication');

// ===== Shared instances (mutable so /api/reset can recreate them) =====
let notifications;
let catalogue;
let users;
let auth;
let holdSystem;
let borrowedRecords;
let borrowBook;
let returnBook;

// Initialize everything once at startup
function initializeState() {
  notifications = new NotificationSystem();

  const initLibrary = new InitializeLibrary();
  catalogue = initLibrary.initializeLibrary();

  const initUsers = new InitializeUsers();
  users = initUsers.initializeUsers();

  auth = new Authentication(users);
  holdSystem = new HoldSystem(catalogue, notifications);

  borrowedRecords = {};
  borrowBook = new BorrowBook(catalogue, notifications, borrowedRecords, holdSystem);
  returnBook = new ReturnBook(catalogue, notifications, holdSystem, borrowedRecords);
}

initializeState();

// ===== Helpers =====
function requireLogin(res) {
  if (!currentUser) {
    res.status(401).json({ error: 'User not logged in' });
    return false;
  }
  return true;
}

// Build a single book response including queueStatus for the current user
function buildBookResponse(book) {
  const title = book.getTitle();
  const status = book.getStatus();

  let queueStatus = '';

  // if someone is logged in and holdSystem supports queue position
  if (
    currentUser &&
    holdSystem &&
    typeof holdSystem.getQueuePosition === 'function'
  ) {
    const pos = holdSystem.getQueuePosition(currentUser, title);
    if (pos > 0) {
      // Text that will go into the "Queue Status" column in the UI
      queueStatus = `You are #${pos} in the hold queue`;
    }
  }

  return {
    title,
    author: book.getAuthor(),
    status,
    queueStatus,
  };
}

// ===== Authentication / Session endpoints =====
app.post('/api/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  const trimmedUsername = username.trim();

  // Mirror Java Authentication.validateCredentials logic
  const isValid = auth.validateCredentials(trimmedUsername, password);
  if (!isValid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  currentUser = trimmedUsername;
  return res.status(200).json({ success: true, username: currentUser });
});

app.get('/api/user', (req, res) => {
  if (!currentUser) {
    return res.status(404).json({ error: 'No user logged in' });
  }
  res.json({ username: currentUser });
});

app.post('/api/logout', (req, res) => {
  currentUser = null;
  res.json({ success: true });
});

// ===== Core library endpoints =====

// Get all books (for "View Available Books" / catalogue view)
app.get('/api/books', (req, res) => {
  const books = [];
  for (let i = 0; i < catalogue.getCatalogueSize(); i++) {
    const book = catalogue.getBook(i);
    books.push(buildBookResponse(book));
  }
  res.json(books);
});

// Borrow a book
app.post('/api/borrow', (req, res) => {
  if (!requireLogin(res)) return;

  const { title } = req.body;
  if (!title) {
    return res.status(400).json({ error: 'Book title is required' });
  }

  const result = borrowBook.borrowBook(currentUser, title);
  res.json({ message: result });
});

// Return a book
app.post('/api/return', (req, res) => {
  if (!requireLogin(res)) return;

  const { title } = req.body;
  if (!title) {
    return res.status(400).json({ error: 'Book title is required' });
  }

  const result = returnBook.returnBook(currentUser, title);
  res.json({ message: result });
});

// View my borrowed books (+ due dates)
app.get('/api/borrowed', (req, res) => {
  if (!requireLogin(res)) return;

  const summary = borrowBook.displayBorrowedBooks(currentUser);
  res.json({ summary });
});

// Place a hold on a book
app.post('/api/hold', (req, res) => {
  if (!requireLogin(res)) return;

  const { title } = req.body;
  if (!title) {
    return res.status(400).json({ error: 'Book title is required' });
  }

  const result = holdSystem.offerHoldOption(currentUser, title);
  res.json({ message: result });
});

// View notifications for the current user
app.get('/api/notifications', (req, res) => {
  if (!requireLogin(res)) return;

  const notes = notifications.checkAvailableHolds(currentUser);
  res.json({ notifications: notes });
});

// ===== Reset endpoint for Cypress (restore baseline state) =====
app.post('/api/reset', (req, res) => {
  // Clear session
  currentUser = null;

  // Recreate all in-memory objects, like a fresh server start
  initializeState();

  res.json({ message: 'Library state has been reset.' });
});

// ===== Start server =====
app.listen(PORT, () => {
  console.log(`Library app running at http://localhost:${PORT}`);
});
